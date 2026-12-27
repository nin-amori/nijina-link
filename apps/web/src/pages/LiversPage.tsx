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
import { displayName, type Lang } from "../lib/api";
import { LiverAvatar } from "../components/LiverAvatar";
import { ShareButtons } from "../components/ShareButtons";

interface LiversPageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  oshiIds: string[];
  onToggleOshi: (id: string) => void;
  onNavigate: (path: string) => void;
}

type BranchFilter = "ALL" | Branch;
type StatusFilter = "ALL" | LiverStatus;
type SortKey = "degree" | "collabCount" | "crossBranchCount" | "debutDate" | "name";

const BRANCH_OPTIONS: readonly BranchFilter[] = ["ALL", "JP", "EN", "ex-ID", "ex-KR"];

function branchBadgeClass(branch: Branch): string {
  switch (branch) {
    case "JP":
      return "bg-sky-50 text-sky-700 ring-sky-200";
    case "EN":
      return "bg-indigo-50 text-indigo-700 ring-indigo-200";
    case "ex-ID":
      return "bg-amber-50 text-amber-800 ring-amber-200";
    case "ex-KR":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
}

export function LiversPage({
  snapshot,
  lang,
  oshiIds,
  onToggleOshi,
  onNavigate,
}: LiversPageProps) {
  const [query, setQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState<BranchFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [debutYearFilter, setDebutYearFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<SortKey>("degree");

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
      const crossA = nodeA?.crossBranchCount ?? 0;
      const crossB = nodeB?.crossBranchCount ?? 0;

      if (sortBy === "degree") {
        if (degB !== degA) return degB - degA;
        if (colB !== colA) return colB - colA;
      } else if (sortBy === "collabCount") {
        if (colB !== colA) return colB - colA;
        if (degB !== degA) return degB - degA;
      } else if (sortBy === "crossBranchCount") {
        if (crossB !== crossA) return crossB - crossA;
        if (degB !== degA) return degB - degA;
      } else if (sortBy === "debutDate") {
        const cmp = a.debutDate.localeCompare(b.debutDate);
        if (cmp !== 0) return cmp;
      }

      return lang === "ja"
        ? a.nameJa.localeCompare(b.nameJa, "ja")
        : a.nameEn.localeCompare(b.nameEn, "en");
    });

    return list;
  }, [snapshot.livers, nodeMap, query, branchFilter, statusFilter, debutYearFilter, sortBy, lang]);

  const hasActiveFilter =
    query.trim().length > 0 ||
    branchFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    debutYearFilter !== "ALL" ||
    sortBy !== "degree";

  const resetFilters = () => {
    setQuery("");
    setBranchFilter("ALL");
    setStatusFilter("ALL");
    setDebutYearFilter("ALL");
    setSortBy("degree");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              <Users className="h-6 w-6 shrink-0 text-indigo-600" />
              {lang === "ja" ? "ライバー一覧" : "All Livers"}
            </h1>
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-0.5 text-xs font-extrabold text-indigo-700 ring-1 ring-indigo-200">
              {lang === "ja"
                ? `${filteredLivers.length} / ${snapshot.livers.length}名`
                : `${filteredLivers.length} / ${snapshot.livers.length}`}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
            {lang === "ja"
              ? "収録ライバー（JP・EN・ex-ID・ex-KR・卒業記録）をキーワード・所属・活動状況・デビュー年・つながり数で横断検索できます。"
              : "Browse and filter recorded livers across JP, EN, ex-ID, ex-KR, and graduated records by keyword, branch, status, debut year, and graph metrics."}
          </p>
        </div>

        <ShareButtons
          url="https://nijina.link/livers"
          text={
            lang === "ja"
              ? `にじナ！ライバー一覧（全${snapshot.livers.length}名収録）`
              : `nijina.link — All Livers Directory (${snapshot.livers.length} livers)`
          }
          lang={lang}
        />
      </header>

      {/* Search & Filter Panel */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        {/* Search Input & Reset */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 basis-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === "ja"
                  ? "名前・英語名・別名・スラッグ・紹介文で検索..."
                  : "Search by name, alias, slug, or bio..."
              }
              aria-label={lang === "ja" ? "ライバーを検索" : "Search livers"}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={lang === "ja" ? "検索をクリア" : "Clear search"}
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
              {lang === "ja" ? "条件をリセット" : "Reset filters"}
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Branch pills */}
          <div className="flex min-w-0 flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {BRANCH_OPTIONS.map((branch) => {
              const active = branchFilter === branch;
              const count = branchCounts[branch] ?? 0;
              return (
                <button
                  key={branch}
                  type="button"
                  onClick={() => setBranchFilter(branch)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  <span>{branch === "ALL" ? (lang === "ja" ? "すべて" : "ALL") : branch}</span>
                  <span
                    className={`text-[10px] ${active ? "text-indigo-100" : "text-slate-400"}`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Status pills */}
          <div className="flex min-w-0 flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                ["ALL", lang === "ja" ? "全状態" : "All"],
                ["active", lang === "ja" ? "現役" : "Active"],
                ["graduated", lang === "ja" ? "卒業" : "Graduated"],
              ] as const
            ).map(([status, label]) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? "bg-slate-800 text-white shadow-sm"
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Debut year select */}
          <label className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-slate-600">
            <span className="shrink-0">{lang === "ja" ? "デビュー年" : "Debut"}</span>
            <select
              value={debutYearFilter}
              onChange={(e) => setDebutYearFilter(e.target.value)}
              className="min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="ALL">{lang === "ja" ? "すべて" : "ALL"}</option>
              {debutYears.map((year) => (
                <option key={year} value={year}>
                  {lang === "ja" ? `${year}年` : year}
                </option>
              ))}
            </select>
          </label>

          {/* Sort select */}
          <label className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-slate-600">
            <span className="shrink-0">{lang === "ja" ? "並び順" : "Sort"}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="degree">{lang === "ja" ? "つながり数順" : "Most Connected"}</option>
              <option value="collabCount">{lang === "ja" ? "コラボ数順" : "Most Collabs"}</option>
              <option value="crossBranchCount">
                {lang === "ja" ? "越境数順" : "Most Cross-Branch"}
              </option>
              <option value="debutDate">{lang === "ja" ? "デビュー日順" : "Debut Date"}</option>
              <option value="name">{lang === "ja" ? "名前順" : "Name"}</option>
            </select>
          </label>
        </div>
      </section>

      {/* Results Grid */}
      {filteredLivers.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-9 w-9 text-slate-300" />
          <h2 className="mt-3 text-base font-extrabold text-slate-800">
            {lang === "ja"
              ? "条件に一致するライバーが見つかりませんでした"
              : "No livers match your filters"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "ja"
              ? "検索キーワードやフィルタ条件を変更してお試しください。"
              : "Try adjusting your search query or filter criteria."}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {lang === "ja" ? "条件をリセット" : "Reset filters"}
            </button>
          )}
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredLivers.map((liver) => {
            const node = nodeMap.get(liver.id);
            const degree = node?.degree ?? 0;
            const collabCount = node?.collabCount ?? 0;
            const crossBranchCount = node?.crossBranchCount ?? 0;
            const firstUnitId = liver.unitIds[0];
            const firstUnit = firstUnitId ? groupMap.get(firstUnitId) : undefined;
            const isOshi = oshiSet.has(liver.id);
            const primaryName = displayName(liver, lang);
            const secondaryName = lang === "ja" ? liver.nameEn : liver.nameJa;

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
                className="group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                {/* Color Accent Bar */}
                <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: liver.colorHex }} />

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
                        <h2 className="truncate text-sm font-extrabold text-slate-900 group-hover:text-indigo-700">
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
                          ? lang === "ja"
                            ? `${primaryName}をマイ推しから外す`
                            : `Remove ${primaryName} from oshi`
                          : lang === "ja"
                            ? `${primaryName}をマイ推しに追加`
                            : `Add ${primaryName} to oshi`
                      }
                      aria-pressed={isOshi}
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                        isOshi
                          ? "border-pink-200 bg-pink-50 text-pink-500 hover:bg-pink-100"
                          : "border-slate-200 bg-white text-slate-400 hover:border-pink-200 hover:bg-pink-50 hover:text-pink-500"
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isOshi ? "fill-pink-500" : ""}`} />
                    </button>
                  </div>

                  {/* Badges */}
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${branchBadgeClass(liver.branch)}`}
                    >
                      {liver.branch}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        liver.status === "graduated"
                          ? "bg-slate-200 text-slate-700"
                          : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                      }`}
                    >
                      {liver.status === "graduated"
                        ? lang === "ja"
                          ? "卒業"
                          : "Graduated"
                        : lang === "ja"
                          ? "現役"
                          : "Active"}
                    </span>
                    {firstUnit && (
                      <span
                        className="inline-flex max-w-full items-center truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: firstUnit.colorHex }}
                        title={lang === "ja" ? firstUnit.nameJa : firstUnit.nameEn}
                      >
                        <span className="truncate">
                          {lang === "ja" ? firstUnit.nameJa : firstUnit.nameEn}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Debut Date */}
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>
                      {lang === "ja"
                        ? `デビュー: ${liver.debutDate}`
                        : `Debut: ${liver.debutDate}`}
                    </span>
                  </div>

                  {/* Graph Counters */}
                  <div className="mt-auto grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-3 text-center">
                    <div className="rounded-lg bg-slate-50 px-1 py-1.5">
                      <div className="text-xs font-extrabold text-slate-900">{degree}</div>
                      <div className="text-[10px] font-medium text-slate-500">
                        {lang === "ja" ? "つながり" : "Links"}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-1 py-1.5">
                      <div className="text-xs font-extrabold text-slate-900">{collabCount}</div>
                      <div className="text-[10px] font-medium text-slate-500">
                        {lang === "ja" ? "コラボ" : "Collabs"}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-1 py-1.5">
                      <div className="text-xs font-extrabold text-indigo-700">
                        {crossBranchCount}
                      </div>
                      <div className="text-[10px] font-medium text-slate-500">
                        {lang === "ja" ? "越境" : "Cross"}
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
