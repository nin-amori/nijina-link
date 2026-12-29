import type { MediaFormat } from "@nijina/schema";
import {
  buildYouTubePlaylistFeeds,
  computeDiffEntries,
  decodeXmlEntities,
  parseYouTubeRssXml,
  selectBatchSlot,
  type FeedSpec,
  type ParsedRssEntry,
  type PollerCandidateStream,
  type PollerDiffResult,
  type PollerExistingEntry,
} from "./rss";

export {
  buildYouTubePlaylistFeeds,
  computeDiffEntries,
  decodeXmlEntities,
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

// 15 active livers × 3 feeds (UULF video / UUSH short / UULV stream) = max 45 subrequests
// safely under Cloudflare Workers Free 50-subrequest limit per invocation.
const BATCH_SIZE = 15;
const CONCURRENCY = 4;
const FEED_TIMEOUT_MS = 6000;
const SELECT_CHUNK_SIZE = 80;
const BATCH_WRITE_CHUNK_SIZE = 50;

function isMissingMediaFormatColumnError(err: unknown): boolean {
  return /no such column:\s*media_format/i.test(String(err));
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
            `SELECT youtube_video_id, title, media_format FROM streams WHERE youtube_video_id IN (${placeholders})`
          )
            .bind(...chunk)
            .all<{ youtube_video_id: string; title: string; media_format: string | null }>();
          for (const row of existingRows.results ?? []) {
            const fmt: MediaFormat | undefined =
              row.media_format === "video" ||
              row.media_format === "short" ||
              row.media_format === "stream"
                ? row.media_format
                : undefined;
            existingEntries.set(row.youtube_video_id, {
              title: row.title,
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
        `SELECT youtube_video_id, title FROM streams WHERE youtube_video_id IN (${placeholders})`
      )
        .bind(...chunk)
        .all<{ youtube_video_id: string; title: string }>();
      for (const row of fallbackRows.results ?? []) {
        existingEntries.set(row.youtube_video_id, { title: row.title });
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
                description = CASE WHEN length(excluded.description) > 0 THEN excluded.description ELSE streams.description END,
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
                description = CASE WHEN length(excluded.description) > 0 THEN excluded.description ELSE streams.description END,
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
        writtenRows: diff.toWrite.length,
      })
    );
  },

  async fetch() {
    return new Response(JSON.stringify({ status: "ok", service: "nijina-link-poller" }), {
      headers: { "content-type": "application/json" },
    });
  },
};
