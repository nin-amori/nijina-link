import { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Handshake,
  Layers,
  Network,
  Radio,
  Search,
  Tags,
  Trophy,
  Users,
} from "lucide-react";
import type {
  Branch,
  GraphEdge,
  GraphNode,
  GraphSnapshot,
  Liver,
  RelationQualifierKind,
} from "@nijina/schema";
import {
  RELATION_QUALIFIER_META,
  normalizePairSlugs,
  sortQualifiers,
} from "@nijina/graph-engine";
import { displayName, type Lang } from "../lib/api";
import { BranchBadge } from "../components/BranchBadge";
import { LiverAvatar } from "../components/LiverAvatar";
import { RelationQualifierBadge } from "../components/RelationQualifierBadge";
import { ShareButtons } from "../components/ShareButtons";

interface StatsPageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  onNavigate: (path: string) => void;
}

const ALL_QUALIFIER_KINDS = Object.keys(
  RELATION_QUALIFIER_META
) as RelationQualifierKind[];

function rankBadgeClass(rank: number): string {
  if (rank === 1) return "bg-amber-400 text-amber-950";
  if (rank === 2) return "bg-slate-300 text-slate-900";
  if (rank === 3) return "bg-orange-300 text-orange-950";
  return "bg-slate-100 text-slate-600";
}

const BRANCH_FILTER_OPTIONS = ["ALL", "JP", "EN", "ex-ID", "ex-KR"] as const;
type StatsBranchFilter = "ALL" | Branch;

