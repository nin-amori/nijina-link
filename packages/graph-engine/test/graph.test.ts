import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { MasterDataset } from "@nijina/schema";
import { describe, expect, it } from "vitest";
import { isMap, isPair, isScalar, isSeq, parseDocument } from "yaml";
import {
  buildGraphSnapshot,
  findShortestPath,
  formatJstDate,
  getOshiCircle,
  getPairSummary,
  resolveSnapshotReferenceDate,
} from "../src/graph-builder.js";
import { generateInsights, toTopicInsightId } from "../src/insights.js";
import { loadMasterDataset } from "../src/loader.js";

const dataDir = resolve(import.meta.dirname, "../../../data");

describe("knowledge graph builder & insights", () => {
  const dataset = loadMasterDataset(dataDir);
  const snapshot = buildGraphSnapshot(dataset, { referenceDate: "2026-12-27" });

  it("produces cross-branch edges and positive insights on real dataset", () => {
    expect(snapshot.stats.totalEdges).toBeGreaterThan(20);
    expect(snapshot.stats.crossBranchEdges).toBeGreaterThan(5);
    expect(snapshot.insights.some((i) => i.kind === "first_collab")).toBe(true);
    expect(snapshot.insights.some((i) => i.kind === "trending_topic")).toBe(true);
    expect(snapshot.insights.some((i) => i.kind === "upcoming_milestone")).toBe(true);
  });

  it("finds shortest path across JP and EN (six degrees)", () => {
    const path = findShortestPath(snapshot.livers, snapshot.edges, "mito-tsukino", "luca-kaneshiro");
    expect(path).not.toBeNull();
    expect(path![0]).toBe("mito-tsukino");
    expect(path![path!.length - 1]).toBe("luca-kaneshiro");
    expect(path!.length).toBeGreaterThanOrEqual(2);
  });

  it("computes 1-hop oshi circle accurately", () => {
    const circle = getOshiCircle(snapshot.edges, ["kanae"]);
    expect(circle.has("kanae")).toBe(true);
    expect(circle.has("kuzuha")).toBe(true);
    expect(circle.has("shu-yamino")).toBe(true);
  });

  it("builds pair summary with shortest path on real dataset", () => {
    const summary = getPairSummary(snapshot, "mito-tsukino", "kenmochi-toya");
    expect(summary).not.toBeNull();
    expect(summary!.shortestPath.length).toBe(2);
    expect(Array.isArray(summary!.sharedStreams)).toBe(true);
  });

  it("detects first_collab, long_time_reunion (>= 180 days), and sharedStreams from inline fixture", () => {
    const fixture: MasterDataset = {
      livers: [
        {
          id: "fx-alpha",
          slug: "fx-alpha",
          nameJa: "アルファ",
          nameEn: "Alpha",
          aliases: [],
          branch: "JP",
          status: "active",
          debutDate: "2023-01-01",
          birthday: "05-01",
          colorHex: "#38BDF8",
          oshiMark: "🔵",
          youtubeChannelId: "UCfixture00000000000001",
          unitIds: [],
          summaryJa: "",
          summaryEn: "",
        },
        {
          id: "fx-beta",
          slug: "fx-beta",
          nameJa: "ベータ",
          nameEn: "Beta",
          aliases: [],
          branch: "EN",
          status: "active",
          debutDate: "2023-02-01",
          birthday: "06-01",
          colorHex: "#EC4899",
          oshiMark: "🩷",
          youtubeChannelId: "UCfixture00000000000002",
          unitIds: [],
          summaryJa: "",
          summaryEn: "",
        },
        {
          id: "fx-gamma",
          slug: "fx-gamma",
          nameJa: "ガンマ",
          nameEn: "Gamma",
          aliases: [],
          branch: "JP",
          status: "active",
          debutDate: "2023-03-01",
          birthday: "07-01",
          colorHex: "#10B981",
          oshiMark: "🟢",
          youtubeChannelId: "UCfixture00000000000003",
          unitIds: [],
          summaryJa: "",
          summaryEn: "",
        },
      ],
      groups: [],
      events: [],
      streams: [
        {
          id: "fx-first-collab",
          youtubeVideoId: "fxvid000001",
          title: "Alpha x Beta First Collab",
          description: "",
          hostLiverId: "fx-alpha",
          participantIds: ["fx-alpha", "fx-beta"],
          publishedAt: "2026-12-20T12:00:00Z",
          status: "archive",
          streamType: "collab",
          isMembersOnly: false,
          addedVia: "auto_sync",
        },
        {
          id: "fx-reunion-old",
          youtubeVideoId: "fxvid000002",
          title: "Alpha x Gamma Early Stream",
          description: "",
          hostLiverId: "fx-alpha",
          participantIds: ["fx-alpha", "fx-gamma"],
          publishedAt: "2026-06-01T12:00:00Z",
          status: "archive",
          streamType: "collab",
          isMembersOnly: false,
          addedVia: "auto_sync",
        },
        {
          id: "fx-reunion-new",
          youtubeVideoId: "fxvid000003",
          title: "Alpha x Gamma Reunion Stream",
          description: "",
          hostLiverId: "fx-gamma",
          participantIds: ["fx-alpha", "fx-gamma"],
          publishedAt: "2026-12-18T12:00:00Z",
          status: "archive",
          streamType: "collab",
          isMembersOnly: false,
          addedVia: "auto_sync",
        },
      ],
      relations: [],
    };

    const fxSnapshot = buildGraphSnapshot(fixture, { referenceDate: "2026-12-27" });
    const firstCollab = fxSnapshot.insights.find((i) => i.kind === "first_collab");
    expect(firstCollab).toBeDefined();
    expect(firstCollab!.streamId).toBe("fx-first-collab");
    expect(firstCollab!.liverIds).toEqual(expect.arrayContaining(["fx-alpha", "fx-beta"]));

    const reunion = fxSnapshot.insights.find((i) => i.kind === "long_time_reunion");
    expect(reunion).toBeDefined();
    expect(reunion!.streamId).toBe("fx-reunion-new");
    expect(reunion!.liverIds).toEqual(expect.arrayContaining(["fx-alpha", "fx-gamma"]));

    const summary = getPairSummary(fxSnapshot, "fx-alpha", "fx-gamma");
    expect(summary).not.toBeNull();
    expect(summary!.sharedStreams.map((s) => s.id)).toEqual(
      expect.arrayContaining(["fx-reunion-old", "fx-reunion-new"])
    );
    expect(summary!.sharedStreams).toHaveLength(2);
    expect(summary!.shortestPath.map((l) => l.id)).toEqual(["fx-alpha", "fx-gamma"]);
  });

  it("attaches curated & auto-derived relation qualifiers sorted major -> medium -> minor", () => {
    // Directed respect qualifier: kenmochi-toya -> mito-tsukino
    const mitoToya = getPairSummary(snapshot, "kenmochi-toya", "mito-tsukino");
    expect(mitoToya).not.toBeNull();
    const respect = mitoToya!.qualifiers.find((q) => q.kind === "respect");
    expect(respect).toBeDefined();
    expect(respect!.directed).toBe(true);
    expect(respect!.fromLiverId).toBe("kenmochi-toya");
    expect(respect!.toLiverId).toBe("mito-tsukino");

    // ROF-MAO pair has both curated same_show (major) and auto-derived same_unit (major) + same_event (medium)
    const rofPair = getPairSummary(snapshot, "hayato-kagami", "kenmochi-toya");
    expect(rofPair).not.toBeNull();
    expect(rofPair!.qualifiers.some((q) => q.kind === "same_show")).toBe(true);
    expect(rofPair!.qualifiers.some((q) => q.kind === "same_unit")).toBe(true);
    expect(rofPair!.qualifiers.some((q) => q.kind === "same_event")).toBe(true);

    // Ordering check: major before medium before minor
    const order = { major: 0, medium: 1, minor: 2 };
    for (let i = 1; i < rofPair!.qualifiers.length; i++) {
      expect(order[rofPair!.qualifiers[i]!.scale]).toBeGreaterThanOrEqual(
        order[rofPair!.qualifiers[i - 1]!.scale]
      );
    }

    // Shared hobby qualifier (minor)
    const tcgPair = getPairSummary(snapshot, "hayato-kagami", "kizuku-yashiro");
    expect(tcgPair).not.toBeNull();
    expect(tcgPair!.qualifiers.some((q) => q.kind === "shared_hobby" && q.scale === "minor")).toBe(
      true
    );
  });

  it("emits celebratory titles when referenceDate matches a liver birthday", () => {
    const fixture: MasterDataset = {
      livers: [
        {
          id: "bday-liver",
          slug: "bday-liver",
          nameJa: "誕生日ライバー",
          nameEn: "Birthday Liver",
          aliases: [],
          branch: "JP",
          status: "active",
          debutDate: "2024-01-01",
          birthday: "06-15",
          colorHex: "#38BDF8",
          oshiMark: "🎂",
          youtubeChannelId: "UCtest000000000000000001",
          unitIds: [],
          summaryJa: "",
          summaryEn: "",
        },
        {
          id: "invalid-bday-liver",
          slug: "invalid-bday-liver",
          nameJa: "無効誕生日",
          nameEn: "Invalid Birthday",
          aliases: [],
          branch: "JP",
          status: "active",
          debutDate: "2024-01-01",
          birthday: "02-30",
          colorHex: "#EC4899",
          oshiMark: "❓",
          youtubeChannelId: "UCtest000000000000000002",
          unitIds: [],
          summaryJa: "",
          summaryEn: "",
        },
      ],
      groups: [],
      events: [],
      streams: [],
      relations: [],
    };

    const insights = generateInsights(fixture, [], "2026-06-15");
    expect(insights).toHaveLength(1);
    expect(insights[0]!.badge).toBe("HAPPY BIRTHDAY!");
    expect(insights[0]!.titleJa).toBe("🎂 誕生日ライバー 本日お誕生日！");
    expect(insights[0]!.titleEn).toBe("🎂 Happy Birthday Birthday Liver!");
    expect(insights[0]!.titleJa).not.toContain("0 日");
    expect(insights[0]!.titleJa).not.toContain("NaN");
  });

  it("clamps 02-29 birthdays to 02-28 in non-leap years", () => {
    const leapFixture: MasterDataset = {
      livers: [
        {
          id: "leap-liver",
          slug: "leap-liver",
          nameJa: "閏年ライバー",
          nameEn: "Leap Liver",
          aliases: [],
          branch: "JP",
          status: "active",
          debutDate: "2024-02-29",
          birthday: "02-29",
          colorHex: "#10B981",
          oshiMark: "🌟",
          youtubeChannelId: "UCtest000000000000000003",
          unitIds: [],
          summaryJa: "",
          summaryEn: "",
        },
      ],
      groups: [],
      events: [],
      streams: [],
      relations: [],
    };

    const insights = generateInsights(leapFixture, [], "2027-02-28");
    expect(insights).toHaveLength(1);
    expect(insights[0]!.badge).toBe("HAPPY BIRTHDAY!");
    expect(insights[0]!.titleJa).toContain("本日お誕生日！");
    expect(insights[0]!.titleEn).toContain("Happy Birthday Leap Liver!");
    expect(insights[0]!.titleJa).not.toContain("NaN");
    expect(insights[0]!.titleEn).not.toContain("NaN");
  });

  it("generates distinct, collision-free trending_topic IDs for non-ASCII game tags", () => {
    expect(toTopicInsightId("Mario Kart")).toBe("ins-topic-mario-kart");
    const pokemonId = toTopicInsightId("ポケモン");
    const pawapuroId = toTopicInsightId("パワプロ");
    const smashId = toTopicInsightId("スマブラ");
    expect(pokemonId).toMatch(/^ins-topic-[0-9a-f]{8}$/);
    expect(new Set([pokemonId, pawapuroId, smashId]).size).toBe(3);

    const fixture: MasterDataset = {
      livers: [
        {
          id: "liver-a",
          slug: "liver-a",
          nameJa: "ライバーA",
          nameEn: "Liver A",
          aliases: [],
          branch: "JP",
          status: "active",
          debutDate: "2024-01-01",
          birthday: "01-01",
          colorHex: "#38BDF8",
          oshiMark: "🌟",
          youtubeChannelId: "UCtest000000000000000011",
          unitIds: [],
          summaryJa: "",
          summaryEn: "",
        },
        {
          id: "liver-b",
          slug: "liver-b",
          nameJa: "ライバーB",
          nameEn: "Liver B",
          aliases: [],
          branch: "JP",
          status: "active",
          debutDate: "2024-01-01",
          birthday: "02-02",
          colorHex: "#EC4899",
          oshiMark: "🎀",
          youtubeChannelId: "UCtest000000000000000012",
          unitIds: [],
          summaryJa: "",
          summaryEn: "",
        },
      ],
      groups: [],
      events: [],
      streams: [
        {
          id: "st-1",
          youtubeVideoId: "test0000001",
          title: "ポケモンコラボ",
          description: "",
          hostLiverId: "liver-a",
          participantIds: ["liver-a", "liver-b"],
          publishedAt: "2026-12-20T12:00:00Z",
          status: "archive",
          streamType: "collab",
          gameTag: "ポケモン",
          isMembersOnly: false,
          addedVia: "auto_sync",
        },
        {
          id: "st-2",
          youtubeVideoId: "test0000002",
          title: "パワプロ大会",
          description: "",
          hostLiverId: "liver-b",
          participantIds: ["liver-a", "liver-b"],
          publishedAt: "2026-12-21T12:00:00Z",
          status: "archive",
          streamType: "collab",
          gameTag: "パワプロ",
          isMembersOnly: false,
          addedVia: "auto_sync",
        },
      ],
      relations: [],
    };

    const topicInsights = generateInsights(fixture, [], "2026-12-27").filter(
      (i) => i.kind === "trending_topic"
    );
    expect(topicInsights).toHaveLength(2);
    expect(new Set(topicInsights.map((i) => i.id)).size).toBe(2);
  });

  it("formats JST calendar dates and validates referenceDate overrides", () => {
    expect(formatJstDate(new Date("2026-12-28T14:59:59Z"))).toBe("2026-12-28");
    expect(formatJstDate(new Date("2026-12-28T15:00:00Z"))).toBe("2026-12-29");

    const now = new Date("2026-12-28T06:00:00Z");
    expect(resolveSnapshotReferenceDate(undefined, now)).toBe("2026-12-28");
    expect(resolveSnapshotReferenceDate("2026-12-31", now)).toBe("2026-12-31");
    expect(resolveSnapshotReferenceDate(" 2026-12-29 ", now)).toBe("2026-12-29");
    expect(resolveSnapshotReferenceDate("2026-02-30", now)).toBe("2026-12-28");
    expect(resolveSnapshotReferenceDate("not-a-date", now)).toBe("2026-12-28");
  });

  it("connects all master dataset livers with zero isolated nodes", () => {
    const isolated = snapshot.nodes.filter((n) => n.degree === 0).map((n) => n.id);
    expect(isolated).toEqual([]);

    const nagiNode = snapshot.nodes.find((n) => n.id === "so-nagi");
    const hyonaNode = snapshot.nodes.find((n) => n.id === "hyona-elatiora");
    const chitoseNode = snapshot.nodes.find((n) => n.id === "chitose-kudou");
    const miyakoNode = snapshot.nodes.find((n) => n.id === "miyako-seto");
    const roaNode = snapshot.nodes.find((n) => n.id === "roa-yuzuki");
    const ohJiyuNode = snapshot.nodes.find((n) => n.id === "oh-jiyu");
    const akiraRayNode = snapshot.nodes.find((n) => n.id === "akira-ray");
    const ryuHariNode = snapshot.nodes.find((n) => n.id === "ryu-hari");
    const ryomaNode = snapshot.nodes.find((n) => n.id === "ryoma-barrenwort");
    const shinYuyaNode = snapshot.nodes.find((n) => n.id === "shin-yuya");
    const pomuNode = snapshot.nodes.find((n) => n.id === "pomu-rainpuff");
    const selenNode = snapshot.nodes.find((n) => n.id === "selen-tatsuki");
    const kunaiNode = snapshot.nodes.find((n) => n.id === "kunai-nakasato");
    const victoriaNode = snapshot.nodes.find((n) => n.id === "victoria-brightshield");
    const songMiaNode = snapshot.nodes.find((n) => n.id === "song-mia");
    const tsumuguNode = snapshot.nodes.find((n) => n.id === "tsumugu-kataribe");
    const melissaNode = snapshot.nodes.find((n) => n.id === "melissa-kinrenka");
    const ninaNode = snapshot.nodes.find((n) => n.id === "nina-kosaka");
    const reoNode = snapshot.nodes.find((n) => n.id === "reo-sumeragi");
    const mystaNode = snapshot.nodes.find((n) => n.id === "mysta-rias");
    const mayuzumiNode = snapshot.nodes.find((n) => n.id === "mayuzumi-kai");
    const axiaNode = snapshot.nodes.find((n) => n.id === "axia-krone");
    const natsumeNode = snapshot.nodes.find((n) => n.id === "natsume-kurusu");
    const hexNode = snapshot.nodes.find((n) => n.id === "hex-haywire");
    const meijiNode = snapshot.nodes.find((n) => n.id === "meiji-warabeda");
    const kasumiNode = snapshot.nodes.find((n) => n.id === "kasumi-izumo");
    const kyoNode = snapshot.nodes.find((n) => n.id === "kyo-kaneko");
    const zealNode = snapshot.nodes.find((n) => n.id === "zeal-ginjoka");
    const kaelixNode = snapshot.nodes.find((n) => n.id === "kaelix-debonair");
    const moneNode = snapshot.nodes.find((n) => n.id === "mone-kozue");
    const momoNode = snapshot.nodes.find((n) => n.id === "momo-azuchi");
    const madokaNode = snapshot.nodes.find((n) => n.id === "madoka-minamo");
    const rineNode = snapshot.nodes.find((n) => n.id === "rine-yaguruma");
    const ayaneNode = snapshot.nodes.find((n) => n.id === "ayane-shirasa");
    const takaNode = snapshot.nodes.find((n) => n.id === "taka-radjiman");
    const raiNode = snapshot.nodes.find((n) => n.id === "rai-galilei");
    const utakoNode = snapshot.nodes.find((n) => n.id === "utako-suzuka");
    const luluNode = snapshot.nodes.find((n) => n.id === "lulu-suzuhara");
    const zeaNode = snapshot.nodes.find((n) => n.id === "zea-cornelia");
    const hinaNode = snapshot.nodes.find((n) => n.id === "hina-asuka");
    const taigaNode = snapshot.nodes.find((n) => n.id === "taiga-kaminaga");
    const rayonNode = snapshot.nodes.find((n) => n.id === "rayon");
    const naruNode = snapshot.nodes.find((n) => n.id === "naru-naruse");
    const nanaNode = snapshot.nodes.find((n) => n.id === "nana-tamanoi");
    const kotoneNode = snapshot.nodes.find((n) => n.id === "kotone-mikogami");
    const riksaNode = snapshot.nodes.find((n) => n.id === "riksa-dhirendra");
    const ryuichiroNode = snapshot.nodes.find((n) => n.id === "ryuichiro-yamada");
    const klaraNode = snapshot.nodes.find((n) => n.id === "klara-charmwood");
    const sayoNode = snapshot.nodes.find((n) => n.id === "sayo-amemori");
    expect(nagiNode?.degree).toBeGreaterThanOrEqual(4);
    expect(hyonaNode?.degree).toBeGreaterThanOrEqual(40);
    expect(chitoseNode?.degree).toBeGreaterThanOrEqual(36);
    expect(miyakoNode?.degree).toBeGreaterThanOrEqual(30);
    expect(roaNode?.degree).toBeGreaterThanOrEqual(39);
    expect(ohJiyuNode?.degree).toBeGreaterThanOrEqual(5);
    expect(akiraRayNode?.degree).toBeGreaterThanOrEqual(5);
    expect(ryuHariNode?.degree).toBeGreaterThanOrEqual(42);
    expect(ryomaNode?.degree).toBeGreaterThanOrEqual(40);
    expect(shinYuyaNode?.degree).toBeGreaterThanOrEqual(28);
    expect(pomuNode?.degree).toBeGreaterThanOrEqual(25);
    expect(selenNode?.degree).toBeGreaterThanOrEqual(25);
    expect(kunaiNode?.degree).toBeGreaterThanOrEqual(36);
    expect(victoriaNode?.degree).toBeGreaterThanOrEqual(30);
    expect(songMiaNode?.degree).toBeGreaterThanOrEqual(38);
    expect(tsumuguNode?.degree).toBeGreaterThanOrEqual(30);
    expect(melissaNode?.degree).toBeGreaterThanOrEqual(42);
    expect(ninaNode?.degree).toBeGreaterThanOrEqual(42);
    expect(reoNode?.degree).toBeGreaterThanOrEqual(44);
    expect(mystaNode?.degree).toBeGreaterThanOrEqual(38);
    expect(mayuzumiNode?.degree).toBeGreaterThanOrEqual(44);
    expect(madokaNode?.degree).toBeGreaterThanOrEqual(42);
    expect(rineNode?.degree).toBeGreaterThanOrEqual(40);
    expect(axiaNode?.degree).toBeGreaterThanOrEqual(48);
    expect(natsumeNode?.degree).toBeGreaterThanOrEqual(20);
    expect(hexNode?.degree).toBeGreaterThanOrEqual(38);
    expect(meijiNode?.degree).toBeGreaterThanOrEqual(30);
    expect(kasumiNode?.degree).toBeGreaterThanOrEqual(20);
    expect(kyoNode?.degree).toBeGreaterThanOrEqual(45);
    expect(zealNode?.degree).toBeGreaterThanOrEqual(42);
    expect(kaelixNode?.degree).toBeGreaterThanOrEqual(39);
    expect(moneNode?.degree).toBeGreaterThanOrEqual(47);
    expect(momoNode?.degree).toBeGreaterThanOrEqual(28);
    expect(ayaneNode?.degree).toBeGreaterThanOrEqual(45);
    expect(takaNode?.degree).toBeGreaterThanOrEqual(17);
    expect(raiNode?.degree).toBeGreaterThanOrEqual(40);
    expect(utakoNode?.degree).toBeGreaterThanOrEqual(28);
    expect(luluNode?.degree).toBeGreaterThanOrEqual(40);
    expect(zeaNode?.degree).toBeGreaterThanOrEqual(45);
    expect(hinaNode?.degree).toBeGreaterThanOrEqual(42);
    expect(taigaNode?.degree).toBeGreaterThanOrEqual(41);
    expect(rayonNode?.degree).toBeGreaterThanOrEqual(44);
    expect(naruNode?.degree).toBeGreaterThanOrEqual(80);
    expect(nanaNode?.degree).toBeGreaterThanOrEqual(42);
    expect(kotoneNode?.degree).toBeGreaterThanOrEqual(50);
    expect(riksaNode?.degree).toBeGreaterThanOrEqual(34);
    expect(ryuichiroNode?.degree).toBeGreaterThanOrEqual(43);
    expect(klaraNode?.degree).toBeGreaterThanOrEqual(39);
    expect(sayoNode?.degree).toBeGreaterThanOrEqual(49);
    expect(dataset.streams.filter((s) => s.hostLiverId === "kunai-nakasato").length).toBeGreaterThanOrEqual(19);
    expect(dataset.streams.filter((s) => s.hostLiverId === "chitose-kudou").length).toBeGreaterThanOrEqual(5);
    expect(dataset.streams.filter((s) => s.hostLiverId === "victoria-brightshield").length).toBeGreaterThanOrEqual(16);
    expect(dataset.streams.filter((s) => s.hostLiverId === "shin-yuya").length).toBeGreaterThanOrEqual(34);
    expect(dataset.streams.filter((s) => s.hostLiverId === "riksa-dhirendra").length).toBeGreaterThanOrEqual(22);
    expect(dataset.streams.filter((s) => s.hostLiverId === "nina-kosaka").length).toBeGreaterThanOrEqual(17);
    expect(dataset.streams.filter((s) => s.hostLiverId === "hex-haywire").length).toBeGreaterThanOrEqual(21);
    expect(dataset.streams.filter((s) => s.hostLiverId === "roa-yuzuki").length).toBeGreaterThanOrEqual(33);
    const minDegree = Math.min(...snapshot.nodes.map((n) => n.degree));
    expect(minDegree).toBeGreaterThanOrEqual(28);

    // Every liver has at least 1 stream preserved in snapshot
    const liversWithStreams = new Set<string>();
    for (const st of snapshot.streams) {
      liversWithStreams.add(st.hostLiverId);
      for (const pid of st.participantIds) liversWithStreams.add(pid);
    }
    const zeroStreamLivers = snapshot.nodes
      .filter((n) => !liversWithStreams.has(n.id))
      .map((n) => n.id);
    expect(zeroStreamLivers).toEqual([]);
  });

  it("keeps waveId and official_unit unitIds consistent with group memberships", () => {
    const liverMap = new Map(dataset.livers.map((l) => [l.id, l]));
    for (const group of dataset.groups) {
      for (const memberId of group.memberIds) {
        const liver = liverMap.get(memberId);
        expect(liver, `Missing liver ${memberId} for group ${group.id}`).toBeDefined();
        if (!liver) continue;
        if (group.kind === "wave") {
          expect(liver.waveId, `Expected ${liver.id}.waveId === ${group.id}`).toBe(group.id);
        }
        if (group.kind === "official_unit") {
          expect(
            liver.unitIds,
            `Expected ${liver.id}.unitIds to include ${group.id}`
          ).toContain(group.id);
        }
      }
    }
  });

  it("has no unintended inline YAML comments truncating master dataset scalar fields", () => {
    const yamlFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const fullPath = join(dir, entry.name);
        if (entry.isDirectory()) walk(fullPath);
        else if (entry.name.endsWith(".yaml") || entry.name.endsWith(".yml")) {
          yamlFiles.push(fullPath);
        }
      }
    };
    walk(dataDir);

    const inlineComments: string[] = [];
    for (const filePath of yamlFiles) {
      const doc = parseDocument(readFileSync(filePath, "utf8"));
      expect(doc.errors, `YAML parse errors in ${filePath}`).toEqual([]);
      const visit = (node: unknown) => {
        if (!node || typeof node !== "object") return;
        if (isScalar(node) && node.comment) {
          inlineComments.push(`${filePath}: ${String(node.value)} #${node.comment}`);
        } else if (isPair(node)) {
          visit(node.key);
          visit(node.value);
        } else if (isSeq(node) || isMap(node)) {
          for (const item of node.items) visit(item);
        }
      };
      visit(doc.contents);
    }
    expect(inlineComments).toEqual([]);

    const fesShort = dataset.streams.find((s) => s.id === "cur-RFFEnn_LVfQ");
    expect(fesShort?.title).toBe(
      "【 #にじフェス2025 】右左どっち？【瀬戸美夜子/愛園愛美/東堂コハク/先斗寧】"
    );
    const roahimaRel = dataset.relations?.find((r) => r.id === "rel-combo-roahima-roa-himawari");
    expect(roahimaRel?.detailEn).toContain("#ろあひまいくら.");
  });

  it("maps hana-macchia to her personal channel rather than NIJISANJI ID Official", () => {
    const hana = dataset.livers.find((l) => l.id === "hana-macchia");
    expect(hana?.youtubeChannelId).toBe("UCpJtk0myFr5WnyfsmnInP-w");
    expect(hana?.youtubeChannelId).not.toBe("UCbLgcjfsUaCUgJh9SVit8kw");

    const laylaOfficialFooterStreams = dataset.streams.filter(
      (s) =>
        s.hostLiverId === "layla-alstroemeria" &&
        s.description?.includes("UCbLgcjfsUaCUgJh9SVit8kw")
    );
    expect(laylaOfficialFooterStreams.length).toBeGreaterThan(0);
    for (const s of laylaOfficialFooterStreams) {
      expect(s.participantIds).not.toContain("hana-macchia");
    }
  });

  it("preserves full curated cast rosters for truncated large-collab and 3D debut streams", () => {
    const silhouette = dataset.streams.find((s) => s.youtubeVideoId === "BWpjj4fbIGg");
    expect(silhouette?.id).toBe("cur-BWpjj4fbIGg");
    expect(silhouette?.participantIds).toHaveLength(28);
    expect(silhouette?.participantIds).toEqual(
      expect.arrayContaining([
        "hayato-kagami",
        "klara-charmwood",
        "kaelix-debonair",
        "reo-sumeragi",
        "nana-tamanoi",
        "berry-saotome",
        "ittetsu-saiki",
      ])
    );

    const sakyo3d = dataset.streams.find((s) => s.youtubeVideoId === "JEbBbsqis8E");
    expect(sakyo3d?.id).toBe("cur-JEbBbsqis8E");
    expect(sakyo3d?.participantIds).toHaveLength(38);
    expect(sakyo3d?.participantIds).toEqual(
      expect.arrayContaining([
        "sakyo-itsuki",
        "maria-marionette",
        "hayato-kagami",
        "belmond-banderas",
        "shellin-burgundy",
        "minato-fuwa",
      ])
    );

    const amongUs = dataset.streams.find((s) => s.youtubeVideoId === "Boi-9y99OUs");
    expect(amongUs?.id).toBe("cur-Boi-9y99OUs");
    expect(amongUs?.participantIds).toHaveLength(10);
    expect(amongUs?.participantIds).toContain("ryuichiro-yamada");

    const arima = dataset.streams.find((s) => s.youtubeVideoId === "yfMTQ7pbAL8");
    expect(arima?.id).toBe("cur-yfMTQ7pbAL8");
    expect(arima?.participantIds).toEqual(["rion-takamiya", "nes-sakaki", "kokoro-amamiya"]);

    const busters = dataset.streams.find((s) => s.youtubeVideoId === "LQFGIpehXSo");
    expect(busters?.id).toBe("cur-LQFGIpehXSo");
    expect(busters?.participantIds).toHaveLength(8);
    expect(busters?.participantIds).toEqual(
      expect.arrayContaining([
        "chaika-hanabatake",
        "ange-katrina",
        "rito-usami",
        "kenmochi-toya",
        "nes-sakaki",
        "saku-sasaki",
        "sango-suo",
        "furen-e-lustario",
      ])
    );

    const lainAmongUs = dataset.streams.find((s) => s.youtubeVideoId === "WMhpH4k6tC4");
    expect(lainAmongUs?.id).toBe("cur-WMhpH4k6tC4");
    expect(lainAmongUs?.participantIds).toHaveLength(10);

    const eluAmongUs = dataset.streams.find((s) => s.youtubeVideoId === "hjQzIjss0Xo");
    expect(eluAmongUs?.id).toBe("cur-hjQzIjss0Xo");
    expect(eluAmongUs?.participantIds).toHaveLength(10);

    const krOffCollab = dataset.streams.find((s) => s.youtubeVideoId === "BLjkZNN-R_o");
    expect(krOffCollab?.id).toBe("cur-BLjkZNN-R_o");
    expect(krOffCollab?.participantIds).toHaveLength(6);

    const victoriaChained = dataset.streams.find((s) => s.youtubeVideoId === "_41Qa5uf3qk");
    expect(victoriaChained?.id).toBe("cur-_41Qa5uf3qk");
    expect(victoriaChained?.participantIds).toEqual([
      "victoria-brightshield",
      "reimu-endou",
      "enna-alouette",
      "maria-marionette",
    ]);

    const riksaGgd = dataset.streams.find((s) => s.youtubeVideoId === "Ht4Qhajrc5c");
    expect(riksaGgd?.id).toBe("cur-Ht4Qhajrc5c");
    expect(riksaGgd?.participantIds).toHaveLength(10);

    const kunaiDinkum = dataset.streams.find((s) => s.youtubeVideoId === "RmQedFJT7tM");
    expect(kunaiDinkum?.id).toBe("cur-RmQedFJT7tM");
    expect(kunaiDinkum?.participantIds).toEqual([
      "kunai-nakasato",
      "maria-marionette",
      "vantacrow-bringer",
    ]);

    const nijiGakuin = dataset.streams.find((s) => s.youtubeVideoId === "XGdqUJ_BcuA");
    expect(nijiGakuin?.id).toBe("cur-XGdqUJ_BcuA");
    expect(nijiGakuin?.participantIds).toHaveLength(29);

    const victoriaMahjong = dataset.streams.find((s) => s.youtubeVideoId === "ZtnOHPWZ1aM");
    expect(victoriaMahjong?.id).toBe("cur-ZtnOHPWZ1aM");
    expect(victoriaMahjong?.participantIds).toEqual([
      "victoria-brightshield",
      "elira-pendora",
      "shu-yamino",
      "doppio-dropscythe",
    ]);

    const chitoRoa = dataset.streams.find((s) => s.youtubeVideoId === "lkx_UCS5VzA");
    expect(chitoRoa?.id).toBe("cur-lkx_UCS5VzA");
    expect(chitoRoa?.participantIds).toEqual(["roa-yuzuki", "chitose-kudou"]);

    const riksaMahjong = dataset.streams.find((s) => s.youtubeVideoId === "HU20ellMOWs");
    expect(riksaMahjong?.id).toBe("cur-HU20ellMOWs");
    expect(riksaMahjong?.participantIds).toEqual([
      "riksa-dhirendra",
      "taka-radjiman",
      "rai-galilei",
    ]);

    const hexKrisis = dataset.streams.find((s) => s.youtubeVideoId === "pxjPNzHhGqk");
    expect(hexKrisis?.id).toBe("cur-pxjPNzHhGqk");
    expect(hexKrisis?.participantIds).toEqual([
      "hex-haywire",
      "vantacrow-bringer",
      "vezalius-bandage",
      "yu-q-wilson",
    ]);

    const victoriaLethal = dataset.streams.find((s) => s.youtubeVideoId === "BCEIl2zlOxQ");
    expect(victoriaLethal?.id).toBe("cur-BCEIl2zlOxQ");
    expect(victoriaLethal?.participantIds).toEqual([
      "victoria-brightshield",
      "pomu-rainpuff",
      "selen-tatsuki",
      "millie-parfait",
    ]);

    const suhaAmongUs = dataset.streams.find((s) => s.youtubeVideoId === "awGjv95-0lk");
    expect(suhaAmongUs?.id).toBe("cur-awGjv95-0lk");
    expect(suhaAmongUs?.participantIds).toHaveLength(7);
    expect(suhaAmongUs?.participantIds).toContain("shin-yuya");

    const gilzarenMc = dataset.streams.find((s) => s.youtubeVideoId === "eBDM96TDOeQ");
    expect(gilzarenMc?.id).toBe("cur-eBDM96TDOeQ");
    expect(gilzarenMc?.participantIds).toHaveLength(6);
    expect(gilzarenMc?.participantIds).toContain("akari-shishido");

    const riksaIdKrFallGuys = dataset.streams.find((s) => s.youtubeVideoId === "cE-ebZeIDFU");
    expect(riksaIdKrFallGuys?.id).toBe("cur-cE-ebZeIDFU");
    expect(riksaIdKrFallGuys?.participantIds).toHaveLength(15);
    expect(riksaIdKrFallGuys?.participantIds).toEqual(
      expect.arrayContaining(["riksa-dhirendra", "so-nagi", "oh-jiyu", "ryu-hari", "na-sera"])
    );

    const kyoKunaiLethal = dataset.streams.find((s) => s.youtubeVideoId === "2nBSvAfcb2Q");
    expect(kyoKunaiLethal?.id).toBe("cur-2nBSvAfcb2Q");
    expect(kyoKunaiLethal?.participantIds).toEqual(["kyo-kaneko", "shu-yamino", "kunai-nakasato"]);

    const chigusaYuyaApex = dataset.streams.find((s) => s.youtubeVideoId === "tYv3jpMKUVs");
    expect(chigusaYuyaApex?.id).toBe("cur-tYv3jpMKUVs");
    expect(chigusaYuyaApex?.participantIds).toEqual([
      "chigusa-nishizono",
      "chihiro-yuki",
      "shin-yuya",
    ]);

    const roaBelmondWatchers = dataset.streams.find((s) => s.youtubeVideoId === "obfRyL4grMA");
    expect(roaBelmondWatchers?.id).toBe("cur-obfRyL4grMA");
    expect(roaBelmondWatchers?.participantIds).toEqual(["roa-yuzuki", "belmond-banderas"]);

    const rosemiAngeAsobi = dataset.streams.find((s) => s.youtubeVideoId === "L0Nzsq4EpnA");
    expect(rosemiAngeAsobi?.id).toBe("cur-L0Nzsq4EpnA");
    expect(rosemiAngeAsobi?.participantIds).toEqual(["rosemi-lovelock", "ange-katrina"]);

    const rosemiPetraPeak = dataset.streams.find((s) => s.youtubeVideoId === "i8o_ITbMruo");
    expect(rosemiPetraPeak?.id).toBe("cur-i8o_ITbMruo");
    expect(rosemiPetraPeak?.participantIds).toEqual(["rosemi-lovelock", "petra-gurin"]);

    const chopconPubg = dataset.streams.find((s) => s.youtubeVideoId === "hJ7YuZCzWtg");
    expect(chopconPubg?.id).toBe("cur-hJ7YuZCzWtg");
    expect(chopconPubg?.participantIds).toEqual([
      "ryoma-barrenwort",
      "seible",
      "claude-clawmark",
    ]);

    const denauthMv = dataset.streams.find((s) => s.youtubeVideoId === "aKM-oIZSY1s");
    expect(denauthMv?.id).toBe("cur-aKM-oIZSY1s");
    expect(denauthMv?.participantIds).toEqual(["ryoma-barrenwort", "klara-charmwood"]);

    const luluKokoroSplatoon = dataset.streams.find((s) => s.youtubeVideoId === "A9qseRY0tRc");
    expect(luluKokoroSplatoon?.id).toBe("cur-A9qseRY0tRc");
    expect(luluKokoroSplatoon?.participantIds).toEqual(["lulu-suzuhara", "kokoro-amamiya"]);

    const nonohaLuluOff = dataset.streams.find((s) => s.youtubeVideoId === "C-Q1BXa34FY");
    expect(nonohaLuluOff?.id).toBe("cur-C-Q1BXa34FY");
    expect(nonohaLuluOff?.participantIds).toEqual(["nonoha-togawa", "lulu-suzuhara"]);

    const kohakuMarioMaker = dataset.streams.find((s) => s.youtubeVideoId === "OwvRamXpvWs");
    expect(kohakuMarioMaker?.id).toBe("cur-OwvRamXpvWs");
    expect(kohakuMarioMaker?.participantIds).toEqual([
      "fuyuki-hakase",
      "roa-yuzuki",
      "akina-saegusa",
      "ars-almal",
    ]);

    const koakumanCafe = dataset.streams.find((s) => s.youtubeVideoId === "8I4d4ZRRoJo");
    expect(koakumanCafe?.id).toBe("cur-8I4d4ZRRoJo");
    expect(koakumanCafe?.participantIds).toEqual(["ririmu-makaino", "roa-yuzuki"]);

    const chitoDebiru = dataset.streams.find((s) => s.youtubeVideoId === "i5HXb0JPSi4");
    expect(chitoDebiru?.id).toBe("cur-i5HXb0JPSi4");
    expect(chitoDebiru?.participantIds).toEqual(["debidebi-debiru", "chitose-kudou"]);

    const riksaYuyaL4d2 = dataset.streams.find((s) => s.youtubeVideoId === "j4AKiwEdpX8");
    expect(riksaYuyaL4d2?.id).toBe("cur-j4AKiwEdpX8");
    expect(riksaYuyaL4d2?.participantIds).toEqual([
      "riksa-dhirendra",
      "shin-yuya",
      "rai-galilei",
    ]);

    const yuyaLol = dataset.streams.find((s) => s.youtubeVideoId === "DIT453Ifgjs");
    expect(yuyaLol?.id).toBe("cur-DIT453Ifgjs");
    expect(yuyaLol?.participantIds).toEqual(["shin-yuya", "suha-min", "rai-galilei"]);

    const hexPhasmo = dataset.streams.find((s) => s.youtubeVideoId === "NGJYEvbw3pw");
    expect(hexPhasmo?.id).toBe("cur-NGJYEvbw3pw");
    expect(hexPhasmo?.participantIds).toEqual(["hex-haywire", "kotoka-torahime"]);
  });
});
