import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { stringify as stringifyYaml } from "yaml";
import type { ClipChannel, ClipMediaFormat, UnofficialClip } from "@nijina/schema";
import {
  buildOfficialChannelRegistry,
  extractSourceVideoUrlsFromDescription,
  isMembersOnlyStream,
  mergeClipsBalanced,
  parseSearchResultsHtml,
  parseWatchPageMetadata,
  refreshAutoSyncedClipMetadata,
  verifyUnofficialClipCandidate,
  type KnownSourceStream,
  type RawClipCandidate,
  type SourceChannelLookupResult,
  type WatchPageMetadata,
} from "@nijina/graph-engine";
import {
  loadClipChannels,
  loadMasterDataset,
  loadOfficialChannels,
  loadUnofficialClips,
} from "@nijina/graph-engine/loader";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_CLIPS_TOTAL = 2000;
const MAX_CLIPS_PER_CHANNEL = 80;
const MAX_SEARCH_CANDIDATES_PER_QUERY = 25;
const MAX_NEW_WATCH_FETCHES = 90;
const MAX_CLIP_CHANNELS_RSS_PER_RUN = 30;
const MAX_RSS_ENTRIES_PER_FEED = 10;
const ROTATING_LIVERS_PER_RUN = 6;
const CONCURRENCY = 3;

const BASE_SEARCH_QUERIES = [
  "にじさんじ 切り抜き",
  "にじさんじ 切り抜き #shorts",
  "にじさんじ 公式 切り抜き",
  "NIJISANJI clip",
  "NIJISANJI clip #shorts",
];

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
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
      results[current] = await worker(items[current]!);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, Math.max(1, items.length)) }, () => next())
  );
  return results;
}

async function fetchTextWithRetry(
  url: string,
  timeoutMs = 10000
): Promise<string | null> {
  const backoffs = [0, 700, 1500];
  for (let attempt = 0; attempt < backoffs.length; attempt++) {
    if (backoffs[attempt]! > 0) await sleep(backoffs[attempt]!);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": USER_AGENT,
          "Accept-Language": "ja,en;q=0.9",
        },
      });
      if (res.status === 404) return null;
      if (res.ok) {
        return await res.text();
      }
      if (res.status !== 429 && res.status !== 503) {
        return null;
      }
    } catch {
      // retry on transient network/timeout error
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function parseClipperRssFeed(
  xml: string,
  channelId: string,
  fallbackChannelName: string,
  defaultFormat: ClipMediaFormat
): RawClipCandidate[] {
  const authorName =
    decodeXmlEntities(
      xml.match(/<author>\s*<name>([\s\S]*?)<\/name>/)?.[1]?.trim() ?? ""
    ) || fallbackChannelName;
  const entries: RawClipCandidate[] = [];
  for (const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const block = match[1]!;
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
    const isShort = /\/shorts\//i.test(linkHref) || defaultFormat === "short";
    entries.push({
      videoId,
      title: decodeXmlEntities(rawTitle).replace(/\s+/g, " ").trim(),
      description: decodeXmlEntities(rawDesc).trim(),
      clipChannelId: channelId,
      clipChannelName: authorName,
      publishedAt: publishedAt || new Date().toISOString(),
      ...(linkHref ? { url: linkHref } : {}),
      defaultFormat: isShort ? "short" : "video",
      addedVia: "auto_sync",
    });
    if (entries.length >= MAX_RSS_ENTRIES_PER_FEED) break;
  }
  return entries;
}

async function resolveVideoChannelsBatchWithYouTubeApi(
  videoIds: string[],
  apiKey: string
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const uniqueIds = Array.from(new Set(videoIds));
  for (let i = 0; i < uniqueIds.length; i += 50) {
    const batch = uniqueIds.slice(i, i + 50);
    const url =
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(batch.join(","))}` +
      `&key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = (await res.json()) as {
        items?: Array<{ id?: string; snippet?: { channelId?: string } }>;
      };
      for (const item of data.items ?? []) {
        if (item.id && item.snippet?.channelId) {
          result.set(item.id, item.snippet.channelId);
        }
      }
    } catch {
      // fall back to watch-page lookup
    }
  }
  return result;
}

