import { useEffect, useMemo, useState } from "react";
import { Calendar, ChevronDown, Heart, Radio, RotateCcw, Search, X } from "lucide-react";
import type { GraphSnapshot, Liver, StreamType } from "@nijina/schema";
import { getOshiCircle } from "@nijina/graph-engine";
import { displayName, SCHEDULE_GAME_PRESET_KEY, type Lang } from "../lib/api";
import { StreamCard } from "../components/StreamCard";

interface SchedulePageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  oshiIds: string[];
  onNavigate: (path: string) => void;
}

const ARCHIVE_PAGE_SIZE = 24;

type StreamTypeFilter = "ALL" | StreamType;

const STREAM_TYPE_OPTIONS: { value: StreamTypeFilter; labelJa: string; labelEn: string }[] = [
  { value: "ALL", labelJa: "すべての種別", labelEn: "All types" },
  { value: "collab", labelJa: "コラボ", labelEn: "Collab" },
  { value: "music", labelJa: "歌・音楽", labelEn: "Music" },
  { value: "event", labelJa: "イベント・大会", labelEn: "Event" },
  { value: "anniversary", labelJa: "記念配信", labelEn: "Anniversary" },
  { value: "live", labelJa: "通常配信", labelEn: "Live / Solo" },
];

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export function SchedulePage({ snapshot, lang, oshiIds, onNavigate }: SchedulePageProps) {
  const [onlyCircle, setOnlyCircle] = useState(false);

  // Archive search & filter state
  const [query, setQuery] = useState("");
  const [streamType, setStreamType] = useState<StreamTypeFilter>("ALL");
  const [gameTag, setGameTag] = useState("ALL");
  const [year, setYear] = useState("ALL");
  const [visibleArchiveCount, setVisibleArchiveCount] = useState(ARCHIVE_PAGE_SIZE);

  // Birthday month filter state (0 = all months)
  const [birthdayMonth, setBirthdayMonth] = useState<number>(0);

  const liverMap = useMemo(
    () => new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l])),
    [snapshot.livers]
  );

  const circle = useMemo(
    () => getOshiCircle(snapshot.edges, oshiIds),
    [snapshot.edges, oshiIds]
  );

  const allUpcoming = useMemo(
    () =>
      snapshot.streams
        .filter((s) => s.status === "live" || s.status === "upcoming")
        .sort((a, b) =>
          (a.scheduledAt ?? a.publishedAt).localeCompare(b.scheduledAt ?? b.publishedAt)
        ),
    [snapshot.streams]
  );

  const allUpcomingCount = allUpcoming.length;

  const upcoming = useMemo(
    () =>
      onlyCircle
        ? allUpcoming.filter((s) => s.participantIds.some((id) => circle.has(id)))
        : allUpcoming,
    [allUpcoming, onlyCircle, circle]
  );

  const archiveStreams = useMemo(
    () =>
      snapshot.streams
        .filter((s) => s.status === "archive")
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    [snapshot.streams]
  );

  // Distinct game tags across snapshot.streams sorted by frequency descending
  const gameTagOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of snapshot.streams) {
      const tag = s.gameTag?.trim();
      if (!tag) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [snapshot.streams]);

  useEffect(() => {
    let preset: string | null = null;
    try {
      preset = sessionStorage.getItem(SCHEDULE_GAME_PRESET_KEY);
      if (preset !== null) {
        sessionStorage.removeItem(SCHEDULE_GAME_PRESET_KEY);
      }
    } catch {
      return;
    }
    if (!preset) return;
    if (gameTagOptions.some(([tag]) => tag === preset)) {
      setGameTag(preset);
      setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
    }
  }, []);

  // Distinct years from archive publishedAt sorted descending
  const yearOptions = useMemo(() => {
    const years = new Set<string>();
    for (const s of archiveStreams) {
      const y = s.publishedAt.slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    }
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [archiveStreams]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredArchives = useMemo(() => {
    return archiveStreams.filter((s) => {
      if (onlyCircle && !s.participantIds.some((id) => circle.has(id))) {
        return false;
      }
      if (streamType !== "ALL" && s.streamType !== streamType) {
        return false;
      }
      if (gameTag !== "ALL" && s.gameTag !== gameTag) {
        return false;
      }
      if (year !== "ALL" && s.publishedAt.slice(0, 4) !== year) {
        return false;
      }
      if (normalizedQuery) {
        const titleHit = s.title.toLowerCase().includes(normalizedQuery);
        const gameHit = (s.gameTag ?? "").toLowerCase().includes(normalizedQuery);
        if (titleHit || gameHit) return true;
        const participantHit = s.participantIds.some((id) => {
          const liver = liverMap.get(id);
          if (!liver) return false;
          if (liver.nameJa.toLowerCase().includes(normalizedQuery)) return true;
          if (liver.nameEn.toLowerCase().includes(normalizedQuery)) return true;
          return liver.aliases.some((alias) => alias.toLowerCase().includes(normalizedQuery));
        });
        if (!participantHit) return false;
      }
      return true;
    });
  }, [
    archiveStreams,
    onlyCircle,
    circle,
    streamType,
    gameTag,
    year,
    normalizedQuery,
    liverMap,
  ]);

  const visibleArchives = useMemo(
    () => filteredArchives.slice(0, visibleArchiveCount),
    [filteredArchives, visibleArchiveCount]
  );

  const hasActiveFilter =
    normalizedQuery !== "" ||
    streamType !== "ALL" ||
    gameTag !== "ALL" ||
    year !== "ALL" ||
    onlyCircle;

  const remainingArchives = Math.max(0, filteredArchives.length - visibleArchives.length);

  const handleToggleOnlyCircle = () => {
    setOnlyCircle((v) => !v);
    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
  };

  const handleStreamTypeChange = (value: StreamTypeFilter) => {
    setStreamType(value);
    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
  };

  const handleGameTagChange = (value: string) => {
    setGameTag(value);
    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
  };

  const handleSelectCardGameTag = (tag: string) => {
    handleGameTagChange(gameTag === tag ? "ALL" : tag);
    document.getElementById("archive-search")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleYearChange = (value: string) => {
    setYear(value);
    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
  };

  const handleResetFilters = () => {
    setQuery("");
    setStreamType("ALL");
    setGameTag("ALL");
    setYear("ALL");
    setOnlyCircle(false);
    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
  };

  const sortedBirthdays = useMemo(
    () =>
      [...snapshot.livers]
        .filter((l) => l.status === "active")
        .sort((a, b) => a.birthday.localeCompare(b.birthday)),
    [snapshot.livers]
  );

  const birthdayMonthCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const liver of sortedBirthdays) {
      const m = Number.parseInt(liver.birthday.slice(0, 2), 10);
      if (m >= 1 && m <= 12) {
        counts.set(m, (counts.get(m) ?? 0) + 1);
      }
    }
    return counts;
  }, [sortedBirthdays]);

  const filteredBirthdays = useMemo(() => {
    if (birthdayMonth === 0) return sortedBirthdays;
    const prefix = `${String(birthdayMonth).padStart(2, "0")}-`;
    return sortedBirthdays.filter((l) => l.birthday.startsWith(prefix));
  }, [sortedBirthdays, birthdayMonth]);

  return (
    <div className="space-y-8 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold text-slate-900">
            {lang === "ja"
              ? "予定＆公開配信アーカイブ検索"
              : "Schedule & Archive Search"}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            {lang === "ja"
              ? "卒業ライバーは予定欄には表示せず、関係性グラフとアーカイブ年表に記録しています。"
              : "Graduated livers are omitted from upcoming schedules and preserved in the relationship graph and archive timeline."}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleOnlyCircle}
          aria-pressed={onlyCircle}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            onlyCircle
              ? "bg-pink-600 text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:border-pink-300 hover:text-pink-700"
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${onlyCircle ? "fill-white" : "text-pink-500"}`} />
          {lang === "ja" ? "推し圏内のみ" : "Oshi circle only"}
        </button>
      </div>

      {/* LIVE & Upcoming section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Radio className="h-5 w-5 text-rose-500" />
            {lang === "ja" ? "配信中・これからの予定" : "LIVE & Upcoming"}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
              {upcoming.length}
            </span>
          </h2>
        </div>

        {upcoming.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((stream) => (
              <StreamCard
                key={stream.id}
                stream={stream}
                liverMap={liverMap}
                lang={lang}
                inOshiCircle={stream.participantIds.some((id) => circle.has(id))}
                onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                onSelectGameTag={handleSelectCardGameTag}
              />
            ))}
          </div>
        ) : allUpcomingCount === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
            <p className="text-sm font-bold text-slate-700">
              {lang === "ja"
                ? "現在放送中・予定として登録されている枠はありません。下の公開アーカイブ検索から最新の配信・動画を探せます。"
                : "No live or upcoming streams are currently registered. Browse the public archive search below for the latest streams and videos."}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
            <p className="text-sm font-bold text-slate-700">
              {onlyCircle
                ? lang === "ja"
                  ? "推し圏内に一致する配信予定が見つかりませんでした"
                  : "No live or upcoming streams match your oshi circle"
                : lang === "ja"
                  ? "現在表示できる配信中・配信予定はありません"
                  : "No live or upcoming streams right now"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {onlyCircle
                ? lang === "ja"
                  ? "「推し圏内のみ」を解除するか、下の公開配信アーカイブを検索してみてください。"
                  : "Turn off 'Oshi circle only' or browse public archives below."
                : lang === "ja"
                  ? "下の公開配信・コラボアーカイブ検索から過去の配信を探せます。"
                  : "Explore past streams in the public archive search below."}
            </p>
            {onlyCircle && (
              <button
                type="button"
                onClick={handleToggleOnlyCircle}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1.5 text-xs font-bold text-pink-700 transition hover:bg-pink-100"
              >
                <Heart className="h-3.5 w-3.5" />
                {lang === "ja" ? "推し圏内フィルタを解除" : "Show all schedules"}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Public Archive Search section */}
      <section id="archive-search" className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Search className="h-5 w-5 shrink-0 text-indigo-500" />
              {lang === "ja"
                ? "公開配信・コラボアーカイブ検索"
                : "Public Stream & Collab Archive Search"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {lang === "ja"
                ? `公開アーカイブ全 ${archiveStreams.length} 件を新しい順に検索・絞り込みできます。`
                : `Search and filter all ${archiveStreams.length} public archives, newest first.`}
            </p>
          </div>

          <span className="shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            {lang === "ja"
              ? `検索結果: ${filteredArchives.length} 件`
              : `Results: ${filteredArchives.length}`}
          </span>
        </div>

        {/* Search & filter controls */}
        <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 sm:p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder={
                lang === "ja"
                  ? "タイトル・ゲーム名・参加ライバー名（別名含む）で検索..."
                  : "Search by title, game tag, or liver name/alias..."
              }
              aria-label={lang === "ja" ? "アーカイブを検索" : "Search archives"}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {query && (
              <button
                type="button"
                onClick={() => handleQueryChange("")}
                aria-label={lang === "ja" ? "検索語をクリア" : "Clear search"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-600">
                {lang === "ja" ? "種別" : "Type"}
              </span>
              <select
                value={streamType}
                onChange={(e) => handleStreamTypeChange(e.target.value as StreamTypeFilter)}
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                {STREAM_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {lang === "ja" ? opt.labelJa : opt.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-600">
                {lang === "ja" ? "ゲームタグ" : "Game tag"}
              </span>
              <select
                value={gameTag}
                onChange={(e) => handleGameTagChange(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="ALL">
                  {lang === "ja" ? "すべてのゲーム" : "All games"}
                </option>
                {gameTagOptions.map(([tag, count]) => (
                  <option key={tag} value={tag}>
                    {tag} ({count})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1 sm:col-span-2 lg:col-span-1">
              <span className="text-[11px] font-bold text-slate-600">
                {lang === "ja" ? "年別（公開年）" : "Year"}
              </span>
              <select
                value={year}
                onChange={(e) => handleYearChange(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="ALL">
                  {lang === "ja" ? "すべての年代" : "All years"}
                </option>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {lang === "ja" ? `${y}年` : y}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {gameTagOptions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-[11px] font-bold text-slate-500">
                {lang === "ja" ? "人気ゲーム:" : "Popular:"}
              </span>
              {gameTagOptions.slice(0, 8).map(([tag, count]) => {
                const active = gameTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleGameTagChange(active ? "ALL" : tag)}
                    aria-pressed={active}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      active
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                    }`}
                  >
                    {tag} ({count})
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              {onlyCircle && (
                <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-1 text-[11px] font-bold text-pink-700 ring-1 ring-pink-200">
                  <Heart className="h-3 w-3 fill-pink-500 text-pink-500" />
                  {lang === "ja" ? "推し圏内フィルタ適用中" : "Oshi circle active"}
                </span>
              )}
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === "ja" ? "条件をリセット" : "Reset filters"}
              </button>
            )}
          </div>
        </div>

        {/* Archive results */}
        {visibleArchives.length > 0 ? (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleArchives.map((stream) => (
                <StreamCard
                  key={stream.id}
                  stream={stream}
                  liverMap={liverMap}
                  lang={lang}
                  inOshiCircle={stream.participantIds.some((id) => circle.has(id))}
                  onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                  onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                  onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                  onSelectGameTag={handleSelectCardGameTag}
                />
              ))}
            </div>

            {remainingArchives > 0 && (
              <div className="flex flex-col items-center gap-1.5 pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleArchiveCount((c) => c + ARCHIVE_PAGE_SIZE)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                >
                  <ChevronDown className="h-4 w-4" />
                  {lang === "ja"
                    ? `さらに${Math.min(ARCHIVE_PAGE_SIZE, remainingArchives)}件表示`
                    : `Show ${Math.min(ARCHIVE_PAGE_SIZE, remainingArchives)} more`}
                </button>
                <p className="text-[11px] text-slate-500">
                  {lang === "ja"
                    ? `${visibleArchives.length} / ${filteredArchives.length} 件を表示中`
                    : `Showing ${visibleArchives.length} of ${filteredArchives.length}`}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
            <p className="text-sm font-bold text-slate-700">
              {lang === "ja"
                ? "条件に一致するアーカイブが見つかりませんでした"
                : "No matching archives found"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {lang === "ja"
                ? "検索キーワードや絞り込み条件を変更してもう一度お試しください。"
                : "Try adjusting your search query or filters."}
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === "ja" ? "条件をリセット" : "Reset filters"}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Active liver birthdays section */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Calendar className="h-5 w-5 shrink-0 text-indigo-500" />
            {lang === "ja" ? "現役ライバー誕生日一覧" : "Active Liver Birthdays"}
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
            {lang === "ja"
              ? `${filteredBirthdays.length} 名`
              : `${filteredBirthdays.length} livers`}
          </span>
        </div>

        {/* Month filter pills */}
        <div className="mb-4 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setBirthdayMonth(0)}
            aria-pressed={birthdayMonth === 0}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
              birthdayMonth === 0
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
            }`}
          >
            {lang === "ja" ? "すべて" : "All"}
          </button>
          {MONTHS.map((m) => {
            const count = birthdayMonthCounts.get(m) ?? 0;
            const active = birthdayMonth === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setBirthdayMonth(m)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : count === 0
                      ? "border border-slate-100 bg-slate-50 text-slate-400 hover:border-slate-200"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                }`}
              >
                <span>{lang === "ja" ? `${m}月` : m}</span>
                <span className={`text-[10px] ${active ? "text-indigo-100" : "text-slate-400"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {filteredBirthdays.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredBirthdays.map((liver) => (
              <button
                key={liver.id}
                onClick={() => onNavigate(`/livers/${liver.slug}`)}
                className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-left transition hover:border-indigo-200 hover:bg-indigo-50"
              >
                <span className="truncate text-xs font-bold text-slate-800">
                  {liver.oshiMark} {displayName(liver, lang)}
                </span>
                <span className="shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-bold text-indigo-600 ring-1 ring-slate-200">
                  {liver.birthday.replace("-", "/")}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-semibold text-slate-500">
            {lang === "ja"
              ? `${birthdayMonth}月誕生日の現役ライバーは登録されていません。`
              : `No active livers with birthdays in month ${birthdayMonth}.`}
          </div>
        )}
      </section>
    </div>
  );
}
