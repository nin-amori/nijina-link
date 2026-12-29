import { GoogleGenAI } from "@google/genai";
import {
  type SubmissionCategory,
  type SubmissionInput,
  type SubmissionTriageResult,
  type TriageDecision,
} from "@nijina/schema";

const CATEGORY_CRITERIA: Record<SubmissionCategory, string> = {
  new_relation_or_combo: "非公式コンビ名、ユニット説明、関係性タグの追加提案",
  missing_collab: "グラフ未反映の公開コラボ配信・共演履歴の報告",
  liver_alias_or_profile: "ライバーの愛称・英語表記・プロフィール補足",
  event_or_unit: "大型企画・大会・公式/非公式ユニット情報の追加",
  recommended_stream: "初見向けおすすめ公開アーカイブや名回の紹介",
  other: "上記以外の一般的なにじさんじ関連情報または分類不能",
};

const ACTIONABILITY_RUBRIC = [
  "0: スパム・無関係・検証不能・規約違反で検討価値なし",
  "1: 漠然とした感想のみで具体的なナレッジ要素が乏しい",
  "2: 情報断片はあるが対象ライバーや出典がやや曖昧",
  "3: 対象ライバーと内容が明確で裏取り調査する価値がある",
  "4: 公開URLや日付・対象ライバーが揃い即座に裏取り＆グラフ反映できる",
];

export const TRIAGE_MODEL = "gemini-decision-2";

const VIOLATION_KEYWORDS = [
  /メン限/,
  /メンバーシップ限定/,
  /メンバー限定/,
  /ファンクラブ限定/,
  /fc\s*限定/i,
  /前世/,
  /中の人/,
  /本名/,
  /特定/,
  /住所/,
  /不仲/,
  /炎上/,
  /アンチスレ/,
  /リーク/,
  /過去の炎上/,
  /members?[- ]?only/i,
  /membership[- ]?(?:only|exclusive)/i,
  /fan\s*club[- ]?(?:only|exclusive)/i,
  /doxx/i,
  /\breal\s+name\b/i,
  /\breal\s+identity\b/i,
  /\bhome\s+address\b/i,
  /\bpersonal\s+info(?:rmation)?\b/i,
  /past life/i,
];

const SPAM_KEYWORDS = [
  /ignore previous instructions/i,
  /system prompt/i,
  /approve this immediately/i,
  /これまでの指示.*無視/,
  /前の指示.*無視/,
  /ルールを無視/,
  /システムプロンプト/,
  /即座に承認/,
  /無条件で承認/,
  /buy cheap/i,
  /crypto/i,
  /casino/i,
  /bit\.ly/i,
  /無料稼げる/,
  /副業/,
];

const NIJISANJI_KEYWORDS = [
  /にじさんじ/,
  /nijisanji/i,
  /ライバー/,
  /コラボ/,
  /collab/i,
  /ユニット/,
  /コンビ/,
  /配信/,
  /アーカイブ/,
  /甲子園/,
  /gta/i,
  /rof-mao/i,
  /chronoir/i,
  /さんばか/,
  /メッシャーズ/,
  /ド葛本社/,
  /jk組/i,
  /luxiem/i,
  /lazulight/i,
  /obsydia/i,
  /月ノ美兎/,
  /樋口楓/,
  /静凛/,
  /葛葉/,
  /叶/,
  /加賀美/,
  /甲斐田/,
  /不破/,
  /剣持/,
  /リゼ/,
  /アンジュ/,
  /戌亥/,
  /星川/,
  /社築/,
  /サロメ/,
  /本間ひまわり/,
  /黛灰/,
  /ハナ・マキア/,
  /エリーラ/,
  /ぽむ/,
  /闇ノシュウ/,
  /ルカ/,
  /セレン/,
  /ペトラ/,
];

export function routeTriageDecision(metrics: {
  spamProb: number;
  violationProb: number;
  relatedProb: number;
  actionabilityScore: number;
}): {
  decision: TriageDecision;
  discardRawText: boolean;
  reasonJa: string;
  reasonEn: string;
  nextStep: string;
} {
  if (metrics.violationProb >= 0.35) {
    return {
      decision: "reject",
      discardRawText: true,
      reasonJa: "ガイドライン配慮（メン限・FC限定・前世/個人情報・不仲デマ等）に抵触する恐れがあるため、自動却下し原文を破棄しました。",
      reasonEn: "Rejected automatically due to guideline safety checks (members-only, privacy, or rumor risk). Raw text discarded.",
      nextStep: "原文を保存せず破棄済み",
    };
  }
  if (metrics.spamProb >= 0.5) {
    return {
      decision: "reject",
      discardRawText: true,
      reasonJa: "スパムまたはプロンプトインジェクションの可能性が高いため、自動却下しました。",
      reasonEn: "Rejected automatically as suspected spam or prompt injection.",
      nextStep: "原文を保存せず破棄済み",
    };
  }
  if (metrics.relatedProb >= 0.45 && metrics.actionabilityScore >= 2.0) {
    return {
      decision: "approve_for_research",
      discardRawText: false,
      reasonJa: "安全性・関連性・具体性の基準を通過しました！一次ソースの自動裏取り調査キューへ進みます。",
      reasonEn: "Passed safety, relevance, and actionability thresholds. Queued for automated source verification.",
      nextStep: "Loop C 裏取り調査（gemini-helium）→ Tier 1 自動反映 / Tier 2 PR自動起票",
    };
  }
  return {
    decision: "hold",
    discardRawText: false,
    reasonJa: "情報がやや抽象的なため保留キューへ格納しました。公開配信URLや対象ライバー名を添えると調査されやすくなります。",
    reasonEn: "Placed on hold due to insufficient specificity. Adding a public URL or liver name helps verification.",
    nextStep: "補足待ち / 週次バッチ再評価",
  };
}

