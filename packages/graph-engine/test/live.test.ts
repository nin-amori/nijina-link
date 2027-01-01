import { describe, expect, it } from "vitest";
import type { Liver } from "@nijina/schema";
import {
  buildLiveStreamsResponse,
  collectLiveGameTags,
  countLiveAndUpcomingByBranch,
  extractYouTubeVideoIdFromUrl,
  matchChannelNameToLiver,
  matchesLiveBranchFilter,
  parseNijisanjiStreamsHtml,
} from "../src/live.js";

const makeLiver = (overrides: Partial<Liver> & Pick<Liver, "id" | "nameJa" | "nameEn" | "branch">): Liver => ({
  slug: overrides.id,
  aliases: [],
  status: "active",
  debutDate: "2020-01-01",
  birthday: "01-01",
  colorHex: "#000000",
  oshiMark: "✨",
  youtubeChannelId: "UC0000000000000000000001",
  unitIds: [],
  summaryJa: "",
  summaryEn: "",
  ...overrides,
});

const SAMPLE_LIVERS: Liver[] = [
  makeLiver({ id: "yuhi-riri", nameJa: "夕陽リリ", nameEn: "Riri Yuhi", branch: "JP", aliases: ["リリ"] }),
  makeLiver({ id: "rin-shizuka", nameJa: "静凛", nameEn: "Rin Shizuka", branch: "JP", aliases: ["しずりん"] }),
  makeLiver({ id: "mashiro-meme", nameJa: "ましろ爻", nameEn: "Mashiro Meme", branch: "JP", aliases: ["ましろ"] }),
  makeLiver({ id: "alban-knox", nameJa: "アルバーン・ノックス", nameEn: "Alban Knox", branch: "EN" }),
  makeLiver({ id: "kanae", nameJa: "叶", nameEn: "Kanae", branch: "JP" }),
  makeLiver({ id: "kuzuha", nameJa: "葛葉", nameEn: "Kuzuha", branch: "JP" }),
  makeLiver({ id: "sara-hoshikawa", nameJa: "星川サラ", nameEn: "Sara Hoshikawa", branch: "JP" }),
];

function wrapNextData(streams: unknown[]): string {
  const payload = { props: { pageProps: { streams } } };
  return `<!DOCTYPE html><html><head></head><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(payload)}</script></body></html>`;
}

