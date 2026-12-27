import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { StreamSchema, type Stream } from "@nijina/schema";
import { extractCollaborators, isMembersOnlyText } from "@nijina/graph-engine";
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
  game_tag: string | null;
  event_id: string | null;
  added_via: string | null;
}

function inferStreamType(title: string, fallback: string, participantCount: number): Stream["streamType"] {
  if (/歌枠|歌ってみた|mv|cover|music|弾き語り|karaoke|sing/i.test(title)) return "music";
  if (/誕生日|birthday|周年|anniversary|記念|3d/i.test(title)) return "anniversary";
  if (/大会|甲子園|gta|杯|fest|祭り/i.test(title)) return "event";
  if (participantCount >= 2) return "collab";
  if (fallback === "music" || fallback === "anniversary" || fallback === "event" || fallback === "collab") {
    return fallback;
  }
  return "live";
}

function inferGameTag(title: string, existing: string | null): string | undefined {
  if (existing && existing.trim().length > 0) return existing.trim();
  const rules: Array<[RegExp, string]> = [
    [/minecraft|マイクラ/i, "Minecraft"],
    [/apex/i, "APEX Legends"],
    [/valorant|ヴァロ/i, "VALORANT"],
    [/gta/i, "GTA V"],
    [/マリカ|mario kart/i, "Mario Kart"],
    [/スト6|street fighter/i, "Street Fighter 6"],
    [/雀魂|麻雀/i, "雀魂"],
    [/パワプロ/i, "パワプロ"],
  ];
  for (const [re, tag] of rules) {
    if (re.test(title)) return tag;
  }
  return undefined;
}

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
  try {
    const sql =
      "SELECT id, youtube_video_id, title, description, host_liver_id, published_at, status, stream_type, game_tag, event_id, added_via FROM streams WHERE is_members_only = 0 ORDER BY published_at DESC LIMIT 1550";
    const stdout = execSync(
      `npx wrangler d1 execute nijina-db --remote --command "${sql}" --json`,
      {
        cwd: webDir,
        encoding: "utf8",
        maxBuffer: 20 * 1024 * 1024,
        env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
    const parsed = JSON.parse(stdout) as Array<{ results?: D1StreamRow[] }>;
    rows = parsed?.[0]?.results ?? [];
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
            !isMembersOnlyText(`${parsed.data.title} ${parsed.data.description}`)
          ) {
            mergedMap.set(parsed.data.youtubeVideoId, parsed.data);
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
    const gameTag = inferGameTag(cleanTitle, row.game_tag);
    const validEventId = row.event_id && eventIds.has(row.event_id) ? row.event_id : undefined;
    const status: Stream["status"] =
      row.status === "live" || row.status === "upcoming" || row.status === "unavailable"
        ? row.status
        : "archive";
    const addedVia: Stream["addedVia"] =
      row.added_via === "community_loop_c" || row.added_via === "master"
        ? row.added_via
        : "auto_sync";

    const candidate = {
      id: `rss-${row.youtube_video_id}`,
      youtubeVideoId: row.youtube_video_id,
      title: cleanTitle,
      description: cleanDesc,
      hostLiverId: row.host_liver_id,
      participantIds: extraction.participantIds,
      publishedAt: publishedIso,
      status,
      streamType: inferStreamType(cleanTitle, row.stream_type, extraction.participantIds.length),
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

  const collected = Array.from(mergedMap.values())
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 1600);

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
