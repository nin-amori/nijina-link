import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { stringify as stringifyYaml } from "yaml";
import type { Liver, OfficialChannel, UnofficialClip } from "@nijina/schema";
import {
  buildClipsSnapshot,
  buildOfficialChannelRegistry,
  classifyClipMediaFormat,
  extractSourceVideoUrlsFromDescription,
  filterUnofficialClips,
  mergeClipsBalanced,
  mergeUniqueClips,
  parseSearchResultsHtml,
  parseWatchPageMetadata,
  refreshAutoSyncedClipMetadata,
  verifyUnofficialClipCandidate,
} from "../src/clips.js";
import { loadMasterDataset, loadOfficialChannels, loadUnofficialClips } from "../src/loader.js";

const ACTIVE_LIVER: Liver = {
  id: "kanae",
  slug: "kanae",
  nameJa: "叶",
  nameEn: "Kanae",
  aliases: ["かなかな"],
  branch: "JP",
  status: "active",
  debutDate: "2018-05-02",
  birthday: "07-07",
  colorHex: "#A8D8EA",
  oshiMark: "🔫",
  youtubeChannelId: "UCspv01oxUFf_MTSipURRhkA",
  unitIds: [],
  summaryJa: "",
  summaryEn: "",
};

const GRADUATED_LIVER: Liver = {
  id: "mayuzumi-kai",
  slug: "mayuzumi-kai",
  nameJa: "黛灰",
  nameEn: "Mayuzumi Kai",
  aliases: ["まゆゆ"],
  branch: "JP",
  status: "graduated",
  debutDate: "2019-07-24",
  graduatedDate: "2022-07-28",
  birthday: "09-28",
  colorHex: "#2D3748",
  oshiMark: "💻",
  youtubeChannelId: "UCb5JxV6vKlYVknoJB8TnyYg",
  unitIds: [],
  summaryJa: "",
  summaryEn: "",
};

const OFFICIAL_CHANNELS: OfficialChannel[] = [
  {
    id: "nijisanji-official",
    nameJa: "にじさんじ",
    nameEn: "NIJISANJI Official",
    branch: "JP",
    kind: "branch",
    youtubeChannelId: "UCX7YkU9nEeaoZbkVLVajcMg",
    youtubeHandle: "@nijisanji",
  },
  {
    id: "rof-mao-official",
    nameJa: "ROF-MAO",
    nameEn: "ROF-MAO",
    branch: "JP",
    kind: "official_unit",
    youtubeChannelId: "UCwi4P78SVunSYAGrvC9aKcw",
    youtubeHandle: "@ROFMAO",
  },
];

const LIVERS = [ACTIVE_LIVER, GRADUATED_LIVER];
const REGISTRY = buildOfficialChannelRegistry(LIVERS, OFFICIAL_CHANNELS);
const UNOFFICIAL_CLIPPER_ID = "UCclipperTestChannel00001";

