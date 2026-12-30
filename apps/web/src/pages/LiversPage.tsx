import { useMemo, useState } from "react";
import {
  Calendar,
  Heart,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import type {
  Branch,
  GraphNode,
  GraphSnapshot,
  Group,
  LiverStatus,
} from "@nijina/schema";
import { BranchBadge } from "../components/BranchBadge";
import { LiverAvatar } from "../components/LiverAvatar";
import { ShareButtons } from "../components/ShareButtons";

interface LiversPageProps {
  snapshot: GraphSnapshot;
  oshiIds: string[];
  onToggleOshi: (id: string) => void;
  onNavigate: (path: string) => void;
}

type BranchFilter = "ALL" | Branch;
type StatusFilter = "ALL" | LiverStatus;
type SortKey = "degree" | "collabCount" | "debutDate" | "name";

const BRANCH_OPTIONS: readonly BranchFilter[] = ["ALL", "JP", "EN", "ex-ID", "ex-KR"];

export function LiversPage({
  snapshot,
  oshiIds,
  onToggleOshi,
  onNavigate,
}: LiversPageProps) {
  const [query, setQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState<BranchFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [debutYearFilter, setDebutYearFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<SortKey>("degree");
  const [onlyOshi, setOnlyOshi] = useState(false);

  const oshiSet = useMemo(() => new Set(oshiIds), [oshiIds]);

  const { nodeMap, groupMap, debutYears, branchCounts } = useMemo(() => {
    const nMap = new Map<string, GraphNode>(snapshot.nodes.map((n) => [n.id, n]));
    const gMap = new Map<string, Group>(snapshot.groups.map((g) => [g.id, g]));
    const years = new Set<string>();
    const counts: Record<BranchFilter, number> = {
      ALL: snapshot.livers.length,
      JP: 0,
      EN: 0,
      "ex-ID": 0,
      "ex-KR": 0,
    };

    for (const liver of snapshot.livers) {
      counts[liver.branch] = (counts[liver.branch] ?? 0) + 1;
      const year = liver.debutDate.slice(0, 4);
      if (/^\d{4}$/.test(year)) {
        years.add(year);
      }
    }

    return {
      nodeMap: nMap,
      groupMap: gMap,
      debutYears: Array.from(years).sort((a, b) => a.localeCompare(b)),
      branchCounts: counts,
    };
  }, [snapshot]);

  const filteredLivers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const list = snapshot.livers.filter((liver) => {
      if (onlyOshi && !oshiSet.has(liver.id)) return false;
      if (branchFilter !== "ALL" && liver.branch !== branchFilter) return false;
      if (statusFilter !== "ALL" && liver.status !== statusFilter) return false;
      if (debutYearFilter !== "ALL" && !liver.debutDate.startsWith(debutYearFilter)) {
        return false;
      }
      if (normalizedQuery.length > 0) {
        const haystack = [
          liver.nameJa,
          liver.nameEn,
          liver.slug,
          liver.summaryJa,
          liver.summaryEn,
          ...liver.aliases,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const nodeA = nodeMap.get(a.id);
      const nodeB = nodeMap.get(b.id);
      const degA = nodeA?.degree ?? 0;
      const degB = nodeB?.degree ?? 0;
      const colA = nodeA?.collabCount ?? 0;
      const colB = nodeB?.collabCount ?? 0;

      if (sortBy === "degree") {
        if (degB !== degA) return degB - degA;
        if (colB !== colA) return colB - colA;
      } else if (sortBy === "collabCount") {
        if (colB !== colA) return colB - colA;
        if (degB !== degA) return degB - degA;
      } else if (sortBy === "debutDate") {
        const cmp = a.debutDate.localeCompare(b.debutDate);
        if (cmp !== 0) return cmp;
      }

      return a.nameJa.localeCompare(b.nameJa, "ja");
    });

    return list;
  }, [snapshot.livers, nodeMap, query, branchFilter, statusFilter, debutYearFilter, sortBy, onlyOshi, oshiSet]);

  const hasActiveFilter =
    query.trim().length > 0 ||
    branchFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    debutYearFilter !== "ALL" ||
    sortBy !== "degree" ||
    onlyOshi;

  const resetFilters = () => {
    setQuery("");
    setBranchFilter("ALL");
    setStatusFilter("ALL");
    setDebutYearFilter("ALL");
    setSortBy("degree");
    setOnlyOshi(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-[-0.02em] text-zinc-950 sm:text-3xl">
            <Users className="h-6 w-6 shrink-0 text-zinc-700" />
            ライバー一覧
          </h1>
          <span className="tabular-nums inline-flex items-center rounded-full bg-zinc-100 px-3 py-0.5 text-xs font-semibold text-zinc-700">
            {`${filteredLivers.length} / ${snapshot.livers.length}名`}
          </span>
        </div>

        <ShareButtons
          url="https://nijina.link/livers"
          text={`にじナ！ライバー一覧（全${snapshot.livers.length}名収録）`}
        />
      </header>

      {/* Search & Filter Panel */}
      <section className="editorial-card space-y-4 rounded-3xl p-4 sm:p-5">
        {/* Search Input & Reset */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 basis-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="名前・英語名・別名・スラッグ・紹介文で検索..."
              aria-label="ライバーを検索"
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="検索をクリア"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              条件をリセット
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Branch pills */}
          <div className="flex min-w-0 flex-wrap items-center gap-1 rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.04] p-1">
            {BRANCH_OPTIONS.map((branch) => {
              const active = branchFilter === branch;
              const count = branchCounts[branch] ?? 0;
              return (
                <button
                  key={branch}
                  type="button"
                  onClick={() => setBranchFilter(branch)}
                  className={`pressable inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    active
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950"
                  }`}
                >
                  <span>{branch === "ALL" ? "すべて" : branch}</span>
                  <span
                    className={`tabular-nums text-[10px] ${active ? "text-zinc-300" : "text-zinc-400"}`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Status pills */}
          <div className="flex min-w-0 flex-wrap items-center gap-1 rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.04] p-1">
            {(
              [
                ["ALL", "全状態"],
                ["active", "現役"],
                ["graduated", "卒業"],
              ] as const
            ).map(([status, label]) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`pressable rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    active
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Debut year select */}
          <label className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-slate-600">
            <span className="shrink-0">デビュー年</span>
            <select
              value={debutYearFilter}
              onChange={(e) => setDebutYearFilter(e.target.value)}
              className="min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="ALL">すべて</option>
              {debutYears.map((year) => (
                <option key={year} value={year}>
                  {`${year}年`}
                </option>
              ))}
            </select>
          </label>

          {/* Sort select */}
          <label className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-slate-600">
            <span className="shrink-0">並び順</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="degree">つながり数順</option>
              <option value="collabCount">コラボ数順</option>
              <option value="debutDate">デビュー日順</option>
              <option value="name">名前順</option>
            </select>
          </label>

          {oshiIds.length > 0 && (
            <button
              type="button"
              onClick={() => setOnlyOshi((v) => !v)}
              aria-pressed={onlyOshi}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                onlyOshi
                  ? "bg-pink-600 text-white shadow-sm"
                  : "border border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${onlyOshi ? "fill-white" : "fill-pink-500 text-pink-500"}`} />
              {`マイ推しのみ (${oshiIds.length})`}
            </button>
          )}
        </div>
      </section>

      {/* Results Grid */}
      {filteredLivers.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-9 w-9 text-slate-300" />
          <h2 className="mt-3 text-base font-extrabold text-slate-800">
            条件に一致するライバーが見つかりませんでした
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            検索キーワードやフィルタ条件を変更してお試しください。
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              条件をリセット
            </button>
          )}
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredLivers.map((liver, idx) => {
            const node = nodeMap.get(liver.id);
            const degree = node?.degree ?? 0;
            const collabCount = node?.collabCount ?? 0;
            const firstUnitId = liver.unitIds[0];
            const firstUnit = firstUnitId ? groupMap.get(firstUnitId) : undefined;
            const isOshi = oshiSet.has(liver.id);
            const primaryName = liver.nameJa;
            const secondaryName = liver.nameEn;

            return (
              <div
                key={liver.id}
                role="button"
                tabIndex={0}
                onClick={() => onNavigate(`/livers/${liver.slug}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onNavigate(`/livers/${liver.slug}`);
                  }
                }}
                style={{ "--stagger-i": Math.min(idx, 11) } as React.CSSProperties}
                className={`${idx < 12 ? "stagger-item " : ""}editorial-card editorial-card-hover group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl focus:outline-none focus:ring-2 focus:ring-zinc-900/20`}
              >
                {/* Delicate Theme Color Accent Line */}
                <div className="h-1 w-full shrink-0" style={{ backgroundColor: liver.colorHex }} />

                <div className="flex flex-1 flex-col gap-3 p-4">
                  {/* Identity + Oshi Toggle */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <LiverAvatar
                        name={primaryName}
                        avatarUrl={liver.avatarUrl}
                        colorHex={liver.colorHex}
                        oshiMark={liver.oshiMark}
                        size="md"
                        graduated={liver.status === "graduated"}
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-bold text-zinc-900 transition-colors group-hover:text-zinc-950">
                          {primaryName}
                        </h2>
                        <p className="truncate text-[11px] font-medium text-slate-500">
                          {secondaryName}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleOshi(liver.id);
                      }}
                      aria-label={
                        isOshi
                          ? `${primaryName}をマイ推しから外す`
                          : `${primaryName}をマイ推しに追加`
                      }
                      aria-pressed={isOshi}
                      className={`pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                        isOshi
                          ? "border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100"
                          : "border-zinc-200 bg-white text-zinc-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500"
                      }`}
                    >
                      <Heart
                        key={isOshi ? "on" : "off"}
                        className={`h-4 w-4 ${isOshi ? "heart-pop fill-rose-500" : ""}`}
                      />
                    </button>
                  </div>

                  {/* Badges */}
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <BranchBadge branch={liver.branch} size="sm" />
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        liver.status === "graduated"
                          ? "bg-slate-200 text-slate-700"
                          : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                      }`}
                    >
                      {liver.status === "graduated" ? "卒業" : "現役"}
                    </span>
                    {firstUnit && (
                      <span
                        className="inline-flex max-w-full items-center truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: firstUnit.colorHex }}
                        title={firstUnit.nameJa}
                      >
                        <span className="truncate">
                          {firstUnit.nameJa}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Debut Date */}
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{`デビュー: ${liver.debutDate}`}</span>
                  </div>

                  {/* Graph Counters */}
                  <div className="mt-auto grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-3 text-center">
                    <div className="rounded-lg bg-slate-50 px-1 py-1.5">
                      <div className="text-xs font-extrabold text-slate-900">{degree}</div>
                      <div className="text-[10px] font-medium text-slate-500">
                        つながり
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-1 py-1.5">
                      <div className="text-xs font-extrabold text-slate-900">{collabCount}</div>
                      <div className="text-[10px] font-medium text-slate-500">
                        コラボ
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
