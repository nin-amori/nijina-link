import type { Liver, MediaFormat, OfficialChannel } from "@nijina/schema";
import {
  buildOfficialChannelRegistry,
  extractSourceVideoUrlsFromDescription,
  parseWatchPageMetadata,
  verifyUnofficialClipCandidate,
  type KnownSourceStream,
  type RawClipCandidate,
  type SourceChannelLookupResult,
} from "@nijina/graph-engine";
import {
  buildClipChannelFeeds,
  buildYouTubePlaylistFeeds,
  classifySourceLookupHttpStatus,
  computeDiffEntries,
  decodeXmlEntities,
  normalizePollerDescription,
  parseYouTubeRssXml,
  selectBatchSlot,
  type FeedSpec,
  type ParsedRssEntry,
  type PollerCandidateStream,
  type PollerDiffResult,
  type PollerExistingEntry,
} from "./rss";

export {
  buildClipChannelFeeds,
  buildYouTubePlaylistFeeds,
  computeDiffEntries,
  decodeXmlEntities,
  normalizePollerDescription,
  parseYouTubeRssXml,
  selectBatchSlot,
  type FeedSpec,
  type ParsedRssEntry,
  type PollerCandidateStream,
  type PollerDiffResult,
  type PollerExistingEntry,
};

export interface PollerEnv {
  DB?: D1Database;
  RSS_BASE_URL?: string;
  RSS_PLAYLIST_BASE_URL?: string;
}

// 12 active livers × 3 feeds (UULF/UUSH/UULV) = max 36 subrequests
// + 3 clip channels × 2 feeds (UULF/UUSH) = max 6 subrequests
// + max 6 source video watch-page lookups = max 6 subrequests
// Total max = 48 subrequests (safely under Cloudflare Workers Free 50-subrequest limit).
const BATCH_SIZE = 12;
const CLIP_CHANNEL_BATCH_SIZE = 3;
const MAX_SOURCE_LOOKUPS = 6;
const CONCURRENCY = 4;
const FEED_TIMEOUT_MS = 6000;
const SELECT_CHUNK_SIZE = 80;
const BATCH_WRITE_CHUNK_SIZE = 50;

function isMissingMediaFormatColumnError(err: unknown): boolean {
  return /no such column:\s*media_format/i.test(String(err));
}

function isMissingTableError(err: unknown): boolean {
  return /no such table:/i.test(String(err));
}

interface ClipPollStats {
  skippedReason?: string;
  clipChannelsTotal: number;
  checkedClipChannels: number;
  fetchedClipEntries: number;
  sourceLookupsPerformed: number;
  insertedClips: number;
  rejectedByReason: Record<string, number>;
}

