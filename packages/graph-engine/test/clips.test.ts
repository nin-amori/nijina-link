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
  mergeClipsBalanced,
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
});
