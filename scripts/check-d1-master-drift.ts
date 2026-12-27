import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { loadMasterDataset } from "@nijina/graph-engine/loader";

interface D1CountRow {
  livers?: number | string;
  groups?: number | string;
}

function main() {
  const rootDir = resolve(import.meta.dirname, "..");
  const dataDir = resolve(rootDir, "data");
  const webDir = resolve(rootDir, "apps/web");

  const dataset = loadMasterDataset(dataDir);
  const localLivers = dataset.livers.length;
  const localGroups = dataset.groups.length;

  try {
    const sql =
      "SELECT (SELECT COUNT(*) FROM livers) AS livers, (SELECT COUNT(*) FROM groups) AS groups;";
    const stdout = execSync(
      `npx wrangler d1 execute nijina-db --remote --command "${sql}" --json`,
      {
        cwd: webDir,
        encoding: "utf8",
        maxBuffer: 20 * 1024 * 1024,
        env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
    const parsed = JSON.parse(stdout) as Array<{ results?: D1CountRow[] }>;
    const row = parsed?.[0]?.results?.[0];
    const remoteLivers = Number(row?.livers);
    const remoteGroups = Number(row?.groups);

    if (!Number.isFinite(remoteLivers) || !Number.isFinite(remoteGroups)) {
      console.log(
        JSON.stringify({
          status: "skipped",
          needsSeed: false,
          error: "Unexpected D1 count response shape",
        })
      );
      return;
    }

    const needsSeed = remoteLivers !== localLivers || remoteGroups !== localGroups;
    console.log(
      JSON.stringify({
        status: "ok",
        needsSeed,
        localLivers,
        remoteLivers,
        localGroups,
        remoteGroups,
      })
    );
  } catch (err) {
    console.log(
      JSON.stringify({
        status: "skipped",
        needsSeed: false,
        error: String(err).slice(0, 200),
      })
    );
  }
}

main();