async function pollUnofficialClips(
  db: D1Database,
  scheduledTimeMs: number,
  startedAt: string,
  playlistBase: string,
  channelBase: string
): Promise<ClipPollStats> {
  const stats: ClipPollStats = {
    clipChannelsTotal: 0,
    checkedClipChannels: 0,
    fetchedClipEntries: 0,
    sourceLookupsPerformed: 0,
    insertedClips: 0,
    rejectedByReason: {},
  };

  let activeClipChannels: Array<{ channel_id: string; channel_name: string }> = [];
  let officialRows: Array<{ id: string; youtube_channel_id: string; name_ja: string; name_en: string; branch: string; kind: string }> = [];
  try {
    const clipChRes = await db
      .prepare(
        "SELECT channel_id, channel_name FROM clip_channels WHERE status = 'active' ORDER BY channel_id ASC"
      )
      .all<{ channel_id: string; channel_name: string }>();
    activeClipChannels = clipChRes.results ?? [];

    const offRes = await db
      .prepare(
        "SELECT id, youtube_channel_id, name_ja, name_en, branch, kind FROM official_channels ORDER BY id ASC"
      )
      .all<{ id: string; youtube_channel_id: string; name_ja: string; name_en: string; branch: string; kind: string }>();
    officialRows = offRes.results ?? [];
  } catch (err) {
    if (isMissingTableError(err)) {
      stats.skippedReason = "clips_tables_not_migrated";
      return stats;
    }
    throw err;
  }

  stats.clipChannelsTotal = activeClipChannels.length;
  if (activeClipChannels.length === 0) {
    stats.skippedReason = "no_active_clip_channels";
    return stats;
  }

  const allLiverRows = await db
    .prepare(
      "SELECT id, slug, name_ja, name_en, aliases_json, branch, status, debut_date, birthday, color_hex, oshi_mark, youtube_channel_id, x_handle FROM livers ORDER BY id ASC"
    )
    .all<{
      id: string;
      slug: string;
      name_ja: string;
      name_en: string;
      aliases_json: string | null;
      branch: string;
      status: string;
      debut_date: string;
      birthday: string;
      color_hex: string;
      oshi_mark: string;
      youtube_channel_id: string;
      x_handle: string | null;
    }>();

  const livers: Liver[] = (allLiverRows.results ?? []).map((row) => {
    let aliases: string[] = [];
    if (row.aliases_json) {
      try {
        const parsed = JSON.parse(row.aliases_json);
        if (Array.isArray(parsed)) {
          aliases = parsed.filter((x): x is string => typeof x === "string");
        }
      } catch {
        aliases = [];
      }
    }
    return {
      id: row.id,
      slug: row.slug,
      nameJa: row.name_ja,
      nameEn: row.name_en,
      aliases,
      branch: row.branch as Liver["branch"],
      status: row.status as Liver["status"],
      debutDate: row.debut_date,
      birthday: row.birthday,
      colorHex: row.color_hex,
      oshiMark: row.oshi_mark,
      youtubeChannelId: row.youtube_channel_id,
      ...(row.x_handle ? { xHandle: row.x_handle } : {}),
      unitIds: [],
      summaryJa: "",
      summaryEn: "",
    };
  });

  const liverChannelById = new Map(livers.map((l) => [l.id, l.youtubeChannelId]));
  const officialChannels: OfficialChannel[] = officialRows.map((row) => ({
    id: row.id,
    nameJa: row.name_ja,
    nameEn: row.name_en,
    branch: row.branch as OfficialChannel["branch"],
    kind: row.kind as OfficialChannel["kind"],
    youtubeChannelId: row.youtube_channel_id,
  }));
  const officialRegistry = buildOfficialChannelRegistry(livers, officialChannels);

  const { batch: clipBatch } = selectBatchSlot(
    activeClipChannels,
    CLIP_CHANNEL_BATCH_SIZE,
    scheduledTimeMs
  );
  stats.checkedClipChannels = clipBatch.length;

  const clipTasks: Array<{ channelId: string; channelName: string; feed: FeedSpec }> = [];
  for (const ch of clipBatch) {
    if (officialRegistry.has(ch.channel_id)) continue;
    for (const feed of buildClipChannelFeeds(ch.channel_id, playlistBase, channelBase)) {
      clipTasks.push({ channelId: ch.channel_id, channelName: ch.channel_name, feed });
    }
  }

  const rawCandidates = new Map<string, RawClipCandidate>();
  await Promise.all(
    clipTasks.map(async ({ channelId, channelName, feed }) => {
      const abortController = new AbortController();
      const timeoutId = setTimeout(() => abortController.abort(), FEED_TIMEOUT_MS);
      try {
        const res = await fetch(feed.url, {
          signal: abortController.signal,
          headers: { "User-Agent": "nijina-link-poller/0.3 (+https://nijina.link)" },
        });
        if (!res.ok) return;
        const xml = await res.text();
        const entries = parseYouTubeRssXml(xml, feed.mediaFormat);
        stats.fetchedClipEntries += entries.length;
        for (const entry of entries) {
          if (entry.excluded) {
            stats.rejectedByReason.members_only = (stats.rejectedByReason.members_only ?? 0) + 1;
            continue;
          }
          const mediaFormat = entry.mediaFormat === "short" ? "short" : "video";
          const prev = rawCandidates.get(entry.videoId);
          if (prev && prev.defaultFormat === "short") continue;
          rawCandidates.set(entry.videoId, {
            videoId: entry.videoId,
            title: entry.title,
            description: entry.fullDescription,
            clipChannelId: channelId,
            clipChannelName: channelName,
            publishedAt: entry.publishedAt || startedAt,
            defaultFormat: mediaFormat,
            addedVia: "poller",
          });
        }
      } catch (err) {
        console.warn(
          JSON.stringify({
            event: "poller_clip_feed_error",
            channelId,
            mediaFormat: feed.mediaFormat,
            error: String(err),
          })
        );
      } finally {
        clearTimeout(timeoutId);
      }
    })
  );

  if (rawCandidates.size === 0) return stats;

  const candidateIds = Array.from(rawCandidates.keys());
  const existingClipIds = new Set<string>();
  for (let i = 0; i < candidateIds.length; i += SELECT_CHUNK_SIZE) {
    const chunk = candidateIds.slice(i, i + SELECT_CHUNK_SIZE);
    const placeholders = chunk.map(() => "?").join(", ");
    const existingRows = await db
      .prepare(`SELECT youtube_video_id FROM clips WHERE youtube_video_id IN (${placeholders})`)
      .bind(...chunk)
      .all<{ youtube_video_id: string }>();
    for (const row of existingRows.results ?? []) {
      existingClipIds.add(row.youtube_video_id);
    }
  }

  const newCandidates = Array.from(rawCandidates.values()).filter(
    (c) => !existingClipIds.has(c.videoId)
  );
  if (newCandidates.length === 0) return stats;

  // Collect source video IDs across new candidates for batched D1 lookup
  const sourceVideoIds = new Set<string>();
  for (const c of newCandidates) {
    for (const src of extractSourceVideoUrlsFromDescription(c.description, c.videoId)) {
      sourceVideoIds.add(src.videoId);
    }
  }

  const knownStreamByVideoId = new Map<string, KnownSourceStream>();
  const cachedSourceChannel = new Map<string, string | null>();
  const srcList = Array.from(sourceVideoIds);
  for (let i = 0; i < srcList.length; i += SELECT_CHUNK_SIZE) {
    const chunk = srcList.slice(i, i + SELECT_CHUNK_SIZE);
    const placeholders = chunk.map(() => "?").join(", ");
    const streamRows = await db
      .prepare(
        `SELECT id, youtube_video_id, host_liver_id FROM streams WHERE youtube_video_id IN (${placeholders})`
      )
      .bind(...chunk)
      .all<{ id: string; youtube_video_id: string; host_liver_id: string }>();
    for (const row of streamRows.results ?? []) {
      const chId = liverChannelById.get(row.host_liver_id);
      if (chId) {
        knownStreamByVideoId.set(row.youtube_video_id, {
          streamId: row.id,
          channelId: chId,
        });
      }
    }

    const cacheRows = await db
      .prepare(
        `SELECT video_id, channel_id FROM source_video_cache WHERE video_id IN (${placeholders}) AND channel_id IS NOT NULL`
      )
      .bind(...chunk)
      .all<{ video_id: string; channel_id: string }>();
    for (const row of cacheRows.results ?? []) {
      if (row.channel_id) {
        cachedSourceChannel.set(row.video_id, row.channel_id);
      }
    }
  }

  const newCacheEntries: Array<{ videoId: string; channelId: string }> = [];
  const lookupResults = new Map<string, SourceChannelLookupResult>();
  const resolveSourceVideoChannelDetailed = async (
    videoId: string
  ): Promise<SourceChannelLookupResult> => {
    const cached = cachedSourceChannel.get(videoId);
    if (cached) {
      return { status: "resolved", channelId: cached };
    }
    const previousInRun = lookupResults.get(videoId);
    if (previousInRun) {
      return previousInRun;
    }
    if (stats.sourceLookupsPerformed >= MAX_SOURCE_LOOKUPS) {
      return { status: "deferred" };
    }
    stats.sourceLookupsPerformed += 1;
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), FEED_TIMEOUT_MS);
    let outcome: SourceChannelLookupResult = { status: "deferred" };
    try {
      const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
        signal: abortController.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          "Accept-Language": "ja,en;q=0.9",
        },
      });
      if (res.ok) {
        const html = await res.text();
        const channelId = parseWatchPageMetadata(html)?.channelId ?? null;
        if (channelId) {
          outcome = { status: "resolved", channelId };
          cachedSourceChannel.set(videoId, channelId);
          newCacheEntries.push({ videoId, channelId });
        }
      } else {
        outcome = { status: classifySourceLookupHttpStatus(res.status) };
      }
    } catch {
      outcome = { status: "deferred" };
    } finally {
      clearTimeout(timeoutId);
    }
    if (outcome.status !== "deferred") {
      lookupResults.set(videoId, outcome);
    }
    return outcome;
  };

  const acceptedClips: Array<{ clipChannelId: string; statement: D1PreparedStatement }> = [];
  const upsertClipStmt = db.prepare(
    `INSERT INTO clips (
      id, youtube_video_id, title, description, media_format,
      clip_channel_id, clip_channel_name, source_video_id, source_video_url,
      source_channel_id, source_channel_kind, source_liver_id, source_official_channel_id,
      source_stream_id, participant_ids_json, published_at, game_tag,
      is_members_only, added_via, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'poller', ?)
    ON CONFLICT(youtube_video_id) DO UPDATE SET
      title = excluded.title,
      media_format = CASE WHEN excluded.media_format = 'short' THEN 'short' ELSE clips.media_format END,
      updated_at = excluded.updated_at`
  );

  for (const candidate of newCandidates) {
    const result = await verifyUnofficialClipCandidate(candidate, {
      livers,
      officialRegistry,
      knownStreamByVideoId,
      resolveSourceVideoChannelDetailed,
      maxSourceChecks: 4,
    });
    if (!result.accepted) {
      stats.rejectedByReason[result.reason] = (stats.rejectedByReason[result.reason] ?? 0) + 1;
      continue;
    }
    const c = result.clip;
    acceptedClips.push({
      clipChannelId: c.clipChannelId,
      statement: upsertClipStmt.bind(
        c.id,
        c.youtubeVideoId,
        c.title,
        c.description,
        c.mediaFormat,
        c.clipChannelId,
        c.clipChannelName,
        c.sourceVideoId,
        c.sourceVideoUrl,
        c.sourceChannelId,
        c.sourceChannelKind,
        c.sourceLiverId ?? null,
        c.sourceOfficialChannelId ?? null,
        c.sourceStreamId ?? null,
        JSON.stringify(c.participantIds),
        c.publishedAt,
        c.gameTag ?? null,
        startedAt
      ),
    });
  }

  if (newCacheEntries.length > 0) {
    const cacheStmt = db.prepare(
      `INSERT INTO source_video_cache (video_id, channel_id, resolved_at)
       VALUES (?, ?, ?)
       ON CONFLICT(video_id) DO UPDATE SET channel_id = excluded.channel_id, resolved_at = excluded.resolved_at`
    );
    await db.batch(
      newCacheEntries.map((entry) => cacheStmt.bind(entry.videoId, entry.channelId, startedAt))
    );
  }

  if (acceptedClips.length > 0) {
    const stmts = acceptedClips.map((a) => a.statement);
    for (let i = 0; i < stmts.length; i += BATCH_WRITE_CHUNK_SIZE) {
      await db.batch(stmts.slice(i, i + BATCH_WRITE_CHUNK_SIZE));
    }

    const perChannelInc = new Map<string, number>();
    for (const a of acceptedClips) {
      perChannelInc.set(a.clipChannelId, (perChannelInc.get(a.clipChannelId) ?? 0) + 1);
    }
    const updateChStmt = db.prepare(
      `UPDATE clip_channels
       SET verified_clip_count = verified_clip_count + ?, last_verified_at = ?, updated_at = ?
       WHERE channel_id = ?`
    );
    await db.batch(
      Array.from(perChannelInc.entries()).map(([channelId, count]) =>
        updateChStmt.bind(count, startedAt, startedAt, channelId)
      )
    );
    stats.insertedClips = acceptedClips.length;
  }

  return stats;
}

