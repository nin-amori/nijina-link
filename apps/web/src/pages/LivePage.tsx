import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Clock, Film, Gamepad2, Heart, Radio, RefreshCw, Search, X } from "lucide-react";
import type { GraphSnapshot, Liver, LiveStreamItem, LiveStreamsResponse } from "@nijina/schema";
import {
  collectLiveGameTags,
  countLiveAndUpcomingByBranch,
  getOshiCircle,
  matchesLiveBranchFilter,
  type LiveBranchFilterKey,
} from "@nijina/graph-engine";
import {
  formatDateTimeJst,
  navigateToScheduleGame,
  navigateToScheduleTab,
} from "../lib/api";
import { LiveStreamCard } from "../components/LiveStreamCard";

interface LivePageProps {
  snapshot: GraphSnapshot;
  oshiIds: string[];
  liveData: LiveStreamsResponse | null;
  liveLoading: boolean;
  onRefreshLive: () => void;
  onOpenOshi: () => void;
  onNavigate: (path: string) => void;
}

type BranchFilter = LiveBranchFilterKey;
type SortMode = "newest" | "longest";

const INITIAL_UPCOMING_LIMIT = 12;

export function LivePage({
  snapshot,
  oshiIds,
  liveData,
  liveLoading,
  onRefreshLive,
  onOpenOshi,
  onNavigate,
}: LivePageProps) {
  const [branchFilter, setBranchFilter] = useState<BranchFilter>("ALL");
  const [selectedGameTag, setSelectedGameTag] = useState<string>("ALL");
  const [onlyCircle, setOnlyCircle] = useState(false);
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const liverMap = useMemo(
    () => new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l])),
    [snapshot.livers]
  );
  const oshiSet = useMemo(() => new Set(oshiIds), [oshiIds]);
  const circle = useMemo(
    () => getOshiCircle(snapshot.edges, oshiIds),
    [snapshot.edges, oshiIds]
  );

  const rawLive = liveData?.live ?? [];
  const rawUpcoming = liveData?.upcoming ?? [];

  const circleScopedLive = useMemo(
    () =>
      onlyCircle && oshiIds.length > 0
        ? rawLive.filter((item) => Boolean(item.liverId && circle.has(item.liverId)))
        : rawLive,
    [rawLive, onlyCircle, oshiIds.length, circle]
  );

  const circleScopedUpcoming = useMemo(
    () =>
      onlyCircle && oshiIds.length > 0
        ? rawUpcoming.filter((item) => Boolean(item.liverId && circle.has(item.liverId)))
        : rawUpcoming,
    [rawUpcoming, onlyCircle, oshiIds.length, circle]
  );

  const liveGameTags = useMemo(() => {
    const scoped = [...circleScopedLive, ...circleScopedUpcoming].filter((item) =>
      matchesLiveBranchFilter(item, branchFilter)
    );
    return collectLiveGameTags(scoped, 8);
  }, [circleScopedLive, circleScopedUpcoming, branchFilter]);

  useEffect(() => {
    if (
      selectedGameTag !== "ALL" &&
      !liveGameTags.some(([tag]) => tag === selectedGameTag)
    ) {
      setSelectedGameTag("ALL");
    }
  }, [liveGameTags, selectedGameTag]);

  const branchCounts = useMemo(
    () => countLiveAndUpcomingByBranch(circleScopedLive, circleScopedUpcoming),
    [circleScopedLive, circleScopedUpcoming]
  );

  const matchesFilter = (item: LiveStreamItem): boolean => {
    if (!matchesLiveBranchFilter(item, branchFilter)) {
      return false;
    }
    if (selectedGameTag !== "ALL" && item.gameTag?.trim() !== selectedGameTag) {
      return false;
    }
    const q = query.trim().toLowerCase();
    if (q) {
      const liver = item.liverId ? liverMap.get(item.liverId) : undefined;
      const hitTitle = item.title.toLowerCase().includes(q);
      const hitChannel = item.channelName.toLowerCase().includes(q);
      const hitGame = (item.gameTag ?? "").toLowerCase().includes(q);
      const hitLiver = liver
        ? liver.nameJa.toLowerCase().includes(q) ||
          liver.nameEn.toLowerCase().includes(q) ||
          liver.aliases.some((a) => a.toLowerCase().includes(q))
        : false;
      if (!hitTitle && !hitChannel && !hitGame && !hitLiver) return false;
    }
    return true;
  };

  const filteredLive = useMemo(() => {
    const list = circleScopedLive.filter(matchesFilter);
    return [...list].sort((a, b) => {
      const aOshi = a.liverId && oshiSet.has(a.liverId) ? 1 : 0;
      const bOshi = b.liverId && oshiSet.has(b.liverId) ? 1 : 0;
      if (aOshi !== bOshi) return bOshi - aOshi;
      const ta = Date.parse(a.startAt) || 0;
      const tb = Date.parse(b.startAt) || 0;
      return sortMode === "longest" ? ta - tb : tb - ta;
    });
  }, [circleScopedLive, branchFilter, selectedGameTag, query, sortMode, oshiSet, liverMap]);

  const allFilteredUpcoming = useMemo(
    () => circleScopedUpcoming.filter(matchesFilter),
    [circleScopedUpcoming, branchFilter, selectedGameTag, query, liverMap]
  );

  const filteredUpcoming = useMemo(
    () =>
      showAllUpcoming
        ? allFilteredUpcoming
        : allFilteredUpcoming.slice(0, INITIAL_UPCOMING_LIMIT),
    [allFilteredUpcoming, showAllUpcoming]
  );

  const hasActiveFilter =
    branchFilter !== "ALL" ||
    selectedGameTag !== "ALL" ||
    (onlyCircle && oshiIds.length > 0) ||
    query.trim().length > 0;

  const resetFilters = () => {
    setBranchFilter("ALL");
    setSelectedGameTag("ALL");
    setOnlyCircle(false);
    setQuery("");
  };

  const branchOptions: Array<{ key: BranchFilter; label: string }> = [
    { key: "ALL", label: "すべて" },
    { key: "JP", label: "JP" },
    { key: "EN", label: "EN" },
    { key: "ex-ID", label: "ex-ID" },
    { key: "ex-KR", label: "ex-KR" },
    { key: "OFFICIAL", label: "公式ch" },
  ];

  const handleSelectGameTag = (tag: string) => {
    navigateToScheduleGame(tag, onNavigate);
  };

  return (
    <div className="space-y-6 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-[-0.02em] text-zinc-950">
              <Radio
                className={`h-6 w-6 shrink-0 ${
                  rawLive.length > 0 ? "animate-pulse text-rose-500" : "text-zinc-400"
                }`}
              />
              現在配信中のライブ一覧
            </h1>
            <span
              className={`tabular-nums inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                rawLive.length > 0
                  ? "bg-rose-600 text-white shadow-sm"
                  : "bg-zinc-200 text-zinc-700"
              }`}
            >
              {rawLive.length > 0 && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />}
              {`${rawLive.length} 枠`}
            </span>
          </div>
          <p className="text-xs text-zinc-500">
            {liveData
              ? `最終取得: ${formatDateTimeJst(liveData.fetchedAt)}（約60秒キャッシュ・表示中90秒ごとに自動更新${liveData.stale ? " / 前回取得データを表示中" : ""}）`
              : "公式ライブスケジュールから配信中枠を取得中..."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefreshLive}
            disabled={liveLoading}
            className="pressable inline-flex items-center gap-1.5 rounded-full border border-zinc-900/10 bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-700 shadow-sm hover:border-zinc-900/25 hover:bg-zinc-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${liveLoading ? "animate-spin" : ""}`} />
            最新に更新
          </button>
          <button
            type="button"
            onClick={() => navigateToScheduleTab("archives", onNavigate)}
            className="pressable inline-flex items-center gap-1.5 rounded-full border border-zinc-900/10 bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
          >
            <Film className="h-3.5 w-3.5 text-zinc-500" />
            アーカイブ検索
          </button>
        </div>
      </div>

      {/* Filters */}
      <section className="editorial-card space-y-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {branchOptions.map((opt) => {
            const counts = branchCounts[opt.key];
            const active = branchFilter === opt.key;
            if (opt.key !== "ALL" && counts.total === 0 && !active) return null;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setBranchFilter(opt.key)}
                aria-pressed={active}
                title={`配信中 ${counts.live}件・予定 ${counts.upcoming}件`}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                    active ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-600"
                  }`}
                >
                  {counts.total}
                </span>
              </button>
            );
          })}

          {oshiIds.length > 0 ? (
            <button
              type="button"
              onClick={() => setOnlyCircle((v) => !v)}
              aria-pressed={onlyCircle}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                onlyCircle
                  ? "bg-rose-600 text-white shadow-sm"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:border-rose-300 hover:text-rose-700"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${onlyCircle ? "fill-white" : "text-rose-500"}`} />
              {`推し圏内のみ (${circle.size}名)`}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenOshi}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/70 px-3.5 py-1.5 text-xs font-bold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100/70"
            >
              <Heart className="h-3.5 w-3.5 text-rose-500" />
              マイ推し登録で絞り込み
            </button>
          )}
        </div>

        {liveGameTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 pr-1 text-[11px] font-bold text-zinc-500">
              <Gamepad2 className="h-3.5 w-3.5 text-zinc-400" />
              ゲーム:
            </span>
            <button
              type="button"
              onClick={() => setSelectedGameTag("ALL")}
              aria-pressed={selectedGameTag === "ALL"}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                selectedGameTag === "ALL"
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400"
              }`}
            >
              すべて
            </button>
            {liveGameTags.map(([tag, count]) => {
              const active = selectedGameTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedGameTag(active ? "ALL" : tag)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-zinc-900 text-white shadow-sm"
                      : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                  }`}
                >
                  <span className="max-w-[11rem] truncate">{tag}</span>
                  <span
                    className={`tabular-nums rounded-full px-1.5 py-0.5 text-[9px] leading-none ${
                      active ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-0 flex-1 basis-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="タイトル・ライバー名・ゲーム名・ch名で絞り込み..."
              aria-label="配信中のライブを検索"
              className="w-full min-w-0 rounded-xl border border-zinc-200 bg-zinc-50/70 py-2 pl-9 pr-9 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="検索語をクリア"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            aria-label="並び替え"
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 focus:border-zinc-900/30 focus:outline-none"
          >
            <option value="newest">開始が新しい順</option>
            <option value="longest">配信時間が長い順</option>
          </select>
        </div>
      </section>

      {/* Live Streams Grid */}
      <section className="space-y-4">
        {!liveData && liveLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-2xl border border-zinc-200/70 bg-white"
              />
            ))}
          </div>
        ) : liveData?.source === "unavailable" && rawLive.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-amber-300 bg-amber-50/60 px-5 py-12 text-center">
            <Radio className="mx-auto h-8 w-8 text-amber-500" />
            <p className="mt-3 text-sm font-bold text-amber-900">
              配信中データの取得に一時的に失敗しました
            </p>
            <p className="mt-1 text-xs text-amber-800/80">
              時間をおいて「最新に更新」をお試しください。
            </p>
            <button
              type="button"
              onClick={onRefreshLive}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              再取得する
            </button>
          </div>
        ) : filteredLive.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredLive.map((item) => {
              const liver = item.liverId ? liverMap.get(item.liverId) : undefined;
              const isOshi = Boolean(item.liverId && oshiSet.has(item.liverId));
              const inOshiCircle = Boolean(item.liverId && circle.has(item.liverId));
              return (
                <LiveStreamCard
                  key={item.id}
                  item={item}
                  liver={liver}
                  isOshi={isOshi}
                  inOshiCircle={inOshiCircle}
                  nowMs={nowMs}
                  onSelectLiver={(slug) => onNavigate(`/livers/${slug}`)}
                  onSelectGameTag={handleSelectGameTag}
                />
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-zinc-300 bg-white px-5 py-12 text-center">
            <Radio className="mx-auto h-8 w-8 text-zinc-300" />
            <p className="mt-3 text-sm font-bold text-zinc-700">
              {rawLive.length === 0
                ? allFilteredUpcoming.length > 0
                  ? `現在配信中のライブはありません（下に配信予定 ${allFilteredUpcoming.length} 件があります）`
                  : "現在配信中のライブはありません"
                : allFilteredUpcoming.length > 0
                  ? `絞り込み条件に一致する配信中のライブはありません（下に配信予定 ${allFilteredUpcoming.length} 件があります）`
                  : "絞り込み条件に一致する配信中のライブが見つかりません"}
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-4 py-1.5 text-xs font-bold text-zinc-700 hover:bg-zinc-100"
              >
                条件をリセット
              </button>
            )}
          </div>
        )}
      </section>

      {/* Upcoming Live Streams */}
      {allFilteredUpcoming.length > 0 && (
        <section className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-zinc-950">
              <Clock className="h-5 w-5 text-sky-600" />
              これからの配信予定
              <span className="tabular-nums rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-600">
                {allFilteredUpcoming.length}
              </span>
            </h2>
            {allFilteredUpcoming.length > INITIAL_UPCOMING_LIMIT && (
              <button
                type="button"
                onClick={() => setShowAllUpcoming((v) => !v)}
                className="pressable inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50"
              >
                {showAllUpcoming ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    上位{INITIAL_UPCOMING_LIMIT}件に戻す
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    {`すべて表示 (残り${allFilteredUpcoming.length - INITIAL_UPCOMING_LIMIT}件)`}
                  </>
                )}
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredUpcoming.map((item) => {
              const liver = item.liverId ? liverMap.get(item.liverId) : undefined;
              const isOshi = Boolean(item.liverId && oshiSet.has(item.liverId));
              const inOshiCircle = Boolean(item.liverId && circle.has(item.liverId));
              return (
                <LiveStreamCard
                  key={item.id}
                  item={item}
                  liver={liver}
                  isOshi={isOshi}
                  inOshiCircle={inOshiCircle}
                  nowMs={nowMs}
                  onSelectLiver={(slug) => onNavigate(`/livers/${slug}`)}
                  onSelectGameTag={handleSelectGameTag}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Source & Policy Footnote */}
      <p className="rounded-2xl border border-zinc-200/80 bg-white/70 px-4 py-3 text-[11px] leading-relaxed text-zinc-500">
        出典: にじさんじ公式公開ライブスケジュール（nijisanji.jp/streams）から準リアルタイム取得。メンバーシップ限定・FC限定配信は自動除外されます。配信状況・開始時刻の反映には最大1〜2分程度のタイムラグがある場合があります。
      </p>
    </div>
  );
}
