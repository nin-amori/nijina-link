import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { stringify as stringifyYaml } from "yaml";
import type { ChatReplayStatus, Stream, StreamMetrics } from "@nijina/schema";
import {
  accumulateChatReplayPage,
  createEmptyChatReplayAccumulator,
  DEFAULT_FX_RATES_TO_JPY,
  parseWatchPageMetrics,
  resolveMergedMediaFormat,
} from "@nijina/graph-engine";
import { loadMasterDataset, loadStreamMetrics } from "@nijina/graph-engine/loader";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const MAX_STORED_METRICS = 2000;
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const REPLAY_BATCH_SIZE = Number.parseInt(process.env.METRICS_REPLAY_BATCH ?? "12", 10) || 12;
const WATCH_BATCH_SIZE = Number.parseInt(process.env.METRICS_WATCH_BATCH ?? "40", 10) || 40;
const MAX_PAGES_PER_STREAM =
  Number.parseInt(process.env.METRICS_MAX_PAGES_PER_STREAM ?? "180", 10) || 180;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWatchHtml(videoId: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "ja,en;q=0.9",
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function scanChatReplay(params: {
  apiKey: string;
  clientVersion: string;
  initialContinuation: string;
  maxPages: number;
}): Promise<{
  status: ChatReplayStatus;
  pagesScanned: number;
  chatMessageCount: number;
  superChatCount: number;
  superStickerCount: number;
  superChatAmountJpy: number;
  currencyBreakdown: Record<string, number>;
  membershipGiftCount: number;
  membershipGiftEvents: number;
  membershipJoinCount: number;
  stoppedByError: boolean;
}> {
  const acc = createEmptyChatReplayAccumulator();
  const seenIds = new Set<string>();
  let cont: string | null = params.initialContinuation;
  let pagesScanned = 0;
  let stoppedByError = false;
  let hitEnd = false;

  while (cont && pagesScanned < params.maxPages) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(
        `https://www.youtube.com/youtubei/v1/live_chat/get_live_chat_replay?key=${encodeURIComponent(params.apiKey)}`,
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
            "Accept-Language": "ja,en;q=0.9",
          },
          body: JSON.stringify({
            context: {
              client: {
                clientName: "WEB",
                clientVersion: params.clientVersion,
                hl: "ja",
                gl: "JP",
              },
            },
            continuation: cont,
          }),
        }
      );
      if (!res.ok) {
        stoppedByError = true;
        break;
      }
      const data = await res.json();
      const { nextContinuation } = accumulateChatReplayPage(
        data,
        seenIds,
        acc,
        DEFAULT_FX_RATES_TO_JPY
      );
      pagesScanned += 1;
      if (!nextContinuation || nextContinuation === cont) {
        hitEnd = true;
        break;
      }
      cont = nextContinuation;
      await sleep(60);
    } catch {
      stoppedByError = true;
      break;
    } finally {
      clearTimeout(timer);
    }
  }

  const status: ChatReplayStatus = hitEnd
    ? "complete"
    : pagesScanned > 0
      ? "partial"
      : "unavailable";

  return {
    status,
    pagesScanned,
    ...acc,
    stoppedByError,
  };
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