describe("live stream parser & liver matcher", () => {
  it("extracts YouTube video IDs from watch, youtu.be, live, and shorts URLs", () => {
    expect(extractYouTubeVideoIdFromUrl("https://www.youtube.com/watch?v=abcDEF12345&t=10")).toBe(
      "abcDEF12345"
    );
    expect(extractYouTubeVideoIdFromUrl("https://youtu.be/abcDEF12345")).toBe("abcDEF12345");
    expect(extractYouTubeVideoIdFromUrl("https://www.youtube.com/live/abcDEF12345")).toBe(
      "abcDEF12345"
    );
    expect(extractYouTubeVideoIdFromUrl("https://www.youtube.com/shorts/abcDEF12345")).toBe(
      "abcDEF12345"
    );
    expect(extractYouTubeVideoIdFromUrl("https://www.twitch.tv/videos/2974596870")).toBeUndefined();
  });

  it("matches JP, EN, reversed EN word order, aliases, and leaves official channels unmatched", () => {
    expect(matchChannelNameToLiver("Yuhi Riri Official", SAMPLE_LIVERS)?.id).toBe("yuhi-riri");
    expect(matchChannelNameToLiver("Shizuka Rin Official", SAMPLE_LIVERS)?.id).toBe("rin-shizuka");
    expect(matchChannelNameToLiver("ましろ", SAMPLE_LIVERS)?.id).toBe("mashiro-meme");
    expect(matchChannelNameToLiver("Alban Knox 【NIJISANJI EN】", SAMPLE_LIVERS)?.id).toBe(
      "alban-knox"
    );
    expect(matchChannelNameToLiver("Kanae Channel", SAMPLE_LIVERS)?.id).toBe("kanae");
    expect(matchChannelNameToLiver("にじさんじ", SAMPLE_LIVERS)).toBeNull();
    expect(matchChannelNameToLiver("NIJISANJI EN Official", SAMPLE_LIVERS)).toBeNull();
    expect(matchChannelNameToLiver("にじさんじ公式", SAMPLE_LIVERS)).toBeNull();
  });

  it("parses on_air and upcoming streams, excludes members-only/ended/stale/duplicate entries, and builds counts", () => {
    const nowMs = Date.parse("2027-01-01T16:00:00+09:00");
    const html = wrapNextData([
      {
        id: "live-old",
        title: "【APEX】年越しランク",
        url: "https://www.youtube.com/watch?v=LIVEold0001",
        "thumbnail-url": "https://i.ytimg.com/vi/LIVEold0001/maxresdefault.jpg",
        "start-at": "2027-01-01T12:00:00+09:00",
        "end-at": null,
        status: "on_air",
        platform: "youtube",
        channel: { name: "星川サラ / Sara Hoshikawa", "thumbnail-url": "https://yt3.ggpht.com/a=s88" },
      },
      {
        id: "live-new",
        title: "Happy New Year Stream!",
        url: "https://www.youtube.com/watch?v=LIVEnew0002",
        "start-at": "2027-01-01T15:30:00+09:00",
        "end-at": null,
        status: "on_air",
        platform: "youtube",
        channel: { name: "Alban Knox 【NIJISANJI EN】" },
      },
      {
        id: "live-twitch",
        title: "Twitch Live Test",
        url: "https://www.twitch.tv/nijisanjitest",
        "start-at": "2027-01-01T14:00:00+09:00",
        "end-at": null,
        status: "on_air",
        platform: "twitch",
        channel: { name: "にじさんじ" },
      },
      {
        id: "live-dup",
        title: "Duplicate URL",
        url: "https://www.youtube.com/watch?v=LIVEold0001",
        "start-at": "2027-01-01T12:05:00+09:00",
        "end-at": null,
        status: "on_air",
        platform: "youtube",
        channel: { name: "星川サラ / Sara Hoshikawa" },
      },
      {
        id: "live-members",
        title: "【メン限】新年会雑談",
        url: "https://www.youtube.com/watch?v=MEMBonly001",
        "start-at": "2027-01-01T15:00:00+09:00",
        "end-at": null,
        status: "on_air",
        platform: "youtube",
        channel: { name: "Kuzuha Channel" },
      },
      {
        id: "ended",
        title: "Already ended",
        url: "https://www.youtube.com/watch?v=ENDEDst0001",
        "start-at": "2027-01-01T10:00:00+09:00",
        "end-at": "2027-01-01T11:00:00+09:00",
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "Kanae Channel" },
      },
      {
        id: "stale-notice",
        title: "Old non-live notice",
        url: "https://www.youtube.com/watch?v=STALEnt0001",
        "start-at": "2026-12-31T23:45:00+09:00",
        "end-at": null,
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "Kanae Channel" },
      },
      {
        id: "upcoming-later",
        title: "Later stream",
        url: "https://www.youtube.com/watch?v=UPCMlat0002",
        "start-at": "2027-01-01T20:00:00+09:00",
        "end-at": null,
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "Kuzuha Channel" },
      },
      {
        id: "upcoming-soon",
        title: "Soon stream",
        url: "https://www.youtube.com/watch?v=UPCMsoo0001",
        "start-at": "2027-01-01T17:00:00+09:00",
        "end-at": null,
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "Kanae Channel" },
      },
    ]);

    const parsed = parseNijisanjiStreamsHtml(html, SAMPLE_LIVERS, nowMs);
    expect(parsed.live.map((s) => s.externalId)).toEqual([
      "live-new",
      "live-twitch",
      "live-old",
    ]);
    expect(parsed.live[0]?.branch).toBe("EN");
    expect(parsed.live[1]?.platform).toBe("twitch");
    expect(parsed.live[1]?.isOfficialChannel).toBe(true);
    expect(parsed.live[1]?.youtubeVideoId).toBeUndefined();
    expect(parsed.live[2]?.liverId).toBe("sara-hoshikawa");
    expect(parsed.live[2]?.youtubeVideoId).toBe("LIVEold0001");

    expect(parsed.upcoming.map((s) => s.externalId)).toEqual([
      "upcoming-soon",
      "upcoming-later",
    ]);

    const res = buildLiveStreamsResponse(parsed, {
      fetchedAt: "2027-01-01T07:00:00.000Z",
      source: "nijisanji_official",
    });
    expect(res.counts.live).toBe(3);
    expect(res.counts.upcoming).toBe(2);
    expect(res.counts.byBranch).toEqual({
      EN: 1,
      OFFICIAL: 1,
      JP: 1,
    });
    expect(res.stale).toBe(false);
  });

  it("counts live and upcoming streams by branch including official channels without live slots", () => {
    const nowMs = Date.parse("2027-01-01T16:00:00+09:00");
    const html = wrapNextData([
      {
        id: "live-jp",
        title: "JP Live",
        url: "https://www.youtube.com/watch?v=LIVEjp00001",
        "start-at": "2027-01-01T15:00:00+09:00",
        "end-at": null,
        status: "on_air",
        platform: "youtube",
        channel: { name: "Kanae Channel" },
      },
      {
        id: "upcoming-en",
        title: "EN Upcoming",
        url: "https://www.youtube.com/watch?v=UPCMen00001",
        "start-at": "2027-01-01T18:00:00+09:00",
        "end-at": null,
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "Alban Knox 【NIJISANJI EN】" },
      },
      {
        id: "upcoming-official",
        title: "Official Upcoming",
        url: "https://www.youtube.com/watch?v=UPCMof00001",
        "start-at": "2027-01-01T19:00:00+09:00",
        "end-at": null,
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "にじさんじ" },
      },
    ]);

    const parsed = parseNijisanjiStreamsHtml(html, SAMPLE_LIVERS, nowMs);
    const counts = countLiveAndUpcomingByBranch(parsed.live, parsed.upcoming);
    expect(counts.ALL).toEqual({ live: 1, upcoming: 2, total: 3 });
    expect(counts.JP).toEqual({ live: 1, upcoming: 0, total: 1 });
    expect(counts.EN).toEqual({ live: 0, upcoming: 1, total: 1 });
    expect(counts.OFFICIAL).toEqual({ live: 0, upcoming: 1, total: 1 });
    expect(counts["ex-ID"]).toEqual({ live: 0, upcoming: 0, total: 0 });
    expect(counts["ex-KR"]).toEqual({ live: 0, upcoming: 0, total: 0 });
  });

  it("matches branch filters and collects scoped game tags by frequency", () => {
    const nowMs = Date.parse("2027-01-01T16:00:00+09:00");
    const html = wrapNextData([
      {
        id: "jp-apex-1",
        title: "【APEX】年越しランク",
        url: "https://www.youtube.com/watch?v=JPapex00001",
        "start-at": "2027-01-01T15:00:00+09:00",
        "end-at": null,
        status: "on_air",
        platform: "youtube",
        channel: { name: "Kanae Channel" },
      },
      {
        id: "jp-apex-2",
        title: "【APEX】朝ランク",
        url: "https://www.youtube.com/watch?v=JPapex00002",
        "start-at": "2027-01-01T18:00:00+09:00",
        "end-at": null,
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "Kuzuha Channel" },
      },
      {
        id: "en-val",
        title: "【VALORANT】Ranked",
        url: "https://www.youtube.com/watch?v=ENval000001",
        "start-at": "2027-01-01T19:00:00+09:00",
        "end-at": null,
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "Alban Knox 【NIJISANJI EN】" },
      },
      {
        id: "off-mc",
        title: "【マイクラ】公式企画",
        url: "https://www.youtube.com/watch?v=OFFmc000001",
        "start-at": "2027-01-01T20:00:00+09:00",
        "end-at": null,
        status: "not_on_air",
        platform: "youtube",
        channel: { name: "にじさんじ" },
      },
    ]);

    const parsed = parseNijisanjiStreamsHtml(html, SAMPLE_LIVERS, nowMs);
    const allItems = [...parsed.live, ...parsed.upcoming];

    expect(collectLiveGameTags(allItems, 8)).toEqual([
      ["APEX Legends", 2],
      ["Minecraft", 1],
      ["VALORANT", 1],
    ]);

    const enItems = allItems.filter((item) => matchesLiveBranchFilter(item, "EN"));
    expect(collectLiveGameTags(enItems, 8)).toEqual([["VALORANT", 1]]);

    const officialItems = allItems.filter((item) => matchesLiveBranchFilter(item, "OFFICIAL"));
    expect(collectLiveGameTags(officialItems, 8)).toEqual([["Minecraft", 1]]);
  });

  it("throws when __NEXT_DATA__ script is missing", () => {
    expect(() => parseNijisanjiStreamsHtml("<html><body>no data</body></html>", SAMPLE_LIVERS)).toThrow(
      /__NEXT_DATA__/
    );
  });
});
