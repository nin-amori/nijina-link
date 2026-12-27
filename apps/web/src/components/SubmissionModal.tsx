import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitPullRequest,
  History,
  Loader2,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { Liver, TriageDecision } from "@nijina/schema";
import {
  fetchMySubmissions,
  formatDateTimeJst,
  submitKnowledgeTip,
  type Lang,
  type SubmissionDuplicateResponse,
  type SubmissionHistoryItem,
  type SubmissionResearchStatus,
  type SubmissionSuccessResponse,
} from "../lib/api";

interface SubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  livers: Liver[];
  defaultTargetLiverIds?: string[];
  lang: Lang;
  onNavigate?: (path: string) => void;
  initialTab?: "submit" | "history";
}

type ModalTab = "submit" | "history";

const CATEGORY_LABELS: Record<string, string> = {
  new_relation_or_combo: "関係性・コンビ",
  missing_collab: "未反映コラボ",
  liver_alias_or_profile: "愛称・プロフィール",
  event_or_unit: "イベント・ユニット",
  recommended_stream: "おすすめ配信",
  other: "その他",
};

function makeSubmissionKey(text: string, sourceUrl: string): string {
  return `${text.trim().toLowerCase()}|||${sourceUrl.trim()}`;
}

function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return url.startsWith("https://") || url.startsWith("http://");
}

function getStatusMeta(
  decision: TriageDecision,
  researchStatus: SubmissionResearchStatus
): { label: string; badgeClass: string; icon: typeof CheckCircle2 } {
  if (researchStatus === "pr_created_tier2") {
    return {
      label: "PR作成済み（確認中）",
      badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
      icon: GitPullRequest,
    };
  }
  if (researchStatus === "verified_tier1") {
    return {
      label: "裏取り完了・反映済み",
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
      icon: CheckCircle2,
    };
  }
  if (decision === "approve_for_research" && researchStatus === "pending") {
    return {
      label: "一次審査通過・裏取り待ち",
      badgeClass: "border-sky-200 bg-sky-50 text-sky-700",
      icon: Clock,
    };
  }
  if (decision === "hold") {
    return {
      label: "保留（補足待ち）",
      badgeClass: "border-amber-200 bg-amber-50 text-amber-700",
      icon: Clock,
    };
  }
  if (decision === "reject") {
    return {
      label: "自動却下（原文破棄済み）",
      badgeClass: "border-rose-200 bg-rose-50 text-rose-700",
      icon: ShieldAlert,
    };
  }
  return {
    label: "処理終了（重複等）",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-600",
    icon: AlertTriangle,
  };
}

