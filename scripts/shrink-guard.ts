import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface SnapshotStats {
  totalLivers?: number;
  totalStreams?: number;
}

interface SnapshotFile {
  stats?: SnapshotStats;
}

interface HealthResponse {
  stats?: SnapshotStats;
}

const rootDir = resolve(import.meta.dirname, "..");
const snapshotPath = resolve(rootDir, "apps/web/public/data/snapshot.json");
const productionUrl = (process.env.PRODUCTION_URL ?? "https://nijina.link").replace(/\/$/, "");

async function main() {
  const snap = JSON.parse(readFileSync(snapshotPath, "utf8")) as SnapshotFile;
  const newLivers = Number(snap.stats?.totalLivers ?? 0);
  const newStreams = Number(snap.stats?.totalStreams ?? 0);

  if (newLivers < 20 || newStreams < 20) {
    console.error(
      JSON.stringify({
        status: "fail",
        reason: "below_absolute_minimum",
        newLivers,
        newStreams,
      })
    );
    process.exit(1);
  }

  let liveLivers = 0;
  let liveStreams = 0;
  let minAllowedLivers = 20;
  let minAllowedStreams = 20;
  let checkedLive = false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${productionUrl}/api/health`, { signal: controller.signal });
    if (res.ok) {
      const health = (await res.json()) as HealthResponse;
      liveLivers = Number(health.stats?.totalLivers ?? 0);
      liveStreams = Number(health.stats?.totalStreams ?? 0);
      minAllowedLivers = liveLivers >= 20 ? Math.floor(liveLivers * 0.95) : 20;
      minAllowedStreams = liveStreams >= 20 ? Math.floor(liveStreams * 0.9) : 20;
      checkedLive = true;

      if (liveLivers >= 20 && newLivers < minAllowedLivers) {
        console.error(
          JSON.stringify({
            status: "fail",
            reason: "livers_shrunk",
            liveLivers,
            newLivers,
            minAllowedLivers,
          })
        );
        process.exit(1);
      }

      if (liveStreams >= 20 && newStreams < minAllowedStreams) {
        console.error(
          JSON.stringify({
            status: "fail",
            reason: "streams_shrunk",
            liveStreams,
            newStreams,
            minAllowedStreams,
          })
        );
        process.exit(1);
      }
    } else {
      console.warn(
        `Could not reach ${productionUrl}/api/health (HTTP ${res.status}); relying on absolute minimum.`
      );
    }
  } catch (err) {
    console.warn(
      `Could not reach ${productionUrl}/api/health; relying on absolute minimum.`,
      (err as Error).message
    );
  } finally {
    clearTimeout(timeout);
  }

  console.log(
    JSON.stringify({
      status: "ok",
      checkedLive,
      liveLivers,
      newLivers,
      minAllowedLivers,
      liveStreams,
      newStreams,
      minAllowedStreams,
    })
  );
}

main().catch((err) => {
  console.error("Shrink Guard error:", err);
  process.exit(1);
});
