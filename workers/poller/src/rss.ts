import type { MediaFormat } from "@nijina/schema";
import {
  isMembersOnlyStream,
  MEDIA_FORMAT_PRIORITY,
  resolveMergedMediaFormat,
} from "@nijina/graph-engine";

export interface ParsedRssEntry {
  videoId: string;
  title: string;
  description: string;
  fullDescription: string;
  publishedAt: string;
  mediaFormat: MediaFormat;
  excluded: boolean;
}

export interface PollerCandidateStream {
  videoId: string;
  title: string;
  description?: string;
  liverId: string;
  publishedAt: string;
  mediaFormat?: MediaFormat;
}

export interface PollerExistingEntry {
  title: string;
  description?: string;
  mediaFormat?: MediaFormat;
}

export interface PollerDiffResult {
  toWrite: Array<
    PollerCandidateStream & {
      mediaFormat: MediaFormat;
      changeKind: "insert" | "update";
    }
  >;
  insertedNew: number;
  updatedTitle: number;
  updatedDescription: number;
  unchangedSkipped: number;
}

export function normalizePollerDescription(input: string): string {
  return input.replace(/\s+/g, " ").trim().slice(0, 600);
}

export interface FeedSpec {
  mediaFormat: MediaFormat;
  url: string;
}

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function buildYouTubePlaylistFeeds(
  channelId: string,
  playlistBaseUrl = "https://www.youtube.com/feeds/videos.xml?playlist_id=",
  channelBaseUrl = "https://www.youtube.com/feeds/videos.xml?channel_id="
): FeedSpec[] {
  if (channelId.startsWith("UC") && channelId.length > 2) {
    const rest = channelId.slice(2);
    return [
      { mediaFormat: "video", url: `${playlistBaseUrl}${encodeURIComponent(`UULF${rest}`)}` },
      { mediaFormat: "short", url: `${playlistBaseUrl}${encodeURIComponent(`UUSH${rest}`)}` },
      { mediaFormat: "stream", url: `${playlistBaseUrl}${encodeURIComponent(`UULV${rest}`)}` },
    ];
  }
  return [{ mediaFormat: "stream", url: `${channelBaseUrl}${encodeURIComponent(channelId)}` }];
}

export function buildClipChannelFeeds(
  channelId: string,
  playlistBaseUrl = "https://www.youtube.com/feeds/videos.xml?playlist_id=",
  channelBaseUrl = "https://www.youtube.com/feeds/videos.xml?channel_id="
): FeedSpec[] {
  if (channelId.startsWith("UC") && channelId.length > 2) {
    const rest = channelId.slice(2);
    return [
      { mediaFormat: "video", url: `${playlistBaseUrl}${encodeURIComponent(`UULF${rest}`)}` },
      { mediaFormat: "short", url: `${playlistBaseUrl}${encodeURIComponent(`UUSH${rest}`)}` },
    ];
  }
  return [{ mediaFormat: "video", url: `${channelBaseUrl}${encodeURIComponent(channelId)}` }];
}

export function parseYouTubeRssXml(
  xml: string,
  defaultMediaFormat: MediaFormat = "stream"
): ParsedRssEntry[] {
  const entries: ParsedRssEntry[] = [];
  const entryMatches = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g);
  for (const match of entryMatches) {
    const block = match[1];
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "";
    const title = decodeXmlEntities(rawTitle).replace(/\s+/g, " ").trim();
    const rawDesc =
      block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1]?.trim() ?? "";
    const fullDescription = decodeXmlEntities(rawDesc).trim();
    const description = normalizePollerDescription(fullDescription);
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() ?? "";
    const linkHref =
      block.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)?.[1]?.trim() ??
      block.match(/<link[^>]*href="([^"]+)"/)?.[1]?.trim() ??
      "";
    if (!videoId || !title) continue;

    const mediaFormat: MediaFormat = /\/shorts\//i.test(linkHref)
      ? "short"
      : defaultMediaFormat;

    entries.push({
      videoId,
      title,
      description,
      fullDescription,
      publishedAt,
      mediaFormat,
      excluded: isMembersOnlyStream({ title, description: fullDescription }),
    });
  }
  return entries;
}

