import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import {
  ClipChannelSchema,
  StreamSchema,
  UnofficialClipSchema,
  type ClipChannel,
  type MediaFormat,
  type Stream,
  type UnofficialClip,
} from "@nijina/schema";
import {
  buildOfficialChannelRegistry,
  extractCollaborators,
  inferGameTag,
  inferStreamType,
  isMembersOnlyStream,
  mergeClipsBalanced,
  mergeStreamsBalanced,
  refreshAutoSyncedClipMetadata,
  resolveMergedMediaFormat,
} from "@nijina/graph-engine";
import {
  loadClipChannels,
  loadMasterDataset,
  loadOfficialChannels,
  loadUnofficialClips,
} from "@nijina/graph-engine/loader";

interface D1StreamRow {
  id: string;
  youtube_video_id: string;
  title: string;
  description: string | null;
  host_liver_id: string;
  published_at: string;
  status: string;
  stream_type: string;
  media_format?: string | null;
  game_tag: string | null;
  event_id: string | null;
  added_via: string | null;
}

interface D1ClipRow {
  id: string;
  youtube_video_id: string;
  title: string;
  description: string | null;
  media_format: string;
  clip_channel_id: string;
  clip_channel_name: string;
  source_video_id: string;
  source_video_url: string;
  source_channel_id: string;
  source_channel_kind: string;
  source_liver_id: string | null;
  source_official_channel_id: string | null;
  source_stream_id: string | null;
  participant_ids_json: string | null;
  published_at: string;
  game_tag: string | null;
  added_via: string | null;
}

interface D1ClipChannelRow {
  channel_id: string;
  channel_name: string;
  verified_clip_count: number;
  last_verified_at: string | null;
  status: string;
}

const MAX_RSS_STREAMS = 6000;
const MIN_PER_LIVER_PER_FORMAT = 8;
const D1_PAGE_SIZE = 1500;

