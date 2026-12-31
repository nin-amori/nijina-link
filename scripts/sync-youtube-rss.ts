import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { StreamSchema, type Liver, type MediaFormat, type Stream } from "@nijina/schema";
import {
  extractCollaborators,
  inferGameTag,
  inferStreamType,
  isMembersOnlyStream,
  MEDIA_FORMAT_PRIORITY,
  mergeStreamsBalanced,
  resolveMergedMediaFormat,
} from "@nijina/graph-engine";
import { loadMasterDataset } from "@nijina/graph-engine/loader";

interface RssEntry {
  videoId: string;
  title: string;
  description: string;
  publishedAt: string;
  mediaFormat: MediaFormat;
}

interface FeedSpec {
  mediaFormat: MediaFormat;
  url: string;
}

const MAX_RSS_STREAMS = 6000;
const MIN_PER_LIVER_PER_FORMAT = 8;
const MAX_ENTRIES_PER_FEED = 8;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function buildPlaylistFeeds(channelId: string): FeedSpec[] {
  if (channelId.startsWith("UC") && channelId.length > 2) {
    const rest = channelId.slice(2);
    return [
      {
        mediaFormat: "video",
        url: `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(`UULF${rest}`)}`,
      },
      {
        mediaFormat: "short",
        url: `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(`UUSH${rest}`)}`,
      },
      {
        mediaFormat: "stream",
        url: `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(`UULV${rest}`)}`,
      },
    ];
  }
  return [
    {
      mediaFormat: "stream",
      url: `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    },
  ];
}

function parseRssFeed(xml: string, defaultMediaFormat: MediaFormat): RssEntry[] {
  const entries: RssEntry[] = [];
  const matches = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g);
  for (const match of matches) {
    const block = match[1];
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "";
    const rawDesc =
      block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1]?.trim() ?? "";
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() ?? "";
    const linkHref =
      block.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)?.[1]?.trim() ??
      block.match(/<link[^>]*href="([^"]+)"/)?.[1]?.trim() ??
      "";
    if (!videoId || !rawTitle) continue;
    const mediaFormat: MediaFormat = /\/shorts\//i.test(linkHref)
      ? "short"
      : defaultMediaFormat;
    entries.push({
      videoId,
      title: decodeXmlEntities(rawTitle).replace(/\s+/g, " ").trim(),
      description: decodeXmlEntities(rawDesc).replace(/\s+/g, " ").trim().slice(0, 600),
      publishedAt,
      mediaFormat,
    });
  }
  return entries.slice(0, MAX_ENTRIES_PER_FEED);
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchSingleFeed(
  feed: FeedSpec
): Promise<{ entries: RssEntry[]; notFound?: boolean; error?: string }> {
  const backoffs = [0, 700, 1600];
  let lastError = "unknown";

  for (let attempt = 0; attempt < backoffs.length; attempt++) {
    if (backoffs[attempt] > 0) await sleep(backoffs[attempt]);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(feed.url, {
        signal: controller.signal,
        headers: { "User-Agent": "nijina-link-bot/0.3 (+https://nijina.link)" },
      });
      if (res.status === 404) {
        return { entries: [], notFound: true };
      }
      if (res.ok) {
        const xml = await res.text();
        await sleep(120);
        return { entries: parseRssFeed(xml, feed.mediaFormat) };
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
  return { entries: [], error: lastError };
}

async function fetchChannelFeeds(
  liver: Liver
): Promise<{
  liverId: string;
  entries: RssEntry[];
  errors: string[];
  notFoundCount: number;
}> {
  const feeds = buildPlaylistFeeds(liver.youtubeChannelId);
  const collected: RssEntry[] = [];
  const errors: string[] = [];
  let notFoundCount = 0;

  for (const feed of feeds) {
    const result = await fetchSingleFeed(feed);
    if (result.notFound) {
      notFoundCount += 1;
      continue;
    }
    if (result.error) {
      errors.push(`${feed.mediaFormat}:${result.error}`);
      continue;
    }
    collected.push(...result.entries);
  }

  return { liverId: liver.id, entries: collected, errors, notFoundCount };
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
      console.warn("Could not parse previous rss-streams.yaml; starting fresh merge map.");
    }
  }
  const previousRssStreams = mergedMap.size;

  const feedResults = await runWithConcurrency(activeLivers, 4, fetchChannelFeeds);
  const failed: Array<{ liverId: string; channelId: string; errors: string[] }> = [];
  let newlyFetchedStreams = 0;
  let excludedMembersCount = 0;
  let notFoundFeedsTotal = 0;

  for (let i = 0; i < activeLivers.length; i++) {
    const liver = activeLivers[i];
    const result = feedResults[i];
    notFoundFeedsTotal += result.notFoundCount;
    if (result.errors.length === 3) {
      failed.push({
        liverId: liver.id,
        channelId: liver.youtubeChannelId,
        errors: result.errors,
      });
      continue;
    } else if (result.errors.length > 0) {
      failed.push({
        liverId: liver.id,
        channelId: liver.youtubeChannelId,
        errors: result.errors,
      });
    }

    // Deduplicate entries from the same channel favoring short > video > stream
    const bestByVideoId = new Map<string, RssEntry>();
    for (const entry of result.entries) {
      const prev = bestByVideoId.get(entry.videoId);
      if (!prev || MEDIA_FORMAT_PRIORITY[entry.mediaFormat] > MEDIA_FORMAT_PRIORITY[prev.mediaFormat]) {
        bestByVideoId.set(entry.videoId, entry);
      }
    }

    for (const entry of bestByVideoId.values()) {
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
      const streamType = inferStreamType(entry.title, extraction.participantIds.length);
      const cleanDesc = entry.description.replace(/\s+/g, " ").trim();
      const gameTag = inferGameTag(entry.title, undefined, streamType, {
        publishedAt: publishedIso,
        hostLiverId: liver.id,
        description: cleanDesc,
      });

      const candidate = {
        id: `rss-${entry.videoId}`,
        youtubeVideoId: entry.videoId,
        title: entry.title,
        description: cleanDesc,
        hostLiverId: liver.id,
        participantIds: extraction.participantIds,
        publishedAt: publishedIso,
        status: "archive" as const,
        streamType,
        mediaFormat: resolveMergedMediaFormat({
          primary: entry.mediaFormat,
          secondary: mergedMap.get(entry.videoId)?.mediaFormat,
          title: entry.title,
        }),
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

  const collected = mergeStreamsBalanced(
    Array.from(mergedMap.values()),
    MAX_RSS_STREAMS,
    MIN_PER_LIVER_PER_FORMAT
  );

  mkdirSync(dirname(outPath), { recursive: true });
  if (collected.length > 0) {
    const header =
      "# Auto-generated by scripts/sync-youtube-rss.ts (cumulative 3-feed UULF/UUSH/UULV public merge)\n";
    writeFileSync(outPath, `${header}${stringifyYaml(collected)}`, "utf8");
  }

  const byFormat: Record<MediaFormat, number> = { stream: 0, video: 0, short: 0 };
  const liversWithVideos = new Set<string>();
  const liversWithShorts = new Set<string>();
  const liversWithStreams = new Set<string>();
  for (const s of collected) {
    const fmt = resolveMergedMediaFormat({
      primary: s.mediaFormat,
      title: s.title,
      streamType: s.streamType,
    });
    byFormat[fmt] += 1;
    if (fmt === "video") liversWithVideos.add(s.hostLiverId);
    else if (fmt === "short") liversWithShorts.add(s.hostLiverId);
    else liversWithStreams.add(s.hostLiverId);
  }

  console.log(
    JSON.stringify(
      {
        status: "ok",
        checkedActiveLivers: activeLivers.length,
        fullyFailedChannels: failed.filter((f) => f.errors.length === 3).length,
        partialErrorChannels: failed.length,
        notFoundFeedsTotal,
        previousRssStreams,
        newlyFetchedStreams,
        mergedRssStreams: collected.length,
        byFormat,
        liversWithVideos: liversWithVideos.size,
        liversWithShorts: liversWithShorts.size,
        liversWithStreams: liversWithStreams.size,
        collabStreams: collected.filter((s) => s.participantIds.length >= 2).length,
        excludedMembersOnly: excludedMembersCount,
        sampleFailures: failed.slice(0, 10),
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