export function SubmissionModal({
  isOpen,
  onClose,
  livers,
  defaultTargetLiverIds = [],
  onNavigate,
  initialTab = "submit",
}: SubmissionModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>(initialTab);
  const [text, setText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localDuplicateWarning, setLocalDuplicateWarning] = useState<string | null>(null);
  const [result, setResult] = useState<SubmissionSuccessResponse | null>(null);
  const [duplicateResult, setDuplicateResult] = useState<SubmissionDuplicateResponse | null>(null);

  const [history, setHistory] = useState<SubmissionHistoryItem[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const submittedKeysRef = useRef<Set<string>>(new Set());
  const historyReqIdRef = useRef(0);

  const loadHistory = useCallback(async () => {
    const reqId = ++historyReqIdRef.current;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const items = await fetchMySubmissions();
      if (reqId !== historyReqIdRef.current) return;
      setHistory(items);
      setHistoryLoaded(true);
    } catch (err) {
      if (reqId !== historyReqIdRef.current) return;
      setHistoryError((err as Error).message);
    } finally {
      if (reqId === historyReqIdRef.current) {
        setHistoryLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (initialTab === "history") {
      void loadHistory();
    }
  }, [isOpen, initialTab, loadHistory]);

  if (!isOpen) return null;

  const targetNames = defaultTargetLiverIds
    .map((id) => livers.find((l) => l.id === id))
    .filter((l): l is Liver => Boolean(l))
    .map((l) => l.nameJa);

  const openHistoryTab = () => {
    setActiveTab("history");
    void loadHistory();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedUrl = sourceUrl.trim();
    const key = makeSubmissionKey(text, trimmedUrl);

    if (submittedKeysRef.current.has(key)) {
      setError(null);
      setResult(null);
      setDuplicateResult(null);
      setLocalDuplicateWarning(
        "この内容は現在のセッションですでに送信済みです。二重投稿防止のため再送信を止めました。「自分の投稿履歴」から審査・処理状況を確認できます。"
      );
      return;
    }

    setError(null);
    setLocalDuplicateWarning(null);
    setResult(null);
    setDuplicateResult(null);
    setSubmitting(true);

    try {
      const res = await submitKnowledgeTip({
        text,
        sourceUrl: trimmedUrl,
        targetLiverIds: defaultTargetLiverIds,
      });

      submittedKeysRef.current.add(key);

      if (res.duplicate === true) {
        setDuplicateResult(res);
      } else {
        setResult(res);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setResult(null);
    setDuplicateResult(null);
    setLocalDuplicateWarning(null);
    setError(null);
    setText("");
    setSourceUrl("");
    setActiveTab("submit");
    onClose();
  };

  const fillPreset = (presetText: string, presetUrl = "") => {
    setText(presetText);
    setSourceUrl(presetUrl);
    setResult(null);
    setDuplicateResult(null);
    setLocalDuplicateWarning(null);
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
              ナレッジグラフに情報を提供
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              投稿内容はそのまま公開されず、Decisions APIで多軸審査 → 一次ソース裏取り調査を通過したもののみ反映されます。
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="閉じる"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2-tab switcher */}
        <div
          role="tablist"
          aria-label="情報提供タブ"
          className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "submit"}
            onClick={() => setActiveTab("submit")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              activeTab === "submit"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            情報を提供
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={openHistoryTab}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              activeTab === "history"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            自分の投稿履歴
            {historyLoaded && (
              <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-700">
                {history.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === "submit" ? (
          <>
            {targetNames.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                <span className="font-semibold">対象コンテキスト:</span>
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
                  提供したい情報（テキスト）
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1000}
                  rows={4}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setLocalDuplicateWarning(null);
                    setDuplicateResult(null);
                  }}
                  placeholder="例：2026年12月24日の甲斐田晴とペトラの初コラボ弾き語り枠がまだ反映されていないようです！"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  参考URL（任意・公開配信や公式情報）
                </label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => {
                    setSourceUrl(e.target.value);
                    setLocalDuplicateWarning(null);
                    setDuplicateResult(null);
                  }}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              {/* Quick demo presets */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-slate-400">審査デモ:</span>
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

              {localDuplicateWarning && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div className="space-y-2">
                      <p className="font-bold leading-relaxed">{localDuplicateWarning}</p>
                      <button
                        type="button"
                        onClick={openHistoryTab}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100"
                      >
                        <History className="h-3.5 w-3.5" />
                        「自分の投稿履歴」で確認する
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <p className="text-[11px] leading-relaxed text-slate-500">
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
                （Gemini APIによる自動審査、および二重投稿防止・履歴照会用の匿名ブラウザ識別子を含む）に同意したものとみなします。個人情報は入力しないでください。
              </p>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
              >
                {submitting ? "Decisions API で審査中..." : "送信して自動審査する"}
              </button>
            </form>

            {duplicateResult && (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div>
                      <div className="text-sm font-extrabold text-amber-900">
                        {duplicateResult.duplicateScope === "self"
                          ? "同じ内容の投稿をすでに送信済みです"
                          : "同様の内容がすでに受け付け済みです"}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-amber-800">
                        {duplicateResult.error}
                      </p>
                    </div>

                    {duplicateResult.existing && (() => {
                      const meta = getStatusMeta(
                        duplicateResult.existing.decision,
                        duplicateResult.existing.researchStatus
                      );
                      const StatusIcon = meta.icon;
                      return (
                        <div className="space-y-1.5 rounded-xl bg-white/80 p-3 text-xs ring-1 ring-amber-200/80">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                            >
                              <StatusIcon className="h-3 w-3" />
                              {meta.label}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {formatDateTimeJst(duplicateResult.existing.createdAt)}
                            </span>
                          </div>
                          {duplicateResult.existing.reasonJa && (
                            <p className="text-[11px] leading-relaxed text-slate-600">
                              {duplicateResult.existing.reasonJa}
                            </p>
                          )}
                          {duplicateResult.duplicateScope === "self" &&
                            isSafeHttpUrl(duplicateResult.existing.prUrl) && (
                              <a
                                href={duplicateResult.existing.prUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100"
                              >
                                GitHub PR を確認
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                        </div>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={openHistoryTab}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700"
                    >
                      <History className="h-3.5 w-3.5" />
                      「自分の投稿履歴」で確認する
                    </button>
                  </div>
                </div>
              </div>
            )}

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
                      <span className="text-sm font-extrabold text-amber-700">
                        保留（補足待ち）
                      </span>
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
                    {result.triage.model} (
                    {result.triage.mode === "gemini_decisions_api" ? "Live API" : "Local"})
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {result.triage.reasonJa}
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
                  <code>{CATEGORY_LABELS[result.triage.category.choice] ?? result.triage.category.choice}</code>{" "}
                  ／ <span className="font-bold text-slate-800">次の処理:</span>{" "}
                  {result.triage.nextStep}
                  {result.research.verified && (
                    <div className="mt-1 border-t border-slate-100 pt-1 text-emerald-700">
                      <strong>裏取り予定ティア:</strong> {result.research.tier} —{" "}
                      {result.research.summary}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={openHistoryTab}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-50"
                  >
                    <History className="h-3.5 w-3.5" />
                    「自分の投稿履歴」を見る
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-[11px] leading-relaxed text-emerald-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                このブラウザの匿名識別子に紐づく、ご自身の情報提供のみ確認できます（他の利用者の投稿は表示されません）。ブラウザのサイトデータを消去すると履歴の紐付けはリセットされます。
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-700">
                送信済みの情報提供
                {historyLoaded && (
                  <span className="ml-1.5 text-slate-400">({history.length}件)</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void loadHistory()}
                disabled={historyLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${historyLoading ? "animate-spin" : ""}`} />
                更新
              </button>
            </div>

            {historyError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                {historyError}
              </div>
            )}

            {historyLoading && !historyLoaded ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-xs text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                <span>投稿履歴を読み込んでいます...</span>
              </div>
            ) : !historyError && history.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
                <History className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-500">
                  まだこのブラウザからの情報提供はありません。
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("submit")}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  情報を提供する
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((item) => {
                  const meta = getStatusMeta(item.decision, item.researchStatus);
                  const StatusIcon = meta.icon;
                  const categoryLabel = CATEGORY_LABELS[item.category] ?? item.category;

                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {meta.label}
                        </span>
                        <span className="ml-auto text-[11px] font-medium text-slate-400">
                          {formatDateTimeJst(item.createdAt)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span>
                          分類: <strong className="text-slate-700">{categoryLabel}</strong>
                        </span>
                        <span>
                          価値スコア:{" "}
                          <strong className="text-slate-700">
                            {item.actionabilityScore.toFixed(2)} / 4
                          </strong>
                        </span>
                      </div>

                      <p
                        className={`mt-2.5 rounded-xl px-3 py-2 text-xs leading-relaxed ${
                          item.textPreview
                            ? "bg-slate-50 text-slate-800"
                            : "bg-slate-50 italic text-slate-400"
                        }`}
                      >
                        {item.textPreview ?? "（規約判定により原文は保存せず破棄されました）"}
                      </p>

                      {item.reasonJa && (
                        <div className="mt-2 text-[11px] leading-relaxed text-slate-600">
                          <span className="font-bold text-slate-700">審査理由:</span>{" "}
                          {item.reasonJa}
                        </div>
                      )}

                      {item.researchSummary && (
                        <div className="mt-1.5 rounded-lg bg-indigo-50/60 px-2.5 py-1.5 text-[11px] leading-relaxed text-indigo-900">
                          <span className="font-bold">裏取り結果:</span> {item.researchSummary}
                        </div>
                      )}

                      {isSafeHttpUrl(item.prUrl) && (
                        <div className="mt-3">
                          <a
                            href={item.prUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                          >
                            GitHub PR を確認
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
