import { useState } from "react";
import { ArrowRight, Network, Plus, Route, Tags, Users } from "lucide-react";
import type { GraphSnapshot, Liver, RelationScale } from "@nijina/schema";
import { getPairSummary } from "@nijina/graph-engine";
import { formatShortDate, navigateToScheduleGame } from "../lib/api";
import { BranchBadge } from "../components/BranchBadge";
import { Breadcrumb } from "../components/Breadcrumb";
import { StreamCard } from "../components/StreamCard";
import { LiverAvatar } from "../components/LiverAvatar";
import { RelationQualifierCard } from "../components/RelationQualifierBadge";
import { ShareButtons } from "../components/ShareButtons";

interface PairDetailPageProps {
  snapshot: GraphSnapshot;
  slugA: string;
  slugB: string;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

export function PairDetailPage({
  snapshot,
  slugA,
  slugB,
  onNavigate,
  onOpenSubmit,
}: PairDetailPageProps) {
  const [scaleFilter, setScaleFilter] = useState<"ALL" | RelationScale>("ALL");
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
  const pairShareText = `${liverA.nameJa} × ${liverB.nameJa}${topQualText}：最短${hopText}・コラボ${edge?.collabCount ?? 0}回 | にじナ！`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb
          onNavigate={onNavigate}
          items={[
            { label: "ホーム", path: "/" },
            { label: "ライバー", path: "/livers" },
            { label: `${liverA.nameJa} × ${liverB.nameJa}` },
          ]}
        />
        <div className="flex flex-wrap items-center gap-1.5">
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
            グラフで見る
          </button>
          <ShareButtons url={pairUrl} text={pairShareText} />
        </div>
      </div>
      {/* Pair Hero with dual ambient color glow */}
      <section
        className="editorial-card overflow-hidden rounded-3xl"
        style={{
          backgroundImage: `radial-gradient(480px circle at 10% 10%, ${liverA.colorHex}20, transparent 60%), radial-gradient(480px circle at 90% 10%, ${liverB.colorHex}20, transparent 60%)`,
        }}
      >
        <div
          className="h-1 w-full"
          style={{
            background: `linear-gradient(90deg, ${liverA.colorHex}, ${liverB.colorHex})`,
          }}
        />
        <div className="p-6 sm:p-8">
        <div className="flex flex-col items-center justify-center gap-4 text-center sm:flex-row sm:gap-8">
          <button
            onClick={() => onNavigate(`/livers/${liverA.slug}`)}
            className="flex flex-col items-center gap-2 transition hover:opacity-80"
          >
            <LiverAvatar
              name={liverA.nameJa}
              avatarUrl={liverA.avatarUrl}
              colorHex={liverA.colorHex}
              oshiMark={liverA.oshiMark}
              size="lg"
              graduated={liverA.status === "graduated"}
            />
            <span className="text-base font-extrabold text-slate-900">
              {liverA.nameJa}
            </span>
            <BranchBadge branch={liverA.branch} size="xs" />
          </button>

          <div className="space-y-1.5">
            <h1 className="text-3xl font-black text-indigo-500">
              <span className="sr-only">{liverA.nameJa} </span>
              ×
              <span className="sr-only"> {liverB.nameJa}</span>
            </h1>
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
              name={liverB.nameJa}
              avatarUrl={liverB.avatarUrl}
              colorHex={liverB.colorHex}
              oshiMark={liverB.oshiMark}
              size="lg"
              graduated={liverB.status === "graduated"}
            />
            <span className="text-base font-extrabold text-slate-900">
              {liverB.nameJa}
            </span>
            <BranchBadge branch={liverB.branch} size="xs" />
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
              {g.nameJa}
            </button>
          ))}
          {sharedEvents.map((ev) => (
            <button
              key={ev.id}
              onClick={() => onNavigate(`/events/${ev.slug}`)}
              className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
            >
              🏆 {ev.nameJa}
            </button>
          ))}
          <button
            onClick={() => onOpenSubmit([liverA.id, liverB.id])}
            className="inline-flex items-center gap-1 rounded-full border border-zinc-900/10 bg-white px-3 py-1 text-xs font-semibold text-zinc-700 hover:border-zinc-900/25 hover:bg-zinc-50"
          >
            <Plus className="h-3.5 w-3.5" />
            関係性タグ・コラボを提供
          </button>
        </div>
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
          <div key={scaleFilter} className="tab-panel-enter grid gap-3 md:grid-cols-2">
            {filteredQualifiers.map((q, idx) => (
              <div
                key={q.id}
                className="stagger-item"
                style={{ "--stagger-i": Math.min(idx, 10) } as React.CSSProperties}
              >
                <RelationQualifierCard
                  qualifier={q}
                  liverMap={liverMap}
                  onNavigate={onNavigate}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
            この規模の関係性修飾タグはまだ登録されていません。「関係性タグ・コラボを提供」から尊敬・番組・チーム・趣味などを提案できます！
          </div>
        )}
      </section>

      {/* Shortest Path (Six Degrees) — shown only when indirect (2+ hops) or disconnected */}
      {shortestPath.length !== 2 && (
        <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
            <Route className="h-4 w-4 text-amber-500" />
            最短経路（{shortestPath.length > 0 ? `${shortestPath.length - 1} ホップ` : "未接続"}）
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {shortestPath.map((liver, idx) => (
              <div key={liver.id} className="flex items-center gap-2">
                <button
                  onClick={() => onNavigate(`/livers/${liver.slug}`)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900/10 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-zinc-900/25"
                >
                  <LiverAvatar
                    name={liver.nameJa}
                    avatarUrl={liver.avatarUrl}
                    colorHex={liver.colorHex}
                    oshiMark={liver.oshiMark}
                    size="xs"
                    graduated={liver.status === "graduated"}
                  />
                  {liver.nameJa}
                </button>
                {idx < shortestPath.length - 1 && (
                  <ArrowRight className="h-4 w-4 text-zinc-400" />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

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
                  name={liver.nameJa}
                  avatarUrl={liver.avatarUrl}
                  colorHex={liver.colorHex}
                  oshiMark={liver.oshiMark}
                  size="xs"
                  graduated={liver.status === "graduated"}
                />
                {liver.nameJa}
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
            {sharedStreams.map((stream, idx) => (
              <div
                key={stream.id}
                className="stagger-item flex"
                style={{ "--stagger-i": Math.min(idx, 10) } as React.CSSProperties}
              >
                <div className="flex w-full flex-col [&>article]:flex-1">
                  <StreamCard
                    stream={stream}
                    liverMap={liverMap}
                    onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                    onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                    onSelectGameTag={(tag) => navigateToScheduleGame(tag, onNavigate)}
                  />
                </div>
              </div>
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
