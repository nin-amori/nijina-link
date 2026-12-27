import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { SubmissionCategory, SubmissionTriageResult } from "@nijina/schema";
import {
  extractGitHubPrNumber,
  researchApprovedSubmission,
  resolveResearchStatusFromPrState,
} from "@nijina/graph-engine";

interface PrTrackingSubmissionRow {
  id: string;
  pr_url: string | null;
}

interface PendingSubmissionRow {
  id: string;
  text_content: string | null;
  source_url: string | null;
  target_liver_ids_json: string;
  category: string;
  actionability_score: number;
  related_prob: number;
  violation_prob: number;
  spam_prob: number;
  triage_model: string;
  triage_mode: string;
  created_at: string;
}

const rootDir = resolve(import.meta.dirname, "..");
const webDir = resolve(rootDir, "apps/web");
const createPr = process.env.LOOP_C_CREATE_PR === "1";
const geminiApiKey = process.env.GEMINI_API_KEY;

function sqlStr(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function queryD1<T>(sql: string): T[] {
  const out = execFileSync(
    "npx",
    ["wrangler", "d1", "execute", "nijina-db", "--remote", "--command", sql, "--json"],
    {
      cwd: webDir,
      encoding: "utf8",
      env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  const parsed = JSON.parse(out) as Array<{ results?: T[] }>;
  return parsed?.[0]?.results ?? [];
}

function execD1(sql: string): void {
  execFileSync(
    "npx",
    ["wrangler", "d1", "execute", "nijina-db", "--remote", "--command", sql, "--yes"],
    {
      cwd: webDir,
      encoding: "utf8",
      env: { ...process.env, CI: "true", WRANGLER_HIDE_BANNER: "true" },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
}

function git(args: string[]): string {
  return execFileSync("git", args, {
    cwd: rootDir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

async function main() {
  // Reconcile open Loop C PR statuses before processing new pending submissions
  const prRows = queryD1<PrTrackingSubmissionRow>(
    "SELECT id, pr_url FROM submissions WHERE research_status = 'pr_created_tier2' AND pr_url IS NOT NULL ORDER BY created_at ASC LIMIT 30"
  );

  let reconciledMerged = 0;
  let reconciledClosed = 0;
  let reconcileErrors = 0;

  for (const row of prRows) {
    const prNumber = extractGitHubPrNumber(row.pr_url);
    if (!prNumber) continue;

    try {
      const state = execFileSync(
        "gh",
        ["pr", "view", String(prNumber), "--json", "state", "--jq", ".state"],
        { cwd: rootDir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
      ).trim();

      const nextStatus = resolveResearchStatusFromPrState(state);
      if (nextStatus && createPr) {
        execD1(
          `UPDATE submissions SET research_status = ${sqlStr(nextStatus)} WHERE id = ${sqlStr(row.id)};`
        );
        if (nextStatus === "verified_tier1") {
          reconciledMerged += 1;
        } else {
          reconciledClosed += 1;
        }
      }
    } catch {
      reconcileErrors += 1;
    }
  }

  const rows = queryD1<PendingSubmissionRow>(
    "SELECT id, text_content, source_url, target_liver_ids_json, category, actionability_score, related_prob, violation_prob, spam_prob, triage_model, triage_mode, created_at FROM submissions WHERE decision = 'approve_for_research' AND research_status = 'pending' ORDER BY created_at ASC LIMIT 20"
  );

  // Deduplicate identical (text_content, source_url) rows
  const seenKeys = new Set<string>();
  const duplicateIds: string[] = [];
  const uniqueRows: PendingSubmissionRow[] = [];

  for (const row of rows) {
    const text = (row.text_content ?? "").trim();
    const url = (row.source_url ?? "").trim();
    if (!text) {
      duplicateIds.push(row.id);
      continue;
    }
    const key = `${text}|||${url}`;
    if (seenKeys.has(key)) {
      duplicateIds.push(row.id);
    } else {
      seenKeys.add(key);
      uniqueRows.push(row);
    }
  }

  if (duplicateIds.length > 0 && createPr) {
    const idList = duplicateIds.map((id) => sqlStr(id)).join(", ");
    execD1(`UPDATE submissions SET research_status = 'discarded' WHERE id IN (${idList});`);
  }

  const batch = uniqueRows.slice(0, 2);
  const processed: Array<{
    id: string;
    category: string;
    tier: string;
    mode: string;
    prUrl?: string;
    summaryPreview: string;
  }> = [];

  for (const row of batch) {
    const text = (row.text_content ?? "").trim();
    const sourceUrl = (row.source_url ?? "").trim();
    let targetLiverIds: string[] = [];
    try {
      const parsed = JSON.parse(row.target_liver_ids_json);
      if (Array.isArray(parsed)) targetLiverIds = parsed.filter((x): x is string => typeof x === "string");
    } catch {
      targetLiverIds = [];
    }

    const triage: SubmissionTriageResult = {
      model: row.triage_model || "gemini-decision-2",
      mode:
        row.triage_mode === "gemini_decisions_api" ? "gemini_decisions_api" : "local_fallback",
      isSpamOrAbuse: { probability: row.spam_prob, confidence: 1 - row.spam_prob },
      isGuidelineViolation: { probability: row.violation_prob, confidence: 1 - row.violation_prob },
      isNijisanjiRelated: { probability: row.related_prob, confidence: row.related_prob },
      category: {
        choice: row.category as SubmissionCategory,
        confidence: 0.85,
        probabilities: { [row.category]: 0.85 },
      },
      actionabilityScore: {
        score: row.actionability_score,
        confidence: 0.8,
        probabilities: {},
      },
      decision: "approve_for_research",
      discardRawText: false,
      reasonJa: "一次審査通過済み（D1キューより再読み込み）",
      reasonEn: "Loaded from approved D1 queue.",
      nextStep: "裏取り調査＆PR作成",
      evaluatedAt: row.created_at,
    };

    const research = await researchApprovedSubmission(
      { text, sourceUrl, targetLiverIds },
      triage,
      geminiApiKey
    );

    let prUrl: string | undefined;
    if (createPr) {
      const branch = `loop-c/${row.id}`;
      const proposalsDir = resolve(rootDir, "data/community-proposals");
      mkdirSync(proposalsDir, { recursive: true });
      const proposalPath = resolve(proposalsDir, `${row.id}.md`);

      const proposalContent = [
        `# Loop C 情報提供 裏取り調査レポート（\`${row.id}\`）`,
        "",
        `- **受付日時**: ${row.created_at}`,
        `- **カテゴリ**: \`${row.category}\``,
        `- **対象ライバーIDヒント**: ${targetLiverIds.length > 0 ? targetLiverIds.map((id) => `\`${id}\``).join(", ") : "なし"}`,
        `- **審査スコア**: 関連性 ${(row.related_prob * 100).toFixed(1)}% / 価値 ${row.actionability_score.toFixed(2)} / 規約NGリスク ${(row.violation_prob * 100).toFixed(1)}% / スパム ${(row.spam_prob * 100).toFixed(1)}%`,
        `- **調査モデル**: \`${research.model}\` (\`${research.mode}\`)`,
        `- **推奨ティア**: \`${research.tier}\``,
        `- **参考URL**: ${sourceUrl || "なし"}`,
        "",
        "## 提供内容（原文）",
        `> ${text.replace(/\n/g, "\n> ")}`,
        "",
        "## 自動裏取り調査サマリ",
        research.summary,
        "",
        research.proposedYamlPatch ? `## YAML反映案\n\`\`\`yaml\n${research.proposedYamlPatch}\n\`\`\`\n` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const originalBranch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
      git(["checkout", "-B", branch]);
      writeFileSync(proposalPath, `${proposalContent}\n`, "utf8");
      git(["add", `data/community-proposals/${row.id}.md`]);
      git(["commit", "-m", `chore(loop-c): research proposal ${row.id} (${row.category})`]);
      git(["push", "-f", "origin", branch]);

      const prTitle = `[Loop C] ${row.category}: コミュニティ情報提供の裏取り結果 (${row.id.slice(0, 12)})`;
      prUrl = execFileSync(
        "gh",
        [
          "pr",
          "create",
          "--base",
          "main",
          "--head",
          branch,
          "--title",
          prTitle,
          "--body",
          proposalContent.slice(0, 4000),
        ],
        { cwd: rootDir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
      ).trim();

      git(["checkout", originalBranch]);
      execD1(
        `UPDATE submissions SET research_status = 'pr_created_tier2', pr_url = ${sqlStr(prUrl)}, research_summary = ${sqlStr(research.summary.slice(0, 600))} WHERE id = ${sqlStr(row.id)};`
      );
    }

    processed.push({
      id: row.id,
      category: row.category,
      tier: research.tier,
      mode: research.mode,
      prUrl,
      summaryPreview: research.summary.slice(0, 160),
    });
  }

  console.log(
    JSON.stringify(
      {
        status: "ok",
        mode: createPr ? "live_pr_creation" : "dry_run",
        reconciledMerged,
        reconciledClosed,
        reconcileErrors,
        pendingLoaded: rows.length,
        duplicatesDiscarded: duplicateIds.length,
        processedCount: processed.length,
        remainingUnique: Math.max(0, uniqueRows.length - processed.length),
        processed,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("Loop C queue processing failed:", err);
  process.exit(1);
});
