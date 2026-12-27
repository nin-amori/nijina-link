import { isMembersOnlyText } from "@nijina/graph-engine";

export interface ParsedRssEntry {
  videoId: string;
  title: string;
  publishedAt: string;
  excluded: boolean;
}

export interface PollerCandidateStream {
  videoId: string;
  title: string;
  liverId: string;
  publishedAt: string;
}

export interface PollerDiffResult {
  toWrite: Array<PollerCandidateStream & { changeKind: "insert" | "update" }>;
  insertedNew: number;
  updatedTitle: number;
  unchangedSkipped: number;
}

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function parseYouTubeRssXml(xml: string): ParsedRssEntry[] {
  const entries: ParsedRssEntry[] = [];
  const entryMatches = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g);
  for (const match of entryMatches) {
    const block = match[1];
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "";
    const title = decodeXmlEntities(rawTitle).replace(/\s+/g, " ").trim();
    const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() ?? "";
    if (!videoId || !title) continue;
    entries.push({
      videoId,
      title,
      publishedAt,
      excluded: isMembersOnlyText(title),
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
  existingTitles: Map<string, string>
): PollerDiffResult {
  const seen = new Set<string>();
  const toWrite: Array<PollerCandidateStream & { changeKind: "insert" | "update" }> = [];
  let insertedNew = 0;
  let updatedTitle = 0;
  let unchangedSkipped = 0;

  for (const candidate of candidates) {
    if (seen.has(candidate.videoId)) continue;
    seen.add(candidate.videoId);

    if (!existingTitles.has(candidate.videoId)) {
      toWrite.push({ ...candidate, changeKind: "insert" });
      insertedNew += 1;
    } else if (existingTitles.get(candidate.videoId) !== candidate.title) {
      toWrite.push({ ...candidate, changeKind: "update" });
      updatedTitle += 1;
    } else {
      unchangedSkipped += 1;
    }
  }

  return {
    toWrite,
    insertedNew,
    updatedTitle,
    unchangedSkipped,
  };
}