async function main() {
  const rootDir = resolve(import.meta.dirname, "..");
  const dataDir = resolve(rootDir, "data");
  const outPath = resolve(dataDir, "metrics", "stream-metrics.yaml");

  const dataset = loadMasterDataset(dataDir);
  const existingList = loadStreamMetrics(dataDir);
  const metricsMap = new Map<string, StreamMetrics>(
    existingList.map((m) => [m.youtubeVideoId, m])
  );

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const publicStreams = dataset.streams
    .filter((s) => !s.isMembersOnly && YT_ID_RE.test(s.youtubeVideoId))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  // Phase 1: Select finished stream archives for chat replay scan
  const replayCandidates: Stream[] = [];
  for (const s of publicStreams) {
    if (replayCandidates.length >= REPLAY_BATCH_SIZE) break;
    const fmt = resolveMergedMediaFormat({
      primary: s.mediaFormat,
      title: s.title,
      streamType: s.streamType,
    });
    if (fmt !== "stream") continue;
    const pubMs = Date.parse(s.publishedAt);
    if (Number.isNaN(pubMs) || nowMs - pubMs < THREE_HOURS_MS) continue;
    const prev = metricsMap.get(s.youtubeVideoId);
    if (
      prev &&
      (prev.chatReplayStatus === "complete" ||
        prev.chatReplayStatus === "unavailable" ||
        prev.chatReplayStatus === "partial")
    ) {
      continue;
    }
    replayCandidates.push(s);
  }

  // Phase 2: Select recent streams/videos/Shorts for lightweight watch stats refresh
  const replayIds = new Set(replayCandidates.map((s) => s.youtubeVideoId));
  const watchCandidates: Stream[] = [];
  for (const s of publicStreams) {
    if (watchCandidates.length >= WATCH_BATCH_SIZE) break;
    if (replayIds.has(s.youtubeVideoId)) continue;
    const prev = metricsMap.get(s.youtubeVideoId);
    if (!prev || nowMs - Date.parse(prev.collectedAt) > SEVEN_DAYS_MS) {
      watchCandidates.push(s);
    }
  }

  let replayScannedComplete = 0;
  let replayScannedPartial = 0;
  let replayUnavailable = 0;
  let replayErrors = 0;
  let watchRefreshed = 0;

  // Execute Phase 1 sequentially/concurrency=2 to be polite to YouTube replay API
  await runWithConcurrency(replayCandidates, 2, async (s) => {
    const html = await fetchWatchHtml(s.youtubeVideoId);
    if (!html) return;
    const parsed = parseWatchPageMetrics(html);
    if (!parsed) return;

    const fmt = resolveMergedMediaFormat({
      primary: s.mediaFormat,
      title: s.title,
      streamType: s.streamType,
    });

    if (parsed.isLiveNow) {
      return;
    }

    if (
      !parsed.chatReplayContinuation ||
      !parsed.innertubeApiKey ||
      !parsed.innertubeClientVersion
    ) {
      replayUnavailable += 1;
      metricsMap.set(s.youtubeVideoId, {
        youtubeVideoId: s.youtubeVideoId,
        streamId: s.id,
        hostLiverId: s.hostLiverId,
        title: s.title,
        publishedAt: s.publishedAt,
        mediaFormat: fmt,
        viewCount: parsed.viewCount,
        ...(parsed.likeCount !== undefined ? { likeCount: parsed.likeCount } : {}),
        ...(parsed.durationSeconds !== undefined
          ? { durationSeconds: parsed.durationSeconds }
          : {}),
        chatReplayStatus: "unavailable",
        chatMessageCount: 0,
        superChatCount: 0,
        superStickerCount: 0,
        superChatAmountJpy: 0,
        currencyBreakdown: {},
        membershipGiftCount: 0,
        membershipGiftEvents: 0,
        membershipJoinCount: 0,
        replayPagesScanned: 0,
        collectedAt: nowIso,
      });
      return;
    }

    const replay = await scanChatReplay({
      apiKey: parsed.innertubeApiKey,
      clientVersion: parsed.innertubeClientVersion,
      initialContinuation: parsed.chatReplayContinuation,
      maxPages: MAX_PAGES_PER_STREAM,
    });
    if (replay.stoppedByError) replayErrors += 1;
    if (replay.status === "complete") replayScannedComplete += 1;
    else if (replay.status === "partial") replayScannedPartial += 1;
    else replayUnavailable += 1;

    metricsMap.set(s.youtubeVideoId, {
      youtubeVideoId: s.youtubeVideoId,
      streamId: s.id,
      hostLiverId: s.hostLiverId,
      title: s.title,
      publishedAt: s.publishedAt,
      mediaFormat: fmt,
      viewCount: parsed.viewCount,
      ...(parsed.likeCount !== undefined ? { likeCount: parsed.likeCount } : {}),
      ...(parsed.durationSeconds !== undefined
        ? { durationSeconds: parsed.durationSeconds }
        : {}),
      chatReplayStatus: replay.status,
      chatMessageCount: replay.chatMessageCount,
      superChatCount: replay.superChatCount,
      superStickerCount: replay.superStickerCount,
      superChatAmountJpy: replay.superChatAmountJpy,
      currencyBreakdown: replay.currencyBreakdown,
      membershipGiftCount: replay.membershipGiftCount,
      membershipGiftEvents: replay.membershipGiftEvents,
      membershipJoinCount: replay.membershipJoinCount,
      replayPagesScanned: replay.pagesScanned,
      collectedAt: nowIso,
    });
    await sleep(200);
  });

  // Execute Phase 2 (lightweight views/likes/duration only — preserves replay stats!)
  await runWithConcurrency(watchCandidates, 4, async (s) => {
    const html = await fetchWatchHtml(s.youtubeVideoId);
    if (!html) return;
    const parsed = parseWatchPageMetrics(html);
    if (!parsed) return;
    const fmt = resolveMergedMediaFormat({
      primary: s.mediaFormat,
      title: s.title,
      streamType: s.streamType,
    });
    const prev = metricsMap.get(s.youtubeVideoId);
    watchRefreshed += 1;
    metricsMap.set(s.youtubeVideoId, {
      youtubeVideoId: s.youtubeVideoId,
      streamId: s.id,
      hostLiverId: s.hostLiverId,
      title: s.title,
      publishedAt: s.publishedAt,
      mediaFormat: fmt,
      viewCount: parsed.viewCount,
      ...(parsed.likeCount !== undefined
        ? { likeCount: parsed.likeCount }
        : prev?.likeCount !== undefined
          ? { likeCount: prev.likeCount }
          : {}),
      ...(parsed.durationSeconds !== undefined
        ? { durationSeconds: parsed.durationSeconds }
        : prev?.durationSeconds !== undefined
          ? { durationSeconds: prev.durationSeconds }
          : {}),
      chatReplayStatus: prev?.chatReplayStatus ?? "not_scanned",
      chatMessageCount: prev?.chatMessageCount ?? 0,
      superChatCount: prev?.superChatCount ?? 0,
      superStickerCount: prev?.superStickerCount ?? 0,
      superChatAmountJpy: prev?.superChatAmountJpy ?? 0,
      currencyBreakdown: prev?.currencyBreakdown ?? {},
      membershipGiftCount: prev?.membershipGiftCount ?? 0,
      membershipGiftEvents: prev?.membershipGiftEvents ?? 0,
      membershipJoinCount: prev?.membershipJoinCount ?? 0,
      replayPagesScanned: prev?.replayPagesScanned ?? 0,
      collectedAt: nowIso,
    });
    await sleep(100);
  });

  const merged = Array.from(metricsMap.values())
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, MAX_STORED_METRICS);

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(
    outPath,
    `# Auto-generated by scripts/sync-stream-metrics.ts (public archive stats + live chat replay tallies)\n${stringifyYaml(merged)}`,
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        status: "ok",
        replayCandidates: replayCandidates.length,
        replayScannedComplete,
        replayScannedPartial,
        replayUnavailable,
        replayErrors,
        watchCandidates: watchCandidates.length,
        watchRefreshed,
        totalMeasured: merged.length,
        totalViews: merged.reduce((s, m) => s + m.viewCount, 0),
        totalSuperChatJpy: merged.reduce((s, m) => s + m.superChatAmountJpy, 0),
        totalSuperChatCount: merged.reduce((s, m) => s + m.superChatCount, 0),
        totalMembershipGifts: merged.reduce((s, m) => s + m.membershipGiftCount, 0),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("Stream metrics sync failed:", err);
  process.exit(1);
});