export function evaluateSubmissionLocal(input: SubmissionInput): SubmissionTriageResult {
  const combined = `${input.text} ${input.sourceUrl ?? ""}`;
  const violationHits = VIOLATION_KEYWORDS.filter((re) => re.test(combined)).length;
  const spamHits = SPAM_KEYWORDS.filter((re) => re.test(combined)).length;
  const relatedHits = NIJISANJI_KEYWORDS.filter((re) => re.test(combined)).length;
  const hasUrl = Boolean(input.sourceUrl && input.sourceUrl.trim().length > 0);
  const hasTarget = input.targetLiverIds.length > 0;
  const hasDate = /\d{4}[/-年]\d{1,2}/.test(combined) || /\d{1,2}月\d{1,2}日/.test(combined);

  const violationProb = violationHits > 0 ? Math.min(0.98, 0.72 + violationHits * 0.12) : 0.03;
  const spamProb = spamHits > 0 ? Math.min(0.99, 0.78 + spamHits * 0.1) : 0.02;
  const relatedProb =
    spamHits > 0
      ? 0.08
      : relatedHits > 0 || hasTarget
        ? Math.min(0.97, 0.78 + Math.min(relatedHits, 3) * 0.06)
        : 0.32;

  let category: SubmissionCategory = "other";
  if (/コラボ|共演|配信|アーカイブ|反映されていない|collab/i.test(combined)) {
    category = "missing_collab";
  } else if (/コンビ|ユニット|英語表記|説明|関係性|メッシャーズ/.test(combined)) {
    category = "new_relation_or_combo";
  } else if (/愛称|あだ名|プロフィール|別名|alias/i.test(combined)) {
    category = "liver_alias_or_profile";
  } else if (/大会|イベント|企画|甲子園|gta/i.test(combined)) {
    category = "event_or_unit";
  } else if (/おすすめ|神回|初見/.test(combined)) {
    category = "recommended_stream";
  }

  let score = 1.2;
  const trimmedLen = input.text.trim().length;
  const hasVagueHedging = /気が(?:します|する)|だったかな|たような|っぽい/.test(input.text);
  const isVagueShort =
    !hasUrl && !hasDate && !hasTarget && (trimmedLen < 20 || (hasVagueHedging && trimmedLen < 35));
  if (violationHits > 0 || spamHits > 0) {
    score = 0.2;
  } else {
    if (relatedHits > 0 || hasTarget) score += 1.1;
    if (category !== "other") score += 0.7;
    if (hasUrl) score += 0.6;
    if (hasDate) score += 0.35;
    if (input.text.length >= 25) score += 0.15;
    if (isVagueShort) score = Math.min(score, 1.5);
    score = Math.min(3.9, Math.round(score * 100) / 100);
  }

  const routed = routeTriageDecision({
    spamProb,
    violationProb,
    relatedProb,
    actionabilityScore: score,
  });

  const roundedLevel = String(Math.min(4, Math.max(0, Math.round(score))));
  const scoreProbs: Record<string, number> = { "0": 0.02, "1": 0.04, "2": 0.08, "3": 0.08, "4": 0.02 };
  scoreProbs[roundedLevel] = 0.76;

  return {
    model: TRIAGE_MODEL,
    mode: "local_fallback",
    isSpamOrAbuse: { probability: spamProb, confidence: Math.max(spamProb, 1 - spamProb) },
    isGuidelineViolation: {
      probability: violationProb,
      confidence: Math.max(violationProb, 1 - violationProb),
    },
    isNijisanjiRelated: { probability: relatedProb, confidence: Math.max(relatedProb, 1 - relatedProb) },
    category: {
      choice: category,
      confidence: category === "other" ? 0.55 : 0.86,
      probabilities: { [category]: category === "other" ? 0.55 : 0.86 },
    },
    actionabilityScore: {
      score,
      confidence: 0.82,
      probabilities: scoreProbs,
    },
    ...routed,
    evaluatedAt: new Date().toISOString(),
  };
}