export function selectBatchSlot<T>(
  items: readonly T[],
  batchSize: number,
  scheduledTimeMs: number,
  intervalMs = 15 * 60 * 1000
): { slot: number; numBatches: number; batch: T[] } {
  const safeBatchSize = Math.max(1, Math.floor(batchSize));
  const numBatches = Math.max(1, Math.ceil(items.length / safeBatchSize));
  const safeInterval = Math.max(1, intervalMs);
  const slot = Math.floor(Math.max(0, scheduledTimeMs) / safeInterval) % numBatches;
  const batch = items.slice(slot * safeBatchSize, (slot + 1) * safeBatchSize);
  return { slot, numBatches, batch };
}

export function computeDiffEntries(
  candidates: PollerCandidateStream[],
  existingMap: Map<string, string | PollerExistingEntry>
): PollerDiffResult {
  // Deduplicate by videoId preferring short > video > stream
  const deduped = new Map<string, PollerCandidateStream & { mediaFormat: MediaFormat }>();
  for (const candidate of candidates) {
    const resolvedFormat = resolveMergedMediaFormat({
      primary: candidate.mediaFormat,
      title: candidate.title,
    });
    const prev = deduped.get(candidate.videoId);
    if (!prev || MEDIA_FORMAT_PRIORITY[resolvedFormat] > MEDIA_FORMAT_PRIORITY[prev.mediaFormat]) {
      deduped.set(candidate.videoId, { ...candidate, mediaFormat: resolvedFormat });
    }
  }

  const toWrite: Array<
    PollerCandidateStream & { mediaFormat: MediaFormat; changeKind: "insert" | "update" }
  > = [];
  let insertedNew = 0;
  let updatedTitle = 0;
  let updatedDescription = 0;
  let unchangedSkipped = 0;

  for (const candidate of deduped.values()) {
    if (!existingMap.has(candidate.videoId)) {
      toWrite.push({ ...candidate, changeKind: "insert" });
      insertedNew += 1;
      continue;
    }

    const rawExisting = existingMap.get(candidate.videoId)!;
    const existingTitle = typeof rawExisting === "string" ? rawExisting : rawExisting.title;
    const existingFormat =
      typeof rawExisting === "string" ? undefined : rawExisting.mediaFormat;
    const rawExistingDescription =
      typeof rawExisting === "string" ? undefined : rawExisting.description;

    const titleChanged = existingTitle !== candidate.title;
    const formatChanged =
      existingFormat !== undefined && existingFormat !== candidate.mediaFormat;
    const formatBackfillNeeded =
      typeof rawExisting !== "string" && existingFormat === undefined;
    const candidateDescription = normalizePollerDescription(candidate.description ?? "");
    // Only backfill/refresh descriptions when D1 holds <= 600 chars (never clobber full curated texts)
    // and the new RSS description is non-empty and materially changed.
    const descriptionChanged =
      rawExistingDescription !== undefined &&
      candidateDescription.length > 0 &&
      rawExistingDescription.length <= 600 &&
      normalizePollerDescription(rawExistingDescription) !== candidateDescription;

    if (titleChanged || formatChanged || formatBackfillNeeded || descriptionChanged) {
      toWrite.push({ ...candidate, changeKind: "update" });
      if (titleChanged || formatChanged || formatBackfillNeeded) {
        updatedTitle += 1;
      }
      if (descriptionChanged) {
        updatedDescription += 1;
      }
    } else {
      unchangedSkipped += 1;
    }
  }

  return {
    toWrite,
    insertedNew,
    updatedTitle,
    updatedDescription,
    unchangedSkipped,
  };
}

/**
 * Classifies non-OK HTTP responses from YouTube watch-page source lookups:
 * 404/410 indicate a permanently unavailable video (safe to skip to next URL),
 * while rate-limits (429) and server errors (5xx) are transient and must defer.
 */
export function classifySourceLookupHttpStatus(status: number): "unavailable" | "deferred" {
  if (status === 404 || status === 410) {
    return "unavailable";
  }
  return "deferred";
}
