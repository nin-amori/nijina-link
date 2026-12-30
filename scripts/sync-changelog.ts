import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { stringify as stringifyYaml } from "yaml";
import type { DataChangeEntry, DataChangeFileStat, DataChangeTarget } from "@nijina/schema";
import {
  classifyDataPathTarget,
  extractAddedYamlEntitiesFromDiff,
  inferDataChangeType,
} from "@nijina/graph-engine";
import { loadDataChangeHistory } from "@nijina/graph-engine/loader";

const GITHUB_REPO_URL = "https://github.com/nin-amori/nijina-link";
const MAX_DATA_CHANGE_ENTRIES = 200;
const SKIP_ENTITY_DIFF_PATHS = new Set(["data/streams/rss-streams.yaml"]);

interface ParsedCommit {
  hash: string;
  shortHash: string;
  date: string;
  subject: string;
  files: DataChangeFileStat[];
}

function parseGitNumstatLog(raw: string): ParsedCommit[] {
  const commits: ParsedCommit[] = [];
  let current: ParsedCommit | null = null;

  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.startsWith("COMMIT\t")) {
      if (current && current.files.length > 0) {
        commits.push(current);
      }
      const parts = line.split("\t");
      const hash = parts[1] ?? "";
      const date = parts[2] ?? "";
      const subject = parts.slice(3).join("\t").trim();
      if (!hash || !date || !subject) {
        current = null;
        continue;
      }
      current = {
        hash,
        shortHash: hash.slice(0, 7),
        date: new Date(date).toISOString(),
        subject,
        files: [],
      };
      continue;
    }

    if (!current) continue;
    const match = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
    if (!match) continue;
    const filePath = match[3]!.trim();
    const target = classifyDataPathTarget(filePath);
    if (!target) continue;
    const additions = match[1] === "-" ? 0 : Number(match[1]);
    const deletions = match[2] === "-" ? 0 : Number(match[2]);
    current.files.push({ path: filePath, target, additions, deletions });
  }

  if (current && current.files.length > 0) {
    commits.push(current);
  }
  return commits;
}

function buildSummaryText(files: DataChangeFileStat[], targets: DataChangeTarget[]): string {
  const totalAdd = files.reduce((s, f) => s + f.additions, 0);
  const totalDel = files.reduce((s, f) => s + f.deletions, 0);
  const targetLabels: Record<DataChangeTarget, string> = {
    livers: "ライバー",
    groups: "ユニット・同期",
    events: "大型企画",
    relations: "関係性修飾",
    streams: "配信・動画",
    official_channels: "公式チャンネル",
    clips: "非公式切り抜き",
  };
  const labelStr = targets.map((t) => targetLabels[t]).join("・");
  return `${labelStr}データ ${files.length}ファイルを更新（+${totalAdd} / -${totalDel}行）`;
}

function main() {
  const rootDir = resolve(import.meta.dirname, "..");
  const dataDir = resolve(rootDir, "data");
  const outPath = resolve(dataDir, "changelog", "data-changes.yaml");

  const existing = loadDataChangeHistory(dataDir);
  const byHash = new Map<string, DataChangeEntry>();
  const byId = new Map<string, DataChangeEntry>();
  for (const entry of existing) {
    byId.set(entry.id, entry);
    if (entry.commitHash) {
      byHash.set(entry.commitHash, entry);
      byHash.set(entry.commitHash.slice(0, 7), entry);
    }
  }

  let rawLog = "";
  try {
    rawLog = execFileSync(
      "git",
      ["log", "--format=COMMIT%x09%H%x09%aI%x09%s", "--numstat", "--", "data/"],
      {
        cwd: rootDir,
        encoding: "utf8",
        maxBuffer: 20 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
  } catch (err) {
    console.warn("Could not read git log for data changes; preserving existing ledger.", err);
    return;
  }

  const parsedCommits = parseGitNumstatLog(rawLog);
  let newlyAddedCount = 0;

  for (const commit of parsedCommits) {
    if (byHash.has(commit.hash) || byHash.has(commit.shortHash)) continue;
    const id = `commit-${commit.shortHash}`;
    if (byId.has(id)) continue;

    const targets = Array.from(new Set(commit.files.map((f) => f.target)));
    const changeType = inferDataChangeType(commit.subject, commit.files);

    const diffablePaths = commit.files
      .map((f) => f.path)
      .filter((p) => !SKIP_ENTITY_DIFF_PATHS.has(p));

    let addedEntities: string[] = [];
    if (diffablePaths.length > 0) {
      try {
        const diffText = execFileSync(
          "git",
          ["show", "--unified=0", "--no-color", "--format=", commit.hash, "--", ...diffablePaths],
          {
            cwd: rootDir,
            encoding: "utf8",
            maxBuffer: 10 * 1024 * 1024,
            stdio: ["ignore", "pipe", "pipe"],
          }
        );
        addedEntities = extractAddedYamlEntitiesFromDiff(diffText, 8);
      } catch {
        addedEntities = [];
      }
    }

    const entry: DataChangeEntry = {
      id,
      date: commit.date,
      commitHash: commit.shortHash,
      commitUrl: `${GITHUB_REPO_URL}/commit/${commit.shortHash}`,
      title: commit.subject,
      changeType,
      targets,
      files: commit.files,
      summary: buildSummaryText(commit.files, targets),
      addedEntities,
    };

    byId.set(entry.id, entry);
    byHash.set(commit.hash, entry);
    byHash.set(commit.shortHash, entry);
    newlyAddedCount += 1;
  }

  const merged = Array.from(byId.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_DATA_CHANGE_ENTRIES);

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(
    outPath,
    `# Auto-generated by scripts/sync-changelog.ts (cumulative git diff ledger for data/)\n${stringifyYaml(merged)}`,
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        status: "ok",
        output: "data/changelog/data-changes.yaml",
        commitsScanned: parsedCommits.length,
        newlyAddedEntries: newlyAddedCount,
        totalEntries: merged.length,
      },
      null,
      2
    )
  );
}

main();