async function main() {
  const rootDir = resolve(import.meta.dirname, "..");
  const dataDir = resolve(rootDir, "data");
  const clipsOutPath = resolve(dataDir, "clips", "unofficial-clips.yaml");
  const channelsOutPath = resolve(dataDir, "clips", "clip-channels.yaml");
  const youtubeApiKey = process.env.YOUTUBE_API_KEY?.trim() || "";

  const dataset = loadMasterDataset(dataDir);
  const officialChannels = loadOfficialChannels(dataDir);
  const existingClips = loadUnofficialClips(dataDir, dataset.livers, officialChannels);
  const existingClipChannels = loadClipChannels(dataDir);

  const officialRegistry = buildOfficialChannelRegistry(dataset.livers, officialChannels);
  const liverChannelById = new Map(dataset.livers.map((l) => [l.id, l.youtubeChannelId]));

  // Map existing official streams for 0-network source resolution
  const knownStreamByVideoId = new Map<string, KnownSourceStream>();
  const officialStreamIds = new Set<string>();
  for (const s of dataset.streams) {
    officialStreamIds.add(s.youtubeVideoId);
    const chId = liverChannelById.get(s.hostLiverId);
    if (chId) {
      knownStreamByVideoId.set(s.youtubeVideoId, {
        streamId: s.id,
        channelId: chId,
      });
    }
  }

  const existingClipIds = new Set(existingClips.map((c) => c.youtubeVideoId));
  const sourceChannelCache = new Map<string, string | null>();
  for (const c of existingClips) {
    sourceChannelCache.set(c.sourceVideoId, c.sourceChannelId);
  }

  // Build search queries: base JP/EN video + Shorts queries + daily rotating batch of livers
  const activeLivers = dataset.livers.filter((l) => l.status === "active");
  const daySeed = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  const rotatingQueries: string[] = [];
  if (activeLivers.length > 0) {
    const start = (daySeed * ROTATING_LIVERS_PER_RUN) % activeLivers.length;
    for (let i = 0; i < Math.min(ROTATING_LIVERS_PER_RUN, activeLivers.length); i++) {
      const liver = activeLivers[(start + i) % activeLivers.length]!;
      rotatingQueries.push(`${liver.nameJa} 切り抜き`);
    }
  }
  const allQueries = [...BASE_SEARCH_QUERIES, ...rotatingQueries];

  // Phase 1: YouTube Search discovery (videos + Shorts)
  const discoveredByVideoId = new Map<string, ClipMediaFormat>();
  let searchPagesSucceeded = 0;
  let searchPagesFailed = 0;

  await runWithConcurrency(allQueries, 2, async (query) => {
    // sp=CAI%253D sorts by upload date so fresh clips & Shorts appear
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=CAI%253D`;
    const html = await fetchTextWithRetry(url, 12000);
    if (!html) {
      searchPagesFailed += 1;
      return;
    }
    const candidates = parseSearchResultsHtml(html);
    if (candidates.length === 0) {
      searchPagesFailed += 1;
      return;
    }
    searchPagesSucceeded += 1;
    let addedForQuery = 0;
    for (const c of candidates) {
      if (existingClipIds.has(c.videoId) || officialStreamIds.has(c.videoId)) continue;
      const prev = discoveredByVideoId.get(c.videoId);
      if (!prev) {
        discoveredByVideoId.set(c.videoId, c.hintedFormat);
        addedForQuery += 1;
      } else if (prev === "video" && c.hintedFormat === "short") {
        discoveredByVideoId.set(c.videoId, "short");
      }
      if (addedForQuery >= MAX_SEARCH_CANDIDATES_PER_QUERY) break;
    }
    await sleep(250);
  });

  // Prioritize balanced mix of discovered Shorts and videos up to MAX_NEW_WATCH_FETCHES
  const discoveredShorts: Array<[string, ClipMediaFormat]> = [];
  const discoveredVideos: Array<[string, ClipMediaFormat]> = [];
  for (const entry of discoveredByVideoId.entries()) {
    if (entry[1] === "short") discoveredShorts.push(entry);
    else discoveredVideos.push(entry);
  }
  const toFetchWatch: Array<[string, ClipMediaFormat]> = [];
  const halfCap = Math.ceil(MAX_NEW_WATCH_FETCHES / 2);
  const shortSlice = discoveredShorts.slice(0, halfCap);
  const videoSlice = discoveredVideos.slice(0, MAX_NEW_WATCH_FETCHES - shortSlice.length);
  toFetchWatch.push(...shortSlice, ...videoSlice);
  if (toFetchWatch.length < MAX_NEW_WATCH_FETCHES) {
    toFetchWatch.push(
      ...discoveredShorts.slice(shortSlice.length, shortSlice.length + (MAX_NEW_WATCH_FETCHES - toFetchWatch.length))
    );
  }

  const candidateMap = new Map<string, RawClipCandidate>();
  let watchFetchesSucceeded = 0;
  let watchFetchesFailed = 0;

  await runWithConcurrency(toFetchWatch, CONCURRENCY, async ([videoId, hintedFormat]) => {
    const html = await fetchTextWithRetry(
      `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      10000
    );
    await sleep(150);
    if (!html) {
      watchFetchesFailed += 1;
      return;
    }
    const meta: WatchPageMetadata | null = parseWatchPageMetadata(html);
    if (!meta) {
      watchFetchesFailed += 1;
      return;
    }
    watchFetchesSucceeded += 1;
    // Also cache this video's own channelId in case another clip links to it
    sourceChannelCache.set(meta.videoId, meta.channelId);

    candidateMap.set(meta.videoId, {
      videoId: meta.videoId,
      title: meta.title,
      description: meta.description,
      clipChannelId: meta.channelId,
      clipChannelName: meta.channelName,
      publishedAt: meta.publishedAt,
      ...(meta.canonicalUrl ? { canonicalUrl: meta.canonicalUrl } : {}),
      isShortsEligible: meta.isShortsEligible,
      defaultFormat: meta.isShortsEligible ? "short" : hintedFormat,
      addedVia: "auto_sync",
    });
  });

  // Phase 2: Poll RSS (UULF + UUSH) for active known clipper channels
  const activeClipChannels = existingClipChannels
    .filter((ch) => ch.status === "active" && !officialRegistry.has(ch.channelId))
    .slice(0, MAX_CLIP_CHANNELS_RSS_PER_RUN);

  await runWithConcurrency(activeClipChannels, CONCURRENCY, async (ch) => {
    const rest = ch.channelId.slice(2);
    const feeds: Array<{ format: ClipMediaFormat; url: string }> = [
      {
        format: "video",
        url: `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(`UULF${rest}`)}`,
      },
      {
        format: "short",
        url: `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(`UUSH${rest}`)}`,
      },
    ];
    for (const feed of feeds) {
      const xml = await fetchTextWithRetry(feed.url, 8000);
      if (!xml) continue;
      const entries = parseClipperRssFeed(xml, ch.channelId, ch.channelName, feed.format);
      for (const entry of entries) {
        if (existingClipIds.has(entry.videoId) || officialStreamIds.has(entry.videoId)) continue;
        const prev = candidateMap.get(entry.videoId);
        if (!prev || (prev.defaultFormat === "video" && entry.defaultFormat === "short")) {
          candidateMap.set(entry.videoId, entry);
        }
      }
      await sleep(120);
    }
  });

  const candidates = Array.from(candidateMap.values());

  // Optional batch source channel lookup via YouTube Data API when YOUTUBE_API_KEY is set
  if (youtubeApiKey && candidates.length > 0) {
    const neededSourceIds: string[] = [];
    for (const c of candidates) {
      if (isMembersOnlyStream(c) || officialRegistry.has(c.clipChannelId)) continue;
      for (const src of extractSourceVideoUrlsFromDescription(c.description, c.videoId).slice(0, 5)) {
        if (!knownStreamByVideoId.has(src.videoId) && !sourceChannelCache.has(src.videoId)) {
          neededSourceIds.push(src.videoId);
        }
      }
    }
    if (neededSourceIds.length > 0) {
      const resolved = await resolveVideoChannelsBatchWithYouTubeApi(
        neededSourceIds,
        youtubeApiKey
      );
      for (const [vid, cid] of resolved.entries()) {
        sourceChannelCache.set(vid, cid);
      }
    }
  }

  let sourceLookupsPerformed = 0;
  const resolveSourceVideoChannelDetailed = async (
    videoId: string
  ): Promise<SourceChannelLookupResult> => {
    if (sourceChannelCache.has(videoId)) {
      const cached = sourceChannelCache.get(videoId) ?? null;
      return cached ? { status: "resolved", channelId: cached } : { status: "unavailable" };
    }
    sourceLookupsPerformed += 1;
    const html = await fetchTextWithRetry(
      `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      10000
    );
    await sleep(120);
    if (!html) {
      // Null from fetchTextWithRetry can be 404 or transient; avoid caching unverified nulls
      return { status: "deferred" };
    }
    const channelId = parseWatchPageMetadata(html)?.channelId ?? null;
    if (!channelId) {
      return { status: "deferred" };
    }
    sourceChannelCache.set(videoId, channelId);
    return { status: "resolved", channelId };
  };

  // Phase 3: Verify candidates against official livers & official channels
  const newlyAccepted: UnofficialClip[] = [];
  const rejectedByReason: Record<string, number> = {};

  for (const candidate of candidates) {
    const result = await verifyUnofficialClipCandidate(candidate, {
      livers: dataset.livers,
      officialRegistry,
      knownStreamByVideoId,
      resolveSourceVideoChannelDetailed,
      maxSourceChecks: 5,
    });
    if (!result.accepted) {
      rejectedByReason[result.reason] = (rejectedByReason[result.reason] ?? 0) + 1;
      continue;
    }
    newlyAccepted.push(result.clip);
  }

  const refreshedExistingClips = existingClips
    .filter((clip) => !isMembersOnlyStream({ title: clip.title, description: clip.description }))
    .map((clip) => refreshAutoSyncedClipMetadata(clip, dataset.livers));

  const mergedClips = mergeClipsBalanced(
    [...refreshedExistingClips, ...newlyAccepted],
    MAX_CLIPS_TOTAL,
    MAX_CLIPS_PER_CHANNEL
  );

  // Update clip-channels.yaml from existing + newly verified clips
  const channelMap = new Map<string, ClipChannel>();
  for (const ch of existingClipChannels) {
    if (officialRegistry.has(ch.channelId)) continue;
    channelMap.set(ch.channelId, { ...ch });
  }
  const countedByChannel = new Map<string, { count: number; latest: string; name: string }>();
  for (const clip of mergedClips) {
    const prev = countedByChannel.get(clip.clipChannelId);
    if (!prev) {
      countedByChannel.set(clip.clipChannelId, {
        count: 1,
        latest: clip.publishedAt,
        name: clip.clipChannelName,
      });
    } else {
      prev.count += 1;
      if (clip.publishedAt > prev.latest) {
        prev.latest = clip.publishedAt;
        prev.name = clip.clipChannelName;
      }
    }
  }
  for (const [channelId, info] of countedByChannel.entries()) {
    const prev = channelMap.get(channelId);
    channelMap.set(channelId, {
      channelId,
      channelName: info.name || prev?.channelName || "Unknown Clipper",
      verifiedClipCount: Math.max(prev?.verifiedClipCount ?? 0, info.count),
      lastVerifiedAt:
        !prev?.lastVerifiedAt || info.latest > prev.lastVerifiedAt
          ? info.latest
          : prev.lastVerifiedAt,
      status: prev?.status ?? "active",
    });
  }

  const mergedChannels = Array.from(channelMap.values()).sort(
    (a, b) => b.verifiedClipCount - a.verifiedClipCount || a.channelId.localeCompare(b.channelId)
  );

  mkdirSync(dirname(clipsOutPath), { recursive: true });
  writeFileSync(
    clipsOutPath,
    `# Auto-generated by scripts/sync-unofficial-clips.ts (verified source URL -> official liver/channel)\n${stringifyYaml(mergedClips)}`,
    "utf8"
  );
  writeFileSync(
    channelsOutPath,
    `# Auto-generated by scripts/sync-unofficial-clips.ts (verified unofficial clip channels)\n${stringifyYaml(mergedChannels)}`,
    "utf8"
  );

  const summary = {
    status: "ok",
    queriesRun: allQueries.length,
    searchPagesSucceeded,
    searchPagesFailed,
    discoveredCandidates: discoveredByVideoId.size,
    watchFetchesSucceeded,
    watchFetchesFailed,
    totalCandidatesEvaluated: candidates.length,
    sourceLookupsPerformed,
    newlyAcceptedClips: newlyAccepted.length,
    newlyAcceptedVideos: newlyAccepted.filter((c) => c.mediaFormat === "video").length,
    newlyAcceptedShorts: newlyAccepted.filter((c) => c.mediaFormat === "short").length,
    totalClips: mergedClips.length,
    videoClips: mergedClips.filter((c) => c.mediaFormat === "video").length,
    shortClips: mergedClips.filter((c) => c.mediaFormat === "short").length,
    liverSourcedClips: mergedClips.filter((c) => c.sourceChannelKind === "liver").length,
    officialChannelSourcedClips: mergedClips.filter(
      (c) => c.sourceChannelKind === "official_channel"
    ).length,
    clipChannels: mergedChannels.length,
    rejectedByReason,
  };
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error("Unofficial clip sync failed:", err);
  process.exit(1);
});
