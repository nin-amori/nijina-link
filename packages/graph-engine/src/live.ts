import type {
  Liver,
  LiveStreamItem,
  LiveStreamPlatform,
  LiveStreamsResponse,
} from "@nijina/schema";
import { inferGameTag, isMembersOnlyStream } from "./extractor.js";

export const NIJISANJI_STREAMS_URL = "https://www.nijisanji.jp/streams";

const UPCOMING_GRACE_PAST_MS = 15 * 60 * 1000;

const OFFICIAL_EXACT_NAMES = new Set([
  "にじさんじ",
  "にじさんじ公式",
  "nijisanji",
  "nijisanjiofficial",
  "nijisanjien",
  "nijisanjienofficial",
  "nijisanjiid",
  "nijisanjikr",
  "anycolor",
  "にじさんじ切り抜き",
]);

export function extractYouTubeVideoIdFromUrl(url: string): string | undefined {
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\.|^m\./, "");
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : undefined;
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const v = parsed.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === "live" || parts[0] === "shorts" || parts[0] === "embed")
      ) {
        return /^[A-Za-z0-9_-]{11}$/.test(parts[1]!) ? parts[1] : undefined;
      }
    }
  } catch {
    // Fallback regex
    const m = trimmed.match(
      /(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|live\/|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
    );
    return m?.[1];
  }
  return undefined;
}

export function normalizeLiveMatchText(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\u3000・\/／【】\[\]()（）\-‐ー_＿~〜!！?？★☆♡♥♪♫✨🌙✧*.,:;|'"`]+/g, "");
}

function getReversedTwoWordName(nameEn: string): string | null {
  const words = nameEn.trim().split(/\s+/).filter(Boolean);
  if (words.length !== 2) return null;
  return `${words[1]} ${words[0]}`;
}

export function matchChannelNameToLiver(
  channelName: string,
  livers: readonly Liver[]
): Liver | null {
  const chNorm = normalizeLiveMatchText(channelName);
  if (!chNorm || OFFICIAL_EXACT_NAMES.has(chNorm)) {
    return null;
  }

  let bestPrimaryLiver: Liver | null = null;
  let bestPrimaryScore = 0;
  let bestAliasLiver: Liver | null = null;
  let bestAliasScore = 0;

  for (const liver of livers) {
    const primaryCandidates = [liver.nameJa, liver.nameEn];
    const reversed = liver.nameEn ? getReversedTwoWordName(liver.nameEn) : null;
    if (reversed) primaryCandidates.push(reversed);

    for (const candidate of primaryCandidates) {
      if (!candidate) continue;
      const candNorm = normalizeLiveMatchText(candidate);
      if (candNorm.length < 2) continue;
      if (!chNorm.includes(candNorm)) continue;
      const score = 1000 + candNorm.length;
      if (score > bestPrimaryScore) {
        bestPrimaryLiver = liver;
        bestPrimaryScore = score;
      }
    }

    if (bestPrimaryLiver === null) {
      for (const alias of liver.aliases ?? []) {
        const aliasNorm = normalizeLiveMatchText(alias);
        if (aliasNorm.length < 3) continue;
        if (!chNorm.includes(aliasNorm)) continue;
        const score = aliasNorm.length;
        if (score > bestAliasScore) {
          bestAliasLiver = liver;
          bestAliasScore = score;
        }
      }
    }
  }

  return bestPrimaryLiver ?? bestAliasLiver;
}

interface RawNijisanjiStream {
  id?: unknown;
  title?: unknown;
  url?: unknown;
  "thumbnail-url"?: unknown;
  "fallback-thumbnail-url"?: unknown;
  "start-at"?: unknown;
  "end-at"?: unknown;
  status?: unknown;
  platform?: unknown;
  channel?: {
    name?: unknown;
    "thumbnail-url"?: unknown;
  };
}

function normalizePlatform(rawPlatform: unknown, url: string): LiveStreamPlatform {
  const p = typeof rawPlatform === "string" ? rawPlatform.toLowerCase() : "";
  if (p === "youtube" || /youtu\.be|youtube\.com/i.test(url)) return "youtube";
  if (p === "twitch" || /twitch\.tv/i.test(url)) return "twitch";
  return "other";
}

function safeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!/^https?:\/\//i.test(trimmed)) return undefined;
  return trimmed;
}

function inferOfficialBranch(channelName: string): LiveStreamItem["branch"] {
  if (/\bEN\b|NIJISANJI\s*EN/i.test(channelName)) return "EN";
  if (/\bID\b/i.test(channelName)) return "ex-ID";
  if (/\bKR\b/i.test(channelName)) return "ex-KR";
  return "JP";
}

export interface ParsedLiveStreamsResult {
  live: LiveStreamItem[];
  upcoming: LiveStreamItem[];
}

export function parseNijisanjiStreamsHtml(
  html: string,
  livers: readonly Liver[],
  nowMs = Date.now()
): ParsedLiveStreamsResult {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match?.[1]) {
    throw new Error("nijisanji.jp/streams HTML did not contain __NEXT_DATA__ script");
  }

  let parsed: { props?: { pageProps?: { streams?: unknown } } };
  try {
    parsed = JSON.parse(match[1]) as { props?: { pageProps?: { streams?: unknown } } };
  } catch (err) {
    throw new Error(`Failed to parse __NEXT_DATA__ JSON: ${String(err)}`);
  }

  const rawStreams = parsed.props?.pageProps?.streams;
  if (!Array.isArray(rawStreams)) {
    throw new Error("__NEXT_DATA__ props.pageProps.streams is not an array");
  }

  const seenUrls = new Set<string>();
  const live: LiveStreamItem[] = [];
  const upcoming: LiveStreamItem[] = [];

  for (const raw of rawStreams as RawNijisanjiStream[]) {
    if (!raw || typeof raw !== "object") continue;

    const title = typeof raw.title === "string" ? raw.title.replace(/\s+/g, " ").trim() : "";
    const url = safeHttpsUrl(raw.url);
    const startAt = typeof raw["start-at"] === "string" ? raw["start-at"].trim() : "";
    if (!title || !url || !startAt) continue;

    // Exclude members-only streams strictly
    if (isMembersOnlyStream({ title, description: "" })) continue;

    const rawStatus = typeof raw.status === "string" ? raw.status : "";
    const endAt = typeof raw["end-at"] === "string" && raw["end-at"].trim().length > 0 ? raw["end-at"] : null;
    const startMs = Date.parse(startAt);
    if (!Number.isFinite(startMs)) continue;

    let status: "live" | "upcoming" | null = null;
    if (rawStatus === "on_air") {
      status = "live";
    } else if (rawStatus === "not_on_air" && !endAt && startMs > nowMs - UPCOMING_GRACE_PAST_MS) {
      status = "upcoming";
    }
    if (!status) continue;

    const dedupeKey = url.toLowerCase();
    if (seenUrls.has(dedupeKey)) continue;
    seenUrls.add(dedupeKey);

    const externalId =
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : `${status}-${dedupeKey.slice(-24)}`;
    const platform = normalizePlatform(raw.platform, url);
    const youtubeVideoId = platform === "youtube" ? extractYouTubeVideoIdFromUrl(url) : undefined;
    const id = youtubeVideoId ? `yt-${youtubeVideoId}` : `live-${externalId}`;

    const rawThumb =
      safeHttpsUrl(raw["thumbnail-url"]) ??
      safeHttpsUrl(raw["fallback-thumbnail-url"]) ??
      (youtubeVideoId ? `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg` : undefined);

    const channelName =
      typeof raw.channel?.name === "string" && raw.channel.name.trim()
        ? raw.channel.name.trim()
        : "にじさんじ";
    const channelAvatarUrl = safeHttpsUrl(raw.channel?.["thumbnail-url"]);

    const matchedLiver = matchChannelNameToLiver(channelName, livers);
    const gameTag = inferGameTag(title, undefined, "live");

    const item: LiveStreamItem = {
      id,
      externalId,
      status,
      platform,
      title,
      url,
      ...(youtubeVideoId ? { youtubeVideoId } : {}),
      ...(rawThumb ? { thumbnailUrl: rawThumb } : {}),
      startAt,
      channelName,
      ...(channelAvatarUrl ? { channelAvatarUrl } : {}),
      ...(matchedLiver
        ? { liverId: matchedLiver.id, branch: matchedLiver.branch }
        : { isOfficialChannel: true, branch: inferOfficialBranch(channelName) }),
      ...(gameTag ? { gameTag } : {}),
    };

    if (status === "live") {
      live.push(item);
    } else {
      upcoming.push(item);
    }
  }

  // Live: newest startAt first; Upcoming: soonest startAt first
  live.sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));
  upcoming.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));

  return { live, upcoming };
}

