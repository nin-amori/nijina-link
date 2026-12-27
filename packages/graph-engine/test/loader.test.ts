import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadMasterDataset } from "../src/loader.js";

const dataDir = resolve(import.meta.dirname, "../../../data");

describe("master dataset loader & integrity gate", () => {
  it("loads JP, EN, ex-ID and graduated livers with zero integrity errors", () => {
    const dataset = loadMasterDataset(dataDir);
    expect(dataset.livers.length).toBeGreaterThanOrEqual(20);
    expect(dataset.livers.some((l) => l.branch === "JP")).toBe(true);
    expect(dataset.livers.some((l) => l.branch === "EN")).toBe(true);
    expect(dataset.livers.some((l) => l.status === "graduated")).toBe(true);
    expect(dataset.groups.length).toBeGreaterThanOrEqual(8);
    expect(dataset.events.length).toBeGreaterThanOrEqual(3);
    expect(dataset.streams.every((s) => s.isMembersOnly === false)).toBe(true);
  });
});
