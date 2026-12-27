import { useState } from "react";
import { CheckCircle2, Clock, ShieldAlert, Sparkles, X } from "lucide-react";
import type { Liver } from "@nijina/schema";
import { submitKnowledgeTip, type Lang, type SubmissionApiResponse } from "../lib/api";

interface SubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  livers: Liver[];
  defaultTargetLiverIds?: string[];
  lang: Lang;
  onNavigate?: (path: string) => void;
}

export function SubmissionModal({
  isOpen,
  onClose,
  livers,
  defaultTargetLiverIds = [],
  lang,
  onNavigate,
}: SubmissionModalProps) {
  const [text, setText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmissionApiResponse | null>(null);

  if (!isOpen) return null;

  const targetNames = defaultTargetLiverIds
    .map((id) => livers.find((l) => l.id === id))
    .filter((l): l is Liver => Boolean(l))
    .map((l) => (lang === "ja" ? l.nameJa : l.nameEn));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await submitKnowledgeTip({
        text,
        sourceUrl: sourceUrl.trim(),
        targetLiverIds: defaultTargetLiverIds,
      });
      setResult(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setResult(null);
    setError(null);
    setText("");
    setSourceUrl("");
    onClose();
  };

  const fillPreset = (presetText: string, presetUrl = "") => {
    setText(presetText);
    setSourceUrl(presetUrl);
    setResult(null);
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Loop C · Gemini Decisions API
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
              {lang === "ja" ? "ナレッジグラフに情報を提供" : "Submit Knowledge Tip"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {lang === "ja"
                ? "投稿内容はそのまま公開されず、Decisions APIで多軸審査 → 一次ソース裏取り調査を通過したもののみ反映されます。"
                : "Submissions are triaged via Gemini Decisions API and verified before updating the graph."}
            </p>
          </div>
          <button
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {targetNames.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
            <span className="font-semibold">
              {lang === "ja" ? "対象コンテキスト:" : "Context:"}
            </span>
            {targetNames.map((n) => (
              <span key={n} className="rounded-full bg-slate-100 px-2 py-0.5 font-medium">
                {n}
              </span>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              {lang === "ja" ? "提供したい情報（テキスト）" : "Information"}
            </label>
            <textarea
              required
              minLength={5}
              maxLength={1000}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                lang === "ja"
                  ? "例：2026年12月24日の甲斐田晴とペトラの初コラボ弾き語り枠がまだ反映されていないようです！"
                  : "e.g., Missing public collab between Haru Kaida and Petra Gurin on 2026-12-24."
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              {lang === "ja" ? "参考URL（任意・公開配信や公式情報）" : "Reference URL (optional)"}
            </label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {/* Quick demo presets */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-semibold text-slate-400">
              {lang === "ja" ? "審査デモ:" : "Try:"}
            </span>
            <button
              type="button"
              onClick={() =>
                fillPreset(
                  "2026年12月24日の甲斐田晴とペトラの初コラボ弾き語り枠が公開アーカイブにあります！",
                  "https://www.youtube.com/watch?v=example123"
                )
              }
              className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              合格例（コラボ報告）
            </button>
            <button
              type="button"
              onClick={() =>
                fillPreset("メン限配信の内容と前世の情報をグラフに載せてください。")
              }
              className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 hover:bg-rose-100"
            >
              NG例（メン限・前世）
            </button>
            <button
              type="button"
              onClick={() =>
                fillPreset(
                  "加賀美ハヤトと社築はカードゲーム（TCG）という同じ趣味で何度も対戦コラボしています！関係性タグ『同じ趣味』を追加してほしいです。",
                  "https://www.youtube.com/channel/UCmovZ2th3Sqpd00F5RdeigQ"
                )
              }
              className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              関係性タグ提案（趣味・尊敬等）
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-slate-500">
            {lang === "ja" ? (
              <>
                送信により、
                <a
                  href="/terms"
                  onClick={(e) => {
                    if (onNavigate) {
                      e.preventDefault();
                      resetAndClose();
                      onNavigate("/terms");
                    }
                  }}
                  className="font-semibold text-indigo-600 underline hover:text-indigo-800"
                >
                  利用規約
                </a>
                および
                <a
                  href="/privacy"
                  onClick={(e) => {
                    if (onNavigate) {
                      e.preventDefault();
                      resetAndClose();
                      onNavigate("/privacy");
                    }
                  }}
                  className="font-semibold text-indigo-600 underline hover:text-indigo-800"
                >
                  プライバシーポリシー
                </a>
                （Gemini APIによる自動審査を含む）に同意したものとみなします。個人情報は入力しないでください。
              </>
            ) : (
              <>
                By submitting, you agree to the{" "}
                <a
                  href="/terms"
                  onClick={(e) => {
                    if (onNavigate) {
                      e.preventDefault();
                      resetAndClose();
                      onNavigate("/terms");
                    }
                  }}
                  className="font-semibold text-indigo-600 underline hover:text-indigo-800"
                >
                  Terms
                </a>{" "}
                and{" "}
                <a
                  href="/privacy"
                  onClick={(e) => {
                    if (onNavigate) {
                      e.preventDefault();
                      resetAndClose();
                      onNavigate("/privacy");
                    }
                  }}
                  className="font-semibold text-indigo-600 underline hover:text-indigo-800"
                >
                  Privacy Policy
                </a>
                . Do not include personal information.
              </>
            )}
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting
              ? lang === "ja"
                ? "Decisions API で審査中..."
                : "Evaluating..."
              : lang === "ja"
                ? "送信して自動審査する"
                : "Submit & Triage"}
          </button>
        </form>

        {result && (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2">
              {result.triage.decision === "approve_for_research" && (
                <>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span className="text-sm font-extrabold text-emerald-700">
                    一次審査通過（裏取り調査へ）
                  </span>
                </>
              )}
              {result.triage.decision === "hold" && (
                <>
                  <Clock className="h-5 w-5 text-amber-600" />
                  <span className="text-sm font-extrabold text-amber-700">保留（補足待ち）</span>
                </>
              )}
              {result.triage.decision === "reject" && (
                <>
                  <ShieldAlert className="h-5 w-5 text-rose-600" />
                  <span className="text-sm font-extrabold text-rose-700">
                    自動却下（原文破棄済み）
                  </span>
                </>
              )}
              <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                {result.triage.model} ({result.triage.mode === "gemini_decisions_api" ? "Live API" : "Local"})
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-700">
              {lang === "ja" ? result.triage.reasonJa : result.triage.reasonEn}
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
              <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                <div className="text-slate-400">価値スコア</div>
                <div className="text-sm font-extrabold text-slate-900">
                  {result.triage.actionabilityScore.score.toFixed(2)} / 4
                </div>
              </div>
              <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                <div className="text-slate-400">関連性</div>
                <div className="text-sm font-extrabold text-indigo-700">
                  {Math.round(result.triage.isNijisanjiRelated.probability * 100)}%
                </div>
              </div>
              <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                <div className="text-slate-400">規約NGリスク</div>
                <div
                  className={`text-sm font-extrabold ${
                    result.triage.isGuidelineViolation.probability >= 0.35
                      ? "text-rose-600"
                      : "text-emerald-600"
                  }`}
                >
                  {Math.round(result.triage.isGuidelineViolation.probability * 100)}%
                </div>
              </div>
              <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                <div className="text-slate-400">スパム確率</div>
                <div className="text-sm font-extrabold text-slate-700">
                  {Math.round(result.triage.isSpamOrAbuse.probability * 100)}%
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-lg bg-white p-2.5 text-[11px] text-slate-600 ring-1 ring-slate-200">
              <span className="font-bold text-slate-800">分類:</span>{" "}
              <code>{result.triage.category.choice}</code> ／{" "}
              <span className="font-bold text-slate-800">次の処理:</span>{" "}
              {result.triage.nextStep}
              {result.research.verified && (
                <div className="mt-1 border-t border-slate-100 pt-1 text-emerald-700">
                  <strong>裏取り予定ティア:</strong> {result.research.tier} — {result.research.summary}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