export default {
  async scheduled(controller: ScheduledController, env: PollerEnv, _ctx: ExecutionContext) {
    const startedAt = new Date().toISOString();
    console.log(
      JSON.stringify({
        event: "poller_cron_started",
        cron: controller.cron,
        scheduledTime: controller.scheduledTime,
        startedAt,
        hasDbBinding: Boolean(env.DB),
      })
    );

    if (!env.DB) {
      console.log(
        JSON.stringify({
          event: "poller_cron_noop_no_db",
          message: "Bind D1 as DB to enable live YouTube RSS delta ingestion.",
        })
      );
      return;
    }

    const { results } = await env.DB.prepare(
      "SELECT id, youtube_channel_id FROM livers WHERE status = 'active' ORDER BY id ASC"
    ).all<{ id: string; youtube_channel_id: string }>();

    const { slot, numBatches, batch } = selectBatchSlot(
      results,
      BATCH_SIZE,
      controller.scheduledTime || Date.now()
    );

    const channelBase = env.RSS_BASE_URL ?? "https://www.youtube.com/feeds/videos.xml?channel_id=";
    const playlistBase =
      env.RSS_PLAYLIST_BASE_URL ?? "https://www.youtube.com/feeds/videos.xml?playlist_id=";

    const tasks: Array<{ liverId: string; feed: FeedSpec }> = [];
    for (const liver of batch) {
      const feeds = buildYouTubePlaylistFeeds(liver.youtube_channel_id, playlistBase, channelBase);
      for (const feed of feeds) {
        tasks.push({ liverId: liver.id, feed });
      }
    }

    const candidates: PollerCandidateStream[] = [];
    let fetchedEntries = 0;
    let excludedMembersCount = 0;
    let failedFeeds = 0;
    let notFoundFeeds = 0;
    let timedOutFeeds = 0;
    const byFormat: Record<MediaFormat, number> = { video: 0, short: 0, stream: 0 };

    let nextIndex = 0;
    const workerCount = Math.min(CONCURRENCY, tasks.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (nextIndex < tasks.length) {
        const index = nextIndex;
        nextIndex += 1;
        const { liverId, feed } = tasks[index];
        const abortController = new AbortController();
        const timeoutId = setTimeout(() => abortController.abort(), FEED_TIMEOUT_MS);
        try {
          const res = await fetch(feed.url, {
            signal: abortController.signal,
            headers: { "User-Agent": "nijina-link-poller/0.2 (+https://nijina.link)" },
          });
          if (res.status === 404) {
            // Playlist 404 means this channel has zero public items of this format (normal).
            notFoundFeeds += 1;
            continue;
          }
          if (!res.ok) {
            failedFeeds += 1;
            continue;
          }
          const xml = await res.text();
          const entries = parseYouTubeRssXml(xml, feed.mediaFormat);
          fetchedEntries += entries.length;
          for (const entry of entries) {
            if (entry.excluded) {
              excludedMembersCount += 1;
              continue;
            }
            byFormat[entry.mediaFormat] += 1;
            candidates.push({
              videoId: entry.videoId,
              title: entry.title,
              description: entry.description,
              liverId,
              publishedAt: entry.publishedAt || startedAt,
              mediaFormat: entry.mediaFormat,
            });
          }
        } catch (err) {
          failedFeeds += 1;
          const isTimeout =
            abortController.signal.aborted ||
            (err instanceof Error && err.name === "AbortError");
          if (isTimeout) {
            timedOutFeeds += 1;
          }
          console.warn(
            JSON.stringify({
              event: "poller_feed_error",
              liverId,
              mediaFormat: feed.mediaFormat,
              timedOut: isTimeout,
              error: String(err),
            })
          );
        } finally {
          clearTimeout(timeoutId);
        }
      }
    });
    await Promise.all(workers);

    const uniqueVideoIds = Array.from(new Set(candidates.map((c) => c.videoId)));
    const existingEntries = new Map<string, PollerExistingEntry>();
    let hasMediaFormatColumn = true;

    for (let i = 0; i < uniqueVideoIds.length; i += SELECT_CHUNK_SIZE) {
      const chunk = uniqueVideoIds.slice(i, i + SELECT_CHUNK_SIZE);
      const placeholders = chunk.map(() => "?").join(", ");
      if (hasMediaFormatColumn) {
        try {
          const existingRows = await env.DB.prepare(
            `SELECT youtube_video_id, title, description, media_format FROM streams WHERE youtube_video_id IN (${placeholders})`
          )
            .bind(...chunk)
            .all<{
              youtube_video_id: string;
              title: string;
              description: string | null;
              media_format: string | null;
            }>();
          for (const row of existingRows.results ?? []) {
            const fmt: MediaFormat | undefined =
              row.media_format === "video" ||
              row.media_format === "short" ||
              row.media_format === "stream"
                ? row.media_format
                : undefined;
            existingEntries.set(row.youtube_video_id, {
              title: row.title,
              description: row.description ?? "",
              mediaFormat: fmt,
            });
          }
          continue;
        } catch (err) {
          if (!isMissingMediaFormatColumnError(err)) throw err;
          hasMediaFormatColumn = false;
        }
      }

      const fallbackRows = await env.DB.prepare(
        `SELECT youtube_video_id, title, description FROM streams WHERE youtube_video_id IN (${placeholders})`
      )
        .bind(...chunk)
        .all<{ youtube_video_id: string; title: string; description: string | null }>();
      for (const row of fallbackRows.results ?? []) {
        existingEntries.set(row.youtube_video_id, {
          title: row.title,
          description: row.description ?? "",
        });
      }
    }

    const diff = computeDiffEntries(candidates, existingEntries);

    if (diff.toWrite.length > 0) {
      const statements = hasMediaFormatColumn
        ? (() => {
            const upsertStmt = env.DB.prepare(
              `INSERT INTO streams (
                id, youtube_video_id, title, description, host_liver_id,
                participant_ids_json, published_at, status, stream_type, media_format,
                is_members_only, added_via, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'archive', 'live', ?, 0, 'auto_sync', ?)
              ON CONFLICT(youtube_video_id) DO UPDATE SET
                title = excluded.title,
                description = CASE WHEN length(excluded.description) > 0 AND length(streams.description) <= 600 THEN excluded.description ELSE streams.description END,
                media_format = excluded.media_format,
                updated_at = excluded.updated_at`
            );
            return diff.toWrite.map((entry) =>
              upsertStmt.bind(
                `yt-${entry.videoId}`,
                entry.videoId,
                entry.title,
                entry.description ?? "",
                entry.liverId,
                JSON.stringify([entry.liverId]),
                entry.publishedAt,
                entry.mediaFormat,
                startedAt
              )
            );
          })()
        : (() => {
            const upsertStmt = env.DB.prepare(
              `INSERT INTO streams (
                id, youtube_video_id, title, description, host_liver_id,
                participant_ids_json, published_at, status, stream_type,
                is_members_only, added_via, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'archive', 'live', 0, 'auto_sync', ?)
              ON CONFLICT(youtube_video_id) DO UPDATE SET
                title = excluded.title,
                description = CASE WHEN length(excluded.description) > 0 AND length(streams.description) <= 600 THEN excluded.description ELSE streams.description END,
                updated_at = excluded.updated_at`
            );
            return diff.toWrite.map((entry) =>
              upsertStmt.bind(
                `yt-${entry.videoId}`,
                entry.videoId,
                entry.title,
                entry.description ?? "",
                entry.liverId,
                JSON.stringify([entry.liverId]),
                entry.publishedAt,
                startedAt
              )
            );
          })();

      for (let i = 0; i < statements.length; i += BATCH_WRITE_CHUNK_SIZE) {
        await env.DB.batch(statements.slice(i, i + BATCH_WRITE_CHUNK_SIZE));
      }
    }

    const clipStats = await pollUnofficialClips(
      env.DB,
      controller.scheduledTime || Date.now(),
      startedAt,
      playlistBase,
      channelBase
    ).catch((err) => {
      console.warn(JSON.stringify({ event: "poller_clip_phase_error", error: String(err) }));
      return { skippedReason: "phase_error" };
    });

    console.log(
      JSON.stringify({
        event: "poller_cron_completed",
        totalActiveLivers: results.length,
        batchSlot: slot,
        numBatches,
        checkedChannels: batch.length,
        checkedFeeds: tasks.length,
        notFoundFeeds,
        failedFeeds,
        timedOutFeeds,
        hasMediaFormatColumn,
        byFormat,
        fetchedEntries,
        excludedMembersCount,
        unchangedSkipped: diff.unchangedSkipped,
        insertedNew: diff.insertedNew,
        updatedTitle: diff.updatedTitle,
        updatedDescription: diff.updatedDescription,
        writtenRows: diff.toWrite.length,
        clips: clipStats,
      })
    );
  },

  async fetch() {
    return new Response(JSON.stringify({ status: "ok", service: "nijina-link-poller" }), {
      headers: { "content-type": "application/json" },
    });
  },
};