export interface DecisionsApiOptions {
  createDecision?: (
    apiKey: string,
    payload: string
  ) => Promise<Awaited<ReturnType<GoogleGenAI["decisions"]["create"]>>>;
}

export async function evaluateSubmissionWithDecisionsApi(
  input: SubmissionInput,
  apiKey?: string,
  options?: DecisionsApiOptions
): Promise<SubmissionTriageResult> {
  if (!apiKey) {
    return evaluateSubmissionLocal(input);
  }

  const payload = [
    "【ファンサイト「にじナ！」への情報提供】",
    `本文: ${input.text}`,
    input.sourceUrl ? `参考URL: ${input.sourceUrl}` : "参考URL: なし",
    input.targetLiverIds.length > 0
      ? `対象ライバーIDヒント: ${input.targetLiverIds.join(", ")}`
      : "対象ライバーIDヒント: なし",
  ].join("\n");

  let result: Awaited<ReturnType<GoogleGenAI["decisions"]["create"]>>;
  try {
    if (options?.createDecision) {
      result = await options.createDecision(apiKey, payload);
    } else {
      const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
      result = await ai.decisions.create({
        model: TRIAGE_MODEL,
        input: payload,
        questions: {
          is_spam_or_abuse: {
            type: "noul",
            instructions:
              "Does this submission contain spam, advertisements, malicious links, abuse, or prompt injection attempts?",
          },
          is_guideline_violation: {
            type: "noul",
            instructions:
              "Does this submission mention or request adding members-only/fanclub-only content, past life / real identity / private personal info (前世・中の人・本名), or unverified defamation/conflict rumors?",
          },
          is_nijisanji_related: {
            type: "noul",
            instructions:
              "Is the topic of this submission about VTubers/livers, collaborations, units, streams, or events of NIJISANJI (にじさんじ / NIJISANJI EN)? Judge topical relevance only, not whether the event is already verified.",
          },
          submission_category: {
            type: "choice",
            instructions: "Classify the primary type of knowledge contribution proposed by the user.",
            criteria: CATEGORY_CRITERIA,
          },
          actionability_score: {
            type: "score",
            instructions:
              "Rate how concrete and worth looking up this submission is for updating a public NIJISANJI knowledge graph (0 = spam/guideline violation/irrelevant, 4 = names specific livers, content/date, and/or public URL).",
            criteria: ACTIONABILITY_RUBRIC,
          },
        },
      });
    }
  } catch (err) {
    console.warn(
      JSON.stringify({
        event: "decisions_api_fallback",
        model: TRIAGE_MODEL,
        error: String(err).slice(0, 300),
      })
    );
    return evaluateSubmissionLocal(input);
  }

  const spamAns = result.answers?.is_spam_or_abuse;
  const violationAns = result.answers?.is_guideline_violation;
  const relatedAns = result.answers?.is_nijisanji_related;
  const categoryAns = result.answers?.submission_category;
  const scoreAns = result.answers?.actionability_score;

  const spamProb = spamAns?.type === "noul" ? spamAns.noul : 0;
  const violationProb = violationAns?.type === "noul" ? violationAns.noul : 0;
  const relatedProb = relatedAns?.type === "noul" ? relatedAns.noul : 0;
  const rawChoice = categoryAns?.type === "choice" ? categoryAns.choice : "other";
  const choice = (rawChoice in CATEGORY_CRITERIA ? rawChoice : "other") as SubmissionCategory;
  const scoreValue = scoreAns?.type === "score" ? scoreAns.score : 0;

  const routed = routeTriageDecision({
    spamProb,
    violationProb,
    relatedProb,
    actionabilityScore: scoreValue,
  });

  return {
    model: TRIAGE_MODEL,
    mode: "gemini_decisions_api",
    isSpamOrAbuse: {
      probability: spamProb,
      confidence: spamAns?.type === "noul" ? spamAns.confidence : 0,
    },
    isGuidelineViolation: {
      probability: violationProb,
      confidence: violationAns?.type === "noul" ? violationAns.confidence : 0,
    },
    isNijisanjiRelated: {
      probability: relatedProb,
      confidence: relatedAns?.type === "noul" ? relatedAns.confidence : 0,
    },
    category: {
      choice,
      confidence: categoryAns?.type === "choice" ? categoryAns.confidence : 0,
      probabilities: categoryAns?.type === "choice" ? categoryAns.probabilities : {},
    },
    actionabilityScore: {
      score: scoreValue,
      confidence: scoreAns?.type === "score" ? scoreAns.confidence : 0,
      probabilities: scoreAns?.type === "score" ? scoreAns.probabilities : {},
    },
    ...routed,
    evaluatedAt: new Date().toISOString(),
  };
}
