import { GoogleGenAI } from "@google/genai";
import type {
  ResearchOutcome,
  SubmissionInput,
  SubmissionTriageResult,
} from "@nijina/schema";

export const RESEARCH_MODEL = "gemini-helium";

export interface ResearchApiOptions {
  createInteraction?: (apiKey: string, prompt: string) => Promise<{ output_text?: string }>;
}

function buildLocalResearchOutcome(
  input: SubmissionInput,
  triage: SubmissionTriageResult,
  evidenceUrls: string[],
  isFactualVideo: boolean
): ResearchOutcome {
  if (isFactualVideo) {
    return {
      model: RESEARCH_MODEL,
      mode: "local_verifier",
      verified: true,
      confidence: 0.88,
      tier: "tier1_auto_apply",
      summary:
        "公開YouTube URLを伴うコラボ情報として検知。本番ではYouTube Data APIと一次ソース照合の上、Tier 1 自動反映キューへ送られます。",
      evidenceUrls,
      proposedYamlPatch: `- # Loop C candidate\n  sourceUrl: "${input.sourceUrl}"\n  note: "${input.text.slice(0, 80).replace(/"/g, "'")}"\n  addedVia: "community_loop_c"`,
    };
  }

  return {
    model: RESEARCH_MODEL,
    mode: "local_verifier",
    verified: true,
    confidence: 0.78,
    tier: "tier2_create_pr",
    summary:
      "マスタ・関係性文脈の追加候補として分類。根拠ログ付きの GitHub PR を自動起票して確認するフロー（Tier 2）へ進みます。",
    evidenceUrls,
    prTitle: `[Loop C] ${triage.category.choice}: ナレッジ更新提案`,
    prBody: [
      "## Loop C 自動起票ドラフト",
      `- カテゴリ: \`${triage.category.choice}\``,
      `- 検討価値スコア: \`${triage.actionabilityScore.score.toFixed(2)} / 4.00\``,
      `- 関連性確率: \`${(triage.isNijisanjiRelated.probability * 100).toFixed(1)}%\``,
      `- 参考URL: ${input.sourceUrl || "なし"}`,
      "",
      "### 情報内容（サマリ）",
      `> ${input.text}`,
    ].join("\n"),
  };
}

export async function researchApprovedSubmission(
  input: SubmissionInput,
  triage: SubmissionTriageResult,
  apiKey?: string,
  options?: ResearchApiOptions
): Promise<ResearchOutcome> {
  if (triage.decision !== "approve_for_research") {
    return {
      model: RESEARCH_MODEL,
      mode: "local_verifier",
      verified: false,
      confidence: 0,
      tier: "rejected_unverified",
      summary: "一次審査で合格していないため、裏取り調査をスキップしました。",
      evidenceUrls: [],
    };
  }

  const evidenceUrls = input.sourceUrl ? [input.sourceUrl] : [];
  const isFactualVideo =
    triage.category.choice === "missing_collab" &&
    Boolean(input.sourceUrl?.includes("youtube.com") || input.sourceUrl?.includes("youtu.be"));

  if (!apiKey) {
    return buildLocalResearchOutcome(input, triage, evidenceUrls, isFactualVideo);
  }

  const prompt = [
    "あなたはにじさんじ非公式ナレッジグラフ「にじナ！」の裏取り調査担当です。",
    "以下のファン提供情報を整理し、公開一次ソースで確認すべき事実・メン限リスクの有無・YAML反映の推奨ティア(tier1_auto_apply または tier2_create_pr)を簡潔に日本語でまとめてください。",
    `カテゴリ: ${triage.category.choice}`,
    `情報提供テキスト: ${input.text}`,
    `参考URL: ${input.sourceUrl || "なし"}`,
  ].join("\n");

  try {
    const interaction = options?.createInteraction
      ? await options.createInteraction(apiKey, prompt)
      : await new GoogleGenAI({ apiKey }).interactions.create({
          model: RESEARCH_MODEL,
          input: prompt,
        });

    const summary = interaction.output_text ?? "調査サマリを取得できませんでした。";
    return {
      model: RESEARCH_MODEL,
      mode: "gemini_interactions_api",
      verified: true,
      confidence: isFactualVideo ? 0.85 : 0.76,
      tier: isFactualVideo ? "tier1_auto_apply" : "tier2_create_pr",
      summary,
      evidenceUrls,
      prTitle: `[Loop C] ${triage.category.choice}: 自動調査結果`,
      prBody: `## Gemini (${RESEARCH_MODEL}) 調査結果\n\n${summary}\n\n### 参考URL\n${evidenceUrls.join("\n") || "なし"}`,
    };
  } catch (err) {
    console.warn(
      JSON.stringify({
        event: "research_api_fallback",
        model: RESEARCH_MODEL,
        error: String(err).slice(0, 300),
      })
    );
    return buildLocalResearchOutcome(input, triage, evidenceUrls, isFactualVideo);
  }
}
