import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { GraphSnapshotSchema } from "@nijina/schema";
import { buildGraphSnapshot } from "@nijina/graph-engine";
import { loadMasterDataset } from "@nijina/graph-engine/loader";

const rootDir = resolve(import.meta.dirname, "..");
const dataDir = resolve(rootDir, "data");
const outPath = resolve(rootDir, "apps/web/public/data/snapshot.json");

const dataset = loadMasterDataset(dataDir);
const snapshot = buildGraphSnapshot(dataset, {
  referenceDate: "2026-12-27",
  generatedAt: new Date().toISOString(),
});

// Strict schema gate before emitting snapshot
const validated = GraphSnapshotSchema.parse(snapshot);

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(validated, null, 2), "utf8");

console.log(
  JSON.stringify(
    {
      status: "ok",
      output: "apps/web/public/data/snapshot.json",
      version: validated.version,
      stats: validated.stats,
      insightsCount: validated.insights.length,
    },
    null,
    2
  )
);