describe("unofficial clip extraction & verification", () => {
  it("extracts YouTube video URLs across formats, ignores channels & ownVideoId, and prioritizes source cues", () => {
    const desc = [
      "お借りしたBGM https://www.youtube.com/watch?v=BGMvideo001&t=10s",
      "チャンネルはこちら https://www.youtube.com/@SomeClipper",
      "チャンネルID https://www.youtube.com/channel/UCclipperTestChannel00001",
      "プレイリストのみ https://www.youtube.com/playlist?list=PL123456",
      "この動画自体 https://youtu.be/OWNvideo001",
      "▼元配信はこちら！",
      "https://www.youtube.com/live/SRCvideo001?si=abc123",
      "こちらも参考: https://m.youtube.com/watch?v=SRCvideo002&feature=share",
      "ショート元: https://www.youtube.com/shorts/SRCvideo003",
      "埋め込み: https://www.youtube.com/embed/SRCvideo004",
      "短縮: https://youtu.be/SRCvideo005?t=42",
    ].join("\n");

    const extracted = extractSourceVideoUrlsFromDescription(desc, "OWNvideo001");
    expect(extracted.map((x) => x.videoId)).toEqual([
      "SRCvideo001",
      "BGMvideo001",
      "SRCvideo002",
      "SRCvideo003",
      "SRCvideo004",
      "SRCvideo005",
    ]);
    expect(extracted[0]).toEqual({
      videoId: "SRCvideo001",
      url: "https://www.youtube.com/live/SRCvideo001?si=abc123",
      canonicalUrl: "https://www.youtube.com/watch?v=SRCvideo001",
      hasSourceCue: true,
    });
    expect(extracted[1]!.hasSourceCue).toBe(false);
    expect(extracted[extracted.length - 1]!.hasSourceCue).toBe(false);
  });

  it("parses watch page metadata even when description contains '};' characters", () => {
    const playerResponse = {
      videoDetails: {
        videoId: "CLPvideo001",
        title: "叶の爆笑シーン【にじさんじ切り抜き】",
        shortDescription: "コード例: const a = {}; 元配信: https://www.youtube.com/watch?v=SRCvideo001",
        channelId: UNOFFICIAL_CLIPPER_ID,
        author: "テスト切り抜きch",
        isLiveContent: false,
      },
      microformat: {
        playerMicroformatRenderer: {
          publishDate: "2026-12-29T10:00:00-08:00",
          canonicalUrl: "https://www.youtube.com/shorts/CLPvideo001",
          isShortsEligible: true,
          ownerChannelName: "テスト切り抜きch",
          externalChannelId: UNOFFICIAL_CLIPPER_ID,
        },
      },
    };
    const html = `<html><head></head><body><script>var ytInitialPlayerResponse = ${JSON.stringify(
      playerResponse
    )};var extra = 1;</script></body></html>`;

    const meta = parseWatchPageMetadata(html);
    expect(meta).not.toBeNull();
    expect(meta!.videoId).toBe("CLPvideo001");
    expect(meta!.channelId).toBe(UNOFFICIAL_CLIPPER_ID);
    expect(meta!.isShortsEligible).toBe(true);
    expect(meta!.description).toContain("SRCvideo001");
    expect(classifyClipMediaFormat(meta!)).toBe("short");
  });

  it("parses search results HTML for both regular videos and Shorts", () => {
    const ytInitialData = {
      contents: [
        {
          videoRenderer: {
            videoId: "VIDsearch01",
            navigationEndpoint: {
              commandMetadata: { webCommandMetadata: { url: "/watch?v=VIDsearch01" } },
            },
          },
        },
        {
          reelItemRenderer: {
            videoId: "SHRTsrch001",
          },
        },
        {
          shortsLockupViewModel: {
            entityId: "shorts-shelf-item-SHRTsrch002",
            onTap: { url: "/shorts/SHRTsrch002" },
          },
        },
      ],
    };
    const html = `<script>var ytInitialData = ${JSON.stringify(ytInitialData)};</script>`;
    const parsed = parseSearchResultsHtml(html);
    expect(parsed).toEqual([
      { videoId: "VIDsearch01", hintedFormat: "video" },
      { videoId: "SHRTsrch001", hintedFormat: "short" },
      { videoId: "SHRTsrch002", hintedFormat: "short" },
    ]);
  });

  it("accepts unofficial clip video sourced from an active liver", async () => {
    const res = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPvideo002",
        title: "叶の神プレイまとめ【切り抜き】",
        description: "元配信: https://www.youtube.com/live/SRCkanae001",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "切り抜き職人",
        publishedAt: "2026-12-30T01:00:00Z",
        defaultFormat: "video",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        knownStreamByVideoId: new Map([
          ["SRCkanae001", { streamId: "rss-SRCkanae001", channelId: ACTIVE_LIVER.youtubeChannelId }],
        ]),
        resolveSourceVideoChannel: async () => {
          throw new Error("Should not hit network when knownStreamByVideoId matches");
        },
      }
    );

    expect(res.accepted).toBe(true);
    if (!res.accepted) return;
    expect(res.clip.mediaFormat).toBe("video");
    expect(res.clip.sourceChannelKind).toBe("liver");
    expect(res.clip.sourceLiverId).toBe("kanae");
    expect(res.clip.sourceStreamId).toBe("rss-SRCkanae001");
    expect(res.clip.participantIds).toContain("kanae");
    expect(res.clip.isMembersOnly).toBe(false);
  });

  it("accepts unofficial clip Short sourced from a graduated liver", async () => {
    const res = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPshort001",
        title: "伝説の黛灰の名言 #shorts",
        description: "切り抜き元 https://youtu.be/SRCmayu0001",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "思い出切り抜き",
        publishedAt: "2026-12-29T00:00:00Z",
        isShortsEligible: true,
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        resolveSourceVideoChannel: async (id) =>
          id === "SRCmayu0001" ? GRADUATED_LIVER.youtubeChannelId : null,
      }
    );

    expect(res.accepted).toBe(true);
    if (!res.accepted) return;
    expect(res.clip.mediaFormat).toBe("short");
    expect(res.clip.sourceChannelKind).toBe("liver");
    expect(res.clip.sourceLiverId).toBe("mayuzumi-kai");
  });

  it("accepts unofficial clip sourced from official NIJISANJI or unit channels", async () => {
    for (const ch of OFFICIAL_CHANNELS) {
      const res = await verifyUnofficialClipCandidate(
        {
          videoId: "CLPoff00001",
          title: "公式企画の神シーン切り抜き",
          description: "元動画 https://www.youtube.com/watch?v=SRCoff00001",
          clipChannelId: UNOFFICIAL_CLIPPER_ID,
          clipChannelName: "公式ファン切り抜き",
          publishedAt: "2026-12-28T00:00:00Z",
        },
        {
          livers: LIVERS,
          officialRegistry: REGISTRY,
          resolveSourceVideoChannel: async () => ch.youtubeChannelId,
        }
      );

      expect(res.accepted).toBe(true);
      if (!res.accepted) continue;
      expect(res.clip.sourceChannelKind).toBe("official_channel");
      expect(res.clip.sourceOfficialChannelId).toBe(ch.id);
      expect(res.clip.sourceLiverId).toBeUndefined();
    }
  });

  it("accepts when 1st URL is non-official BGM and 2nd URL is official liver stream", async () => {
    const res = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPmulti001",
        title: "叶の面白トーク切り抜き",
        description:
          "BGM: https://www.youtube.com/watch?v=BGMnonOff01\nアーカイブ: https://www.youtube.com/watch?v=SRCliver001",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "切り抜きch",
        publishedAt: "2026-12-28T12:00:00Z",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        resolveSourceVideoChannel: async (id) => {
          if (id === "BGMnonOff01") return "UCnonOfficialBGMChannel01";
          if (id === "SRCliver001") return ACTIVE_LIVER.youtubeChannelId;
          return null;
        },
      }
    );

    expect(res.accepted).toBe(true);
    if (!res.accepted) return;
    expect(res.clip.sourceVideoId).toBe("SRCliver001");
  });

  it("rejects clips without source URL, from non-official source, by official channels, or members-only", async () => {
    const noUrl = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPrej00001",
        title: "URLなし切り抜き",
        description: "楽しかった！ #にじさんじ",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "ch",
        publishedAt: "2026-12-30T00:00:00Z",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        resolveSourceVideoChannel: async () => ACTIVE_LIVER.youtubeChannelId,
      }
    );
    expect(noUrl).toEqual({ accepted: false, reason: "no_source_video_url" });

    const nonOfficialSource = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPrej00002",
        title: "別事務所切り抜き",
        description: "元配信 https://www.youtube.com/watch?v=SRCother001",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "ch",
        publishedAt: "2026-12-30T00:00:00Z",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        resolveSourceVideoChannel: async () => "UCotherAgencyChannel00001",
      }
    );
    expect(nonOfficialSource).toEqual({
      accepted: false,
      reason: "source_channel_not_official",
    });

    const officialUpload = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPrej00003",
        title: "本人ショート切り抜き",
        description: "元配信 https://www.youtube.com/watch?v=SRCkanae001",
        clipChannelId: ACTIVE_LIVER.youtubeChannelId,
        clipChannelName: "Kanae Channel",
        publishedAt: "2026-12-30T00:00:00Z",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        resolveSourceVideoChannel: async () => ACTIVE_LIVER.youtubeChannelId,
      }
    );
    expect(officialUpload).toEqual({ accepted: false, reason: "official_channel_upload" });

    const membersOnly = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPrej00004",
        title: "【メン限】切り抜き",
        description: "元配信 https://www.youtube.com/watch?v=SRCkanae001",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "ch",
        publishedAt: "2026-12-30T00:00:00Z",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        resolveSourceVideoChannel: async () => ACTIVE_LIVER.youtubeChannelId,
      }
    );
    expect(membersOnly).toEqual({ accepted: false, reason: "members_only" });
  });

  it("merges clips preferring short over video and builds accurate snapshot stats", () => {
    const base: UnofficialClip = {
      id: "clip-CLPmerge001",
      youtubeVideoId: "CLPmerge001",
      title: "Merge Test",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "ch",
      sourceVideoId: "SRCkanae001",
      sourceVideoUrl: "https://www.youtube.com/watch?v=SRCkanae001",
      sourceChannelId: ACTIVE_LIVER.youtubeChannelId,
      sourceChannelKind: "liver",
      sourceLiverId: "kanae",
      participantIds: ["kanae"],
      publishedAt: "2026-12-29T00:00:00Z",
      isMembersOnly: false,
      addedVia: "auto_sync",
    };

    const merged = mergeClipsBalanced([
      base,
      { ...base, mediaFormat: "short" },
      {
        ...base,
        id: "clip-CLPmerge002",
        youtubeVideoId: "CLPmerge002",
        sourceChannelId: OFFICIAL_CHANNELS[0]!.youtubeChannelId,
        sourceChannelKind: "official_channel",
        sourceLiverId: undefined,
        sourceOfficialChannelId: OFFICIAL_CHANNELS[0]!.id,
      },
    ]);

    expect(merged).toHaveLength(2);
    expect(merged.find((c) => c.youtubeVideoId === "CLPmerge001")?.mediaFormat).toBe("short");

    const snap = buildClipsSnapshot(merged, OFFICIAL_CHANNELS);
    expect(snap.stats).toEqual({
      totalClips: 2,
      videoClips: 1,
      shortClips: 1,
      clipChannels: 1,
      liverSourcedClips: 1,
      officialChannelSourcedClips: 1,
    });
  });

  it("loads repository official-channels.yaml cleanly and validates unofficial clip integrity", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoOfficial = loadOfficialChannels(repoDataDir);
    expect(repoOfficial.length).toBeGreaterThanOrEqual(10);
    expect(repoOfficial.some((c) => c.youtubeChannelId === "UCX7YkU9nEeaoZbkVLVajcMg")).toBe(true);

    const tmp = mkdtempSync(join(tmpdir(), "nijina-clips-test-"));
    try {
      mkdirSync(join(tmp, "channels"), { recursive: true });
      mkdirSync(join(tmp, "clips"), { recursive: true });
      writeFileSync(join(tmp, "channels", "official-channels.yaml"), stringifyYaml(OFFICIAL_CHANNELS));
      writeFileSync(
        join(tmp, "clips", "unofficial-clips.yaml"),
        stringifyYaml([
          {
            id: "clip-BADoff00001",
            youtubeVideoId: "BADoff00001",
            title: "Should fail",
            description: "",
            mediaFormat: "video",
            clipChannelId: ACTIVE_LIVER.youtubeChannelId,
            clipChannelName: "Official",
            sourceVideoId: "SRCkanae001",
            sourceVideoUrl: "https://www.youtube.com/watch?v=SRCkanae001",
            sourceChannelId: ACTIVE_LIVER.youtubeChannelId,
            sourceChannelKind: "liver",
            sourceLiverId: "kanae",
            participantIds: ["kanae"],
            publishedAt: "2026-12-30T00:00:00Z",
            isMembersOnly: false,
            addedVia: "auto_sync",
          },
        ])
      );
      expect(() => loadUnofficialClips(tmp, LIVERS, OFFICIAL_CHANNELS)).toThrow(
        /Official channel upload prohibited/
      );
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("refreshes auto_sync/poller clips to drop false-positive permission footers and generic まる matches", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const stalePolledClip: UnofficialClip = {
      id: "clip-TESTperm001",
      youtubeVideoId: "TESTperm001",
      title: "【VCR STORY】まるくんの風呂キャンに説法【ルンルン/Kanae/日向まる】",
      description: "元配信 https://www.youtube.com/watch?v=ev9ERAojeHE\n勇気ちひろさん切り抜き許諾済み",
      mediaFormat: "short",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "ev9ERAojeHE",
      sourceVideoUrl: "https://www.youtube.com/watch?v=ev9ERAojeHE",
      sourceChannelId: "UCzNXpqpdvlibmNc1JpM1o4g",
      sourceChannelKind: "liver",
      sourceLiverId: "lunlun",
      participantIds: ["lunlun", "kanae", "ars-almal", "chihiro-yuki"],
      publishedAt: "2026-12-30T00:00:00Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    const refreshed = refreshAutoSyncedClipMetadata(stalePolledClip, repoLivers);
    expect(refreshed.participantIds).toEqual(["lunlun", "kanae"]);
    expect(refreshed.gameTag).toBe("GTA V");
  });

  it("refreshes auto_sync/poller clips to capture 不破＆, えびお, 渡会, ひまわり, レイン, and リオン", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const vcrClip: UnofficialClip = {
      id: "clip-TESTvcr001",
      youtubeVideoId: "TESTvcr001",
      title:
        "【VCR STORY/不破＆葛葉視点】最終日！カオスな結婚式【切り抜き/にじさんじ/メロコ/えびお/りりむ/渡会/ひまわり/レイン/リオン/GTA】",
      description: "本編 https://www.youtube.com/watch?v=kV5lU7LDiEg",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "kV5lU7LDiEg",
      sourceVideoUrl: "https://www.youtube.com/watch?v=kV5lU7LDiEg",
      sourceChannelId: "UCSFCh5NL4qXrAy9u-u2lX3g",
      sourceChannelKind: "liver",
      sourceLiverId: "kuzuha",
      participantIds: ["kuzuha", "meloco-kyoran", "ririmu-makaino"],
      publishedAt: "2026-12-31T00:06:11Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    const refreshed = refreshAutoSyncedClipMetadata(vcrClip, repoLivers);
    expect(refreshed.participantIds.sort()).toEqual([
      "ex-albio",
      "hibari-watarai",
      "himawari-honma",
      "kuzuha",
      "lain-paterson",
      "meloco-kyoran",
      "minato-fuwa",
      "rion-takamiya",
      "ririmu-makaino",
    ]);
    expect(refreshed.gameTag).toBe("GTA V");
  });

  it("refreshes MADTOWNβ clips to drop external 如月れん -Ren kisaragi- false positive and infer GTA V", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const madtownClip: UnofficialClip = {
      id: "clip-TESTmadtown01",
      youtubeVideoId: "TESTmadt01",
      title: "【MADTOWNβ】エクスにチェイスの仕方を教わる伊波【にじさんじ/伊波ライ/エクス・アルビオ/クロノア/如月れん】",
      description:
        "元動画 https://www.youtube.com/live/eyZRRSJ700I\nエクス・アルビオ -Ex Albio- https://www.youtube.com/@ExAlbio\n如月れん -Ren kisaragi- https://www.youtube.com/@ren_kisaragi__",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "eyZRRSJ700I",
      sourceVideoUrl: "https://www.youtube.com/watch?v=eyZRRSJ700I",
      sourceChannelId: "UCX7YkU9nEeaoZbkVLVajcMg",
      sourceChannelKind: "liver",
      sourceLiverId: "rai-inami",
      participantIds: ["rai-inami", "ren-zotto", "ex-albio"],
      publishedAt: "2026-12-30T00:00:00Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    const refreshed = refreshAutoSyncedClipMetadata(madtownClip, repoLivers);
    expect(refreshed.participantIds.sort()).toEqual(["ex-albio", "rai-inami"]);
    expect(refreshed.gameTag).toBe("GTA V");
  });

  it("refreshes clips to capture #めろこ and infer #pukey, CODENAMES ONLINE, and #テイルズオブジアビス", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const merokoClip: UnofficialClip = {
      id: "clip-TESTmeroko1",
      youtubeVideoId: "TESTmeroko1",
      title:
        "因縁の相手に罵られ、怒りの自己紹介を繰り出すちょま！！【#にじさんじ切り抜き #shorts #Vtuber #ルンルン #リモ先 #めろこ #にじさんじ 】",
      description: "▼元の配信はこちら 【VCR STORY】今日が終わりませんように【ルンルン/にじさんじ】",
      mediaFormat: "short",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "6uo97zNC3Hw",
      sourceVideoUrl: "https://www.youtube.com/watch?v=6uo97zNC3Hw",
      sourceChannelId: "UCzNXpqpdvlibmNc1JpM1o4g",
      sourceChannelKind: "liver",
      sourceLiverId: "lunlun",
      participantIds: ["lunlun"],
      publishedAt: "2026-12-31T08:00:07Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    const refreshedMeroko = refreshAutoSyncedClipMetadata(merokoClip, repoLivers);
    expect(refreshedMeroko.participantIds.sort()).toEqual(["lunlun", "meloco-kyoran"]);
    expect(refreshedMeroko.gameTag).toBe("GTA V");

    const codenamesClip: UnofficialClip = {
      ...merokoClip,
      id: "clip-TESTcodenames",
      youtubeVideoId: "TESTcode001",
      title: "先輩の靴を舐めるつむり【にじさんじ切り抜き/蝸堂みかる】",
      description: "🎥 元配信はこちら 👉 【 CODENAMES ONLINE 】 協力連想ワード探し！",
      sourceLiverId: "mikaru-kadou",
      participantIds: ["mikaru-kadou"],
    };
    expect(refreshAutoSyncedClipMetadata(codenamesClip, repoLivers).gameTag).toBe("CODENAMES");

    const pukeyClip: UnofficialClip = {
      ...merokoClip,
      id: "clip-TESTpukey001",
      youtubeVideoId: "TESTpukey01",
      title: "勝利し活き活きし過ぎなきいさま #あやかき #pukey #飲酒配信",
      description: "",
      sourceLiverId: "kisara",
      participantIds: ["kisara"],
    };
    expect(refreshAutoSyncedClipMetadata(pukeyClip, repoLivers).gameTag).toBe(
      "PUKEY GODDESS SHOT TRICK"
    );

    const talesClip: UnofficialClip = {
      ...merokoClip,
      id: "clip-TESTtales001",
      youtubeVideoId: "TESTtales01",
      title: "待望のリメイク発表に一瞬で感情が爆発するエリーラ #テイルズオブジアビス #elirapendora",
      description: "",
      sourceLiverId: "elira-pendora",
      participantIds: ["elira-pendora"],
    };
    expect(refreshAutoSyncedClipMetadata(talesClip, repoLivers).gameTag).toBe("テイルズ オブ");
  });

  it("refreshes clips to capture dotless names (アルスアルマル/エクスアルビオ/セラフダズルガーデン) and infer PICO PARK", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const dotlessClip: UnofficialClip = {
      id: "clip-TESTdotless1",
      youtubeVideoId: "TESTdotl01",
      title:
        "【VCR STORY】出所後の無線で衝撃の事実を知り絶望する葛葉【切り抜き/にじさんじ/狂蘭メロコ/魔界ノりりむ/アルスアルマル/GTA】",
      description: "#エクスアルビオ #セラフダズルガーデン",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "xgjd-ovKr0U",
      sourceVideoUrl: "https://www.youtube.com/watch?v=xgjd-ovKr0U",
      sourceChannelId: "UCSFCh5NL4qXrAy9u-u2lX3g",
      sourceChannelKind: "liver",
      sourceLiverId: "kuzuha",
      participantIds: ["kuzuha"],
      publishedAt: "2026-12-31T08:00:07Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    const refreshedDotless = refreshAutoSyncedClipMetadata(dotlessClip, repoLivers);
    expect(refreshedDotless.participantIds.sort()).toEqual([
      "ars-almal",
      "ex-albio",
      "kuzuha",
      "meloco-kyoran",
      "ririmu-makaino",
      "seraph-dazzlegarden",
    ]);
    expect(refreshedDotless.gameTag).toBe("GTA V");

    const picoParkClip: UnofficialClip = {
      ...dotlessClip,
      id: "clip-TESTpico001",
      youtubeVideoId: "TESTpico01",
      title: "[SONIC PICO PARK COLLAB] The Most Stressful Collab Between By The Beat & Krisisis!",
      description: "",
      sourceChannelKind: "official_channel",
      sourceLiverId: undefined,
      sourceOfficialChannelId: "nijisanji-official",
      participantIds: ["zeal-ginjoka"],
    };
    expect(refreshAutoSyncedClipMetadata(picoParkClip, repoLivers).gameTag).toBe("PICO PARK");

    const topicOnlyClip: UnofficialClip = {
      ...dotlessClip,
      id: "clip-TESTtopic01",
      youtubeVideoId: "TESTtopc01",
      title: "狂蘭メロコを巡ってリモーネ先生と怒鳴り合うルンルン【にじさんじ切り抜き】",
      description: "#ルンルン #るんちょま #狂蘭メロコ #リモーネ先生 #VCRSTORY",
      sourceLiverId: "lunlun",
      participantIds: ["lunlun", "meloco-kyoran"],
    };
    expect(refreshAutoSyncedClipMetadata(topicOnlyClip, repoLivers).participantIds).toEqual([
      "lunlun",
    ]);

    const petraNightmareClip: UnofficialClip = {
      ...dotlessClip,
      id: "clip-nzicEVaB5MA",
      youtubeVideoId: "nzicEVaB5MA",
      title:
        "【VCR STORY】VCRSTORY最終日/ペトラさんのカドショデッキに涙/サーバー終わりにひとり号泣するちょま【ルンルン/にじさんじ切り抜き/天開司/ペトラナイトメア/リグゼ/GTA】",
      description:
        "【VCR STORY】今日が終わりませんように【ルンルン/にじさんじ】 #ルンルン#るんちょま #にじさんじ切り抜き#天開司#ペトラナイトメア#リグゼ#gta5",
      sourceLiverId: "lunlun",
      participantIds: ["lunlun", "petra-gurin"],
    };
    const refreshedNightmare = refreshAutoSyncedClipMetadata(petraNightmareClip, repoLivers);
    expect(refreshedNightmare.participantIds).toEqual(["lunlun"]);
    expect(refreshedNightmare.gameTag).toBe("GTA V");
  });

  it("refreshes clips to infer NIJISANJI 7 Colors Card Game, PHOGS!, and Mage Arena", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const baseClip: UnofficialClip = {
      id: "clip-TESTgame001",
      youtubeVideoId: "TESTgame001",
      title: "【にじなな】自身のIRIS ONEを自引き【切り抜き/にじさんじ】",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "arfjztqdGKk",
      sourceVideoUrl: "https://www.youtube.com/watch?v=arfjztqdGKk",
      sourceChannelId: "UCSFCh5NL4qXrAy9u-u2lX3g",
      sourceChannelKind: "liver",
      sourceLiverId: "kuzuha",
      participantIds: ["kuzuha"],
      publishedAt: "2026-12-31T08:00:07Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    expect(refreshAutoSyncedClipMetadata(baseClip, repoLivers).gameTag).toBe(
      "NIJISANJI 7 Colors Card Game"
    );
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-TESTphogs01",
          youtubeVideoId: "TESTphogs01",
          title: "#ののとみか ｲｯﾇの流儀",
          description: "元配信 PHOGS! コラボ",
          sourceLiverId: "mikaru-kadou",
          participantIds: ["mikaru-kadou", "nonoha-togawa"],
        },
        repoLivers
      ).gameTag
    ).toBe("PHOGS!");
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-TESTmage001",
          youtubeVideoId: "TESTmage001",
          title: "魔法使いに槍(？)で挑むマグル笹木",
          description: "元配信 Mage Arena ８人で魔法使いやる。",
          sourceLiverId: "saku-sasaki",
          participantIds: ["saku-sasaki"],
        },
        repoLivers
      ).gameTag
    ).toBe("Mage Arena");
  });

  it("guards clip metadata against pre-source promos and SEO spam hashtags while keeping real mentions", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const baseClip: UnofficialClip = {
      id: "clip-TESTguard01",
      youtubeVideoId: "TESTguard01",
      title: "",
      description: "",
      mediaFormat: "short",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "SRCtest0001",
      sourceVideoUrl: "https://www.youtube.com/watch?v=SRCtest0001",
      sourceChannelId: "UCxTIuegV_Vqx11ctdeezPRQ",
      sourceChannelKind: "liver",
      sourceLiverId: "taiga-kaminaga",
      participantIds: ["taiga-kaminaga"],
      publishedAt: "2027-01-01T12:00:00.000Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    // 1. Pre-source future-stream promo banner
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-Ntp5XIiFL2A",
          title: "どうしても声と顔が変わってしまうタイガｗ【#にじさんじ切り抜き #shorts #Vtuber #神永タイガ #にじさんじ 】",
          description:
            "にじさんじ新人人狼2027は1月6日21時〜 一橋綾人さんのCh.にて📺 @HitotsubashiAyato 楽しみですね😊 ▼元の配信はこちら 【🎍新春🎍】あけましておめでとー！！！神永神社で初詣！！！ 【神永タイガ / にじさんじ】 https://www.youtube.com/live/EMOd33HDUaE",
        },
        repoLivers
      ).participantIds
    ).toEqual(["taiga-kaminaga"]);

    // 2. Cross-agency SEO spam hashtag block (#ぶいすぽ + #ホロライブ)
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-Av5VwmlgpzI",
          title: "いい音が鳴る夕霧レイ #ローレン #vtuber #shorts #にじさんじ切り抜き",
          description:
            "【VCR STORY】大型中型全制覇するど【ローレン・イロアス/にじさんじ】 https://www.youtube.com/live/yEuHzoQEX2Y #葛葉 #ぶいすぽ #vtuber #shorts #切り抜き ＃にじさんじ ＃ホロライブ",
          sourceLiverId: "lauren-iroas",
        },
        repoLivers
      ).participantIds
    ).toEqual(["lauren-iroas"]);

    // 2b. Kuzuha's own clip with the same cross-agency footer still keeps Kuzuha
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-v4QKq4YBS8E",
          title: "神をも喰らうシェンリルの曲を作ってきた九里詠太 #葛葉 #vtuber #shorts",
          description:
            "【VCR STORY】食べ放題 https://www.youtube.com/live/kV5lU7LDiEg #葛葉 #ぶいすぽ #vtuber #shorts #切り抜き ＃にじさんじ ＃ホロライブ",
          sourceLiverId: "kuzuha",
        },
        repoLivers
      ).participantIds
    ).toEqual(["kuzuha", "eita-kuri"]);

    // 3. Stacked top-liver SEO hashtag suffix after #shorts
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-BMVTAgmYtQk",
          title: "くちマラカスするるんちょま【ルンルン/にじさんじ切り抜き】#shorts",
          description:
            "【朝雑】あの ちょま 知っております【ルンルン/にじさんじ】 https://www.youtube.com/watch?v=hHBe9NSK9_M #にじさんじ切り抜き#るんちょま #shorts#葛葉#月ノ美兎#叶",
          sourceLiverId: "lunlun",
        },
        repoLivers
      ).participantIds
    ).toEqual(["lunlun"]);

    // 4. VCR STORY ChroNoiR template on Kuzuha solo clip
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-kskRS10Lgu4",
          title: "新弾のURに大興奮する葛葉【にじさんじ切り抜き】",
          description:
            "【VCR STORY】ヤイストーリー【GTA】#12 https://www.youtube.com/live/s193ZYnj7FE #葛葉 #くずは #kuzuha #叶 #かなえ#ChroNoiR #くろのわ #クロノワール #狂乱メロコ #開運メロコ #VCRSTORY",
          sourceLiverId: "kuzuha",
        },
        repoLivers
      ).participantIds
    ).toEqual(["kuzuha", "meloco-kyoran"]);

    // 5. Stray trailing #宇佐美リト after explicit @handle cast list
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-a8KGDJm-2q0",
          title: "ちょま、フリをかわしちゃうんだよねぇ～【#にじさんじ切り抜き #shorts #ルンルン #狂蘭メロコ】",
          description:
            "▼元の配信はこちら 【VCR STORY】最終弾発売日！！！！【ルンルン/にじさんじ】 https://www.youtube.com/live/ES8e_L4KKhs ルンルンさん @Lunlun_nijisanji 狂蘭メロコさん @MelocoKyoran ハセシンさん @XxHASESHINxX #宇佐美リト",
          sourceLiverId: "lunlun",
        },
        repoLivers
      ).participantIds
    ).toEqual(["lunlun", "meloco-kyoran"]);
  });

  it("infers A Short Hike, A Little to the Left, 日本事故物件監視協会, and 雀魂 (#にじさんじLリーグ) on refreshed clips", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const baseClip: UnofficialClip = {
      id: "clip-TESTnewgames01",
      youtubeVideoId: "TESTng00001",
      title: "",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "T8VUKVkdY3M",
      sourceVideoUrl: "https://www.youtube.com/watch?v=T8VUKVkdY3M",
      sourceChannelId: "UCcx3crxPFi006DUhb_YU-tw",
      sourceChannelKind: "liver",
      sourceLiverId: "yusei-kitami",
      participantIds: ["yusei-kitami"],
      publishedAt: "2026-12-31T00:00:00.000Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-ujdrJBKx-_s",
          title: "- ゲームを通して子どもの成長に喜びを感じる北見【北見遊征/にじさんじ/切り抜き】",
          description: "【元動画】 【A Short Hike】鳥の少女と忘れられないひと夏の冒険へ https://www.youtube.com/watch?v=T8VUKVkdY3M",
        },
        repoLivers
      ).gameTag
    ).toBe("A Short Hike");

    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-paT5rxSXrXc",
          title: "まんまるのうた【にじさんじ切り抜き/蝸堂みかる】",
          description: "元動画 【 A Little to the Left 】パズル！",
          sourceLiverId: "mikaru-kadou",
          participantIds: ["mikaru-kadou"],
        },
        repoLivers
      ).gameTag
    ).toBe("A Little to the Left");

    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-4SVwaCK52WU",
          title: "【夕陽リリ 3.0実装決定】",
          description: "〈元配信〉 【 日本事故物件監視協会3 -JSP- 】オフコラボ！",
          sourceLiverId: "madoka-minamo",
          participantIds: ["madoka-minamo"],
        },
        repoLivers
      ).gameTag
    ).toBe("日本事故物件監視協会");

    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-svWCwpYYUsg",
          title: "山形大好きセラフさん",
          description: "☀︎元配信 【#にじさんじLリーグ | 本番】楽しむ！",
          sourceLiverId: "tojiro-genzuki",
          participantIds: ["tojiro-genzuki"],
        },
        repoLivers
      ).gameTag
    ).toBe("雀魂");
  });

  it("guards single-source clips against post-source reference streams and past live links while keeping multi-POV clips", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const baseClip: UnofficialClip = {
      id: "clip-TESTref0001",
      youtubeVideoId: "TESTref0001",
      title: "",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "SRCtest0001",
      sourceVideoUrl: "https://www.youtube.com/watch?v=SRCtest0001",
      sourceChannelId: "UCIq2HwA2iBOso7ar4VuU-TA",
      sourceChannelKind: "liver",
      sourceLiverId: "mikaru-kadou",
      participantIds: ["mikaru-kadou"],
      publishedAt: "2027-01-01T08:00:00.000Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    // 1. 1st solo source + 2nd yesterday collab reference stream (both flattened & multiline)
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-v86ZoNhCXQ4",
          title: "忘年会で飲みすぎた翌日、同じ話をまた始めてリスナーに「昨日言ってたよ」と返されてしまう蝸堂みかる【にじさんじ切り抜き/朝活/蝸堂みかる】",
          description:
            "■元配信 【 朝活じゃない 】 12月31日。ありがとう2026年。昨日のことは何にも覚えてないけどありがとうよいゆめ。ありがとうみんな。【 蝸堂みかる / にじさんじ 】 https://www.youtube.com/live/S5rlBFWSp1c 【酒】忘年会だ～～～～～～～～～～【 にじさんじ / 蝸堂みかる / 夜牛詩乃 / 十河ののは / 猫屋敷美紅 】 https://www.youtube.com/live/UXjGReteNTo ■蝸堂みかるさんのチャンネル https://www.youtube.com/@KadouMikaru ■今宵、××と夢を見る。のチャンネル https://www.youtube.com/@yoiyume_nijisanji",
        },
        repoLivers
      ).participantIds
    ).toEqual(["mikaru-kadou"]);

    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-v86ZoNhCXQ4-multiline",
          title: "忘年会で飲みすぎた翌日、同じ話をまた始めてリスナーに「昨日言ってたよ」と返されてしまう蝸堂みかる【にじさんじ切り抜き/朝活/蝸堂みかる】",
          description: [
            "■元配信",
            "【 朝活じゃない 】 12月31日。ありがとう2026年。【 蝸堂みかる / にじさんじ 】",
            "https://www.youtube.com/live/S5rlBFWSp1c",
            "【酒】忘年会だ～～～～～～～～～～【 にじさんじ / 蝸堂みかる / 夜牛詩乃 / 十河ののは / 猫屋敷美紅 】",
            "https://www.youtube.com/live/UXjGReteNTo",
            "■蝸堂みかるさんのチャンネル",
            "https://www.youtube.com/@KadouMikaru",
          ].join("\n"),
        },
        repoLivers
      ).participantIds
    ).toEqual(["mikaru-kadou"]);

    // 2. 1st solo source + 2nd "【ライブ本編】" past concert reference link with @mentions
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-ci1Q-_btYp0",
          title: "にじきみPrismステージを思い出して泣いてしまう五木左京【 #にじさんじ #五木左京 #切り抜き 】",
          description:
            '元配信 【PUKEY GODDESS SHOT TRICK】忘年会～かわいい悪魔とテキーラを添えて ※ネタバレあり【にじさんじ / 五木左京】 https://www.youtube.com/live/rRppweZHQ6w?si=-B1eURcsLPmA0Lcy @ItsukiSakyo 【ライブ本編】にじさんじ Girls Idol Festival 〜虹をつないで、未来を見つけて〜 "Prism Stage" / 無料パート # にじきみ_Prism【にじさんじ】 https://www.youtube.com/live/6LYdENs5vJo?si=jVaFcR6kfl68BWM6 @nijisanji @ShigaRiko @KiraraTamako',
          sourceLiverId: "sakyo-itsuki",
        },
        repoLivers
      ).participantIds
    ).toEqual(["sakyo-itsuki"]);

    // 3. Explicit "【話題に上がったコラボ配信＆動画】" reference section
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-Hdc0c6BXJeM",
          title: "きいさま痛恨の失念?!コラボ楽しみ過ぎて忘れられたたまごっち【綺沙良/にじさんじ切り抜き】",
          description:
            "〇元配信 https://www.youtube.com/live/2Rb1nw5bdAc?si=eI-i7qM5BmuHVcot 〇綺沙良YouTube ch. https://www.youtube.com/@Kisara_nijisanji/featured 〇綺沙良SNS https://x.com/Kisara_2434 【話題に上がったコラボ配信＆動画】 〇【全員集合】あやかきとSpecialeが3Dでクイズ対決！ついにこの日が！？【#にじクイ #66】 https://youtu.be/z1x3u1zphh0?si=M5ovqucg3t2PL2Ez 〇【歌枠】クールガイとカラオケ歌枠！！告知もあるよ【綺沙良/北見遊征/にじさんじ】 https://www.youtube.com/live/wPS-tJDAPUA?si=4dAXy9d2-LpV1H66 〇✦ W●RK / 綺沙良×北見遊征 cover【歌ってみた】 https://youtu.be/dJWsMP8JYbU?si=ReELq-gIbV03d2tx 〇切り抜き主SNS https://x.com/YO_kirinuki",
          sourceLiverId: "kisara",
        },
        repoLivers
      ).participantIds
    ).toEqual(["kisara"]);

    // 4. Legitimate multi-POV and compilation clips remain intact
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-svWCwpYYUsg-multi",
          title: "山形大好きセラフさん【#にじさんじ/#切り抜き/#弦月藤士郎 /#セラフダズルガーデン/#神永タイガ】",
          description:
            "☀︎元配信 【#にじさんじLリーグ | 本番】楽しむ！【セラフ・ダズルガーデン/にじさんじ】 https://www.youtube.com/live/z32aWEXH8xc ⋙ オフコラボ!! 弦月藤士郎 / 神永タイガ / セラフ・ダズルガーデン ⋘ https://www.youtube.com/live/daOH_---DAE",
          sourceLiverId: "tojiro-genzuki",
        },
        repoLivers
      ).participantIds
    ).toEqual(["tojiro-genzuki", "seraph-dazzlegarden", "taiga-kaminaga"]);

    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-DH-eu8hPKl0-multi",
          title: "【にじにじ】才能の違い【山田龍一郎/千凛あゆむ/緋八マナ/矢車りね/にじさんじ/切り抜き】",
          description:
            "元動画様↓ 【 Phasmophobia 】ただイカのためならホラゲもやる w/ 夕陽リリさん 緋八マナさん 千凛あゆむさん【にじさんじ / 山田龍一郎】 https://www.youtube.com/watch?v=Ee7agF80d_Q 【ソーセージについての奇妙なゲーム】【にじさんじ/矢車りね】 https://www.youtube.com/watch?v=fzRPLM0jW9M",
          sourceLiverId: "ryuichiro-yamada",
        },
        repoLivers
      ).participantIds
    ).toEqual(["ryuichiro-yamada", "mana-hibachi", "yuhi-riri", "ayumu-senri", "rine-yaguruma"]);

    // 5. 1st solo talk + 2nd related cover MV with partner on single-liver clip
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-UpkBe6D8qyA-solo",
          title: "ネクタイが結べない星導ショウ【にじさんじ切り抜き/星導ショウ】",
          description:
            "《元配信》 【雑談】タイトルにMarch（3月）って入れておくと頭良さそうに見える【星導ショウ/にじさんじ】 https://www.youtube.com/live/m75WR8CZ6mw?si=MzJsFF20DyXRREPk 【歌ってみた】ハウトゥー世界征服/伊波ライ×星導ショウ https://youtu.be/1o__y4ZMz9s?si=UErM8eEeupNgPB71 《チャンネル》 星導ショウ@HoshirubeSho #にじさんじ #星導ショウ",
          sourceLiverId: "sho-hoshirube",
        },
        repoLivers
      ).participantIds
    ).toEqual(["sho-hoshirube"]);
  });

  it("defers instead of falling through to secondary known streams when primary source lookup is deferred, and keeps long source cues", async () => {
    const longCuedDesc = [
      "■元配信 【 朝活じゃない 】 12月31日。ありがとう2026年。昨日のことは何にも覚えてないけどありがとうよいゆめ。ありがとうみんな。【 蝸堂みかる / にじさんじ 】 https://www.youtube.com/live/SRClong0001",
      "【酒】忘年会だ～～～～～～～～～～ https://www.youtube.com/live/SRCsecond01",
    ].join("\n");
    const extracted = extractSourceVideoUrlsFromDescription(longCuedDesc);
    expect(extracted.map((x) => ({ videoId: x.videoId, hasSourceCue: x.hasSourceCue }))).toEqual([
      { videoId: "SRClong0001", hasSourceCue: true },
      { videoId: "SRCsecond01", hasSourceCue: false },
    ]);

    const deferredRes = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPdefer001",
        title: "ネクタイが結べない星導ショウ【切り抜き】",
        description:
          "《元配信》 https://www.youtube.com/live/SRCprimary1\n【歌ってみた】 https://youtu.be/SRCcover001",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "切り抜きch",
        publishedAt: "2027-01-01T00:00:00Z",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        knownStreamByVideoId: new Map([
          ["SRCcover001", { streamId: "rss-SRCcover001", channelId: ACTIVE_LIVER.youtubeChannelId }],
        ]),
        resolveSourceVideoChannelDetailed: async (id) =>
          id === "SRCprimary1" ? { status: "deferred" } : { status: "unavailable" },
      }
    );
    expect(deferredRes).toEqual({ accepted: false, reason: "source_lookup_deferred" });

    const confirmedNonOfficialFallback = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPmulti002",
        title: "叶の雑談切り抜き",
        description:
          "元動画↓ https://youtu.be/SRCother001\nhttps://youtu.be/SRCkanae002",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "切り抜きch",
        publishedAt: "2027-01-01T00:00:00Z",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        knownStreamByVideoId: new Map([
          ["SRCkanae002", { streamId: "rss-SRCkanae002", channelId: ACTIVE_LIVER.youtubeChannelId }],
        ]),
        resolveSourceVideoChannelDetailed: async () => ({
          status: "resolved",
          channelId: "UCotherAgencyChannel00001",
        }),
      }
    );
    expect(confirmedNonOfficialFallback.accepted).toBe(true);
    if (confirmedNonOfficialFallback.accepted) {
      expect(confirmedNonOfficialFallback.clip.sourceVideoId).toBe("SRCkanae002");
    }

    const unavailableFallback = await verifyUnofficialClipCandidate(
      {
        videoId: "CLPmulti003",
        title: "叶の404元動画フォールバックテスト",
        description:
          "元動画: https://youtu.be/SRCdeleted1\nアーカイブ: https://youtu.be/SRCkanae003",
        clipChannelId: UNOFFICIAL_CLIPPER_ID,
        clipChannelName: "切り抜きch",
        publishedAt: "2027-01-01T00:00:00Z",
      },
      {
        livers: LIVERS,
        officialRegistry: REGISTRY,
        resolveSourceVideoChannelDetailed: async (id) =>
          id === "SRCdeleted1"
            ? { status: "unavailable" }
            : { status: "resolved", channelId: ACTIVE_LIVER.youtubeChannelId },
      }
    );
    expect(unavailableFallback.accepted).toBe(true);
    if (unavailableFallback.accepted) {
      expect(unavailableFallback.clip.sourceVideoId).toBe("SRCkanae003");
    }
  });

  it("merges paginated clips without duplicate youtubeVideoIds in newest-first order", () => {
    const base: UnofficialClip = {
      id: "clip-CLP001",
      youtubeVideoId: "CLP001",
      title: "切り抜き1",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "切り抜きch",
      sourceVideoId: "SRC001",
      sourceVideoUrl: "https://www.youtube.com/watch?v=SRC001",
      sourceChannelId: ACTIVE_LIVER.youtubeChannelId,
      sourceChannelKind: "liver",
      sourceLiverId: "kanae",
      participantIds: ["kanae"],
      publishedAt: "2027-01-01T10:00:00Z",
      isMembersOnly: false,
      addedVia: "auto_sync",
    };
    const merged = mergeUniqueClips(
      [
        base,
        { ...base, id: "clip-CLP002", youtubeVideoId: "CLP002", publishedAt: "2027-01-01T08:00:00Z" },
      ],
      [
        { ...base, title: "重複ページ境界" },
        { ...base, id: "clip-CLP003", youtubeVideoId: "CLP003", publishedAt: "2027-01-01T12:00:00Z" },
      ]
    );
    expect(merged.map((c) => c.youtubeVideoId)).toEqual(["CLP003", "CLP001", "CLP002"]);
    expect(merged[1]?.title).toBe("切り抜き1");
  });

  it("guards single-source clips against solo topic-talk, solo impression, and reflection hashtags while preserving real collabs", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const baseClip: UnofficialClip = {
      id: "clip-TESTtopic001",
      youtubeVideoId: "TESTtop0001",
      title: "",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "SRCtop00001",
      sourceVideoUrl: "https://www.youtube.com/watch?v=SRCtop00001",
      sourceChannelId: "UC48jH1ul-6HOrcSSfoR02fQ",
      sourceChannelKind: "liver",
      sourceLiverId: "yuhi-riri",
      participantIds: ["yuhi-riri"],
      publishedAt: "2027-01-01T12:00:00.000Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    // 1. Solo zatsudan talking about another liver + stray #える hashtag
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-kRZoMI3TTG0",
          title: "2026年の家長むぎ（？）の活躍について語る未来人。【にじさんじ/切り抜き/夕陽リリ】 #shorts",
          description:
            "〈元配信〉 ▶︎▷ 雑談 ｜ 2026雑談納めできるか？ ｜ 夕陽リリ ￤ にじさんじ https://www.youtube.com/live/Fg0IyUEGcMo?si=Zwr5xGxc4HBdafRQ @YouTubeより #夕陽リリ #家長むぎ #える #にじさんじ #にじさんじ切り抜き",
          sourceLiverId: "yuhi-riri",
        },
        repoLivers
      ).participantIds
    ).toEqual(["yuhi-riri"]);

    // 2. Solo morning zatsudan talking about duo 3D + pure-hashtag bracket 【#...】
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-bMguAF20JH8",
          title: "えりぶりの3Dについて話す雲母たまこ【#にじさんじ #雲母たまこ #五木左京 #一橋綾人 #えりぶり #切り抜き 】",
          description:
            "元配信 𓊆 朝活雑談 𓊇 さむさむ日曜日のおはよー！！☀️ 𓊆 雲母たまこ ┊ にじさんじ 𓊇 https://www.youtube.com/live/O_mNAKmn7Ck @KiraraTamako 【# 一橋綾人3D】 https://www.youtube.com/live/cyfiRcD6yDE @HitotsubashiAyato 【 # 五木左京3D 】 https://www.youtube.com/live/JEbBbsqis8E @ItsukiSakyo",
          sourceLiverId: "tamako-kirara",
        },
        repoLivers
      ).participantIds
    ).toEqual(["tamako-kirara"]);

    // 3. Solo 3D aftertalk mentioning learning staging from senior + post-URL @handle
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-ZhHHSp9iPyA",
          title: "加賀美ハヤトからステージングを学んでいた五木左京【 #にじさんじ #加賀美ハヤト #五木左京 #切り抜き 】",
          description:
            "元配信 【告知あり】さすがに3Dのお披露目余韻雑談 # 五木左京3D 【にじさんじ / 五木左京】 https://www.youtube.com/live/WYsBEJHSIfU @ItsukiSakyo @KagamiHayato 【 # 五木左京3D 】 https://www.youtube.com/live/JEbBbsqis8E",
          sourceLiverId: "sakyo-itsuki",
        },
        repoLivers
      ).participantIds
    ).toEqual(["sakyo-itsuki"]);

    // 4. Solo voice impression ("<Target>のモノマネをする")
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-FOa8Doqz5gw",
          title: "葛葉のモノマネをするちょま【にじさんじ切り抜き/るんちょま/ルンルン】#shorts",
          description:
            "80万人達成おめでとうございます！ https://www.youtube.com/watch?v=AgiBH38tsMM #にじさんじ切り抜き#葛葉 #ルンルン#るんちょま #shorts",
          sourceLiverId: "lunlun",
        },
        repoLivers
      ).participantIds
    ).toEqual(["lunlun"]);

    // 5. Watching someone's VCR moment on a solo New Year zatsudan
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-t6rpMXwNDTM",
          title: "叶がVCRのるるルンルンを見て感じたこt事【にじさんじ切り抜き】",
          description:
            "VCRのちょまを見て叶が思ったこと【にじさんじ切り抜き】 ー元配信ーーーーー あけましておめでとうございます！ | 雑談【にじさんじ/叶】 https://www.youtube.com/live/OCXZSvHnVRA #叶 #ルンルン #狂蘭メロコ #VCRSTORY",
          sourceLiverId: "kanae",
        },
        repoLivers
      ).participantIds
    ).toEqual(["kanae"]);

    // 6. Solo concert reflection clip with stray #葛葉 hashtag
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-O6ApumlbQEc",
          title: "ソロライブ虚空狂宴で大暴れしていったピーナッツくんにツッコミが止まらない剣持の振り返り配信まとめ【にじさんじ/切り抜き】",
          description:
            "元配信 究極のイベントを振り返る【虚空狂宴】 https://youtu.be/guR-U79r_ps?t=3232 #剣持刀也 #虚空狂宴 #葛葉 #にじさんじ #切り抜き",
          sourceLiverId: "kenmochi-toya",
        },
        repoLivers
      ).participantIds
    ).toEqual(["kenmochi-toya"]);

    // 7. Solo breakfast stream joking about senior's money
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-DFAGcgHZ4Sw",
          title: "舞元さんのお金を正々堂々むしり取ると宣言したうえで、「数年は無事です」と猶予まで付けてしまう蝸堂みかる【にじさんじ切り抜き/朝ごはん/蝸堂みかる】",
          description:
            "■元配信 【 ご飯 】 朝ごはん 【 にじさんじ / 蝸堂みかる 】 https://www.youtube.com/live/ACydHd4LZaQ #蝸堂みかる #にじさんじ切り抜き",
          sourceLiverId: "mikaru-kadou",
        },
        repoLivers
      ).participantIds
    ).toEqual(["mikaru-kadou"]);

    // 8. Real totsu collab keeps active participants while excluding third-party topic mention ("〜に触れる")
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-VpRfpgLzpbI",
          title: "【凸待ち】一橋先生の3Dお披露目のジャンボダークルンルンや予想以上に見切れていた花畑チャイカ先輩に触れるちょま/おすすめの漫画を話するんちょま【一橋綾人/ルンルン/るんちょま/にじさんじ切り抜き】",
          description:
            "【誕生日凸待ち】全力で、待ちます【#ヒトツバースデー2026】 https://www.youtube.com/watch?v=czDXoLCNvaA #一橋綾人#ルンルン#るんちょま",
          sourceLiverId: "ayato-hitotsubashi",
        },
        repoLivers
      ).participantIds
    ).toEqual(["ayato-hitotsubashi", "lunlun"]);

    // 9. Legitimate collab clips with non-liver impression or group reaction stay intact
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-I_pRXVH0MZc",
          title: "ニャンちゅうのモノマネをするがなかなか上手くいかない白砂あやね【#にじさんじ/白砂あやね/リゼ・ヘルエスタ/フレン・E・ルスタリオ/#切り抜き】#shorts",
          description:
            "・アーカイブ 【#皇女と騎士】初絡み限定！？逆凸してプレゼントを押し付けちゃおう！【にじさんじ】 https://www.youtube.com/watch?v=nlbigmyP61g ・登場ライバー 白砂あやね @ShirasaAyane リゼ・ヘルエスタ @LizeHelesta フレン・E・ルスタリオ @FurenELustario",
          sourceLiverId: "furen-e-lustario",
        },
        repoLivers
      ).participantIds
    ).toEqual(["furen-e-lustario", "lize-helesta", "ayane-shirasa"]);

    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-7LnB79MCinQ",
          title: "葛葉の声カッスカスのシンジ君のモノマネでツボるエビオ #葛葉 #vtuber #shorts #にじさんじ切り抜き",
          description:
            "【VCR STORY】オールドキッズ【GTA】#13 https://www.youtube.com/live/OhSAFeRDzqE",
          sourceLiverId: "kuzuha",
        },
        repoLivers
      ).participantIds
    ).toEqual(["kuzuha", "ex-albio"]);
  });

  it("drops topic-only deep-dive subjects in slash-tag brackets while keeping real co-participants", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const baseClip: UnofficialClip = {
      id: "clip-TESTdeep001",
      youtubeVideoId: "TESTdeep001",
      title: "",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "28veox1wWkE",
      sourceVideoUrl: "https://www.youtube.com/watch?v=28veox1wWkE",
      sourceChannelId: "UCtLfA_qUqCJtjXJM2ZR_keg",
      sourceChannelKind: "liver",
      sourceLiverId: "nozomi-ishigami",
      participantIds: ["nozomi-ishigami"],
      publishedAt: "2026-06-20T04:41:32.000Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    // 1. Multi-liver Minecraft collab talking about a non-participating liver ("〜について深堀する")
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-aTEjnyIB8KY",
          title:
            "意外とアツい？！千凛あゆむについて深堀する石神のぞみ【にじさんじ/あらなみマイクラ/石神のぞみ/千凛あゆむ/小清水透/早乙女ベリー】",
          description:
            "元配信(4:26:06～)：https://www.youtube.com/watch?v=28veox1wWkE\n千凛あゆむさんのYouTubeチャンネル：https://www.youtube.com/@UC5Qv2tPOI38OcnqOdUKkn7Q\n小清水透さんのYouTubeチャンネル：https://www.youtube.com/@UCUP8TmlO7NNra88AMqGU_vQ\n早乙女ベリーさんのYouTubeチャンネル：https://www.youtube.com/@UC0xry7czPasj1wPxR8L0MZg",
        },
        repoLivers
      ).participantIds.sort()
    ).toEqual(["berry-saotome", "nozomi-ishigami", "toru-koshimizu"]);

    // 2. Solo/duo talk about Y4T4 and Rei7 without Rei7 participating
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-nsAhnT771_g",
          title:
            "二人きりになったタイミングでY4T4やRei7について深堀する石神のぞみ【にじさんじ/あらなみマイクラ/石神のぞみ/Rei7】",
          description:
            "元配信(56:30～)：https://www.youtube.com/watch?v=28veox1wWkE\nRei7さんのYouTubeチャンネル：https://www.youtube.com/@UC_4QF0dL-9XI9VajsNkMtmQ",
        },
        repoLivers
      ).participantIds
    ).toEqual(["nozomi-ishigami"]);

    // 3. Legitimate topic conversation between active co-hosts stays intact
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-wlWVfzn4wik",
          sourceVideoId: "w--zCML1-8o",
          sourceLiverId: "rito-usami",
          title: "癖について話す宇佐美リトと緋八マナ【にじさんじ切り抜き/宇佐美リト/緋八マナ】#shorts",
          description: "元配信 https://www.youtube.com/watch?v=w--zCML1-8o",
        },
        repoLivers
      ).participantIds.sort()
    ).toEqual(["mana-hibachi", "rito-usami"]);
  });

  it("guards solo Discord Checkpoint hashtags and nqrse (@nq2 / VCR #なるせ) confusion with naru-naruse", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const baseClip: UnofficialClip = {
      id: "clip-TESTguard01",
      youtubeVideoId: "TESTguard01",
      title: "",
      description: "",
      mediaFormat: "short",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "RW8B-z_QrNI",
      sourceVideoUrl: "https://www.youtube.com/watch?v=RW8B-z_QrNI",
      sourceChannelId: "UCgmFrRcyH7d1zR9sIVQhFow",
      sourceChannelKind: "liver",
      sourceLiverId: "lauren-iroas",
      participantIds: ["lauren-iroas"],
      publishedAt: "2026-12-27T18:00:31.000Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    // 1. Solo Discord Checkpoint 2026 recap clip ignores trailing subject hashtags even on a VCR stream
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-iDfcsagwKQY",
          title:
            "ローレンのDiscord Checkpoint2026は…？【#にじさんじ切り抜き #Vtuber #shorts #ローレン #VCRSTORY】",
          description:
            "▼元の配信はこちら 【VCR STORY】月見で一杯花見で一杯【ローレン・イロアス/にじさんじ】 https://www.youtube.com/live/RW8B-z_QrNI?si=nYGaA5foJXc7fU6q ローレン・イロアス さん @LaurenIroas #葛葉 #イブラヒム #三枝明那",
        },
        repoLivers
      ).participantIds
    ).toEqual(["lauren-iroas"]);

    // 2. VCR STORY clips with @nq2 / #なるせ refer to nqrse, not graduated naru-naruse, while keeping real NIJISANJI co-participants
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-KqZboxulON8",
          sourceVideoId: "10eMuLF4jkk",
          title:
            "今回もこういうこと(コント)やってますｗ【#にじさんじ切り抜き #Vtuber #shorts #ローレン #なるせ #しろまんた #VCRSTORY】",
          description:
            "▼元の配信はこちら VCR STORY】VCRSTORYお前もう・・・体が・・・【ローレン・イロアス/にじさんじ】 https://www.youtube.com/live/10eMuLF4jkk?si=8QOf_NS_sliKekac ローレン・イロアス さん @LaurenIroas @nq2 @wakiwo_ @Ibrahim #わきを #イブラヒム",
        },
        repoLivers
      ).participantIds.sort()
    ).toEqual(["ibrahim", "lauren-iroas"]);

    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-1j2K1h5ysQM",
          sourceVideoId: "2G7nxY2wNj8",
          title:
            "大事なFB中でも様子のおかしい紫ギャング達w【#にじさんじ切り抜き #Vtuber #shorts #ローレン #VCRSTORY】",
          description:
            "▼元の配信はこちら 【VCR STORY】大型リベンジ feat.デスライド君【ローレン・イロアス/にじさんじ】 https://www.youtube.com/live/2G7nxY2wNj8?si=DmZkIU3MTeRUHZMg ローレン・イロアス さん @LaurenIroas #柊ツルギ #ボドカ #なるせ #しろまんた #おなつ #まるーん #ねねまる",
        },
        repoLivers
      ).participantIds
    ).toEqual(["lauren-iroas"]);

    // 3. Explicit 成瀬鳴 tribute/compilation remains intact
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-TESTnaru01",
          sourceLiverId: "air-harusaki",
          sourceChannelId: "UCtAvQ5U0aXyKwm2i4GqFgJg",
          title: "成瀬鳴との思い出を語る春崎エアル【にじさんじ切り抜き】",
          description: "元配信 https://www.youtube.com/watch?v=h9HDqe2xyK0 #春崎エアル #成瀬鳴",
        },
        repoLivers
      ).participantIds.sort()
    ).toEqual(["air-harusaki", "naru-naruse"]);
  });

  it("filters unofficial clips by format, source kind, oshi circle, and liver aliases", () => {
    const liverMap = new Map<string, Liver>([
      [ACTIVE_LIVER.id, ACTIVE_LIVER],
      [
        "kuzuha",
        {
          ...ACTIVE_LIVER,
          id: "kuzuha",
          slug: "kuzuha",
          nameJa: "葛葉",
          nameEn: "Kuzuha",
          aliases: ["くずは", "ずは"],
          youtubeChannelId: "UCSFCh5NL4qXrAy9u-u2lX3g",
        },
      ],
    ]);

    const baseClip: UnofficialClip = {
      id: "clip-FILT001",
      youtubeVideoId: "FILT001",
      title: "雑談まとめ",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Nijisanji Clipper",
      sourceVideoId: "SRC0001",
      sourceVideoUrl: "https://www.youtube.com/watch?v=SRC0001",
      sourceChannelId: ACTIVE_LIVER.youtubeChannelId,
      sourceChannelKind: "liver",
      sourceLiverId: "kanae",
      participantIds: ["kanae"],
      publishedAt: "2027-01-02T01:00:00Z",
      gameTag: "APEX Legends",
      isMembersOnly: false,
      addedVia: "poller",
    };

    const clips: UnofficialClip[] = [
      baseClip,
      {
        ...baseClip,
        id: "clip-FILT002",
        youtubeVideoId: "FILT002",
        title: "ショート企画",
        mediaFormat: "short",
        sourceChannelKind: "official_channel",
        sourceLiverId: undefined,
        sourceOfficialChannelId: "nijisanji-official",
        participantIds: ["kuzuha"],
        gameTag: "Street Fighter 6",
        publishedAt: "2027-01-02T00:00:00Z",
      },
    ];

    expect(
      filterUnofficialClips(clips, { query: "かなかな", liverMap }).map((c) => c.id)
    ).toEqual(["clip-FILT001"]);

    expect(
      filterUnofficialClips(clips, { query: "KUZUHA", liverMap }).map((c) => c.id)
    ).toEqual(["clip-FILT002"]);

    expect(
      filterUnofficialClips(clips, {
        format: "short",
        sourceKind: "official_channel",
        circleLiverIds: new Set(["kuzuha"]),
        liverMap,
      }).map((c) => c.id)
    ).toEqual(["clip-FILT002"]);

    expect(
      filterUnofficialClips(clips, {
        circleLiverIds: new Set(["mito-tsukino"]),
        liverMap,
      })
    ).toEqual([]);
  });

  it("guards solo reflection streams mentioned in source description against trailing hashtag and channel-link false positives", () => {
    const repoDataDir = resolve(import.meta.dirname, "../../../data");
    const repoLivers = loadMasterDataset(repoDataDir).livers;

    const baseClip: UnofficialClip = {
      id: "clip-TESTrefl001",
      youtubeVideoId: "TESTrefl01",
      title: "",
      description: "",
      mediaFormat: "video",
      clipChannelId: UNOFFICIAL_CLIPPER_ID,
      clipChannelName: "Clipper",
      sourceVideoId: "x5V4gvViSfg",
      sourceVideoUrl: "https://www.youtube.com/watch?v=x5V4gvViSfg",
      sourceChannelId: "UC0xry7czPasj1wPxR8L0MZg",
      sourceChannelKind: "liver",
      sourceLiverId: "kotone-mikogami",
      participantIds: ["kotone-mikogami"],
      publishedAt: "2027-01-02T08:00:00Z",
      isMembersOnly: false,
      addedVia: "poller",
    };

    // 1. Solo 2026 reflection stream mentioning genmate in trailing hashtag (#レヨン)
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-dR5fKvSpFe8",
          title: "同期とうまく喋れずとにかく飯を食っていた御子神琴音【にじさんじ切り抜き】",
          description:
            "【ありがとう2026雑談】するんだ、振り返り......！【御子神琴音 / にじさんじ】 https://www.youtube.com/live/x5V4gvViSfg?si=1WWIMIyVmIczUCg3 #御子神琴音#レヨン#にじさんじ",
        },
        repoLivers
      ).participantIds
    ).toEqual(["kotone-mikogami"]);

    // 2. Solo にじきみ reflection stream with post-URL @handles for discussed talents
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-UNc5CtAkEvM",
          sourceVideoId: "ZhgmIg8sPZA",
          sourceLiverId: "berry-saotome",
          title: "誰のマスコットが1番かわいい？【 #にじさんじ #早乙女ベリー #鈴原るる #五十嵐梨花 #切り抜き 】",
          description:
            "元配信 【＃ にじきみ 振り返り雑談】キミのアイドルにしてくれてありがとう！！ 【早乙女ベリー/にじさんじ】 https://www.youtube.com/live/ZhgmIg8sPZA?si=gyBjxH0OZ44MOptW @Saotomeberry @LuluSuzuhara @IgarashiRika",
        },
        repoLivers
      ).participantIds
    ).toEqual(["berry-saotome"]);

    // 3. Solo にじきみ reflection stream with post-URL youtube.com/@handle credits
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-1xC2vyhvp8Y",
          sourceVideoId: "7XPxoKeuYpw",
          sourceLiverId: "lulu-suzuhara",
          title:
            "グリズリーに襲われたら、みんなのコメントがおかしかった鈴原/モンスターくんもライブデビュー/ライブと復帰1年を振り返り感極まる鈴原【鈴原るる/にじさんじ/切り抜き】",
          description:
            "このメンバーを選んでくれた人に感謝 元配信 https://www.youtube.com/watch?v=7XPxoKeuYpw www.youtube.com/@Saotomeberry www.youtube.com/@KiraraTamako www.youtube.com/@ShigaRiko www.youtube.com/@IgarashiRika",
        },
        repoLivers
      ).participantIds
    ).toEqual(["lulu-suzuhara"]);

    // 4. Legitimate multi-liver reflection clip keeps explicit title co-star
    expect(
      refreshAutoSyncedClipMetadata(
        {
          ...baseClip,
          id: "clip-ek9BenA7Y9Y",
          sourceVideoId: "dINXhubgP_U",
          sourceLiverId: "lauren-iroas",
          title: "2026年振り返り、素晴らしいので有罪 【ローレン・イロアス / イブラヒム / にじさんじ切り抜き 】",
          description:
            "元配信 https://www.youtube.com/watch?v=dINXhubgP_U #ローレン・イロアス #イブラヒム #にじさんじ",
        },
        repoLivers
      ).participantIds.sort()
    ).toEqual(["ibrahim", "lauren-iroas"]);
  });
});
