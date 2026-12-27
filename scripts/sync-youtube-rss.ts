import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { StreamSchema, type Liver, type Stream } from "@nijina/schema";
import { extractCollaborators, isMembersOnlyText } from "@nijina/graph-engine";
import { loadMasterDataset } from "@nijina/graph-engine/loader";

interface RssEntry {
  videoId: string;
  title: string;
  description: string;
  publishedAt: string;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseRssFeed(xml: string): RssEntry[] {
  const entries: RssEntry[] = [];
  const matches = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g);
  for (const match of matches) {
    const block = match[1];
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "";
    const rawDesc =
      block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1]?.trim() ?? "";
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() ?? "";
    if (!videoId || !rawTitle) continue;
    entries.push({
      videoId,
      title: decodeXmlEntities(rawTitle).replace(/\s+/g, " ").trim(),
      description: decodeXmlEntities(rawDesc).slice(0, 600),
      publishedAt,
    });
  }
  return entries.slice(0, 5);
}

function inferStreamType(title: string, participantCount: number): Stream["streamType"] {
  if (/歌枠|歌ってみた|mv|cover|music|弾き語り|karaoke|sing/i.test(title)) return "music";
  if (/誕生日|birthday|周年|anniversary|記念|3d/i.test(title)) return "anniversary";
  if (/大会|甲子園|gta|杯|fest|祭り/i.test(title)) return "event";
  if (participantCount >= 2) return "collab";
  return "live";
}

function inferGameTag(title: string): string | undefined {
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

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchChannelFeed(liver: Liver): Promise<{ liverId: string; entries: RssEntry[]; error?: string }> {
  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
    liver.youtubeChannelId
  )}`;
  const backoffs = [0, 800, 1800];
  let lastError = "unknown";

  for (let attempt = 0; attempt < backoffs.length; attempt++) {
    if (backoffs[attempt] > 0) await sleep(backoffs[attempt]);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "nijina-link-bot/0.2 (+https://nijina.link)" },
      });
      if (res.ok) {
        const xml = await res.text();
        await sleep(250);
        return { liverId: liver.id, entries: parseRssFeed(xml) };
      }
      lastError = `HTTP ${res.status}`;
      if (res.status !== 503 && res.status !== 429) {
        break;
      }
    } catch (err) {
      lastError = (err as Error).message;
    } finally {
      clearTimeout(timeout);
    }
  }
  return { liverId: liver.id, entries: [], error: lastError };
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  async function next() {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results;
}

async function main() {
  const rootDir = resolve(import.meta.dirname, "..");
  const dataDir = resolve(rootDir, "data");
  const outPath = resolve(dataDir, "streams", "rss-streams.yaml");

  const dataset = loadMasterDataset(dataDir);
  const activeLivers = dataset.livers.filter((l) => l.status === "active");
  const existingNonRssVideoIds = new Set(
    dataset.streams
      .filter((s) => !s.id.startsWith("rss-"))
      .map((s) => s.youtubeVideoId)
  );

  // Load previously synced RSS streams for cumulative delta merge (keeps data safe across 503s)
  const mergedMap = new Map<string, Stream>();
  if (existsSync(outPath)) {
    try {
      const prevRaw = parseYaml(readFileSync(outPath, "utf8"));
      if (Array.isArray(prevRaw)) {
        for (const item of prevRaw) {
          const parsed = StreamSchema.safeParse(item);
          if (
            parsed.success &&
            !existingNonRssVideoIds.has(parsed.data.youtubeVideoId) &&
            !isMembersOnlyText(`${parsed.data.title} ${parsed.data.description}`)
          ) {
            mergedMap.set(parsed.data.youtubeVideoId, parsed.data);
          }
        }
      }
    } catch {
      console.warn("Could not parse previous rss-streams.yaml; starting fresh merge map.");
    }
  }
  const previousRssStreams = mergedMap.size;

  const feedResults = await runWithConcurrency(activeLivers, 2, fetchChannelFeed);
  const failed: Array<{ liverId: string; channelId: string; error: string }> = [];
  let newlyFetchedStreams = 0;
  let excludedMembersCount = 0;

  for (let i = 0; i < activeLivers.length; i++) {
    const liver = activeLivers[i];
    const result = feedResults[i];
    if (result.error) {
      failed.push({ liverId: liver.id, channelId: liver.youtubeChannelId, error: result.error });
      continue;
    }

    for (const entry of result.entries) {
      if (existingNonRssVideoIds.has(entry.videoId)) continue;
      const extraction = extractCollaborators(
        {
          title: entry.title,
          description: entry.description,
          hostLiverId: liver.id,
          isMembersOnly: false,
        },
        dataset.livers
      );
      if (extraction.excluded) {
        excludedMembersCount += 1;
        mergedMap.delete(entry.videoId);
        continue;
      }

      const publishedIso = entry.publishedAt
        ? new Date(entry.publishedAt).toISOString()
        : new Date().toISOString();
      const gameTag = inferGameTag(`${entry.title} ${entry.description}`);

      const candidate = {
        id: `rss-${entry.videoId}`,
        youtubeVideoId: entry.videoId,
        title: entry.title,
        description: entry.description.replace(/\s+/g, " ").trim(),
        hostLiverId: liver.id,
        participantIds: extraction.participantIds,
        publishedAt: publishedIso,
        status: "archive" as const,
        streamType: inferStreamType(entry.title, extraction.participantIds.length),
        ...(gameTag ? { gameTag } : {}),
        isMembersOnly: false as const,
        addedVia: "auto_sync" as const,
      };

      const parsed = StreamSchema.safeParse(candidate);
      if (parsed.success) {
        if (!mergedMap.has(entry.videoId)) newlyFetchedStreams += 1;
        mergedMap.set(entry.videoId, parsed.data);
      }
    }
  }

  const collected = Array.from(mergedMap.values())
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 2400);

  mkdirSync(dirname(outPath), { recursive: true });
  if (collected.length > 0) {
    const header =
      "# Auto-generated by scripts/sync-youtube-rss.ts (cumulative public non-members-only merge)\n";
    writeFileSync(outPath, `${header}${stringifyYaml(collected)}`, "utf8");
  }

  console.log(
    JSON.stringify(
      {
        status: "ok",
        checkedActiveLivers: activeLivers.length,
        succeededChannels: activeLivers.length - failed.length,
        failedChannels: failed.length,
        previousRssStreams,
        newlyFetchedStreams,
        mergedRssStreams: collected.length,
        collabStreams: collected.filter((s) => s.participantIds.length >= 2).length,
        excludedMembersOnly: excludedMembersCount,
        failures: failed,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("RSS sync failed:", err);
  process.exit(1);
});
