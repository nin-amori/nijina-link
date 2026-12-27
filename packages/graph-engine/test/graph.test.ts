import { resolve } from "node:path";
import type { MasterDataset } from "@nijina/schema";
import { describe, expect, it } from "vitest";
import {
  buildGraphSnapshot,
  findShortestPath,
  getOshiCircle,
  getPairSummary,
} from "../src/graph-builder.js";
import { generateInsights, toTopicInsightId } from "../src/insights.js";
import { loadMasterDataset } from "../src/loader.js";

const dataDir = resolve(import.meta.dirname, "../../../data");

describe("knowledge graph builder & insights", () => {
  const dataset = loadMasterDataset(dataDir);
  const snapshot = buildGraphSnapshot(dataset, { referenceDate: "2026-12-27" });

  it("produces cross-branch edges and positive insights", () => {
    expect(snapshot.stats.totalEdges).toBeGreaterThan(20);
    expect(snapshot.stats.crossBranchEdges).toBeGreaterThan(5);
    expect(snapshot.insights.some((i) => i.kind === "first_collab")).toBe(true);
    expect(snapshot.insights.some((i) => i.kind === "long_time_reunion")).toBe(true);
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

  it("builds pair summary with shared streams and mutual livers", () => {
    const summary = getPairSummary(snapshot, "mito-tsukino", "kenmochi-toya");
    expect(summary).not.toBeNull();
    expect(summary!.sharedStreams.length).toBeGreaterThanOrEqual(2);
    expect(summary!.shortestPath.length).toBe(2);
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
});
