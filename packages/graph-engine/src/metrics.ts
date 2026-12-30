import type {
  LiverMetricsAggregate,
  MetricsSnapshot,
  StreamMetrics,
} from "@nijina/schema";
import { extractJsonObjectAfterMarker } from "./clips.js";

/** Reference FX rates converting 1 unit of currency into JPY. */
export const DEFAULT_FX_RATES_TO_JPY: Record<string, number> = {
  JPY: 1,
  USD: 155,
  EUR: 165,
  GBP: 195,
  CAD: 112,
  AUD: 100,
  NZD: 90,
  TWD: 4.8,
  HKD: 20,
  KRW: 0.11,
  SGD: 115,
  PHP: 2.7,
  IDR: 0.0098,
  THB: 4.5,
  MYR: 35,
  MXN: 7.8,
  BRL: 26,
  INR: 1.85,
  CHF: 175,
  PLN: 38,
  SEK: 14.5,
  NOK: 14,
  DKK: 22,
  CZK: 6.5,
  ARS: 0.15,
  CLP: 0.16,
  COP: 0.036,
  PEN: 41,
  VND: 0.0061,
  TRY: 4.4,
  SAR: 41,
  AED: 42,
};

const CURRENCY_PREFIX_PATTERNS: Array<[RegExp, string]> = [
  [/^(?:NT\$|TWD\s*)/i, "TWD"],
  [/^(?:HK\$|HKD\s*)/i, "HKD"],
  [/^(?:CA\$|CAD\s*)/i, "CAD"],
  [/^(?:AU\$|A\$|AUD\s*)/i, "AUD"],
  [/^(?:NZ\$|NZD\s*)/i, "NZD"],
  [/^(?:SG\$|S\$|SGD\s*)/i, "SGD"],
  [/^(?:US\$|USD\s*)/i, "USD"],
  [/^(?:MX\$|MXN\s*)/i, "MXN"],
  [/^(?:R\$|BRL\s*)/i, "BRL"],
  [/^(?:ARS\s*)/i, "ARS"],
  [/^(?:CLP\s*)/i, "CLP"],
  [/^(?:COP\s*)/i, "COP"],
  [/^(?:PEN\s*|S\/\s*)/i, "PEN"],
  [/^(?:MYR\s*|RM\s*)/i, "MYR"],
  [/^(?:IDR\s*|Rp\s*)/i, "IDR"],
  [/^(?:THB\s*|฿)/i, "THB"],
  [/^(?:PHP\s*|₱)/i, "PHP"],
  [/^(?:INR\s*|₹)/i, "INR"],
  [/^(?:KRW\s*|₩)/i, "KRW"],
  [/^(?:VND\s*|₫)/i, "VND"],
  [/^(?:CHF\s*)/i, "CHF"],
  [/^(?:PLN\s*|zł\s*)/i, "PLN"],
  [/^(?:SEK\s*)/i, "SEK"],
  [/^(?:NOK\s*)/i, "NOK"],
  [/^(?:DKK\s*)/i, "DKK"],
  [/^(?:CZK\s*|Kč\s*)/i, "CZK"],
  [/^(?:TRY\s*|₺)/i, "TRY"],
  [/^(?:SAR\s*)/i, "SAR"],
  [/^(?:AED\s*)/i, "AED"],
  [/^(?:GBP\s*|£)/i, "GBP"],
  [/^(?:EUR\s*|€)/i, "EUR"],
  [/^(?:JPY\s*|￥|¥)/i, "JPY"],
  [/^\$/i, "USD"],
];

export interface ParsedSuperChatAmount {
  currency: string;
  amount: number;
  amountJpy: number;
}