export function StatsPage({ snapshot, lang, onNavigate }: StatsPageProps) {
  const [branchFilter, setBranchFilter] = useState<StatsBranchFilter>("ALL");
  const [pairA, setPairA] = useState<string>(() =>
    snapshot.livers.some((l) => l.id === "mito-tsukino")
      ? "mito-tsukino"
      : (snapshot.livers[0]?.id ?? "")
  );
  const [pairB, setPairB] = useState<string>(() =>
    snapshot.livers.some((l) => l.id === "luca-kaneshiro")
      ? "luca-kaneshiro"
      : (snapshot.livers[1]?.id ?? snapshot.livers[0]?.id ?? "")
  );

  const {
    liverMap,
    nodeMap,
    exIdLivers,
    exKrLivers,
    totalQualifiers,
    topConnected,
    topCollaborators,
    topPairs,
    qualifierDistribution,
    maxQualifierCount,
    debutYearStats,
    maxDebutYearCount,
  } = useMemo(() => {
    const lMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
    const nMap = new Map<string, GraphNode>(snapshot.nodes.map((n) => [n.id, n]));
    let exIdCount = 0;
    let exKrCount = 0;
    for (const liver of snapshot.livers) {
      if (liver.branch === "ex-ID") exIdCount += 1;
      else if (liver.branch === "ex-KR") exKrCount += 1;
    }

    const qualCounts = new Map<RelationQualifierKind, number>();
    for (const kind of ALL_QUALIFIER_KINDS) {
      qualCounts.set(kind, 0);
    }

    let qualTotal = 0;
    for (const edge of snapshot.edges) {
      for (const q of edge.qualifiers ?? []) {
        qualTotal += 1;
        qualCounts.set(q.kind, (qualCounts.get(q.kind) ?? 0) + 1);
      }
    }

    const connected = [...snapshot.nodes]
      .sort((a, b) => {
        if (b.degree !== a.degree) return b.degree - a.degree;
        if (b.collabCount !== a.collabCount) return b.collabCount - a.collabCount;
        return a.nameJa.localeCompare(b.nameJa, "ja");
      });

    const collaborators = [...snapshot.nodes]
      .filter((n) => n.collabCount > 0)
      .sort((a, b) => {
        if (b.collabCount !== a.collabCount) return b.collabCount - a.collabCount;
        if (b.degree !== a.degree) return b.degree - a.degree;
        return a.nameJa.localeCompare(b.nameJa, "ja");
      })
      .slice(0, 10);

    const pairs = [...snapshot.edges]
      .sort((a, b) => {
        if (b.weight !== a.weight) return b.weight - a.weight;
        if (b.collabCount !== a.collabCount) return b.collabCount - a.collabCount;
        return a.id.localeCompare(b.id);
      })
      .slice(0, 15)
      .map((edge: GraphEdge) => {
        const src = lMap.get(edge.source);
        const tgt = lMap.get(edge.target);
        const sortedQuals = sortQualifiers(edge.qualifiers ?? []);
        return {
          edge,
          src,
          tgt,
          topQualifiers: sortedQuals.slice(0, 2),
        };
      })
      .filter(
        (item): item is {
          edge: GraphEdge;
          src: Liver;
          tgt: Liver;
          topQualifiers: ReturnType<typeof sortQualifiers>;
        } => Boolean(item.src && item.tgt)
      );

    const qDist = ALL_QUALIFIER_KINDS.map((kind) => ({
      kind,
      meta: RELATION_QUALIFIER_META[kind],
      count: qualCounts.get(kind) ?? 0,
    })).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.kind.localeCompare(b.kind);
    });

    const maxQ = Math.max(1, ...qDist.map((item) => item.count));

    const yearMap = new Map<string, { active: number; graduated: number; total: number }>();
    for (const liver of snapshot.livers) {
      const year = liver.debutDate.slice(0, 4);
      if (!/^\d{4}$/.test(year)) continue;
      const entry = yearMap.get(year) ?? { active: 0, graduated: 0, total: 0 };
      if (liver.status === "graduated") {
        entry.graduated += 1;
      } else {
        entry.active += 1;
      }
      entry.total += 1;
      yearMap.set(year, entry);
    }

    const years = Array.from(yearMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([year, counts]) => ({ year, ...counts }));

    const maxYear = Math.max(1, ...years.map((y) => y.total));

    return {
      liverMap: lMap,
      nodeMap: nMap,
      exIdLivers: exIdCount,
      exKrLivers: exKrCount,
      totalQualifiers: qualTotal,
      topConnected: connected,
      topCollaborators: collaborators,
      topPairs: pairs,
      qualifierDistribution: qDist,
      maxQualifierCount: maxQ,
      debutYearStats: years,
      maxDebutYearCount: maxYear,
    };
  }, [snapshot]);

  const filteredTopConnected = useMemo(() => {
    const base =
      branchFilter === "ALL"
        ? topConnected
        : topConnected.filter((n) => n.branch === branchFilter);
    return base.slice(0, 15);
  }, [topConnected, branchFilter]);

  const maxDegreeInView = Math.max(1, ...filteredTopConnected.map((n) => n.degree));
  const maxCollabInView = Math.max(1, ...topCollaborators.map((n) => n.collabCount));

  const shareText =
    lang === "ja"
      ? `にじナ！統計・ランキング：ライバー${snapshot.stats.totalLivers}名・関係性${snapshot.stats.totalEdges}本・修飾タグ${totalQualifiers}件 #にじナ #nijina`
      : `NIJINA Stats & Rankings: ${snapshot.stats.totalLivers} livers, ${snapshot.stats.totalEdges} edges, ${totalQualifiers} qualifier tags #nijina`;

  const kpis = [
    {
      label: lang === "ja" ? "総ライバー数" : "Total Livers",
      value: snapshot.stats.totalLivers,
      sub: `JP ${snapshot.stats.jpLivers} / EN ${snapshot.stats.enLivers} / ID ${exIdLivers} / KR ${exKrLivers}`,
      icon: Users,
      iconClass: "bg-indigo-50 text-indigo-600",
    },
    {
      label: lang === "ja" ? "現役 / 卒業" : "Active / Graduated",
      value: `${snapshot.stats.activeLivers} / ${snapshot.stats.graduatedLivers}`,
      sub: lang === "ja" ? "卒業記録も保持" : "Includes archives",
      icon: Layers,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: lang === "ja" ? "関係性エッジ" : "Graph Edges",
      value: snapshot.stats.totalEdges,
      sub: lang === "ja" ? "コラボ・同期・企画" : "Collabs & links",
      icon: Network,
      iconClass: "bg-sky-50 text-sky-600",
    },
    {
      label: lang === "ja" ? "ユニット・企画数" : "Units / Events",
      value: `${snapshot.groups.length} / ${snapshot.events.length}`,
      sub: lang === "ja" ? "ユニット / 大型企画" : "Units / Events",
      icon: Trophy,
      iconClass: "bg-cyan-50 text-cyan-600",
    },
    {
      label: lang === "ja" ? "関係性修飾タグ総数" : "Qualifier Tags",
      value: totalQualifiers,
      sub: lang === "ja" ? "全13カテゴリ" : "13 categories",
      icon: Tags,
      iconClass: "bg-pink-50 text-pink-600",
    },
    {
      label: lang === "ja" ? "公開配信数" : "Public Streams",
      value: snapshot.stats.totalStreams,
      sub: lang === "ja" ? "メンバー限定除外" : "Public only",
      icon: Radio,
      iconClass: "bg-amber-50 text-amber-600",
    },
  ];

  const selectedPairLiverA = liverMap.get(pairA);
  const selectedPairLiverB = liverMap.get(pairB);

  const handleOpenPairTimeline = () => {
    if (!selectedPairLiverA || !selectedPairLiverB) return;
    const [normA, normB] = normalizePairSlugs(
      selectedPairLiverA.slug,
      selectedPairLiverB.slug
    );
    onNavigate(`/pairs/${normA}/${normB}`);
  };

  const handleOpenPairGraph = () => {
    if (!pairA || !pairB) return;
    try {
      sessionStorage.setItem(
        "nijina_graph_preset",
        JSON.stringify({ from: pairA, to: pairB })
      );
    } catch {
      // ignore storage errors in restricted contexts
    }
    onNavigate("/graph");
  };

  return (
    <div className="min-w-0 space-y-8 overflow-x-hidden">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700">
            <BarChart3 className="h-3.5 w-3.5" />
            {lang === "ja" ? "リアルタイム集計スナップショット" : "Snapshot Analytics"}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {lang === "ja" ? "統計・ランキング" : "Stats & Rankings"}
          </h1>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
            {lang === "ja"
              ? `にじナ！収録データ（${snapshot.referenceDate}時点・${snapshot.version}）から算出したライバーつながり・コラボ回数・関係性ペア・修飾タグの集計ダッシュボードです。`
              : `Rankings and distributions computed directly from the nijina.link graph snapshot (${snapshot.referenceDate}, ${snapshot.version}).`}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <ShareButtons url="https://nijina.link/stats" text={shareText} lang={lang} />
        </div>
      </section>

      {/* Top KPI Summary Grid */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-bold text-slate-500">
                  {kpi.label}
                </span>
                <span
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${kpi.iconClass}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2 truncate text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {kpi.value}
              </div>
              <div className="mt-0.5 truncate text-[10px] font-medium text-slate-400" title={kpi.sub}>
                {kpi.sub}
              </div>
            </div>
          );
        })}
      </section>

      {/* 2人の関係性クイック比較（ペア検索） */}
      <section className="min-w-0 rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-amber-50/50 p-4 shadow-sm sm:p-6">
        <div className="min-w-0 space-y-1">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 sm:text-lg">
            <Search className="h-5 w-5 shrink-0 text-indigo-600" />
            <span className="min-w-0 break-words">
              {lang === "ja"
                ? "2人の関係性クイック比較（ペア検索）"
                : "Quick Pair Comparison"}
            </span>
          </h2>
          <p className="text-[11px] text-slate-600 sm:text-xs">
            {lang === "ja"
              ? "任意の2人のライバーを選んで、ペア年表やグラフ上の最短経路をすぐ確認できます。"
              : "Pick any two livers to jump straight to their pair timeline or shortest graph path."}
          </p>
        </div>

        <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
          <label className="min-w-0 space-y-1">
            <span className="block text-[10px] font-bold text-slate-500">
              {lang === "ja" ? "ライバー A" : "Liver A"}
            </span>
            <select
              value={pairA}
              onChange={(e) => setPairA(e.target.value)}
              aria-label={lang === "ja" ? "比較するライバーA" : "Liver A"}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-sm focus:border-indigo-400 focus:outline-none sm:text-sm"
            >
              {snapshot.livers.map((l) => (
                <option key={l.id} value={l.id}>
                  {displayName(l, lang)} ({l.branch})
                </option>
              ))}
            </select>
          </label>

          <div className="hidden pt-4 text-center text-lg font-black text-indigo-500 sm:block">
            ×
          </div>

          <label className="min-w-0 space-y-1">
            <span className="block text-[10px] font-bold text-slate-500">
              {lang === "ja" ? "ライバー B" : "Liver B"}
            </span>
            <select
              value={pairB}
              onChange={(e) => setPairB(e.target.value)}
              aria-label={lang === "ja" ? "比較するライバーB" : "Liver B"}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-sm focus:border-indigo-400 focus:outline-none sm:text-sm"
            >
              {snapshot.livers.map((l) => (
                <option key={l.id} value={l.id}>
                  {displayName(l, lang)} ({l.branch})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={handleOpenPairTimeline}
            disabled={!selectedPairLiverA || !selectedPairLiverB}
            className="inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {lang === "ja" ? "ペア年表を見る →" : "Open Pair Timeline →"}
          </button>
          <button
            type="button"
            onClick={handleOpenPairGraph}
            disabled={!pairA || !pairB}
            className="inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Network className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            {lang === "ja" ? "最短経路をグラフで見る" : "View Shortest Path on Graph"}
          </button>
        </div>
      </section>

      {/* Rankings Row: Connected TOP 15 & Collaborators TOP 10 */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* つながり数ランキング TOP 15 */}
        <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                <Trophy className="h-5 w-5 shrink-0 text-amber-500" />
                <span className="truncate">
                  {lang === "ja" ? "つながり数ランキング TOP 15" : "Most Connected Livers TOP 15"}
                </span>
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {lang === "ja"
                  ? "グラフの次数（直接つながりのあるライバー数）順"
                  : "Sorted by graph degree (direct liver connections)"}
              </p>
            </div>

            <div className="flex max-w-full flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1 text-[11px] font-bold">
              {BRANCH_FILTER_OPTIONS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBranchFilter(b)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    branchFilter === b
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {filteredTopConnected.map((node, idx) => {
              const rank = idx + 1;
              const liver = liverMap.get(node.id);
              const pct = Math.max(4, Math.round((node.degree / maxDegreeInView) * 100));
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onNavigate(`/livers/${node.slug}`)}
                  className="group flex w-full min-w-0 items-center gap-2.5 py-2.5 text-left transition hover:bg-slate-50/80 sm:gap-3"
                >
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${rankBadgeClass(
                      rank
                    )}`}
                  >
                    {rank}
                  </span>

                  <LiverAvatar
                    name={displayName(node, lang)}
                    avatarUrl={node.avatarUrl}
                    colorHex={node.colorHex}
                    oshiMark={node.oshiMark}
                    size="sm"
                    graduated={node.status === "graduated"}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                        {displayName(node, lang)}
                      </span>
                      <BranchBadge branch={node.branch} size="xs" />
                      {liver?.status === "graduated" && (
                        <span className="shrink-0 rounded bg-slate-200 px-1 py-0.5 text-[9px] font-bold text-slate-600">
                          {lang === "ja" ? "卒業" : "Grad"}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: node.colorHex }}
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-medium text-slate-500">
                      <span>
                        {lang === "ja" ? `コラボ ${node.collabCount}回` : `${node.collabCount} collabs`}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-sm font-extrabold text-indigo-700 sm:text-base">
                      {node.degree}
                    </div>
                    <div className="text-[9px] font-bold text-slate-400">
                      {lang === "ja" ? "つながり" : "links"}
                    </div>
                  </div>
                </button>
              );
            })}
            {filteredTopConnected.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">
                {lang === "ja"
                  ? "該当支部のランキングデータがありません。"
                  : "No ranking data for this branch."}
              </p>
            )}
          </div>
        </section>

        {/* コラボ回数ランキング TOP 10 */}
        <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Handshake className="h-5 w-5 shrink-0 text-cyan-600" />
              <span className="truncate">
                {lang === "ja" ? "コラボ回数ランキング TOP 10" : "Top Collaborators TOP 10"}
              </span>
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {lang === "ja"
                ? "記録されたコラボ共演回数順"
                : "Sorted by recorded collab count"}
            </p>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {topCollaborators.map((node, idx) => {
              const rank = idx + 1;
              const pct = Math.max(6, Math.round((node.collabCount / maxCollabInView) * 100));
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onNavigate(`/livers/${node.slug}`)}
                  className="group flex w-full min-w-0 items-center gap-2.5 py-2.5 text-left transition hover:bg-slate-50/80 sm:gap-3"
                >
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${rankBadgeClass(
                      rank
                    )}`}
                  >
                    {rank}
                  </span>

                  <LiverAvatar
                    name={displayName(node, lang)}
                    avatarUrl={node.avatarUrl}
                    colorHex={node.colorHex}
                    oshiMark={node.oshiMark}
                    size="sm"
                    graduated={node.status === "graduated"}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-slate-900 group-hover:text-cyan-700">
                        {displayName(node, lang)}
                      </span>
                      <BranchBadge branch={node.branch} size="xs" />
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-cyan-50">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1 text-[10px] font-medium text-slate-500">
                      {lang === "ja"
                        ? `つながり ${node.degree}名`
                        : `${node.degree} links`}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-sm font-extrabold text-cyan-700 sm:text-base">
                      {node.collabCount}
                    </div>
                    <div className="text-[9px] font-bold text-slate-400">
                      {lang === "ja" ? "コラボ" : "collabs"}
                    </div>
                  </div>
                </button>
              );
            })}
            {topCollaborators.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">
                {lang === "ja" ? "コラボデータがまだありません。" : "No collab data yet."}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* 注目コラボ・関係性ペア TOP 15 */}
      <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Handshake className="h-5 w-5 shrink-0 text-pink-500" />
              <span className="truncate">
                {lang === "ja" ? "注目コラボ・関係性ペア TOP 15" : "Top Featured Pairs TOP 15"}
              </span>
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {lang === "ja"
                ? "エッジの重み（コラボ回数・同期/ユニット・音楽・修飾タグを総合評価）順"
                : "Sorted by composite graph edge weight"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("/graph")}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
          >
            {lang === "ja" ? "グラフで探索" : "Open Graph"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {topPairs.map(({ edge, src, tgt, topQualifiers }, idx) => {
            const rank = idx + 1;
            const [normA, normB] = normalizePairSlugs(src.slug, tgt.slug);
            const srcNode = nodeMap.get(src.id);
            const tgtNode = nodeMap.get(tgt.id);

            return (
              <button
                key={edge.id}
                type="button"
                onClick={() => onNavigate(`/pairs/${normA}/${normB}`)}
                className="group flex min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 text-left transition hover:border-indigo-300 hover:bg-white hover:shadow-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${rankBadgeClass(
                      rank
                    )}`}
                  >
                    {rank}
                  </span>

                  <div className="flex shrink-0 items-center -space-x-2">
                    <LiverAvatar
                      name={displayName(src, lang)}
                      avatarUrl={src.avatarUrl}
                      colorHex={src.colorHex}
                      oshiMark={src.oshiMark}
                      size="sm"
                      graduated={srcNode?.status === "graduated" || src.status === "graduated"}
                    />
                    <LiverAvatar
                      name={displayName(tgt, lang)}
                      avatarUrl={tgt.avatarUrl}
                      colorHex={tgt.colorHex}
                      oshiMark={tgt.oshiMark}
                      size="sm"
                      graduated={tgtNode?.status === "graduated" || tgt.status === "graduated"}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-extrabold text-slate-900 group-hover:text-indigo-700 sm:text-sm">
                      {displayName(src, lang)} × {displayName(tgt, lang)}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-semibold text-slate-500">
                      <span>
                        {lang === "ja" ? `コラボ ${edge.collabCount}件` : `${edge.collabCount} collabs`}
                      </span>
                      <span>·</span>
                      <span>weight {edge.weight.toFixed(1)}</span>
                    </div>
                  </div>
                </div>

                {topQualifiers.length > 0 && (
                  <div className="flex min-w-0 flex-wrap gap-1">
                    {topQualifiers.map((q) => (
                      <RelationQualifierBadge key={q.id} qualifier={q} lang={lang} compact />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Distributions Row: Qualifiers & Debut Year */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* 関係性修飾カテゴリ分布 */}
        <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                <Tags className="h-5 w-5 shrink-0 text-indigo-500" />
                <span className="truncate">
                  {lang === "ja" ? "関係性修飾カテゴリ分布" : "Relation Qualifier Distribution"}
                </span>
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {lang === "ja"
                  ? `全13カテゴリ・計 ${totalQualifiers} 件の関係性修飾タグ`
                  : `All 13 categories (${totalQualifiers} total tags)`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("/graph")}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100"
            >
              {lang === "ja" ? "グラフで見る" : "View Graph"}
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-5 space-y-2.5">
            {qualifierDistribution.map(({ kind, meta, count }) => {
              const pct = count > 0 ? Math.max(2, Math.round((count / maxQualifierCount) * 100)) : 0;
              const sharePct =
                totalQualifiers > 0 ? ((count / totalQualifiers) * 100).toFixed(1) : "0.0";
              return (
                <div key={kind} className="min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.accentHex }}
                      />
                      <span className="truncate">
                        {lang === "ja" ? meta.labelJa : meta.labelEn}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] font-bold text-slate-700">
                      {count}
                      <span className="ml-1 font-medium text-slate-400">({sharePct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: meta.accentHex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
            {filteredTopConnected.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">
                {lang === "ja"
                  ? "該当支部のランキングデータがありません。"
                  : "No ranking data for this branch."}
              </p>
            )}
          </div>
        </section>

        {/* デビュー年別ライバー分布 */}
        <section className="flex min-w-0 flex-col rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Calendar className="h-5 w-5 shrink-0 text-emerald-600" />
              <span className="truncate">
                {lang === "ja" ? "デビュー年別ライバー分布" : "Livers by Debut Year"}
              </span>
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {lang === "ja"
                ? "デビュー年（debutDate）別の収録人数"
                : "Registered livers grouped by debut year"}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />
              {lang === "ja" ? "現役" : "Active"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
              {lang === "ja" ? "卒業" : "Graduated"}
            </span>
          </div>

          <div className="mt-5 flex flex-1 items-end justify-between gap-1 pt-4 sm:gap-2.5">
            {debutYearStats.map((entry) => {
              const totalPct = Math.max(6, Math.round((entry.total / maxDebutYearCount) * 100));
              const activeRatio = entry.total > 0 ? (entry.active / entry.total) * 100 : 0;
              const gradRatio = entry.total > 0 ? (entry.graduated / entry.total) * 100 : 0;
              return (
                <div
                  key={entry.year}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                  title={`${entry.year}: ${entry.total}名 (現役 ${entry.active} / 卒業 ${entry.graduated})`}
                >
                  <span className="text-[10px] font-extrabold text-slate-700 sm:text-xs">
                    {entry.total}
                  </span>
                  <div className="flex h-44 w-full max-w-[36px] items-end overflow-hidden rounded-t-lg bg-slate-100">
                    <div
                      className="flex w-full flex-col justify-end overflow-hidden rounded-t-lg transition-all"
                      style={{ height: `${totalPct}%` }}
                    >
                      {entry.graduated > 0 && (
                        <div
                          className="w-full bg-slate-400"
                          style={{ height: `${gradRatio}%` }}
                        />
                      )}
                      {entry.active > 0 && (
                        <div
                          className="w-full bg-indigo-500"
                          style={{ height: `${activeRatio}%` }}
                        />
                      )}
                    </div>
                  </div>
                  <span className="text-[9px] font-bold text-slate-500 sm:text-[11px]">
                    {entry.year}
                  </span>
                </div>
              );
            })}
            {filteredTopConnected.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">
                {lang === "ja"
                  ? "該当支部のランキングデータがありません。"
                  : "No ranking data for this branch."}
              </p>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 text-[11px]">
            {debutYearStats.map((entry) => (
              <div
                key={entry.year}
                className="flex min-w-0 items-center justify-between gap-1 rounded-lg bg-slate-50 px-2.5 py-1.5"
              >
                <span className="font-bold text-slate-700">{entry.year}</span>
                <span className="truncate font-semibold text-slate-500">
                  {entry.total}
                  {lang === "ja" ? "名" : ""}
                  {entry.graduated > 0 ? ` (${lang === "ja" ? "卒" : "g"}${entry.graduated})` : ""}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
