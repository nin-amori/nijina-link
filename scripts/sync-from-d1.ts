import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { StreamSchema, type MediaFormat, type Stream } from "@nijina/schema";
import {
  extractCollaborators,
  inferGameTag,
  inferStreamType,
  isMembersOnlyStream,
  mergeStreamsBalanced,
  resolveMergedMediaFormat,
} from "@nijina/graph-engine";
import { loadMasterDataset } from "@nijina/graph-engine/loader";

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
