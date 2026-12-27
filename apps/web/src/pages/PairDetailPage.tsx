import { useState } from "react";
import { ArrowRight, Check, Copy, Network, Plus, Route, Tags, Users } from "lucide-react";
import type { GraphSnapshot, Liver, RelationScale } from "@nijina/schema";
import { getPairSummary } from "@nijina/graph-engine";
import { displayName, formatShortDate, type Lang } from "../lib/api";
import { StreamCard } from "../components/StreamCard";
import { LiverAvatar } from "../components/LiverAvatar";
import { RelationQualifierCard } from "../components/RelationQualifierBadge";
import { ShareButtons } from "../components/ShareButtons";

interface PairDetailPageProps {
  snapshot: GraphSnapshot;
  slugA: string;
  slugB: string;
  lang: Lang;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

export function PairDetailPage({
  snapshot,
  slugA,
  slugB,
  lang,
  onNavigate,
  onOpenSubmit,
}: PairDetailPageProps) {
  const [scaleFilter, setScaleFilter] = useState<"ALL" | RelationScale>("ALL");
  const [summaryCopied, setSummaryCopied] = useState(false);
  const summary = getPairSummary(snapshot, slugA, slugB);
  if (!summary) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-700">指定されたペアが見つかりませんでした。</p>
      </div>
    );
  }

  const {
    liverA,
    liverB,
    edge,
    qualifiers,
    sharedStreams,
    sharedGroups,
    sharedEvents,
    mutualLivers,
    shortestPath,
  } = summary;
  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const filteredQualifiers =
    scaleFilter === "ALL" ? qualifiers : qualifiers.filter((q) => q.scale === scaleFilter);
  const [normA, normB] = liverA.slug < liverB.slug ? [liverA.slug, liverB.slug] : [liverB.slug, liverA.slug];
  const pairUrl = `https://nijina.link/pairs/${encodeURIComponent(normA)}/${encodeURIComponent(normB)}`;
  const hopText = shortestPath.length > 0 ? `${shortestPath.length - 1}ホップ` : "未接続";
  const topQualText = qualifiers[0] ? `（${qualifiers[0].labelJa}）` : "";
  const pairShareText = `${displayName(liverA, "ja")} × ${displayName(liverB, "ja")}${topQualText}：最短${hopText}・コラボ${edge?.collabCount ?? 0}回 | にじナ！`;

  const handleCopySummary = async () => {
    const topQualifiers = qualifiers.slice(0, 3).map((q) => (lang === "ja" ? q.labelJa : q.labelEn));
    const summaryText = (
      lang === "ja"
        ? [
            `${displayName(liverA, "ja")} × ${displayName(liverB, "ja")} | ペア年表サマリー`,
            `コラボ回数: ${edge?.collabCount ?? 0}回（楽曲 ${edge?.musicCount ?? 0}回）`,
            `最短経路: ${hopText}`,
            ...(topQualifiers.length > 0 ? [`主な関係性タグ: ${topQualifiers.join(" / ")}`] : []),
            pairUrl,
            "#にじナ #にじさんじ",
          ]
        : [
            `${displayName(liverA, "en")} × ${displayName(liverB, "en")} | Pair Timeline Summary`,
            `Collabs: ${edge?.collabCount ?? 0} (Music: ${edge?.musicCount ?? 0})`,
            `Shortest path: ${shortestPath.length > 0 ? `${shortestPath.length - 1} hops` : "Unconnected"}`,
            ...(topQualifiers.length > 0 ? [`Top qualifiers: ${topQualifiers.join(" / ")}`] : []),
            pairUrl,
            "#にじナ #にじさんじ",
          ]
    ).join("\n");

    try {
      await navigator.clipboard.writeText(summaryText);
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 2000);
    } catch {
      // ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            try {
              sessionStorage.setItem(
                "nijina_graph_preset",
                JSON.stringify({ from: liverA.id, to: liverB.id })
              );
            } catch {
              // ignore storage errors in restricted contexts
            }
            onNavigate("/graph");
          }}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <Network className="h-3.5 w-3.5 text-indigo-500" />
          {lang === "ja" ? "グラフで見る" : "View graph"}
        </button>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
          >
            {summaryCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                {lang === "ja" ? "コピー済み" : "Copied"}
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                {lang === "ja" ? "ペア年表サマリーをコピー" : "Copy summary"}
              </>
            )}
          </button>
          <ShareButtons url={pairUrl} text={pairShareText} lang={lang} />
        </div>
      </div>
      {/* Pair Hero */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center justify-center gap-4 text-center sm:flex-row sm:gap-8">
          <button
            onClick={() => onNavigate(`/livers/${liverA.slug}`)}
            className="flex flex-col items-center gap-2 transition hover:opacity-80"
          >
            <LiverAvatar
              name={displayName(liverA, lang)}
              avatarUrl={liverA.avatarUrl}
              colorHex={liverA.colorHex}
              oshiMark={liverA.oshiMark}
              size="lg"
              graduated={liverA.status === "graduated"}
            />
            <span className="text-base font-extrabold text-slate-900">
              {displayName(liverA, lang)}
            </span>
            <span className="text-[11px] font-semibold text-slate-500">{liverA.branch}</span>
          </button>

          <div className="space-y-1.5">
            <h1 className="text-3xl font-black text-indigo-500">
              <span className="sr-only">{displayName(liverA, lang)} </span>
              ×
              <span className="sr-only"> {displayName(liverB, lang)}</span>
            </h1>
            {edge?.isCrossBranch && (
              <span className="inline-block rounded-full bg-gradient-to-r from-indigo-500 to-amber-500 px-3 py-0.5 text-[10px] font-bold text-white">
                JP×EN 越境ペア
              </span>
            )}
            <div className="text-xs font-bold text-slate-600">
              {edge ? `コラボ ${edge.collabCount}回 / 楽曲 ${edge.musicCount}回` : "まだ直接コラボなし"}
            </div>
            {edge?.firstCollabAt && (
              <div className="text-[11px] text-slate-400">
                初記録: {formatShortDate(edge.firstCollabAt)}
              </div>
            )}
          </div>

          <button
            onClick={() => onNavigate(`/livers/${liverB.slug}`)}
            className="flex flex-col items-center gap-2 transition hover:opacity-80"
          >
            <LiverAvatar
              name={displayName(liverB, lang)}
              avatarUrl={liverB.avatarUrl}
              colorHex={liverB.colorHex}
              oshiMark={liverB.oshiMark}
              size="lg"
              graduated={liverB.status === "graduated"}
            />
            <span className="text-base font-extrabold text-slate-900">
              {displayName(liverB, lang)}
            </span>
            <span className="text-[11px] font-semibold text-slate-500">{liverB.branch}</span>
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {sharedGroups.map((g) => (
            <button
              key={g.id}
              onClick={() => onNavigate(`/units/${g.slug}`)}
              className="rounded-full px-3 py-1 text-xs font-bold text-white transition hover:opacity-85"
              style={{ backgroundColor: g.colorHex }}
            >
              {lang === "ja" ? g.nameJa : g.nameEn}
            </button>
          ))}
          {sharedEvents.map((ev) => (
            <button
              key={ev.id}
              onClick={() => onNavigate(`/events/${ev.slug}`)}
              className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
            >
              🏆 {lang === "ja" ? ev.nameJa : ev.nameEn}
            </button>
          ))}
          <button
            onClick={() => onOpenSubmit([liverA.id, liverB.id])}
            className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3.5 w-3.5" />
            関係性タグ・コラボを提供
          </button>
        </div>
      </section>

      {/* Relation Qualifiers (Major / Medium / Minor) */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Tags className="h-4 w-4 text-rose-500" />
            関係性修飾タグ（{filteredQualifiers.length}件）
          </h2>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
            {(
              [
                ["ALL", `すべて (${qualifiers.length})`],
                ["major", "大"],
                ["medium", "中"],
                ["minor", "小"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setScaleFilter(k)}
                className={`rounded-md px-2.5 py-1 transition ${
                  scaleFilter === k
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredQualifiers.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredQualifiers.map((q) => (
              <RelationQualifierCard
                key={q.id}
                qualifier={q}
                liverMap={liverMap}
                lang={lang}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
            この規模の関係性修飾タグはまだ登録されていません。「関係性タグ・コラボを提供」から尊敬・番組・チーム・趣味などを提案できます！
          </div>
        )}
      </section>

      {/* Shortest Path (Six Degrees) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <Route className="h-4 w-4 text-amber-500" />
          最短経路（{shortestPath.length > 0 ? `${shortestPath.length - 1} ホップ` : "未接続"}）
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {shortestPath.map((liver, idx) => (
            <div key={liver.id} className="flex items-center gap-2">
              <button
                onClick={() => onNavigate(`/livers/${liver.slug}`)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-indigo-300"
              >
                <LiverAvatar
                  name={displayName(liver, lang)}
                  avatarUrl={liver.avatarUrl}
                  colorHex={liver.colorHex}
                  oshiMark={liver.oshiMark}
                  size="xs"
                  graduated={liver.status === "graduated"}
                />
                {displayName(liver, lang)}
              </button>
              {idx < shortestPath.length - 1 && (
                <ArrowRight className="h-4 w-4 text-slate-400" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Mutual Livers */}
      {mutualLivers.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Users className="h-4 w-4 text-indigo-500" />
            共通のつながり ({mutualLivers.length}名)
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {mutualLivers.map((liver) => (
              <button
                key={liver.id}
                onClick={() => onNavigate(`/livers/${liver.slug}`)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:border-indigo-300"
              >
                <LiverAvatar
                  name={displayName(liver, lang)}
                  avatarUrl={liver.avatarUrl}
                  colorHex={liver.colorHex}
                  oshiMark={liver.oshiMark}
                  size="xs"
                  graduated={liver.status === "graduated"}
                />
                {displayName(liver, lang)}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Timeline */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">
          コラボ年表 ({sharedStreams.length})
        </h2>
        {sharedStreams.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {sharedStreams.map((stream) => (
              <StreamCard
                key={stream.id}
                stream={stream}
                liverMap={liverMap}
                lang={lang}
                onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            直接コラボはまだ記録されていません。公開アーカイブをご存知の場合は上のボタンから情報提供できます！
          </div>
        )}
      </section>
    </div>
  );
}
