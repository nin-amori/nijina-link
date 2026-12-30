import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  ChangelogSnapshotSchema,
  ClipsSnapshotSchema,
  GraphSnapshotSchema,
  MetricsSnapshotSchema,
} from "@nijina/schema";
import {
  buildChangelogSnapshot,
  buildClipsSnapshot,
  buildGraphSnapshot,
  buildMetricsSnapshot,
  DEFAULT_SITE_URL,
  generateRobotsTxt,
  generateSitemapXml,
  parseLoopLogMarkdown,
  resolveSnapshotReferenceDate,
} from "@nijina/graph-engine";
import {
  loadChangelogReleases,
  loadDataChangeHistory,
  loadMasterDataset,
  loadOfficialChannels,
  loadStreamMetrics,
  loadUnofficialClips,
} from "@nijina/graph-engine/loader";
import { generateAtomFeedXml } from "@nijina/graph-engine/seo";

const rootDir = resolve(import.meta.dirname, "..");
const dataDir = resolve(rootDir, "data");
const outPath = resolve(rootDir, "apps/web/public/data/snapshot.json");
const clipsOutPath = resolve(rootDir, "apps/web/public/data/clips.json");
const changelogOutPath = resolve(rootDir, "apps/web/public/data/changelog.json");
const metricsOutPath = resolve(rootDir, "apps/web/public/data/metrics.json");
const loopLogPath = resolve(rootDir, "docs/loop-log.md");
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
writeFileSync(outPath, JSON.stringify(validated), "utf8");

// Separate clips snapshot (keeps snapshot.json safely under Workers 25 MiB limit)
const officialChannels = loadOfficialChannels(dataDir);
const unofficialClips = loadUnofficialClips(dataDir, dataset.livers, officialChannels);
const clipsSnapshot = ClipsSnapshotSchema.parse(
  buildClipsSnapshot(unofficialClips, officialChannels, {
    version: `clips-${validated.referenceDate.replace(/-/g, "")}`,
    generatedAt: now.toISOString(),
  })
);
writeFileSync(clipsOutPath, JSON.stringify(clipsSnapshot), "utf8");

// Separate changelog snapshot (site update history + data change ledger + daily auto-ingestion)
const loopLogMarkdown = existsSync(loopLogPath) ? readFileSync(loopLogPath, "utf8") : "";
const loopEntries = parseLoopLogMarkdown(loopLogMarkdown);
const releases = loadChangelogReleases(dataDir);
const dataChanges = loadDataChangeHistory(dataDir);
const changelogSnapshot = ChangelogSnapshotSchema.parse(
  buildChangelogSnapshot({
    releases,
    loopEntries,
    dataChanges,
    streams: dataset.streams,
    clips: unofficialClips,
    inventory: {
      totalLivers: validated.stats.totalLivers,
      activeLivers: validated.stats.activeLivers,
      graduatedLivers: validated.stats.graduatedLivers,
      totalGroups: dataset.groups.length,
      totalEvents: dataset.events.length,
      totalRelations: dataset.relations.length,
      totalStreams: validated.stats.totalStreams,
      totalOfficialChannels: officialChannels.length,
      totalClips: clipsSnapshot.stats.totalClips,
      totalEdges: validated.stats.totalEdges,
    },
    version: `changelog-${validated.referenceDate.replace(/-/g, "")}`,
    generatedAt: now.toISOString(),
  })
);
writeFileSync(changelogOutPath, JSON.stringify(changelogSnapshot), "utf8");

// Separate archive metrics snapshot (Super Chat, Membership Gifts, Views, Likes, Chat Replay)
const streamMetrics = loadStreamMetrics(dataDir);
const metricsSnapshot = MetricsSnapshotSchema.parse(
  buildMetricsSnapshot(streamMetrics, {
    version: `metrics-${validated.referenceDate.replace(/-/g, "")}`,
    generatedAt: now.toISOString(),
  })
);
writeFileSync(metricsOutPath, JSON.stringify(metricsSnapshot), "utf8");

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
      clipsOutput: "apps/web/public/data/clips.json",
      changelogOutput: "apps/web/public/data/changelog.json",
      metricsOutput: "apps/web/public/data/metrics.json",
      sitemap: "apps/web/public/sitemap.xml",
      feed: "apps/web/public/feed.xml",
      robots: "apps/web/public/robots.txt",
      sitemapUrlCount,
      version: validated.version,
      stats: validated.stats,
      clipsStats: clipsSnapshot.stats,
      metricsStats: metricsSnapshot.stats,
      changelogStats: changelogSnapshot.stats,
      insightsCount: validated.insights.length,
    },
    null,
    2
  )
);