export type LiveBranchFilterKey = "ALL" | "JP" | "EN" | "ex-ID" | "ex-KR" | "OFFICIAL";

export interface LiveBranchCountBreakdown {
  live: number;
  upcoming: number;
  total: number;
}

/**
 * Returns whether a live/upcoming stream matches the selected branch filter.
 */
export function matchesLiveBranchFilter(
  item: LiveStreamItem,
  branchFilter: LiveBranchFilterKey
): boolean {
  if (branchFilter === "ALL") return true;
  if (branchFilter === "OFFICIAL") return Boolean(item.isOfficialChannel);
  return !item.isOfficialChannel && item.branch === branchFilter;
}

/**
 * Collects the most frequent game tags from live/upcoming items,
 * sorted by count descending and Japanese locale collation.
 */
export function collectLiveGameTags(
  items: readonly LiveStreamItem[],
  limit = 8
): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const tag = item.gameTag?.trim();
    if (!tag) continue;
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"))
    .slice(0, limit);
}

/**
 * Aggregate live and upcoming stream counts by branch filter key
 * (treating official channels separately from individual liver branches).
 */
export function countLiveAndUpcomingByBranch(
  live: readonly LiveStreamItem[],
  upcoming: readonly LiveStreamItem[]
): Record<LiveBranchFilterKey, LiveBranchCountBreakdown> {
  const counts: Record<LiveBranchFilterKey, LiveBranchCountBreakdown> = {
    ALL: { live: live.length, upcoming: upcoming.length, total: live.length + upcoming.length },
    JP: { live: 0, upcoming: 0, total: 0 },
    EN: { live: 0, upcoming: 0, total: 0 },
    "ex-ID": { live: 0, upcoming: 0, total: 0 },
    "ex-KR": { live: 0, upcoming: 0, total: 0 },
    OFFICIAL: { live: 0, upcoming: 0, total: 0 },
  };

  const accumulate = (items: readonly LiveStreamItem[], kind: "live" | "upcoming") => {
    for (const item of items) {
      const key: Exclude<LiveBranchFilterKey, "ALL"> | null = item.isOfficialChannel
        ? "OFFICIAL"
        : item.branch === "JP" ||
            item.branch === "EN" ||
            item.branch === "ex-ID" ||
            item.branch === "ex-KR"
          ? item.branch
          : null;
      if (!key) continue;
      counts[key][kind] += 1;
      counts[key].total += 1;
    }
  };

  accumulate(live, "live");
  accumulate(upcoming, "upcoming");
  return counts;
}

export function buildLiveStreamsResponse(
  parsed: ParsedLiveStreamsResult,
  opts: {
    fetchedAt?: string;
    source: LiveStreamsResponse["source"];
    stale?: boolean;
  }
): LiveStreamsResponse {
  const byBranch: Record<string, number> = {};
  for (const item of parsed.live) {
    const key = item.isOfficialChannel ? "OFFICIAL" : (item.branch ?? "JP");
    byBranch[key] = (byBranch[key] ?? 0) + 1;
  }

  return {
    fetchedAt: opts.fetchedAt ?? new Date().toISOString(),
    source: opts.source,
    stale: opts.stale ?? false,
    counts: {
      live: parsed.live.length,
      upcoming: parsed.upcoming.length,
      byBranch,
    },
    live: parsed.live,
    upcoming: parsed.upcoming,
  };
}
