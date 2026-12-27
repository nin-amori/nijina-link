import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildGraphSnapshot,
  findShortestPath,
  getOshiCircle,
  getPairSummary,
} from "../src/graph-builder.js";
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
});