async function main() {
  const rootDir = resolve(import.meta.dirname, "..");
  const dataDir = resolve(rootDir, "data");
  const webDir = resolve(rootDir, "apps/web");
  const outPath = resolve(dataDir, "streams", "rss-streams.yaml");

  const dataset = loadMasterDataset(dataDir);
  const liverIds = new Set(dataset.livers.map((l) => l.id));
  const eventIds = new Set(dataset.events.map((e) => e.id));
  const nonRssVideoIds = new Set(
    dataset.streams
      .filter((s) => !s.id.startsWith("rss-"))
      .map((s) => s.youtubeVideoId)
  );

  let rows: D1StreamRow[] = [];
  let hasMediaFormatColumn = true;
  try {
    for (let offset = 0; offset < MAX_RSS_STREAMS; offset += D1_PAGE_SIZE) {
      const limit = Math.min(D1_PAGE_SIZE, MAX_RSS_STREAMS - offset);
      const selectCols = hasMediaFormatColumn
        ? "id, youtube_video_id, title, description, host_liver_id, published_at, status, stream_type, media_format, game_tag, event_id, added_via"
        : "id, youtube_video_id, title, description, host_liver_id, published_at, status, stream_type, game_tag, event_id, added_via";
      const sql = `SELECT ${selectCols} FROM streams WHERE is_members_only = 0 ORDER BY published_at DESC, id ASC LIMIT ${limit} OFFSET ${offset}`;
      let stdout: string;
      try {
        stdout = execFileSync(
          "npx",
          ["wrangler", "d1", "execute", "nijina-db", "--remote", "--command", sql, "--json"],
          {
            cwd: webDir,
            encoding: "utf8",
            maxBuffer: 20 * 1024 * 1024,
            env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
            stdio: ["ignore", "pipe", "pipe"],
          }
        );
      } catch (colErr) {
        if (hasMediaFormatColumn && /no such column:\s*media_format/i.test(String(colErr))) {
          hasMediaFormatColumn = false;
          const fallbackSql = `SELECT id, youtube_video_id, title, description, host_liver_id, published_at, status, stream_type, game_tag, event_id, added_via FROM streams WHERE is_members_only = 0 ORDER BY published_at DESC, id ASC LIMIT ${limit} OFFSET ${offset}`;
          stdout = execFileSync(
            "npx",
            ["wrangler", "d1", "execute", "nijina-db", "--remote", "--command", fallbackSql, "--json"],
            {
              cwd: webDir,
              encoding: "utf8",
              maxBuffer: 20 * 1024 * 1024,
              env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
              stdio: ["ignore", "pipe", "pipe"],
            }
          );
        } else {
          throw colErr;
        }
      }
      const parsed = JSON.parse(stdout) as Array<{ results?: D1StreamRow[] }>;
      const pageRows = parsed?.[0]?.results ?? [];
      rows.push(...pageRows);
      if (pageRows.length < limit) break;
    }
  } catch (err) {
    console.warn(
      JSON.stringify({
        status: "skipped",
        reason: "Could not query remote D1 (missing auth or network)",
        error: String(err).slice(0, 200),
      })
    );
    return;
  }

  // Start with existing rss-streams.yaml for cumulative merge
  const mergedMap = new Map<string, Stream>();
  if (existsSync(outPath)) {
    try {
      const prevRaw = parseYaml(readFileSync(outPath, "utf8"));
      if (Array.isArray(prevRaw)) {
        for (const item of prevRaw) {
          const parsed = StreamSchema.safeParse(item);
          if (
            parsed.success &&
            !nonRssVideoIds.has(parsed.data.youtubeVideoId) &&
            !isMembersOnlyStream(parsed.data)
          ) {
            let participantIds = parsed.data.participantIds;
            if (parsed.data.addedVia === "auto_sync") {
              const reExtracted = extractCollaborators(
                {
                  title: parsed.data.title,
                  description: parsed.data.description,
                  hostLiverId: parsed.data.hostLiverId,
                  isMembersOnly: parsed.data.isMembersOnly,
                },
                dataset.livers
              );
              if (reExtracted.excluded) continue;
              participantIds = reExtracted.participantIds;
            }
            const streamType = inferStreamType(
              parsed.data.title,
              participantIds.length,
              parsed.data.addedVia === "auto_sync" ? undefined : parsed.data.streamType
            );
            const gameTag = inferGameTag(
              parsed.data.title,
              parsed.data.addedVia === "auto_sync" ? undefined : parsed.data.gameTag,
              streamType,
              {
                publishedAt: parsed.data.publishedAt,
                hostLiverId: parsed.data.hostLiverId,
                description: parsed.data.description,
              }
            );
            const mediaFormat = resolveMergedMediaFormat({
              primary: parsed.data.mediaFormat,
              title: parsed.data.title,
              streamType,
            });
            const { gameTag: _prevGameTag, ...restParsed } = parsed.data;
            const stream: Stream = {
              ...restParsed,
              participantIds,
              streamType,
              mediaFormat,
              ...(gameTag ? { gameTag } : {}),
            };
            mergedMap.set(stream.youtubeVideoId, stream);
          }
        }
      }
    } catch {
      console.warn("Could not parse previous rss-streams.yaml; starting fresh.");
    }
  }

  const previousCount = mergedMap.size;
  let newlyMergedFromD1 = 0;
  let excludedMembersOnly = 0;

  for (const row of rows) {
    if (!row.youtube_video_id || nonRssVideoIds.has(row.youtube_video_id)) continue;
    if (!liverIds.has(row.host_liver_id)) continue;

    const cleanTitle = (row.title ?? "").replace(/\s+/g, " ").trim();
    const cleanDesc = (row.description ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
    if (!cleanTitle) continue;

    const extraction = extractCollaborators(
      {
        title: cleanTitle,
        description: cleanDesc,
        hostLiverId: row.host_liver_id,
        isMembersOnly: false,
      },
      dataset.livers
    );
    if (extraction.excluded) {
      excludedMembersOnly += 1;
      mergedMap.delete(row.youtube_video_id);
      continue;
    }

    const publishedIso = row.published_at
      ? new Date(row.published_at).toISOString()
      : new Date().toISOString();
    const validEventId = row.event_id && eventIds.has(row.event_id) ? row.event_id : undefined;
    const status: Stream["status"] =
      row.status === "live" || row.status === "upcoming" || row.status === "unavailable"
        ? row.status
        : "archive";
    const addedVia: Stream["addedVia"] =
      row.added_via === "community_loop_c" || row.added_via === "master"
        ? row.added_via
        : "auto_sync";
    const streamType = inferStreamType(
      cleanTitle,
      extraction.participantIds.length,
      addedVia === "auto_sync" ? undefined : row.stream_type
    );
    const gameTag = inferGameTag(
      cleanTitle,
      addedVia === "auto_sync" ? undefined : row.game_tag,
      streamType,
      {
        publishedAt: publishedIso,
        hostLiverId: row.host_liver_id,
        description: cleanDesc,
      }
    );

    const d1Format: MediaFormat | undefined =
      row.media_format === "video" ||
      row.media_format === "short" ||
      row.media_format === "stream"
        ? row.media_format
        : undefined;
    const prevEntry = mergedMap.get(row.youtube_video_id);
    const resolvedFormat = resolveMergedMediaFormat({
      primary: d1Format,
      secondary: prevEntry?.mediaFormat,
      title: cleanTitle,
      streamType: row.stream_type,
    });

    const candidate = {
      id: `rss-${row.youtube_video_id}`,
      youtubeVideoId: row.youtube_video_id,
      title: cleanTitle,
      description: cleanDesc,
      hostLiverId: row.host_liver_id,
      participantIds: extraction.participantIds,
      publishedAt: publishedIso,
      status,
      streamType,
      mediaFormat: resolvedFormat,
      ...(gameTag ? { gameTag } : {}),
      ...(validEventId ? { eventId: validEventId } : {}),
      isMembersOnly: false as const,
      addedVia,
    };

    const parsed = StreamSchema.safeParse(candidate);
    if (parsed.success) {
      if (!mergedMap.has(row.youtube_video_id)) newlyMergedFromD1 += 1;
      mergedMap.set(row.youtube_video_id, parsed.data);
    }
  }

  const collected = mergeStreamsBalanced(
    Array.from(mergedMap.values()),
    MAX_RSS_STREAMS,
    MIN_PER_LIVER_PER_FORMAT
  );

  mkdirSync(dirname(outPath), { recursive: true });
  if (collected.length > 0) {
    const header =
      "# Auto-generated by sync-from-d1.ts / sync-youtube-rss.ts (cumulative public non-members-only merge)\n";
    writeFileSync(outPath, `${header}${stringifyYaml(collected)}`, "utf8");
  }

  // Also merge unofficial clips & clip channels from D1 if migrated
  let mergedClipsCount = 0;
  let clipsSyncSkipped = false;
  try {
    const officialChannels = loadOfficialChannels(dataDir);
    const officialRegistry = buildOfficialChannelRegistry(dataset.livers, officialChannels);
    const officialIds = new Set(officialChannels.map((c) => c.id));
    const existingClips = loadUnofficialClips(dataDir, dataset.livers, officialChannels);
    const existingClipChannels = loadClipChannels(dataDir);

    const clipRows: D1ClipRow[] = [];
    for (let offset = 0; offset < 2000; offset += D1_PAGE_SIZE) {
      const limit = Math.min(D1_PAGE_SIZE, 2000 - offset);
      const sql = `SELECT id, youtube_video_id, title, description, media_format, clip_channel_id, clip_channel_name, source_video_id, source_video_url, source_channel_id, source_channel_kind, source_liver_id, source_official_channel_id, source_stream_id, participant_ids_json, published_at, game_tag, added_via FROM clips WHERE is_members_only = 0 ORDER BY published_at DESC, id ASC LIMIT ${limit} OFFSET ${offset}`;
      const stdout = execFileSync(
        "npx",
        ["wrangler", "d1", "execute", "nijina-db", "--remote", "--command", sql, "--json"],
        {
          cwd: webDir,
          encoding: "utf8",
          maxBuffer: 20 * 1024 * 1024,
          env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
          stdio: ["ignore", "pipe", "pipe"],
        }
      );
      const parsed = JSON.parse(stdout) as Array<{ results?: D1ClipRow[] }>;
      const pageRows = parsed?.[0]?.results ?? [];
      clipRows.push(...pageRows);
      if (pageRows.length < limit) break;
    }

    const fromD1Clips: UnofficialClip[] = [];
    for (const row of clipRows) {
      if (officialRegistry.has(row.clip_channel_id)) continue;
      if (!officialRegistry.has(row.source_channel_id)) continue;
      if (row.source_liver_id && !liverIds.has(row.source_liver_id)) continue;
      if (row.source_official_channel_id && !officialIds.has(row.source_official_channel_id)) {
        continue;
      }
      if (isMembersOnlyStream({ title: row.title, description: row.description ?? "" })) continue;

      let participantIds: string[] = [];
      if (row.participant_ids_json) {
        try {
          const raw = JSON.parse(row.participant_ids_json);
          if (Array.isArray(raw)) {
            participantIds = raw.filter(
              (x): x is string => typeof x === "string" && liverIds.has(x)
            );
          }
        } catch {
          participantIds = [];
        }
      }
      const parsed = UnofficialClipSchema.safeParse({
        id: row.id || `clip-${row.youtube_video_id}`,
        youtubeVideoId: row.youtube_video_id,
        title: (row.title ?? "").replace(/\s+/g, " ").trim(),
        description: (row.description ?? "").replace(/\s+/g, " ").trim().slice(0, 600),
        mediaFormat: row.media_format === "short" ? "short" : "video",
        clipChannelId: row.clip_channel_id,
        clipChannelName: row.clip_channel_name || "Unknown Clipper",
        sourceVideoId: row.source_video_id,
        sourceVideoUrl: row.source_video_url,
        sourceChannelId: row.source_channel_id,
        sourceChannelKind:
          row.source_channel_kind === "official_channel" ? "official_channel" : "liver",
        ...(row.source_liver_id ? { sourceLiverId: row.source_liver_id } : {}),
        ...(row.source_official_channel_id
          ? { sourceOfficialChannelId: row.source_official_channel_id }
          : {}),
        ...(row.source_stream_id ? { sourceStreamId: row.source_stream_id } : {}),
        participantIds,
        publishedAt: new Date(row.published_at).toISOString(),
        ...(row.game_tag ? { gameTag: row.game_tag } : {}),
        isMembersOnly: false,
        addedVia:
          row.added_via === "poller" || row.added_via === "community_loop_c"
            ? row.added_via
            : "auto_sync",
      });
      if (parsed.success) {
        fromD1Clips.push(refreshAutoSyncedClipMetadata(parsed.data, dataset.livers));
      }
    }

    const refreshedExistingClips = existingClips
      .filter((clip) => !isMembersOnlyStream({ title: clip.title, description: clip.description }))
      .map((clip) => refreshAutoSyncedClipMetadata(clip, dataset.livers));

    const mergedClips = mergeClipsBalanced(
      [...refreshedExistingClips, ...fromD1Clips],
      2000,
      80
    );
    mergedClipsCount = mergedClips.length;

    const chStdout = execFileSync(
      "npx",
      [
        "wrangler",
        "d1",
        "execute",
        "nijina-db",
        "--remote",
        "--command",
        "SELECT channel_id, channel_name, verified_clip_count, last_verified_at, status FROM clip_channels ORDER BY verified_clip_count DESC LIMIT 500",
        "--json",
      ],
      {
        cwd: webDir,
        encoding: "utf8",
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
    const chParsed = JSON.parse(chStdout) as Array<{ results?: D1ClipChannelRow[] }>;
    const chMap = new Map<string, ClipChannel>();
    for (const ch of existingClipChannels) {
      if (!officialRegistry.has(ch.channelId)) chMap.set(ch.channelId, ch);
    }
    for (const row of chParsed?.[0]?.results ?? []) {
      if (officialRegistry.has(row.channel_id)) continue;
      const parsedCh = ClipChannelSchema.safeParse({
        channelId: row.channel_id,
        channelName: row.channel_name,
        verifiedClipCount: Math.max(
          chMap.get(row.channel_id)?.verifiedClipCount ?? 0,
          Number(row.verified_clip_count ?? 0)
        ),
        ...(row.last_verified_at
          ? { lastVerifiedAt: new Date(row.last_verified_at).toISOString() }
          : {}),
        status: row.status === "paused" ? "paused" : "active",
      });
      if (parsedCh.success) chMap.set(parsedCh.data.channelId, parsedCh.data);
    }

    const clipsOutPath = resolve(dataDir, "clips", "unofficial-clips.yaml");
    const channelsOutPath = resolve(dataDir, "clips", "clip-channels.yaml");
    mkdirSync(dirname(clipsOutPath), { recursive: true });
    if (mergedClips.length > 0 || !existsSync(clipsOutPath)) {
      writeFileSync(
        clipsOutPath,
        `# Auto-generated by sync-from-d1.ts / sync-unofficial-clips.ts\n${stringifyYaml(mergedClips)}`,
        "utf8"
      );
    }
    const mergedChList = Array.from(chMap.values()).sort(
      (a, b) => b.verifiedClipCount - a.verifiedClipCount || a.channelId.localeCompare(b.channelId)
    );
    if (mergedChList.length > 0 || !existsSync(channelsOutPath)) {
      writeFileSync(
        channelsOutPath,
        `# Auto-generated by sync-from-d1.ts / sync-unofficial-clips.ts\n${stringifyYaml(mergedChList)}`,
        "utf8"
      );
    }
  } catch {
    clipsSyncSkipped = true;
  }

  console.log(
    JSON.stringify(
      {
        status: "ok",
        d1RowsRead: rows.length,
        previousRssStreams: previousCount,
        newlyMergedFromD1,
        mergedRssStreams: collected.length,
        collabStreams: collected.filter((s) => s.participantIds.length >= 2).length,
        excludedMembersOnly,
        mergedClips: mergedClipsCount,
        clipsSyncSkipped,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("D1 sync failed:", err);
  process.exit(1);
});
