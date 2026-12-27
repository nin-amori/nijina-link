import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Heart,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Liver } from "@nijina/schema";
import { displayName, type Lang } from "../lib/api";
import { buildOshiShareUrl, exportOshiJson, parseOshiJson } from "../lib/oshi";
import { LiverAvatar } from "./LiverAvatar";
import { ShareButtons } from "./ShareButtons";
import { BranchBadge } from "./BranchBadge";

interface OshiManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  livers: Liver[];
  oshiIds: string[];
  onUpdateOshiIds: (ids: string[]) => void;
  onNavigate: (path: string) => void;
  lang: Lang;
}

export function OshiManagerModal({
  isOpen,
  onClose,
  livers,
  oshiIds,
  onUpdateOshiIds,
  onNavigate,
  lang,
}: OshiManagerModalProps) {
  const [query, setQuery] = useState("");
  const [jsonCopied, setJsonCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const liverMap = useMemo(() => new Map(livers.map((l) => [l.id, l])), [livers]);
  const validLiverIds = useMemo(() => new Set(livers.map((l) => l.id)), [livers]);
  const oshiSet = useMemo(() => new Set(oshiIds), [oshiIds]);

  const registeredLivers = useMemo(
    () => oshiIds.map((id) => liverMap.get(id)).filter((l): l is Liver => Boolean(l)),
    [oshiIds, liverMap]
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const candidates = livers.filter((l) => !oshiSet.has(l.id));
    if (!q) return candidates.slice(0, 6);
    return candidates
      .filter((l) => {
        if (l.nameJa.toLowerCase().includes(q)) return true;
        if (l.nameEn.toLowerCase().includes(q)) return true;
        if (l.slug.toLowerCase().includes(q)) return true;
        return l.aliases.some((a) => a.toLowerCase().includes(q));
      })
      .slice(0, 10);
  }, [query, livers, oshiSet]);

  if (!isOpen) return null;

  const shareUrl = buildOshiShareUrl(oshiIds);
  const previewNames = registeredLivers
    .slice(0, 3)
    .map((l) => displayName(l, lang))
    .join(" / ");
  const shareText =
    lang === "ja"
      ? registeredLivers.length > 0
        ? `にじナ！でマイ推しリスト（${registeredLivers.length}名: ${previewNames}${registeredLivers.length > 3 ? " 他" : ""}）を共有！ #にじナ #にじさんじ`
        : "にじナ！で推しライバーのつながり・コラボ予定をチェック中！ #にじナ #にじさんじ"
      : registeredLivers.length > 0
        ? `Check out my Nijisanji oshi list (${registeredLivers.length}: ${previewNames}${registeredLivers.length > 3 ? ", ..." : ""})! #にじナ #にじさんじ`
        : "Tracking my favorite Nijisanji livers on nijina.link! #にじナ #にじさんじ";

  const handleAdd = (id: string) => {
    if (oshiSet.has(id)) return;
    onUpdateOshiIds([...oshiIds, id]);
    setFeedback(null);
  };

  const handleRemove = (id: string) => {
    onUpdateOshiIds(oshiIds.filter((x) => x !== id));
    setFeedback(null);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportOshiJson(oshiIds));
      setJsonCopied(true);
      setFeedback({
        kind: "success",
        message: lang === "ja" ? "バックアップJSONをコピーしました" : "Copied backup JSON",
      });
      window.setTimeout(() => setJsonCopied(false), 2000);
    } catch {
      setFeedback({
        kind: "error",
        message:
          lang === "ja"
            ? "クリップボードへのコピーに失敗しました"
            : "Failed to copy to clipboard",
      });
    }
  };

  const handleImport = (mode: "merge" | "replace") => {
    const trimmed = importText.trim();
    if (!trimmed) {
      setFeedback({
        kind: "error",
        message: lang === "ja" ? "JSONを貼り付けてください" : "Please paste JSON data",
      });
      return;
    }

    const parsed = parseOshiJson(trimmed, validLiverIds);
    if (parsed === null) {
      setFeedback({
        kind: "error",
        message:
          lang === "ja"
            ? "JSONの形式が正しくありません（{ \"oshiIds\": [...] } または文字列配列）"
            : "Invalid JSON format. Expected { \"oshiIds\": [...] } or a string array.",
      });
      return;
    }

    if (parsed.length === 0) {
      setFeedback({
        kind: "error",
        message:
          lang === "ja"
            ? "有効なライバーIDが見つかりませんでした"
            : "No valid liver IDs found in JSON",
      });
      return;
    }

    if (mode === "merge") {
      const merged = Array.from(new Set([...oshiIds, ...parsed]));
      const addedCount = merged.length - oshiIds.length;
      onUpdateOshiIds(merged);
      setFeedback({
        kind: "success",
        message:
          lang === "ja"
            ? `${addedCount}名を今の推しに追加しました（合計${merged.length}名）`
            : `Merged ${addedCount} new liver(s) (${merged.length} total)`,
      });
    } else {
      onUpdateOshiIds(parsed);
      setFeedback({
        kind: "success",
        message:
          lang === "ja"
            ? `${parsed.length}名で上書き取り込みしました`
            : `Replaced list with ${parsed.length} liver(s)`,
      });
    }

    setImportText("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={lang === "ja" ? "マイ推し管理" : "Manage Oshi List"}
    >
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-pink-50 px-2.5 py-0.5 text-[11px] font-bold text-pink-700">
              <Heart className="h-3.5 w-3.5 fill-pink-500 text-pink-500" />
              {lang === "ja"
                ? `マイ推し ${registeredLivers.length}名`
                : `My Oshi (${registeredLivers.length})`}
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
              {lang === "ja" ? "マイ推し管理・共有" : "Manage & Share Oshi"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {lang === "ja"
                ? "登録データはお使いのブラウザに保存されます。URL共有やJSONバックアップで引き継ぎ可能です。"
                : "Saved locally in your browser. Share via URL or back up as JSON."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "ja" ? "閉じる" : "Close"}
            className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Registered Oshi List */}
        <section className="mt-4">
          <h3 className="text-xs font-bold text-slate-700">
            {lang === "ja" ? "登録中の推しライバー" : "Registered Oshi"}
          </h3>
          {registeredLivers.length === 0 ? (
            <div className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
              {lang === "ja"
                ? "まだ登録されていません。下の検索から1クリックで追加できます。"
                : "No livers added yet. Use the search below to add your favorites."}
            </div>
          ) : (
            <ul className="mt-2 max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
              {registeredLivers.map((liver) => (
                <li
                  key={liver.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 transition hover:bg-slate-50"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(`/livers/${liver.slug}`);
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <LiverAvatar
                      name={displayName(liver, lang)}
                      avatarUrl={liver.avatarUrl}
                      colorHex={liver.colorHex}
                      oshiMark={liver.oshiMark}
                      size="sm"
                      graduated={liver.status === "graduated"}
                    />
                    <span className="min-w-0 truncate text-sm font-bold text-slate-900">
                      {displayName(liver, lang)}
                    </span>
                    {liver.status === "graduated" ? (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                        {lang === "ja" ? "卒業" : "Graduated"}
                      </span>
                    ) : (
                      <BranchBadge branch={liver.branch} size="sm" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(liver.id)}
                    aria-label={
                      lang === "ja"
                        ? `${displayName(liver, lang)}を解除`
                        : `Remove ${displayName(liver, lang)}`
                    }
                    className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quick-Add Search */}
        <section className="mt-5">
          <h3 className="text-xs font-bold text-slate-700">
            {lang === "ja" ? "クイック追加" : "Quick Add"}
          </h3>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === "ja" ? "ライバー名・ローマ字で検索..." : "Search liver by name..."
              }
              aria-label={lang === "ja" ? "追加するライバーを検索" : "Search livers to add"}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm font-medium text-slate-800 outline-none transition focus:border-pink-400 focus:bg-white"
            />
          </div>
          {searchResults.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {searchResults.map((liver) => (
                <button
                  key={liver.id}
                  type="button"
                  onClick={() => handleAdd(liver.id)}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-xs font-bold text-slate-700 transition hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700"
                >
                  <LiverAvatar
                    name={displayName(liver, lang)}
                    avatarUrl={liver.avatarUrl}
                    colorHex={liver.colorHex}
                    oshiMark={liver.oshiMark}
                    size="sm"
                    graduated={liver.status === "graduated"}
                  />
                  <span className="truncate">{displayName(liver, lang)}</span>
                  <Plus className="h-3.5 w-3.5 shrink-0 text-pink-500" />
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              {lang === "ja"
                ? "該当する未登録ライバーが見つかりませんでした。"
                : "No matching unregistered livers found."}
            </p>
          )}
        </section>

        {/* Share URL & X */}
        <section className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
          <h3 className="text-xs font-bold text-slate-700">
            {lang === "ja" ? "共有URLコピー & Xでシェア" : "Share URL & X"}
          </h3>
          <div className="mt-2 break-all rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
            {shareUrl}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <ShareButtons url={shareUrl} text={shareText} lang={lang} />
          </div>
        </section>

        {/* JSON Backup / Restore */}
        <section className="mt-4 rounded-xl border border-slate-200 bg-white p-3.5">
          <h3 className="text-xs font-bold text-slate-700">
            {lang === "ja" ? "バックアップ（JSONコピー / JSON読み込み）" : "Backup (JSON)"}
          </h3>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {jsonCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  {lang === "ja" ? "JSONコピー済み" : "JSON Copied"}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {lang === "ja" ? "JSONコピー" : "Copy JSON"}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setImportOpen((prev) => !prev);
                setFeedback(null);
              }}
              aria-expanded={importOpen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
            >
              <Upload className="h-3.5 w-3.5" />
              {lang === "ja" ? "JSON読み込み" : "Import JSON"}
              {importOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {importOpen && (
            <div className="mt-3 space-y-2.5">
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder={'{\n  "version": 1,\n  "oshiIds": ["kanae", "mito-tsukino"]\n}'}
                aria-label={lang === "ja" ? "バックアップJSON貼り付け欄" : "Paste backup JSON"}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleImport("merge")}
                  className="rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-xs font-bold text-pink-700 transition hover:bg-pink-50"
                >
                  {lang === "ja" ? "今の推しに追加" : "Merge with current"}
                </button>
                <button
                  type="button"
                  onClick={() => handleImport("replace")}
                  className="rounded-lg bg-pink-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-pink-700"
                >
                  {lang === "ja" ? "上書き取り込み" : "Replace current"}
                </button>
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`mt-2.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                feedback.kind === "success"
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {feedback.message}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
