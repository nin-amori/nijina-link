import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { GraphSnapshotSchema } from "@nijina/schema";
import {
  buildGraphSnapshot,
  DEFAULT_SITE_URL,
  generateRobotsTxt,
  generateSitemapXml,
  resolveSnapshotReferenceDate,
} from "@nijina/graph-engine";
import { loadMasterDataset } from "@nijina/graph-engine/loader";
import { generateAtomFeedXml } from "@nijina/graph-engine/seo";

const rootDir = resolve(import.meta.dirname, "..");
const dataDir = resolve(rootDir, "data");
const outPath = resolve(rootDir, "apps/web/public/data/snapshot.json");
const sitemapPath = resolve(rootDir, "apps/web/public/sitemap.xml");
const feedPath = resolve(rootDir, "apps/web/public/feed.xml");
const robotsPath = resolve(rootDir, "apps/web/public/robots.txt");

const now = new Date();
const dataset = loadMasterDataset(dataDir);
const snapshot = buildGraphSnapshot(dataset, {
  referenceDate: resolveSnapshotReferenceDate(process.env.NIJINA_REFERENCE_DATE, now),
  generatedAt: now.toISOString(),
});

// Strict schema gate before emitting snapshot
const validated = GraphSnapshotSchema.parse(snapshot);

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(validated, null, 2), "utf8");

// Static SEO fallback files (Worker serves dynamically from R2/KV in production)
const sitemapXml = generateSitemapXml(validated, DEFAULT_SITE_URL);
const atomFeedXml = generateAtomFeedXml(validated);
const robotsTxt = generateRobotsTxt(DEFAULT_SITE_URL);
writeFileSync(sitemapPath, sitemapXml, "utf8");
writeFileSync(feedPath, atomFeedXml, "utf8");
writeFileSync(robotsPath, robotsTxt, "utf8");
const sitemapUrlCount = (sitemapXml.match(/<url>/g) ?? []).length;

console.log(
  JSON.stringify(
    {
      status: "ok",
      output: "apps/web/public/data/snapshot.json",
      sitemap: "apps/web/public/sitemap.xml",
      feed: "apps/web/public/feed.xml",
      robots: "apps/web/public/robots.txt",
      sitemapUrlCount,
      version: validated.version,
      stats: validated.stats,
      insightsCount: validated.insights.length,
    },
    null,
    2
  )
);
