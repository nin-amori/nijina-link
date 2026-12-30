import { describe, expect, it } from "vitest";
import { MetricsSnapshotSchema } from "@nijina/schema";
import {
  accumulateChatReplayPage,
  buildMetricsSnapshot,
  createEmptyChatReplayAccumulator,
  parseCompactJapaneseOrEnglishCount,
  parseMembershipGiftCount,
  parseSuperChatAmount,
  parseWatchPageMetrics,
} from "../src/metrics.js";

describe("archive metrics & chat replay engine", () => {
  it("parses multi-currency Super Chat amounts and converts to reference JPY", () => {
    expect(parseSuperChatAmount("￥10,000")).toEqual({
      currency: "JPY",
      amount: 10000,
      amountJpy: 10000,
    });
    expect(parseSuperChatAmount("$20.00")).toEqual({
      currency: "USD",
      amount: 20,
      amountJpy: 3100,
    });
    expect(parseSuperChatAmount("NT$1,000")).toEqual({
      currency: "TWD",
      amount: 1000,
      amountJpy: 4800,
    });
    expect(parseSuperChatAmount("10,50 €")).toEqual({
      currency: "EUR",
      amount: 10.5,
      amountJpy: 1733,
    });
    expect(parseSuperChatAmount("₩50,000")).toEqual({
      currency: "KRW",
      amount: 50000,
      amountJpy: 5500,
    });
    expect(parseSuperChatAmount("invalid text")).toBeNull();
  });

  it("parses Japanese and English membership gift counts", () => {
    expect(
      parseMembershipGiftCount("七瀬 すず菜 のメンバーシップ ギフトを 10 個贈りました")
    ).toBe(10);
    expect(parseMembershipGiftCount("メンバーシップ ギフトを 1 個贈りました")).toBe(1);
    expect(parseMembershipGiftCount("User gifted 5 Channel gift memberships")).toBe(5);
    expect(parseMembershipGiftCount("Sent 20 gift memberships")).toBe(20);
    expect(parseMembershipGiftCount("ギフトを贈りました")).toBe(1);
  });

  it("parses exact and compact view/like counts", () => {
    expect(parseCompactJapaneseOrEnglishCount("他 2,398 人もこの動画を高く評価しました")).toBe(
      2398
    );
    expect(parseCompactJapaneseOrEnglishCount("1.2万")).toBe(12000);
    expect(parseCompactJapaneseOrEnglishCount("3.5K")).toBe(3500);
    expect(parseCompactJapaneseOrEnglishCount("1.4M")).toBe(1400000);
  });

  it("extracts viewCount, exact likeCount, duration, and All Chat Replay continuation from watch HTML", () => {
    const pr = {
      videoDetails: {
        viewCount: "192283",
        lengthSeconds: "29054",
        isLive: false,
      },
    };
    const yd = {
      contents: {
        twoColumnWatchNextResults: {
          results: {
            results: {
              contents: [
                {
                  videoPrimaryInfoRenderer: {
                    videoActions: {
                      menuRenderer: {
                        topLevelButtons: [
                          {
                            segmentedLikeDislikeButtonViewModel: {
                              likeButtonViewModel: {
                                likeButtonViewModel: {
                                  toggleButtonViewModel: {
                                    toggleButtonViewModel: {
                                      defaultButtonViewModel: {
                                        buttonViewModel: {
                                          title: "2398",
                                          accessibilityText: "他 2,398 人もこの動画を高く評価しました",
                                        },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        ],
                      },
                    },
                  },
                },
              ],
            },
          },
          conversationBar: {
            liveChatRenderer: {
              isReplay: true,
              continuations: [{ reloadContinuationData: { continuation: "TOP_CONT" } }],
              header: {
                liveChatHeaderRenderer: {
                  viewSelector: {
                    sortFilterSubMenuRenderer: {
                      subMenuItems: [
                        {
                          title: "上位のチャットのリプレイ",
                          continuation: { reloadContinuationData: { continuation: "TOP_CONT" } },
                        },
                        {
                          title: "チャットのリプレイ",
                          continuation: { reloadContinuationData: { continuation: "ALL_CONT" } },
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
    };

    const html = `<script>"INNERTUBE_API_KEY":"TESTKEY","INNERTUBE_CLIENT_VERSION":"2.20261222.00.00"; var ytInitialPlayerResponse = ${JSON.stringify(
      pr
    )}; var ytInitialData = ${JSON.stringify(yd)};</script>`;

    const parsed = parseWatchPageMetrics(html);
    expect(parsed).toEqual({
      viewCount: 192283,
      likeCount: 2398,
      durationSeconds: 29054,
      isLiveNow: false,
      innertubeApiKey: "TESTKEY",
      innertubeClientVersion: "2.20261222.00.00",
      chatReplayContinuation: "TOP_CONT",
    });
  });

  it("accumulates chat replay pages with ID deduplication and builds liver rankings", () => {
    const acc = createEmptyChatReplayAccumulator();
    const seen = new Set<string>();
    const payload = {
      continuationContents: {
        liveChatContinuation: {
          actions: [
            {
              replayChatItemAction: {
                actions: [
                  { addChatItemAction: { item: { liveChatTextMessageRenderer: { id: "m1" } } } },
                  { addChatItemAction: { item: { liveChatTextMessageRenderer: { id: "m1" } } } },
                  {
                    addChatItemAction: {
                      item: {
                        liveChatPaidMessageRenderer: {
                          id: "sc1",
                          purchaseAmountText: { simpleText: "￥5,000" },
                        },
                      },
                    },
                  },
                  {
                    addChatItemAction: {
                      item: {
                        liveChatPaidStickerRenderer: {
                          id: "st1",
                          purchaseAmountText: { simpleText: "$10.00" },
                        },
                      },
                    },
                  },
                  {
                    addChatItemAction: {
                      item: {
                        liveChatSponsorshipsGiftPurchaseAnnouncementRenderer: {
                          id: "g1",
                          header: {
                            liveChatSponsorshipsHeaderRenderer: {
                              primaryText: {
                                runs: [{ text: "メンバーシップ ギフトを 5 個贈りました" }],
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                  { addChatItemAction: { item: { liveChatMembershipItemRenderer: { id: "j1" } } } },
                ],
              },
            },
          ],
          continuations: [{ liveChatReplayContinuationData: { continuation: "NEXT_CONT" } }],
        },
      },
    };

    const res = accumulateChatReplayPage(payload, seen, acc);
    expect(res.nextContinuation).toBe("NEXT_CONT");
    expect(acc).toEqual({
      chatMessageCount: 1,
      superChatCount: 1,
      superStickerCount: 1,
      superChatAmountJpy: 6550,
      currencyBreakdown: { JPY: 5000, USD: 10 },
      membershipGiftCount: 5,
      membershipGiftEvents: 1,
      membershipJoinCount: 1,
    });

    const snap = MetricsSnapshotSchema.parse(
      buildMetricsSnapshot([
        {
          youtubeVideoId: "vid00000001",
          streamId: "rss-vid00000001",
          hostLiverId: "kanae",
          title: "Test Archive",
          publishedAt: "2026-12-29T10:00:00Z",
          mediaFormat: "stream",
          viewCount: 50000,
          likeCount: 3000,
          durationSeconds: 7200,
          chatReplayStatus: "complete",
          ...acc,
          replayPagesScanned: 12,
          collectedAt: "2026-12-30T15:00:00Z",
        },
      ])
    );

    expect(snap.stats.totalSuperChatJpy).toBe(6550);
    expect(snap.stats.totalMembershipGifts).toBe(5);
    expect(snap.liverRankings[0]!.liverId).toBe("kanae");
  });
});
