import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { loadMasterDataset, loadOfficialChannels } from "@nijina/graph-engine/loader";

interface D1CountRow {
  livers?: number | string;
  groups?: number | string;
  official_channels?: number | string;
}

function main() {
  const rootDir = resolve(import.meta.dirname, "..");
  const dataDir = resolve(rootDir, "data");
  const webDir = resolve(rootDir, "apps/web");

  const dataset = loadMasterDataset(dataDir);
  const officialChannels = loadOfficialChannels(dataDir);
  const localLivers = dataset.livers.length;
  const localGroups = dataset.groups.length;
  const localOfficialChannels = officialChannels.length;

  try {
    let sql =
      "SELECT (SELECT COUNT(*) FROM livers) AS livers, (SELECT COUNT(*) FROM groups) AS groups, (SELECT COUNT(*) FROM official_channels) AS official_channels;";
    let stdout: string;
    let hasOfficialChannelsTable = true;
    try {
      stdout = execSync(
        `npx wrangler d1 execute nijina-db --remote --command "${sql}" --json`,
        {
          cwd: webDir,
          encoding: "utf8",
          maxBuffer: 20 * 1024 * 1024,
          env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
          stdio: ["ignore", "pipe", "pipe"],
        }
      );
    } catch (colErr) {
      if (/no such table:\s*official_channels/i.test(String(colErr))) {
        hasOfficialChannelsTable = false;
        sql =
          "SELECT (SELECT COUNT(*) FROM livers) AS livers, (SELECT COUNT(*) FROM groups) AS groups;";
        stdout = execSync(
          `npx wrangler d1 execute nijina-db --remote --command "${sql}" --json`,
          {
            cwd: webDir,
            encoding: "utf8",
            maxBuffer: 20 * 1024 * 1024,
            env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
            stdio: ["ignore", "pipe", "pipe"],
          }
        );
      } else {
        throw colErr;
      }
    }
    const parsed = JSON.parse(stdout) as Array<{ results?: D1CountRow[] }>;
    const row = parsed?.[0]?.results?.[0];
    const remoteLivers = Number(row?.livers);
    const remoteGroups = Number(row?.groups);
    const remoteOfficialChannels = hasOfficialChannelsTable
      ? Number(row?.official_channels)
      : null;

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

    const officialDrift =
      remoteOfficialChannels !== null &&
      Number.isFinite(remoteOfficialChannels) &&
      remoteOfficialChannels !== localOfficialChannels;
    const needsSeed =
      remoteLivers !== localLivers || remoteGroups !== localGroups || officialDrift;
    console.log(
      JSON.stringify({
        status: "ok",
        needsSeed,
        localLivers,
        remoteLivers,
        localGroups,
        remoteGroups,
        localOfficialChannels,
        remoteOfficialChannels,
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
