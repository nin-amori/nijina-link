import type {
  ClipMediaFormat,
  ClipSourceKind,
  ClipsSnapshot,
  Liver,
  OfficialChannel,
  UnofficialClip,
} from "@nijina/schema";
import {
  extractCollaborators,
  inferGameTag,
  isMembersOnlyStream,
} from "./extractor.js";

const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{20,}$/;
const CLIP_SHORT_HINT_RE =
  /(?:#\s*shorts?\b|#\s*ショート(?![\u30A0-\u30FFー])|\byoutube\s*shorts\b)/i;

const SOURCE_CUE_RE =
  /(?:元配信|本配信|切り抜き元|元動画|本編|アーカイブ|配信元|source|original|stream|archive)/i;

const CLIP_YT_VIDEO_URL_PART =
  "https?:\\/\\/(?:www\\.|m\\.|music\\.)?(?:youtube\\.com\\/(?:watch\\?[^\\s\"'<>\\)\\]]*|live\\/[A-Za-z0-9_-]{11}|shorts\\/[A-Za-z0-9_-]{11}|embed\\/[A-Za-z0-9_-]{11})|youtu\\.be\\/[A-Za-z0-9_-]{11})[^\\s\"'<>\\)\\]]*";

const URL_EXTRACT_RE = new RegExp(CLIP_YT_VIDEO_URL_PART, "gi");

const CLIP_REF_BODY_CHAR =
  "(?:[^\\r\\n]|\\r?\\n(?!(?:[■▼▽◆◇※#]|〇\\s*(?:切り抜き|SNS|チャンネル|お借り|使用|BGM))))";

const CLIP_TOPIC_SECTION_RE = new RegExp(
  `【話題に上がった[^】\\r\\n]{1,30}】(?:\\s*(?:[〇○・•*＊✦]|\\d+\\.)?${CLIP_REF_BODY_CHAR}{0,220}?${CLIP_YT_VIDEO_URL_PART}(?:\\s+@[A-Za-z0-9_.-]+)*)+`,
  "gi"
);

const CLIP_LIVE_HONPEN_RE = new RegExp(
  `【ライブ本編】${CLIP_REF_BODY_CHAR}{0,200}?${CLIP_YT_VIDEO_URL_PART}(?:\\s+@[A-Za-z0-9_.-]+)*`,
  "i"
);

const CLIP_SINGLE_YT_URL_RE = new RegExp(CLIP_YT_VIDEO_URL_PART, "i");

const CLIP_FIRST_SOURCE_VIDEO_RE = new RegExp(
  `(?:[■▼▽《「【〈]*\\s*(?:元の?配信|元の?動画|切り抜き元(?:動画|配信)?)\\s*[》」】〉：:]*\\s*)(?:${CLIP_REF_BODY_CHAR}{0,220}?${CLIP_YT_VIDEO_URL_PART}(?:\\s+@[A-Za-z0-9_.-]+)*)`,
  "i"
);

const CLIP_TRAILING_REF_VIDEOS_RE = new RegExp(
  `^\\s*(?:【[^】\\r\\n]{1,60}】${CLIP_REF_BODY_CHAR}{0,220}?${CLIP_YT_VIDEO_URL_PART}(?:\\s+@[A-Za-z0-9_.-]+)*\\s*)+`,
  "i"
);

const CLIP_PURE_HASHTAG_BRACKET_RE = /【\s*(?:[#＃][^\s】]+\s*)+】/g;
const CLIP_TRAILING_TAG_BRACKET_RE =
  /【(?=[^】]*(?:にじさんじ|切り抜き|NIJISANJI|clip))[^】]*[/／][^】]*】(?:\s*[#＃][^\s#＃]+)*\s*$/gi;
const CLIP_HASHTAG_TOKEN_RE = /[#＃][^\s#＃]+/g;
const CLIP_POST_URL_CHANNEL_HANDLE_RE =
  /(?:https?:\/\/)?(?:www\.)?youtube\.com\/@[A-Za-z0-9_.-]+|@[A-Za-z0-9_.-]+/gi;
const CLIP_TOPIC_CLAUSE_RE =
  /([^\s、。・/／|｜【】「」『』#＃]{2,36})について(?:語る|話す|深[堀掘](?:り(?:する)?|する)?)|([^\s、。・/／|｜【】「」『』()（）#＃]{2,30})に触れる|([^\s、。・/／|｜【】「」『』()（）#＃]{2,24})から[^\n/／|｜【】「」『』]{1,30}を学(?:ぶ|んでいた|んだ)|([^\s、。・/／|｜【】「」『』()（）#＃]{2,24}?)(?:さん|ちゃん|くん|先輩)?の(?:モノマネ|ものまね|声真似)をする(?![^\n【]{0,20}(?:でツボ|を大絶賛))|([^\s、。・/／|｜【】「」『』()（）#＃]{2,30})を見て(?:感じた|思った)|([^\s、。・/／|｜【】「」『』()（）#＃]{2,24})(?:さん|ちゃん|くん|先輩)?の(?:お金|財布)[^\n/／|｜【】]{0,30}と宣言/g;

export interface ExtractedSourceUrl {
  videoId: string;
  url: string;
  canonicalUrl: string;
  hasSourceCue: boolean;
}

export type OfficialChannelTarget =
  | {
      kind: "liver";
      liverId: string;
      channelId: string;
    }
  | {
      kind: "official_channel";
      officialChannelId: string;
      channelId: string;
    };

export interface WatchPageMetadata {
  videoId: string;
  title: string;
  description: string;
  channelId: string;
  channelName: string;
  publishedAt: string;
  canonicalUrl?: string;
  isShortsEligible: boolean;
  isLiveContent: boolean;
}

export interface RawClipCandidate {
  videoId: string;
  title: string;
  description: string;
  clipChannelId: string;
  clipChannelName: string;
  publishedAt: string;
  url?: string;
  canonicalUrl?: string;
  isShortsEligible?: boolean;
  defaultFormat?: ClipMediaFormat;
  addedVia?: UnofficialClip["addedVia"];
}

export interface KnownSourceStream {
  streamId: string;
  channelId: string;
}

export type ClipRejectionReason =
  | "members_only"
  | "invalid_video_id"
  | "invalid_clip_channel_id"
  | "official_channel_upload"
  | "no_source_video_url"
  | "source_lookup_deferred"
  | "source_channel_not_official";

export type SourceChannelLookupResult =
  | { status: "resolved"; channelId: string }
  | { status: "unavailable" }
  | { status: "deferred" };

export type VerifyClipResult =
  | { accepted: true; clip: UnofficialClip }
  | { accepted: false; reason: ClipRejectionReason };

export function parseYouTubeVideoIdFromUrl(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  if (host === "youtu.be") {
    const seg = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    return YOUTUBE_VIDEO_ID_RE.test(seg) ? seg : null;
  }

  if (host === "youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    const pathname = parsed.pathname;
    if (pathname === "/watch") {
      const v = parsed.searchParams.get("v") ?? "";
      return YOUTUBE_VIDEO_ID_RE.test(v) ? v : null;
    }
    const match = pathname.match(/^\/(?:live|shorts|embed)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
    if (match?.[1]) {
      return match[1];
    }
  }

  return null;
}

function cleanTrailingUrlPunctuation(url: string): string {
  return url.replace(/[.,;!?、。！？』」】）〉》]+$/u, "");
}

export function extractSourceVideoUrlsFromDescription(
  description: string,
  ownVideoId?: string
): ExtractedSourceUrl[] {
  if (!description) return [];

  const found: Array<ExtractedSourceUrl & { order: number }> = [];
  const seen = new Map<string, number>();

  for (const match of description.matchAll(URL_EXTRACT_RE)) {
    const rawMatched = cleanTrailingUrlPunctuation(match[0]);
    const videoId = parseYouTubeVideoIdFromUrl(rawMatched);
    if (!videoId) continue;
    if (ownVideoId && videoId === ownVideoId) continue;

    const matchIndex = match.index ?? 0;
    const rawPrefix = description.slice(Math.max(0, matchIndex - 140), matchIndex);
    // Stop cue lookback at the end of the previous URL so cues don't bleed across unrelated links
    const prevUrlIdx = Math.max(
      rawPrefix.lastIndexOf("http://"),
      rawPrefix.lastIndexOf("https://")
    );
    const prefix =
      prevUrlIdx !== -1 ? rawPrefix.slice(prevUrlIdx).replace(/^\S+/, "") : rawPrefix;
    const hasSourceCue = SOURCE_CUE_RE.test(prefix);

    const existingIdx = seen.get(videoId);
    if (existingIdx !== undefined) {
      if (hasSourceCue && !found[existingIdx]!.hasSourceCue) {
        found[existingIdx] = {
          ...found[existingIdx]!,
          hasSourceCue: true,
        };
      }
      continue;
    }

    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
    seen.set(videoId, found.length);
    found.push({
      videoId,
      url: rawMatched,
      canonicalUrl,
      hasSourceCue,
      order: found.length,
    });
  }

  found.sort((a, b) => {
    if (a.hasSourceCue !== b.hasSourceCue) return a.hasSourceCue ? -1 : 1;
    return a.order - b.order;
  });

  return found.map(({ videoId, url, canonicalUrl, hasSourceCue }) => ({
    videoId,
    url,
    canonicalUrl,
    hasSourceCue,
  }));
}

export function buildOfficialChannelRegistry(
  livers: Liver[],
  officialChannels: OfficialChannel[]
): Map<string, OfficialChannelTarget> {
  const registry = new Map<string, OfficialChannelTarget>();

  // Register ALL livers (both active and graduated)
  for (const liver of livers) {
    if (!liver.youtubeChannelId) continue;
    registry.set(liver.youtubeChannelId, {
      kind: "liver",
      liverId: liver.id,
      channelId: liver.youtubeChannelId,
    });
  }

  // Register official branch / unit / official-clip channels
  for (const channel of officialChannels) {
    if (!channel.youtubeChannelId) continue;
    if (!registry.has(channel.youtubeChannelId)) {
      registry.set(channel.youtubeChannelId, {
        kind: "official_channel",
        officialChannelId: channel.id,
        channelId: channel.youtubeChannelId,
      });
    }
  }

  return registry;
}

export function classifyClipMediaFormat(input: {
  url?: string;
  canonicalUrl?: string;
  isShortsEligible?: boolean;
  title?: string;
  defaultFormat?: ClipMediaFormat;
}): ClipMediaFormat {
  if (input.url && /\/shorts\//i.test(input.url)) return "short";
  if (input.canonicalUrl && /\/shorts\//i.test(input.canonicalUrl)) return "short";
  if (input.defaultFormat === "short") return "short";
  if (input.isShortsEligible === true) return "short";
  if (CLIP_SHORT_HINT_RE.test(input.title ?? "")) return "short";
  return "video";
}

export function extractJsonObjectAfterMarker(html: string, marker: string): string | null {
  const markerIdx = html.indexOf(marker);
  if (markerIdx === -1) return null;

  const start = html.indexOf("{", markerIdx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < html.length; i++) {
    const ch = html[i]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return html.slice(start, i + 1);
      }
    }
  }

  return null;
}

function normalizeIsoTimestamp(raw: string | undefined): string {
  if (!raw) return new Date().toISOString();
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

export function parseWatchPageMetadata(html: string): WatchPageMetadata | null {
  const jsonText =
    extractJsonObjectAfterMarker(html, "var ytInitialPlayerResponse =") ??
    extractJsonObjectAfterMarker(html, "ytInitialPlayerResponse =");

  let videoDetails: Record<string, unknown> = {};
  let microformat: Record<string, unknown> = {};

  if (jsonText) {
    try {
      const parsed = JSON.parse(jsonText) as {
        videoDetails?: Record<string, unknown>;
        microformat?: { playerMicroformatRenderer?: Record<string, unknown> };
      };
      videoDetails = parsed.videoDetails ?? {};
      microformat = parsed.microformat?.playerMicroformatRenderer ?? {};
    } catch {
      // fall through to meta/regex extraction
    }
  }

  const videoId =
    (typeof videoDetails.videoId === "string" && videoDetails.videoId) ||
    html.match(/<meta itemprop="identifier" content="([A-Za-z0-9_-]{11})"/)?.[1] ||
    html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/(?:watch\?v=|shorts\/)([A-Za-z0-9_-]{11})"/)?.[1] ||
    "";

  const channelId =
    (typeof videoDetails.channelId === "string" && videoDetails.channelId) ||
    (typeof microformat.externalChannelId === "string" && microformat.externalChannelId) ||
    html.match(/<meta itemprop="channelId" content="(UC[A-Za-z0-9_-]{20,})"/)?.[1] ||
    html.match(/"channelId":"(UC[A-Za-z0-9_-]{20,})"/)?.[1] ||
    "";

  if (!YOUTUBE_VIDEO_ID_RE.test(videoId) || !YOUTUBE_CHANNEL_ID_RE.test(channelId)) {
    return null;
  }

  const titleObj = microformat.title as { simpleText?: string } | undefined;
  const title =
    (typeof videoDetails.title === "string" && videoDetails.title.trim()) ||
    (typeof titleObj?.simpleText === "string" && titleObj.simpleText.trim()) ||
    html.match(/<meta property="og:title" content="([^"]+)"/)?.[1]?.trim() ||
    "";

  const descObj = microformat.description as { simpleText?: string } | undefined;
  const description =
    typeof videoDetails.shortDescription === "string"
      ? videoDetails.shortDescription
      : typeof descObj?.simpleText === "string"
        ? descObj.simpleText
        : "";

  const channelName =
    (typeof videoDetails.author === "string" && videoDetails.author.trim()) ||
    (typeof microformat.ownerChannelName === "string" && microformat.ownerChannelName.trim()) ||
    "Unknown Channel";

  const rawPublished =
    (typeof microformat.publishDate === "string" && microformat.publishDate) ||
    (typeof microformat.uploadDate === "string" && microformat.uploadDate) ||
    html.match(/<meta itemprop="datePublished" content="([^"]+)"/)?.[1];

  const canonicalUrl =
    (typeof microformat.canonicalUrl === "string" && microformat.canonicalUrl) ||
    html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ||
    undefined;

  const isShortsEligible = Boolean(
    microformat.isShortsEligible === true || (canonicalUrl && /\/shorts\//i.test(canonicalUrl))
  );
  const isLiveContent = Boolean(videoDetails.isLiveContent === true);

  return {
    videoId,
    title,
    description,
    channelId,
    channelName,
    publishedAt: normalizeIsoTimestamp(rawPublished),
    ...(canonicalUrl ? { canonicalUrl } : {}),
    isShortsEligible,
    isLiveContent,
  };
}

export interface SearchResultCandidate {
  videoId: string;
  hintedFormat: ClipMediaFormat;
}

function collectSearchCandidatesFromNode(
  node: unknown,
  found: Map<string, ClipMediaFormat>
): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectSearchCandidatesFromNode(item, found);
    return;
  }

  const obj = node as Record<string, unknown>;

  const record = (videoId: unknown, format: ClipMediaFormat) => {
    if (typeof videoId !== "string" || !YOUTUBE_VIDEO_ID_RE.test(videoId)) return;
    const prev = found.get(videoId);
    if (!prev || (prev === "video" && format === "short")) {
      found.set(videoId, format);
    }
  };

  if (obj.reelItemRenderer && typeof obj.reelItemRenderer === "object") {
    const r = obj.reelItemRenderer as Record<string, unknown>;
    record(r.videoId, "short");
  }

  if (obj.shortsLockupViewModel && typeof obj.shortsLockupViewModel === "object") {
    const s = obj.shortsLockupViewModel as Record<string, unknown>;
    const entityId = typeof s.entityId === "string" ? s.entityId : "";
    const match = entityId.match(/([A-Za-z0-9_-]{11})$/);
    if (match?.[1]) record(match[1], "short");
    const onTap = JSON.stringify(s.onTap ?? "");
    const urlMatch = onTap.match(/\/shorts\/([A-Za-z0-9_-]{11})/);
    if (urlMatch?.[1]) record(urlMatch[1], "short");
  }

  if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
    const v = obj.videoRenderer as Record<string, unknown>;
    const navUrl =
      (
        (v.navigationEndpoint as { commandMetadata?: { webCommandMetadata?: { url?: string } } })
          ?.commandMetadata?.webCommandMetadata?.url
      ) ?? "";
    const isShort = /\/shorts\//i.test(navUrl);
    record(v.videoId, isShort ? "short" : "video");
  }

  for (const val of Object.values(obj)) {
    collectSearchCandidatesFromNode(val, found);
  }
}

export function parseSearchResultsHtml(html: string): SearchResultCandidate[] {
  const found = new Map<string, ClipMediaFormat>();

  const jsonText =
    extractJsonObjectAfterMarker(html, "var ytInitialData =") ??
    extractJsonObjectAfterMarker(html, "ytInitialData =");

  if (jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      collectSearchCandidatesFromNode(parsed, found);
    } catch {
      // fall through to regex fallback
    }
  }

  if (found.size === 0) {
    const source = jsonText ?? html;
    for (const m of source.matchAll(/\/shorts\/([A-Za-z0-9_-]{11})/g)) {
      found.set(m[1]!, "short");
    }
    for (const m of source.matchAll(/"videoId":"([A-Za-z0-9_-]{11})"/g)) {
      if (!found.has(m[1]!)) {
        found.set(m[1]!, "video");
      }
    }
  }

  return Array.from(found.entries()).map(([videoId, hintedFormat]) => ({
    videoId,
    hintedFormat,
  }));
}

export async function verifyUnofficialClipCandidate(
  candidate: RawClipCandidate,
  options: {
    livers: Liver[];
    officialRegistry: Map<string, OfficialChannelTarget>;
    resolveSourceVideoChannel?: (videoId: string) => Promise<string | null>;
    resolveSourceVideoChannelDetailed?: (
      videoId: string
    ) => Promise<SourceChannelLookupResult>;
    knownStreamByVideoId?: Map<string, KnownSourceStream>;
    maxSourceChecks?: number;
  }
): Promise<VerifyClipResult> {
  if (!YOUTUBE_VIDEO_ID_RE.test(candidate.videoId)) {
    return { accepted: false, reason: "invalid_video_id" };
  }
  if (!YOUTUBE_CHANNEL_ID_RE.test(candidate.clipChannelId)) {
    return { accepted: false, reason: "invalid_clip_channel_id" };
  }
  if (
    isMembersOnlyStream({
      title: candidate.title,
      description: candidate.description,
    })
  ) {
    return { accepted: false, reason: "members_only" };
  }
  if (options.officialRegistry.has(candidate.clipChannelId)) {
    return { accepted: false, reason: "official_channel_upload" };
  }

  const extractedUrls = extractSourceVideoUrlsFromDescription(
    candidate.description,
    candidate.videoId
  );
  if (extractedUrls.length === 0) {
    return { accepted: false, reason: "no_source_video_url" };
  }

  const maxChecks = Math.max(1, options.maxSourceChecks ?? 5);
  let matchedSource: {
    src: ExtractedSourceUrl;
    target: OfficialChannelTarget;
    streamId?: string;
  } | null = null;

  for (const src of extractedUrls.slice(0, maxChecks)) {
    const known = options.knownStreamByVideoId?.get(src.videoId);
    let resolvedChannelId: string | null = known?.channelId ?? null;
    if (!resolvedChannelId) {
      if (options.resolveSourceVideoChannelDetailed) {
        const lookup = await options.resolveSourceVideoChannelDetailed(src.videoId);
        if (lookup.status === "deferred") {
          // Stop rather than falling through to a secondary reference URL in knownStreamByVideoId
          return { accepted: false, reason: "source_lookup_deferred" };
        }
        resolvedChannelId = lookup.status === "resolved" ? lookup.channelId : null;
      } else if (options.resolveSourceVideoChannel) {
        resolvedChannelId = await options.resolveSourceVideoChannel(src.videoId);
      }
    }
    if (!resolvedChannelId) continue;

    const target = options.officialRegistry.get(resolvedChannelId);
    if (target) {
      matchedSource = {
        src,
        target,
        ...(known?.streamId ? { streamId: known.streamId } : {}),
      };
      break;
    }
  }

  if (!matchedSource) {
    return { accepted: false, reason: "source_channel_not_official" };
  }

  const { src, target, streamId } = matchedSource;
  const mediaFormat = classifyClipMediaFormat({
    url: candidate.url,
    canonicalUrl: candidate.canonicalUrl,
    isShortsEligible: candidate.isShortsEligible,
    title: candidate.title,
    defaultFormat: candidate.defaultFormat,
  });

  const publishedAt = normalizeIsoTimestamp(candidate.publishedAt);
  const { participantIds, gameTag } = extractClipMetadata(
    {
      title: candidate.title,
      description: candidate.description,
      sourceChannelKind: target.kind,
      ...(target.kind === "liver" ? { sourceLiverId: target.liverId } : {}),
      publishedAt,
    },
    options.livers
  );

  const storedDescription = candidate.description.replace(/\s+/g, " ").trim().slice(0, 600);

  const clip: UnofficialClip = {
    id: `clip-${candidate.videoId}`,
    youtubeVideoId: candidate.videoId,
    title: candidate.title.replace(/\s+/g, " ").trim(),
    description: storedDescription,
    mediaFormat,
    clipChannelId: candidate.clipChannelId,
    clipChannelName: candidate.clipChannelName.trim() || "Unknown Clipper",
    sourceVideoId: src.videoId,
    sourceVideoUrl: src.canonicalUrl,
    sourceChannelId: target.channelId,
    sourceChannelKind: target.kind,
    ...(target.kind === "liver" ? { sourceLiverId: target.liverId } : {}),
    ...(target.kind === "official_channel"
      ? { sourceOfficialChannelId: target.officialChannelId }
      : {}),
    ...(streamId ? { sourceStreamId: streamId } : {}),
    participantIds,
    publishedAt,
    ...(gameTag ? { gameTag } : {}),
    isMembersOnly: false,
    addedVia: candidate.addedVia ?? "auto_sync",
  };

  return { accepted: true, clip };
}

/**
 * Strips clipper-only description noise (pre-source upcoming-stream promos and
 * cross-agency / stacked SEO hashtag spam) before running collaborator extraction.
 */
export function sanitizeClipDescriptionForCollab(description: string, title = ""): string {
  if (!description) return "";
  let s = description;

  // 1. Pre-source future-stream promo lines (e.g. "にじさんじ新人人狼2027は1月6日21時〜 一橋綾人さんのCh.にて📺 @HitotsubashiAyato ... ▼元の配信はこちら")
  s = s.replace(
    /[^\n▼▽]{1,60}は\d{1,2}月\d{1,2}日[^\n▼▽]{0,60}?(?:Ch\.|チャンネル)にて[^\n▼▽]{0,80}?@[A-Za-z0-9_.-]+[^\n▼▽]{0,40}?(?=[▼▽]|元の配信|元配信|https?:\/\/)/gi,
    " "
  );

  // 2. Cross-agency SEO hashtag spam block containing both #ぶいすぽ and #ホロライブ
  if (/[#＃]ぶいすぽ/i.test(s) && /[#＃]ホロライブ/i.test(s)) {
    s = s.replace(/[#＃]葛葉(?=\s|[#＃]|$)/g, " ");
  }

  // 3. Stacked top-liver SEO hashtag suffix after #shorts (e.g. "#shorts#葛葉#月ノ美兎#叶")
  s = s.replace(/[#＃]shorts(?:[#＃](?:葛葉|月ノ美兎|叶)){2,4}/gi, () => {
    const kept = ["#shorts"];
    if (/葛葉/.test(title)) kept.push("#葛葉");
    if (/月ノ美兎|委員長/.test(title)) kept.push("#月ノ美兎");
    if (/叶|かなかな/.test(title)) kept.push("#叶");
    return kept.join("");
  });

  // 4. Clipper VCR STORY ChroNoiR template ("#葛葉 ... #叶 #かなえ#ChroNoiR #くろのわ #クロノワール") when Kanae is absent from title
  if (!/叶|かなかな|chronoir|くろのわ|クロノワール/i.test(title)) {
    s = s.replace(
      /(?<=[#＃](?:葛葉|くずは|kuzuha)\s*)[#＃]叶\s*[#＃]かなえ\s*[#＃]ChroNoiR\s*[#＃]くろのわ\s*[#＃]クロノワール/gi,
      " "
    );
  }

  // 5. Stray trailing #宇佐美リト after an explicit "@handle" cast list that omits Usami Rito
  if (
    /(?:[^\s@]{1,20}さん\s*@[A-Za-z0-9_.-]+(?:\s+|$)){2,}/.test(s) &&
    !/@UsamiRito\b/i.test(s) &&
    !/宇佐美|リト/.test(title)
  ) {
    s = s.replace(/\s*[#＃]宇佐美リト\s*$/g, " ");
  }

  // 6. Explicit "【話題に上がった...】" reference video list sections
  s = s.replace(CLIP_TOPIC_SECTION_RE, " ");

  // 7. Post-source "【ライブ本編】" reference video block when preceded by another stream URL
  const liveHonpenMatch = CLIP_LIVE_HONPEN_RE.exec(s);
  if (liveHonpenMatch && liveHonpenMatch.index !== undefined) {
    const before = s.slice(0, liveHonpenMatch.index);
    if (CLIP_SINGLE_YT_URL_RE.test(before)) {
      s =
        before +
        " " +
        s.slice(liveHonpenMatch.index + liveHonpenMatch[0].length);
    }
  }

  // 8. Post-source subsequent reference video blocks on single-perspective, non-compilation clips
  const isMultiClipTitleOrDesc =
    /(?:視点|POV|まとめ|集\b|今週の|Multi|反応集|比較|別視点)/i.test(title) ||
    /(?:▼別視点|別視点の元配信|POV\s*:)/i.test(s);
  if (!isMultiClipTitleOrDesc) {
    const firstSourceMatch = CLIP_FIRST_SOURCE_VIDEO_RE.exec(s);
    if (firstSourceMatch && firstSourceMatch.index !== undefined) {
      const splitIdx = firstSourceMatch.index + firstSourceMatch[0].length;
      const head = s.slice(0, splitIdx);
      const tail = s.slice(splitIdx);
      if (CLIP_TRAILING_REF_VIDEOS_RE.test(tail)) {
        s = head + tail.replace(CLIP_TRAILING_REF_VIDEOS_RE, " ");
      }
    }
  }

  return s;
}

/**
 * Guards single-source clips whose title/description only mention another liver
 * as a solo talk topic, solo impression target, or trailing SEO hashtag on a
 * solo reflection stream, without affecting multi-POV or real collab clips.
 */
function prepareSingleSourceClipInputsForCollab(
  input: {
    title: string;
    rawDescription: string;
    sanitizedDescription: string;
    hostLiverId: string;
  },
  livers: Liver[]
): {
  title: string;
  description: string;
  topicOnlyIds: Set<string>;
  preUrlIds: Set<string>;
} {
  const emptyTopicOnly = new Set<string>();
  const emptyPreUrl = new Set<string>();
  const urlsInSanitized = input.sanitizedDescription.match(URL_EXTRACT_RE)?.length ?? 0;
  const isMultiPerspective =
    /(?:視点|POV|集\b|今週の|Multi|反応集|比較|別視点)/i.test(input.title) ||
    (/まとめ/.test(input.title) && !/振り返り配信まとめ/.test(input.title)) ||
    /(?:▼別視点|別視点の元配信|POV\s*:)/i.test(input.rawDescription) ||
    urlsInSanitized >= 2;

  if (isMultiPerspective) {
    return {
      title: input.title,
      description: input.sanitizedDescription,
      topicOnlyIds: emptyTopicOnly,
      preUrlIds: emptyPreUrl,
    };
  }

  const firstUrlMatch = CLIP_SINGLE_YT_URL_RE.exec(input.sanitizedDescription);
  const preUrlSplitIdx =
    firstUrlMatch && firstUrlMatch.index !== undefined
      ? firstUrlMatch.index
      : input.sanitizedDescription.length;
  const preUrl = input.sanitizedDescription.slice(0, preUrlSplitIdx);
  const postUrl = input.sanitizedDescription.slice(preUrlSplitIdx);

  const narrativeTitle = input.title
    .replace(CLIP_PURE_HASHTAG_BRACKET_RE, " ")
    .replace(CLIP_HASHTAG_TOKEN_RE, " ");
  const topicClauses = Array.from(narrativeTitle.matchAll(CLIP_TOPIC_CLAUSE_RE), (m) => m[0]);
  const isSoloReflection =
    (/振り返り(?:配信)?/.test(narrativeTitle) &&
      !/(?:コラボ|ゲスト|凸)/.test(`${narrativeTitle} ${input.sanitizedDescription}`)) ||
    (/振り返り/.test(preUrl) &&
      !/(?:コラボ|ゲスト|凸)/.test(`${narrativeTitle} ${preUrl}`));
  const isSoloCheckpointRecap =
    /(?:Discord\s*Checkpoint|Checkpoint\s*20\d{2})/i.test(narrativeTitle) &&
    !/(?:コラボ|ゲスト|凸)/.test(`${narrativeTitle} ${input.sanitizedDescription}`);

  if (topicClauses.length === 0 && !isSoloReflection && !isSoloCheckpointRecap) {
    return {
      title: input.title,
      description: input.sanitizedDescription,
      topicOnlyIds: emptyTopicOnly,
      preUrlIds: emptyPreUrl,
    };
  }

  const outsideNarrative = narrativeTitle.replace(CLIP_TOPIC_CLAUSE_RE, " ");
  const outsideForTopicCheck = outsideNarrative.replace(CLIP_TRAILING_TAG_BRACKET_RE, " ");
  const inTopicIds =
    topicClauses.length > 0
      ? extractCollaborators(
          {
            title: topicClauses.join(" "),
            description: "",
            hostLiverId: input.hostLiverId,
            isMembersOnly: false,
          },
          livers
        ).participantIds
      : [];
  const inOutsideNarrative = extractCollaborators(
    {
      title: outsideForTopicCheck,
      description: "",
      hostLiverId: input.hostLiverId,
      isMembersOnly: false,
    },
    livers
  ).participantIds;
  const topicOnlyIds = new Set(
    inTopicIds.filter((id) => id !== input.hostLiverId && !inOutsideNarrative.includes(id))
  );

  const preUrlIds = new Set(
    extractCollaborators(
      {
        title: "",
        description: preUrl.replace(CLIP_TOPIC_CLAUSE_RE, " "),
        hostLiverId: input.hostLiverId,
        isMembersOnly: false,
      },
      livers
    ).participantIds
  );

  const preUrlHasCollab =
    /(?:コラボ|凸待ち|逆凸|ラジオ|VCR|GTA|MADTOWN|大会|杯|祭り|みんなで|\d+人で|with\b|w\/)/i.test(
      `${preUrl} ${outsideNarrative}`
    );
  const hasNonHostInPreUrl = Array.from(preUrlIds).some((id) => id !== input.hostLiverId);
  const hasNonHostInNarrativeOrPreUrl =
    inOutsideNarrative.some((id) => id !== input.hostLiverId) || hasNonHostInPreUrl;
  const finalTitle = topicClauses.length > 0 ? outsideNarrative : narrativeTitle;
  const stripSoloPostUrlNoise = isSoloReflection && !preUrlHasCollab && !hasNonHostInPreUrl;
  const sanitizedForFinal = stripSoloPostUrlNoise
    ? `${preUrl}${postUrl.replace(CLIP_POST_URL_CHANNEL_HANDLE_RE, " ")}`
    : input.sanitizedDescription;
  const finalDescription =
    topicOnlyIds.size > 0 ||
    (isSoloReflection && !preUrlHasCollab) ||
    (isSoloCheckpointRecap && !hasNonHostInNarrativeOrPreUrl)
      ? sanitizedForFinal
          .replace(CLIP_HASHTAG_TOKEN_RE, " ")
          .replace(CLIP_TOPIC_CLAUSE_RE, " ")
      : input.sanitizedDescription;

  return {
    title: finalTitle,
    description: finalDescription,
    topicOnlyIds,
    preUrlIds,
  };
}

export function extractClipMetadata(
  input: {
    title: string;
    description: string;
    sourceChannelKind: "liver" | "official_channel";
    sourceLiverId?: string;
    publishedAt: string;
    existingGameTag?: string;
  },
  livers: Liver[]
): { participantIds: string[]; gameTag?: string } {
  const extractionHostId =
    input.sourceChannelKind === "liver" && input.sourceLiverId
      ? input.sourceLiverId
      : "__official__";
  const cleanedDescriptionForCollab = sanitizeClipDescriptionForCollab(
    input.description,
    input.title
  );
  const prepared = prepareSingleSourceClipInputsForCollab(
    {
      title: input.title,
      rawDescription: input.description,
      sanitizedDescription: cleanedDescriptionForCollab,
      hostLiverId: extractionHostId,
    },
    livers
  );
  const extraction = extractCollaborators(
    {
      title: prepared.title,
      description: prepared.description,
      hostLiverId: extractionHostId,
      isMembersOnly: false,
    },
    livers
  );
  const combinedForNqrseCheck = `${input.title}\n${input.description}`;
  const isLikelyNqrseContext =
    extractionHostId !== "naru-naruse" &&
    !/成瀬鳴/.test(combinedForNqrseCheck) &&
    (/(?:^|\s)@nq2\b/i.test(input.description) ||
      /(?:VCR\s*(?:STORY|GTA)|#?VCRSTORY|MADTOWN)/i.test(combinedForNqrseCheck));
  const participantIds = extraction.participantIds.filter(
    (id) =>
      id !== "__official__" &&
      !(prepared.topicOnlyIds.has(id) && !prepared.preUrlIds.has(id)) &&
      !(isLikelyNqrseContext && id === "naru-naruse")
  );

  const gameTag = inferGameTag(
    `${input.title}\n${input.description.slice(0, 300)}`,
    input.existingGameTag,
    "live",
    {
      publishedAt: input.publishedAt,
      ...(input.sourceLiverId ? { hostLiverId: input.sourceLiverId } : {}),
    }
  );

  return {
    participantIds,
    ...(gameTag ? { gameTag } : {}),
  };
}

/**
 * Re-evaluates collaborator participants and game tags for auto-synced/polled
 * clips so extractor guard improvements apply to previously persisted entries.
 */
export function refreshAutoSyncedClipMetadata(
  clip: UnofficialClip,
  livers: Liver[]
): UnofficialClip {
  if (clip.addedVia !== "auto_sync" && clip.addedVia !== "poller") {
    return clip;
  }
  const { participantIds, gameTag } = extractClipMetadata(
    {
      title: clip.title,
      description: clip.description,
      sourceChannelKind: clip.sourceChannelKind,
      ...(clip.sourceLiverId ? { sourceLiverId: clip.sourceLiverId } : {}),
      publishedAt: clip.publishedAt,
    },
    livers
  );
  const next: UnofficialClip = {
    ...clip,
    participantIds,
  };
  if (gameTag) {
    next.gameTag = gameTag;
  } else {
    delete next.gameTag;
  }
  return next;
}

export function mergeClipsBalanced(
  clips: UnofficialClip[],
  maxTotal = 2000,
  maxPerChannel = 80
): UnofficialClip[] {
  const deduped = new Map<string, UnofficialClip>();
  for (const clip of clips) {
    const prev = deduped.get(clip.youtubeVideoId);
    if (!prev) {
      deduped.set(clip.youtubeVideoId, clip);
      continue;
    }
    // Prefer short over video when the same ID appears in multiple sources
    if (prev.mediaFormat === "video" && clip.mediaFormat === "short") {
      deduped.set(clip.youtubeVideoId, { ...prev, ...clip, mediaFormat: "short" });
    } else if (clip.publishedAt > prev.publishedAt) {
      deduped.set(clip.youtubeVideoId, { ...prev, ...clip, mediaFormat: prev.mediaFormat });
    }
  }

  const sorted = Array.from(deduped.values()).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
  if (sorted.length <= maxTotal) return sorted;

  const channelCounts = new Map<string, number>();
  const reserved: UnofficialClip[] = [];
  const overflow: UnofficialClip[] = [];

  for (const clip of sorted) {
    const bucketKey = `${clip.clipChannelId}::${clip.mediaFormat}`;
    const count = channelCounts.get(bucketKey) ?? 0;
    if (count < Math.ceil(maxPerChannel / 2)) {
      channelCounts.set(bucketKey, count + 1);
      reserved.push(clip);
    } else {
      overflow.push(clip);
    }
  }

  if (reserved.length >= maxTotal) {
    return reserved.slice(0, maxTotal);
  }
  return [...reserved, ...overflow.slice(0, maxTotal - reserved.length)].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
}

/**
 * Merges paginated unofficial clip pages without duplicate video IDs,
 * keeping newest-first publishedAt order.
 */
export function mergeUniqueClips(
  existing: UnofficialClip[],
  incoming: UnofficialClip[]
): UnofficialClip[] {
  const byVideoId = new Map<string, UnofficialClip>();
  for (const clip of existing) {
    byVideoId.set(clip.youtubeVideoId, clip);
  }
  for (const clip of incoming) {
    if (!byVideoId.has(clip.youtubeVideoId)) {
      byVideoId.set(clip.youtubeVideoId, clip);
    }
  }
  return Array.from(byVideoId.values()).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
}

export interface ClipFilterOptions {
  format?: "ALL" | ClipMediaFormat;
  sourceKind?: "ALL" | ClipSourceKind;
  query?: string;
  circleLiverIds?: ReadonlySet<string>;
  liverMap?: ReadonlyMap<string, Liver>;
}

/**
 * Filters unofficial clips by oshi-circle membership, media format, source kind,
 * and free-text query (matching title, channel name, game tag, and liver names/aliases).
 */
export function filterUnofficialClips(
  clips: UnofficialClip[],
  options: ClipFilterOptions
): UnofficialClip[] {
  const format = options.format ?? "ALL";
  const sourceKind = options.sourceKind ?? "ALL";
  const qLower = options.query?.trim().toLowerCase() ?? "";
  const circle = options.circleLiverIds;
  const liverMap = options.liverMap;

  return clips.filter((clip) => {
    if (circle) {
      const hitSource = clip.sourceLiverId ? circle.has(clip.sourceLiverId) : false;
      const hitParticipant = clip.participantIds.some((id) => circle.has(id));
      if (!hitSource && !hitParticipant) return false;
    }
    if (format !== "ALL" && clip.mediaFormat !== format) return false;
    if (sourceKind !== "ALL" && clip.sourceChannelKind !== sourceKind) return false;
    if (qLower) {
      const hitTitle = clip.title.toLowerCase().includes(qLower);
      const hitCh = clip.clipChannelName.toLowerCase().includes(qLower);
      const hitGame = (clip.gameTag ?? "").toLowerCase().includes(qLower);
      const hitParticipant = liverMap
        ? clip.participantIds.some((id) => {
            const liver = liverMap.get(id);
            if (!liver) return false;
            return (
              liver.nameJa.toLowerCase().includes(qLower) ||
              liver.nameEn.toLowerCase().includes(qLower) ||
              liver.aliases.some((alias) => alias.toLowerCase().includes(qLower))
            );
          })
        : false;
      if (!hitTitle && !hitCh && !hitGame && !hitParticipant) return false;
    }
    return true;
  });
}

export function buildClipsSnapshot(
  clips: UnofficialClip[],
  officialChannels: OfficialChannel[],
  options?: { version?: string; generatedAt?: string }
): ClipsSnapshot {
  const generatedAt = options?.generatedAt ?? new Date().toISOString();
  const datePart = generatedAt.slice(0, 10).replace(/-/g, "");
  const version = options?.version ?? `clips-${datePart}`;

  const sorted = [...clips].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const videoClips = sorted.filter((c) => c.mediaFormat === "video").length;
  const shortClips = sorted.filter((c) => c.mediaFormat === "short").length;
  const clipChannels = new Set(sorted.map((c) => c.clipChannelId)).size;
  const liverSourcedClips = sorted.filter((c) => c.sourceChannelKind === "liver").length;
  const officialChannelSourcedClips = sorted.filter(
    (c) => c.sourceChannelKind === "official_channel"
  ).length;

  return {
    version,
    generatedAt,
    stats: {
      totalClips: sorted.length,
      videoClips,
      shortClips,
      clipChannels,
      liverSourcedClips,
      officialChannelSourcedClips,
    },
    officialChannels,
    clips: sorted,
  };
}