export function parseSuperChatAmount(
  rawText: string,
  fxRates: Record<string, number> = DEFAULT_FX_RATES_TO_JPY
): ParsedSuperChatAmount | null {
  if (!rawText) return null;
  const cleaned = rawText.replace(/\u00a0/g, " ").trim();
  if (!cleaned) return null;

  let currency: string | null = null;
  let numericPart = cleaned;

  for (const [pattern, code] of CURRENCY_PREFIX_PATTERNS) {
    if (pattern.test(cleaned)) {
      currency = code;
      numericPart = cleaned.replace(pattern, "").trim();
      break;
    }
  }

  // Handle trailing currency code or symbol (e.g., "10,00 €" or "500 JPY")
  if (!currency) {
    const trailingIso = cleaned.match(/^([\d.,\s]+)\s*([A-Z]{3}|€|£|￥|¥|₩|₹|₱|฿|₫|₺)$/);
    if (trailingIso) {
      numericPart = trailingIso[1]!.trim();
      const sym = trailingIso[2]!;
      const symMap: Record<string, string> = {
        "€": "EUR",
        "£": "GBP",
        "￥": "JPY",
        "¥": "JPY",
        "₩": "KRW",
        "₹": "INR",
        "₱": "PHP",
        "฿": "THB",
        "₫": "VND",
        "₺": "TRY",
      };
      currency = symMap[sym] ?? sym;
    }
  }

  if (!currency) return null;

  // Strip spaces; distinguish European decimal comma ("10,50") from thousands separator ("1,000")
  let normalized = numericPart.replace(/\s+/g, "");
  const commaCount = (normalized.match(/,/g) ?? []).length;
  const dotCount = (normalized.match(/\./g) ?? []).length;
  if (commaCount > 0 && dotCount === 0) {
    if (/,\d{2}$/.test(normalized) && commaCount === 1) {
      normalized = normalized.replace(",", ".");
    } else {
      normalized = normalized.replace(/,/g, "");
    }
  } else if (commaCount > 0 && dotCount > 0) {
    if (normalized.lastIndexOf(",") > normalized.lastIndexOf(".")) {
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = normalized.replace(/,/g, "");
    }
  }

  const amount = Number.parseFloat(normalized.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const rate = fxRates[currency] ?? 0;
  const amountJpy = rate > 0 ? Math.round(amount * rate) : 0;
  return {
    currency,
    amount,
    amountJpy,
  };
}

export function parseMembershipGiftCount(text: string): number {
  if (!text) return 1;
  const jaMatch =
    text.match(/ギフトを\s*([\d,]+)\s*(?:個|件)/) ??
    text.match(/([\d,]+)\s*(?:個|件)\s*(?:贈|プレゼント)/);
  if (jaMatch?.[1]) {
    const n = Number.parseInt(jaMatch[1].replace(/,/g, ""), 10);
    if (Number.isFinite(n) && n > 0 && n <= 1000) return n;
  }

  const enMatch =
    text.match(/(?:sent|gifted)\s+([\d,]+)\b/i) ??
    text.match(/\b([\d,]+)\s+(?:[a-z0-9_' -]+\s+)?gift\s+membership/i);
  if (enMatch?.[1]) {
    const n = Number.parseInt(enMatch[1].replace(/,/g, ""), 10);
    if (Number.isFinite(n) && n > 0 && n <= 1000) return n;
  }

  return 1;
}

export function parseCompactJapaneseOrEnglishCount(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const s = raw.replace(/\s+/g, " ").trim();
  if (!s) return undefined;

  const exactMatch = s.match(/(\d[\d,]*)/);
  const hasJaOku = /\d[\d.,]*\s*億/.test(s);
  const hasJaMan = /\d[\d.,]*\s*万/.test(s);
  const hasEnM = /\d[\d.,]*\s*M\b/i.test(s);
  const hasEnK = /\d[\d.,]*\s*K\b/i.test(s);

  if (hasJaOku) {
    const m = s.match(/([\d.,]+)\s*億/);
    if (m?.[1]) return Math.round(Number.parseFloat(m[1].replace(/,/g, "")) * 100_000_000);
  }
  if (hasJaMan) {
    const m = s.match(/([\d.,]+)\s*万/);
    if (m?.[1]) return Math.round(Number.parseFloat(m[1].replace(/,/g, "")) * 10_000);
  }
  if (hasEnM) {
    const m = s.match(/([\d.,]+)\s*M\b/i);
    if (m?.[1]) return Math.round(Number.parseFloat(m[1].replace(/,/g, "")) * 1_000_000);
  }
  if (hasEnK) {
    const m = s.match(/([\d.,]+)\s*K\b/i);
    if (m?.[1]) return Math.round(Number.parseFloat(m[1].replace(/,/g, "")) * 1_000);
  }

  if (exactMatch?.[1]) {
    const n = Number.parseInt(exactMatch[1].replace(/,/g, ""), 10);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return undefined;
}

export interface WatchPageMetrics {
  viewCount: number;
  likeCount?: number;
  durationSeconds?: number;
  isLiveNow: boolean;
  innertubeApiKey?: string;
  innertubeClientVersion?: string;
  chatReplayContinuation?: string;
}

export function parseWatchPageMetrics(html: string): WatchPageMetrics | null {
  if (!html) return null;

  let viewCount = 0;
  let durationSeconds: number | undefined;
  let isLiveNow = false;
  let hasPlayer = false;

  const prText =
    extractJsonObjectAfterMarker(html, "var ytInitialPlayerResponse =") ??
    extractJsonObjectAfterMarker(html, "ytInitialPlayerResponse =");
  if (prText) {
    try {
      const pr = JSON.parse(prText) as {
        videoDetails?: {
          viewCount?: string;
          lengthSeconds?: string;
          isLive?: boolean;
        };
      };
      if (pr.videoDetails) {
        hasPlayer = true;
        const vc = Number.parseInt(pr.videoDetails.viewCount ?? "0", 10);
        if (Number.isFinite(vc) && vc >= 0) viewCount = vc;
        const ds = Number.parseInt(pr.videoDetails.lengthSeconds ?? "", 10);
        if (Number.isFinite(ds) && ds >= 0) durationSeconds = ds;
        isLiveNow = pr.videoDetails.isLive === true;
      }
    } catch {
      // fall through
    }
  }

  if (!hasPlayer) {
    const vcFallback = html.match(/"viewCount":"(\d+)"/)?.[1];
    if (!vcFallback) return null;
    viewCount = Number.parseInt(vcFallback, 10) || 0;
  }

  let likeCount: number | undefined;
  let chatReplayContinuation: string | undefined;

  const ydText =
    extractJsonObjectAfterMarker(html, "var ytInitialData =") ??
    extractJsonObjectAfterMarker(html, "ytInitialData =");
  if (ydText) {
    try {
      const yd = JSON.parse(ydText) as {
        contents?: {
          twoColumnWatchNextResults?: {
            results?: {
              results?: {
                contents?: Array<{
                  videoPrimaryInfoRenderer?: {
                    videoActions?: {
                      menuRenderer?: {
                        topLevelButtons?: Array<{
                          segmentedLikeDislikeButtonViewModel?: {
                            likeButtonViewModel?: {
                              likeButtonViewModel?: {
                                toggleButtonViewModel?: {
                                  toggleButtonViewModel?: {
                                    defaultButtonViewModel?: {
                                      buttonViewModel?: {
                                        title?: string;
                                        accessibilityText?: string;
                                      };
                                    };
                                  };
                                };
                              };
                            };
                          };
                        }>;
                      };
                    };
                  };
                }>;
              };
            };
            conversationBar?: {
              liveChatRenderer?: {
                isReplay?: boolean;
                continuations?: Array<{
                  reloadContinuationData?: { continuation?: string };
                }>;
                header?: {
                  liveChatHeaderRenderer?: {
                    viewSelector?: {
                      sortFilterSubMenuRenderer?: {
                        subMenuItems?: Array<{
                          title?: string;
                          continuation?: {
                            reloadContinuationData?: { continuation?: string };
                          };
                        }>;
                      };
                    };
                  };
                };
              };
            };
          };
        };
      };

      const contents = yd.contents?.twoColumnWatchNextResults?.results?.results?.contents ?? [];
      const prim = contents.find((c) => c.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
      const likeVm = prim?.videoActions?.menuRenderer?.topLevelButtons?.find(
        (b) => b.segmentedLikeDislikeButtonViewModel
      )?.segmentedLikeDislikeButtonViewModel?.likeButtonViewModel?.likeButtonViewModel
        ?.toggleButtonViewModel?.toggleButtonViewModel?.defaultButtonViewModel?.buttonViewModel;

      if (likeVm) {
        likeCount =
          parseCompactJapaneseOrEnglishCount(likeVm.accessibilityText) ??
          parseCompactJapaneseOrEnglishCount(likeVm.title);
      }

      const lc = yd.contents?.twoColumnWatchNextResults?.conversationBar?.liveChatRenderer;
      if (lc && lc.isReplay === true) {
        // Use the primary liveChatRenderer continuation token (subMenuItems[1] returns HTTP 400 on get_live_chat_replay)
        chatReplayContinuation =
          lc.continuations?.[0]?.reloadContinuationData?.continuation ??
          lc.header?.liveChatHeaderRenderer?.viewSelector?.sortFilterSubMenuRenderer
            ?.subMenuItems?.[0]?.continuation?.reloadContinuationData?.continuation;
      }
    } catch {
      // ignore ytInitialData parse errors
    }
  }

  const innertubeApiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
  const innertubeClientVersion = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1];

  return {
    viewCount,
    ...(likeCount !== undefined ? { likeCount } : {}),
    ...(durationSeconds !== undefined ? { durationSeconds } : {}),
    isLiveNow,
    ...(innertubeApiKey ? { innertubeApiKey } : {}),
    ...(innertubeClientVersion ? { innertubeClientVersion } : {}),
    ...(chatReplayContinuation ? { chatReplayContinuation } : {}),
  };
}

export interface ChatReplayAccumulator {
  chatMessageCount: number;
  superChatCount: number;
  superStickerCount: number;
  superChatAmountJpy: number;
  currencyBreakdown: Record<string, number>;
  membershipGiftCount: number;
  membershipGiftEvents: number;
  membershipJoinCount: number;
}

export function createEmptyChatReplayAccumulator(): ChatReplayAccumulator {
  return {
    chatMessageCount: 0,
    superChatCount: 0,
    superStickerCount: 0,
    superChatAmountJpy: 0,
    currencyBreakdown: {},
    membershipGiftCount: 0,
    membershipGiftEvents: 0,
    membershipJoinCount: 0,
  };
}

function joinRunsText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const obj = node as { simpleText?: string; runs?: Array<{ text?: string }> };
  if (typeof obj.simpleText === "string") return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs.map((r) => (typeof r.text === "string" ? r.text : "")).join("");
  }
  return "";
}

export function accumulateChatReplayPage(
  payload: unknown,
  seenIds: Set<string>,
  acc: ChatReplayAccumulator,
  fxRates: Record<string, number> = DEFAULT_FX_RATES_TO_JPY
): { nextContinuation: string | null; itemsAdded: number } {
  const root = payload as {
    continuationContents?: {
      liveChatContinuation?: {
        actions?: Array<{
          replayChatItemAction?: {
            actions?: Array<{
              addChatItemAction?: {
                item?: Record<string, Record<string, unknown>>;
              };
            }>;
          };
        }>;
        continuations?: Array<{
          liveChatReplayContinuationData?: { continuation?: string };
        }>;
      };
    };
  };

  const lcc = root?.continuationContents?.liveChatContinuation;
  if (!lcc) return { nextContinuation: null, itemsAdded: 0 };

  let itemsAdded = 0;

  for (const action of lcc.actions ?? []) {
    const subActions = action.replayChatItemAction?.actions ?? [];
    for (const sa of subActions) {
      const item = sa.addChatItemAction?.item;
      if (!item) continue;

      const textMsg = item.liveChatTextMessageRenderer;
      if (textMsg) {
        const id = typeof textMsg.id === "string" ? textMsg.id : "";
        if (id && seenIds.has(id)) continue;
        if (id) seenIds.add(id);
        acc.chatMessageCount += 1;
        itemsAdded += 1;
        continue;
      }

      const paidMsg = item.liveChatPaidMessageRenderer;
      if (paidMsg) {
        const id = typeof paidMsg.id === "string" ? paidMsg.id : "";
        if (id && seenIds.has(id)) continue;
        if (id) seenIds.add(id);
        const amountText = joinRunsText(paidMsg.purchaseAmountText);
        const parsed = parseSuperChatAmount(amountText, fxRates);
        acc.superChatCount += 1;
        if (parsed) {
          acc.superChatAmountJpy += parsed.amountJpy;
          acc.currencyBreakdown[parsed.currency] =
            Math.round(((acc.currencyBreakdown[parsed.currency] ?? 0) + parsed.amount) * 100) / 100;
        }
        itemsAdded += 1;
        continue;
      }

      const paidSticker = item.liveChatPaidStickerRenderer;
      if (paidSticker) {
        const id = typeof paidSticker.id === "string" ? paidSticker.id : "";
        if (id && seenIds.has(id)) continue;
        if (id) seenIds.add(id);
        const amountText = joinRunsText(paidSticker.purchaseAmountText);
        const parsed = parseSuperChatAmount(amountText, fxRates);
        acc.superStickerCount += 1;
        if (parsed) {
          acc.superChatAmountJpy += parsed.amountJpy;
          acc.currencyBreakdown[parsed.currency] =
            Math.round(((acc.currencyBreakdown[parsed.currency] ?? 0) + parsed.amount) * 100) / 100;
        }
        itemsAdded += 1;
        continue;
      }

      const gift = item.liveChatSponsorshipsGiftPurchaseAnnouncementRenderer;
      if (gift) {
        const id = typeof gift.id === "string" ? gift.id : "";
        if (id && seenIds.has(id)) continue;
        if (id) seenIds.add(id);
        const header = (gift.header as { liveChatSponsorshipsHeaderRenderer?: { primaryText?: unknown } } | undefined)
          ?.liveChatSponsorshipsHeaderRenderer;
        const primaryText = joinRunsText(header?.primaryText);
        const count = parseMembershipGiftCount(primaryText);
        acc.membershipGiftEvents += 1;
        acc.membershipGiftCount += count;
        itemsAdded += 1;
        continue;
      }

      const joinItem = item.liveChatMembershipItemRenderer;
      if (joinItem) {
        const id = typeof joinItem.id === "string" ? joinItem.id : "";
        if (id && seenIds.has(id)) continue;
        if (id) seenIds.add(id);
        acc.membershipJoinCount += 1;
        itemsAdded += 1;
      }
    }
  }

  const nextContinuation =
    lcc.continuations?.[0]?.liveChatReplayContinuationData?.continuation ?? null;
  return { nextContinuation, itemsAdded };
}

export function buildMetricsSnapshot(
  items: StreamMetrics[],
  options?: {
    version?: string;
    generatedAt?: string;
    fxRatesBaseJpy?: Record<string, number>;
  }
): MetricsSnapshot {
  const generatedAt = options?.generatedAt ?? new Date().toISOString();
  const datePart = generatedAt.slice(0, 10).replace(/-/g, "");
  const version = options?.version ?? `metrics-${datePart}`;
  const fxRatesBaseJpy = options?.fxRatesBaseJpy ?? DEFAULT_FX_RATES_TO_JPY;

  const deduped = new Map<string, StreamMetrics>();
  for (const item of items) {
    const prev = deduped.get(item.youtubeVideoId);
    if (!prev || item.collectedAt >= prev.collectedAt) {
      deduped.set(item.youtubeVideoId, item);
    }
  }

  const streams = Array.from(deduped.values()).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );

  let replayCompleteStreams = 0;
  let replayPartialStreams = 0;
  let replayUnavailableStreams = 0;
  let totalViews = 0;
  let totalLikes = 0;
  let totalSuperChatJpy = 0;
  let totalSuperChatCount = 0;
  let totalSuperStickerCount = 0;
  let totalMembershipGifts = 0;
  let totalMembershipJoins = 0;
  let totalChatMessages = 0;

  const byLiver = new Map<
    string,
    LiverMetricsAggregate & { topStreamScore: number }
  >();

  for (const s of streams) {
    if (s.chatReplayStatus === "complete") replayCompleteStreams += 1;
    else if (s.chatReplayStatus === "partial") replayPartialStreams += 1;
    else if (s.chatReplayStatus === "unavailable") replayUnavailableStreams += 1;

    totalViews += s.viewCount;
    totalLikes += s.likeCount ?? 0;
    totalSuperChatJpy += s.superChatAmountJpy;
    totalSuperChatCount += s.superChatCount;
    totalSuperStickerCount += s.superStickerCount;
    totalMembershipGifts += s.membershipGiftCount;
    totalMembershipJoins += s.membershipJoinCount;
    totalChatMessages += s.chatMessageCount;

    const score = s.superChatAmountJpy * 1 + s.membershipGiftCount * 500 + s.viewCount * 0.01;
    let agg = byLiver.get(s.hostLiverId);
    if (!agg) {
      agg = {
        liverId: s.hostLiverId,
        measuredStreams: 0,
        replayScannedStreams: 0,
        totalViews: 0,
        totalLikes: 0,
        totalSuperChatJpy: 0,
        totalSuperChatCount: 0,
        totalSuperStickerCount: 0,
        totalMembershipGifts: 0,
        totalMembershipJoins: 0,
        totalChatMessages: 0,
        topStreamId: s.streamId,
        topStreamScore: score,
      };
      byLiver.set(s.hostLiverId, agg);
    }

    agg.measuredStreams += 1;
    if (s.chatReplayStatus === "complete" || s.chatReplayStatus === "partial") {
      agg.replayScannedStreams += 1;
    }
    agg.totalViews += s.viewCount;
    agg.totalLikes += s.likeCount ?? 0;
    agg.totalSuperChatJpy += s.superChatAmountJpy;
    agg.totalSuperChatCount += s.superChatCount;
    agg.totalSuperStickerCount += s.superStickerCount;
    agg.totalMembershipGifts += s.membershipGiftCount;
    agg.totalMembershipJoins += s.membershipJoinCount;
    agg.totalChatMessages += s.chatMessageCount;
    if (score > agg.topStreamScore) {
      agg.topStreamScore = score;
      agg.topStreamId = s.streamId;
    }
  }

  const liverRankings: LiverMetricsAggregate[] = Array.from(byLiver.values())
    .map(({ topStreamScore: _score, ...rest }) => rest)
    .sort((a, b) => {
      if (b.totalSuperChatJpy !== a.totalSuperChatJpy) {
        return b.totalSuperChatJpy - a.totalSuperChatJpy;
      }
      if (b.totalMembershipGifts !== a.totalMembershipGifts) {
        return b.totalMembershipGifts - a.totalMembershipGifts;
      }
      return b.totalViews - a.totalViews;
    });

  return {
    version,
    generatedAt,
    fxRatesBaseJpy,
    stats: {
      totalMeasuredStreams: streams.length,
      replayCompleteStreams,
      replayPartialStreams,
      replayUnavailableStreams,
      totalViews,
      totalLikes,
      totalSuperChatJpy,
      totalSuperChatCount,
      totalSuperStickerCount,
      totalMembershipGifts,
      totalMembershipJoins,
      totalChatMessages,
    },
    liverRankings,
    streams,
  };
}
