import { useEffect, useMemo, useState } from "react";
import { Cake, ChevronDown, Film, Heart, Radio, RotateCcw, Scissors, Search, X } from "lucide-react";
import type {
  ClipMediaFormat,
  ClipSourceKind,
  GraphSnapshot,
  Liver,
  LiveStreamsResponse,
  MediaFormat,
  OfficialChannel,
  StreamType,
  UnofficialClip,
} from "@nijina/schema";
import { filterUnofficialClips, getOshiCircle, inferMediaFormat, mergeUniqueClips } from "@nijina/graph-engine";
import {
  fetchClips,
  SCHEDULE_GAME_PRESET_KEY,
  SCHEDULE_TAB_PRESET_KEY,
  type ClipsApiResponse,
  type ScheduleTab,
} from "../lib/api";
import { BranchBadge } from "../components/BranchBadge";
import { ClipCard } from "../components/ClipCard";
import { LiverAvatar } from "../components/LiverAvatar";
import { LiveStreamCard } from "../components/LiveStreamCard";
import { StreamCard } from "../components/StreamCard";

interface SchedulePageProps {
  snapshot: GraphSnapshot;
  oshiIds: string[];
  liveData?: LiveStreamsResponse | null;
  onNavigate: (path: string) => void;
}

const ARCHIVE_PAGE_SIZE = 24;
const CLIPS_API_PAGE_LIMIT = 200;
const MAX_CLIP_API_PAGES = 20;

type StreamTypeFilter = "ALL" | StreamType;

const STREAM_TYPE_OPTIONS: { value: StreamTypeFilter; label: string }[] = [
  { value: "ALL", label: "すべての種別" },
  { value: "collab", label: "コラボ" },
  { value: "music", label: "歌・音楽" },
  { value: "event", label: "イベント・大会" },
  { value: "anniversary", label: "記念配信" },
  { value: "live", label: "通常配信" },
];

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export function SchedulePage({ snapshot, oshiIds, liveData, onNavigate }: SchedulePageProps) {
  const [onlyCircle, setOnlyCircle] = useState(false);

  // Archive search & filter state
  const [query, setQuery] = useState("");
  const [mediaFormat, setMediaFormat] = useState<"ALL" | MediaFormat>("ALL");
  const [streamType, setStreamType] = useState<StreamTypeFilter>("ALL");
  const [gameTag, setGameTag] = useState("ALL");
  const [year, setYear] = useState("ALL");
  const [visibleArchiveCount, setVisibleArchiveCount] = useState(ARCHIVE_PAGE_SIZE);

  // Birthday month filter state (0 = all months)
  const [birthdayMonth, setBirthdayMonth] = useState<number>(0);

  // Unofficial clips state
  const [clipsData, setClipsData] = useState<{
    items: UnofficialClip[];
    officialChannels: OfficialChannel[];
    counts: ClipsApiResponse["counts"];
    total: number;
    allPagesLoaded: boolean;
  } | null>(null);
  const [loadingMoreClips, setLoadingMoreClips] = useState(false);
  const [clipFormat, setClipFormat] = useState<"ALL" | ClipMediaFormat>("ALL");
  const [clipSourceKind, setClipSourceKind] = useState<"ALL" | ClipSourceKind>("ALL");
  const [clipQuery, setClipQuery] = useState("");
  const [visibleClipCount, setVisibleClipCount] = useState(ARCHIVE_PAGE_SIZE);

  useEffect(() => {
    let active = true;
    fetchClips({ limit: CLIPS_API_PAGE_LIMIT, offset: 0 }).then((data) => {
      if (active && data) {
        const allPagesLoaded =
          data.items.length >= data.counts.all || data.items.length === 0;
        setClipsData({
          items: data.items,
          officialChannels: data.officialChannels,
          counts: data.counts,
          total: data.counts.all,
          allPagesLoaded,
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const officialChannelMap = useMemo(
    () => new Map((clipsData?.officialChannels ?? []).map((c) => [c.id, c])),
    [clipsData?.officialChannels]
  );

  const liverMap = useMemo(
    () => new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l])),
    [snapshot.livers]
  );

  const circle = useMemo(
    () => getOshiCircle(snapshot.edges, oshiIds),
    [snapshot.edges, oshiIds]
  );

  const filteredClips = useMemo(() => {
    return filterUnofficialClips(clipsData?.items ?? [], {
      format: clipFormat,
      sourceKind: clipSourceKind,
      query: clipQuery,
      circleLiverIds: onlyCircle ? circle : undefined,
      liverMap,
    });
  }, [clipsData?.items, onlyCircle, circle, clipFormat, clipSourceKind, clipQuery, liverMap]);

  const visibleClips = useMemo(
    () => filteredClips.slice(0, visibleClipCount),
    [filteredClips, visibleClipCount]
  );
  const remainingClips = Math.max(0, filteredClips.length - visibleClips.length);

  const allUpcoming = useMemo(
    () =>
      snapshot.streams
        .filter((s) => s.status === "live" || s.status === "upcoming")
        .sort((a, b) =>
          (a.scheduledAt ?? a.publishedAt).localeCompare(b.scheduledAt ?? b.publishedAt)
        ),
    [snapshot.streams]
  );

  const oshiSet = useMemo(() => new Set(oshiIds), [oshiIds]);

  const realtimeLiveItems = useMemo(() => liveData?.live ?? [], [liveData?.live]);
  const realtimeUpcomingItems = useMemo(() => liveData?.upcoming ?? [], [liveData?.upcoming]);
  const filteredRealtimeLive = useMemo(
    () =>
      onlyCircle
        ? realtimeLiveItems.filter((item) => item.liverId && circle.has(item.liverId))
        : realtimeLiveItems,
    [realtimeLiveItems, onlyCircle, circle]
  );
  const filteredRealtimeUpcoming = useMemo(
    () =>
      onlyCircle
        ? realtimeUpcomingItems.filter((item) => item.liverId && circle.has(item.liverId))
        : realtimeUpcomingItems,
    [realtimeUpcomingItems, onlyCircle, circle]
  );
  const liveTabCount =
    realtimeLiveItems.length + realtimeUpcomingItems.length > 0
      ? realtimeLiveItems.length + realtimeUpcomingItems.length
      : allUpcoming.length;

  const hasLiveNow = useMemo(
    () => realtimeLiveItems.length > 0 || allUpcoming.some((s) => s.status === "live"),
    [realtimeLiveItems, allUpcoming]
  );

  const [activeTab, setActiveTab] = useState<ScheduleTab>(() => {
    try {
      const presetTab = sessionStorage.getItem(SCHEDULE_TAB_PRESET_KEY);
      if (
        presetTab === "archives" ||
        presetTab === "clips" ||
        presetTab === "live" ||
        presetTab === "birthdays"
      ) {
        sessionStorage.removeItem(SCHEDULE_TAB_PRESET_KEY);
        return presetTab;
      }
      if (sessionStorage.getItem(SCHEDULE_GAME_PRESET_KEY)) {
        return "archives";
      }
    } catch {
      // Ignore storage errors
    }
    return allUpcoming.length > 0 ? "live" : "archives";
  });

  const allClipsLoaded = clipsData?.allPagesLoaded ?? false;
  const hasClipsInitialData = clipsData !== null;

  useEffect(() => {
    if (activeTab !== "clips" || !hasClipsInitialData || allClipsLoaded) return;

    let active = true;
    setLoadingMoreClips(true);

    (async () => {
      let currentItems = clipsData?.items ?? [];
      let targetTotal = clipsData?.total ?? 0;
      let pagesFetched = 0;

      if (currentItems.length >= targetTotal) {
        if (active) {
          setClipsData((prev) => (prev ? { ...prev, allPagesLoaded: true } : prev));
          setLoadingMoreClips(false);
        }
        return;
      }

      while (active && currentItems.length < targetTotal && pagesFetched < MAX_CLIP_API_PAGES) {
        const next = await fetchClips({
          limit: CLIPS_API_PAGE_LIMIT,
          offset: currentItems.length,
        });
        if (!active || !next || next.items.length === 0) {
          if (active && next && next.items.length === 0) {
            setClipsData((prev) => (prev ? { ...prev, allPagesLoaded: true } : prev));
          }
          break;
        }
        const merged = mergeUniqueClips(currentItems, next.items);
        pagesFetched += 1;
        targetTotal = next.counts.all;
        const reachedEnd =
          merged.length >= targetTotal ||
          merged.length === currentItems.length ||
          pagesFetched >= MAX_CLIP_API_PAGES;
        currentItems = merged;
        setClipsData((prev) =>
          prev
            ? {
                ...prev,
                items: merged,
                officialChannels: next.officialChannels,
                counts: next.counts,
                total: next.counts.all,
                allPagesLoaded: reachedEnd,
              }
            : prev
        );
        if (reachedEnd) break;
      }

      if (active) {
        setLoadingMoreClips(false);
      }
    })();

    return () => {
      active = false;
      setLoadingMoreClips(false);
    };
  }, [activeTab, allClipsLoaded, hasClipsInitialData]);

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
      setActiveTab("archives");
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
      if (
        mediaFormat !== "ALL" &&
        inferMediaFormat({
          mediaFormat: s.mediaFormat,
          title: s.title,
          streamType: s.streamType,
        }) !== mediaFormat
      ) {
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
    mediaFormat,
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
    mediaFormat !== "ALL" ||
    streamType !== "ALL" ||
    gameTag !== "ALL" ||
    year !== "ALL" ||
    onlyCircle;

  const remainingArchives = Math.max(0, filteredArchives.length - visibleArchives.length);

  const handleToggleOnlyCircle = () => {
    setOnlyCircle((v) => !v);
    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
    setVisibleClipCount(ARCHIVE_PAGE_SIZE);
  };

  const hasActiveClipFilter =
    clipQuery.trim() !== "" ||
    clipFormat !== "ALL" ||
    clipSourceKind !== "ALL" ||
    onlyCircle;

  const handleResetClipFilters = () => {
    setClipQuery("");
    setClipFormat("ALL");
    setClipSourceKind("ALL");
    setOnlyCircle(false);
    setVisibleClipCount(ARCHIVE_PAGE_SIZE);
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
    setActiveTab("archives");
  };

  const handleYearChange = (value: string) => {
    setYear(value);
    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
  };

  const handleResetFilters = () => {
    setQuery("");
    setMediaFormat("ALL");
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
      if (onlyCircle && !circle.has(liver.id)) continue;
      const m = Number.parseInt(liver.birthday.slice(0, 2), 10);
      if (m >= 1 && m <= 12) {
        counts.set(m, (counts.get(m) ?? 0) + 1);
      }
    }
    return counts;
  }, [sortedBirthdays, onlyCircle, circle]);

  const filteredBirthdays = useMemo(() => {
    return sortedBirthdays.filter((l) => {
      if (onlyCircle && !circle.has(l.id)) return false;
      if (birthdayMonth !== 0) {
        const prefix = `${String(birthdayMonth).padStart(2, "0")}-`;
        if (!l.birthday.startsWith(prefix)) return false;
      }
      return true;
    });
  }, [sortedBirthdays, birthdayMonth, onlyCircle, circle]);

  const tabs: Array<{ id: ScheduleTab; label: string; count: number; icon: typeof Film; liveDot?: boolean }> = [
    { id: "archives", label: "公開アーカイブ", count: archiveStreams.length, icon: Film },
    { id: "clips", label: "非公式切り抜き", count: clipsData?.total ?? 0, icon: Scissors },
    { id: "live", label: "LIVE・予定", count: liveTabCount, icon: Radio, liveDot: hasLiveNow },
    { id: "birthdays", label: "誕生日カレンダー", count: sortedBirthdays.length, icon: Cake },
  ];

  return (
    <div className="space-y-6 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-zinc-950">
          配信・予定・誕生日
        </h1>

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
          {`推し圏内のみ (${circle.size}名)`}
        </button>
      </div>

      {/* 3-Tab Switcher */}
      <div
        role="tablist"
        aria-label="配信・予定タブ"
        className="flex max-w-full flex-wrap items-center gap-1 rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.05] p-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition sm:flex-none sm:px-4 ${
                active
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:bg-white/70 hover:text-zinc-950"
              }`}
            >
              <span className="relative inline-flex shrink-0 items-center">
                <Icon className={`h-3.5 w-3.5 ${active ? "text-white" : "text-zinc-400"}`} />
                {tab.liveDot && (
                  <span className="absolute -right-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </span>
              <span>{tab.label}</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  active ? "bg-white/20 text-white" : "bg-zinc-900/[0.07] text-zinc-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Public Archive Search */}
      {activeTab === "archives" && (
        <section
          key="archives"
          id="archive-search"
          role="tabpanel"
          className="tab-panel-enter editorial-card space-y-4 rounded-3xl p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-zinc-950">
              <Search className="h-4.5 w-4.5 shrink-0 text-zinc-500" />
              公開アーカイブ検索
            </h2>

            <span className="tabular-nums shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">
              {`${filteredArchives.length} 件`}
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
                placeholder="タイトル・ゲーム名・参加ライバー名（別名含む）で検索..."
                aria-label="アーカイブを検索"
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => handleQueryChange("")}
                  aria-label="検索語をクリア"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-600">形式</span>
                <select
                  value={mediaFormat}
                  onChange={(e) => {
                    setMediaFormat(e.target.value as "ALL" | MediaFormat);
                    setVisibleArchiveCount(ARCHIVE_PAGE_SIZE);
                  }}
                  aria-label="形式フィルタ"
                  className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="ALL">すべて（配信・動画・ショート）</option>
                  <option value="stream">配信</option>
                  <option value="video">動画</option>
                  <option value="short">ショート</option>
                </select>
              </label>

              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-600">種別</span>
                <select
                  value={streamType}
                  onChange={(e) => handleStreamTypeChange(e.target.value as StreamTypeFilter)}
                  className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                  {STREAM_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-600">ゲームタグ</span>
                <select
                  value={gameTag}
                  onChange={(e) => handleGameTagChange(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="ALL">すべてのゲーム</option>
                  {gameTagOptions.map(([tag, count]) => (
                    <option key={tag} value={tag}>
                      {tag} ({count})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-600">年別（公開年）</span>
                <select
                  value={year}
                  onChange={(e) => handleYearChange(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="ALL">すべての年代</option>
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {`${y}年`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {gameTagOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-0.5 text-[11px] font-bold text-slate-500">人気ゲーム:</span>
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
                    推し圏内フィルタ適用中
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
                  条件をリセット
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
                    {`さらに${Math.min(ARCHIVE_PAGE_SIZE, remainingArchives)}件表示`}
                  </button>
                  <p className="text-[11px] text-slate-500">
                    {`${visibleArchives.length} / ${filteredArchives.length} 件を表示中`}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
              <p className="text-sm font-bold text-slate-700">
                条件に一致するアーカイブが見つかりませんでした
              </p>
              <p className="mt-1 text-xs text-slate-500">
                検索キーワードや絞り込み条件を変更してもう一度お試しください。
              </p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  条件をリセット
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Tab 1.5: Unofficial Clips & Clip Shorts */}
      {activeTab === "clips" && (
        <section
          key="clips"
          role="tabpanel"
          className="tab-panel-enter editorial-card space-y-4 rounded-3xl p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-zinc-950">
              <Scissors className="h-4.5 w-4.5 shrink-0 text-amber-600" />
              非公式切り抜き（動画・ショート）
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {loadingMoreClips && clipsData && (
                <span className="text-[11px] font-semibold text-amber-700">
                  {`全件読み込み中 (${clipsData.items.length} / ${clipsData.total})...`}
                </span>
              )}
              <span className="tabular-nums shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">
                {!hasActiveClipFilter && clipsData && !clipsData.allPagesLoaded
                  ? `${clipsData.total} 件`
                  : `${filteredClips.length} 件`}
              </span>
            </div>
          </div>

          <p className="rounded-2xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-900">
            概要欄に切り抜き元の動画URLが記載され、その元動画のチャンネルが公式ライバーまたはにじさんじ公式チャンネルと確認できた公開の非公式切り抜き動画・ショートのみを蓄積しています（メンバーシップ限定は除外）。
          </p>

          <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 sm:p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={clipQuery}
                onChange={(e) => {
                  setClipQuery(e.target.value);
                  setVisibleClipCount(ARCHIVE_PAGE_SIZE);
                }}
                placeholder="タイトル・切り抜きch名・ゲーム名・ライバー名で検索..."
                aria-label="非公式切り抜きを検索"
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              {clipQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setClipQuery("");
                    setVisibleClipCount(ARCHIVE_PAGE_SIZE);
                  }}
                  aria-label="検索語をクリア"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-600">形式</span>
                <select
                  value={clipFormat}
                  onChange={(e) => {
                    setClipFormat(e.target.value as "ALL" | ClipMediaFormat);
                    setVisibleClipCount(ARCHIVE_PAGE_SIZE);
                  }}
                  aria-label="切り抜き形式フィルタ"
                  className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="ALL">すべて（動画・ショート）</option>
                  <option value="video">切り抜き動画</option>
                  <option value="short">切り抜きショート</option>
                </select>
              </label>

              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-600">切り抜き元チャンネル</span>
                <select
                  value={clipSourceKind}
                  onChange={(e) => {
                    setClipSourceKind(e.target.value as "ALL" | ClipSourceKind);
                    setVisibleClipCount(ARCHIVE_PAGE_SIZE);
                  }}
                  aria-label="切り抜き元種別フィルタ"
                  className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="ALL">すべて（ライバー・公式ch）</option>
                  <option value="liver">公式ライバー個人ch</option>
                  <option value="official_channel">にじさんじ公式ch・ユニットch</option>
                </select>
              </label>
            </div>

            {hasActiveClipFilter && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  {onlyCircle && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-1 text-[11px] font-bold text-pink-700 ring-1 ring-pink-200">
                      <Heart className="h-3 w-3 fill-pink-500 text-pink-500" />
                      推し圏内フィルタ適用中
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleResetClipFilters}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  条件をリセット
                </button>
              </div>
            )}
          </div>

          {visibleClips.length > 0 ? (
            <>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {visibleClips.map((clip) => (
                  <ClipCard
                    key={clip.id}
                    clip={clip}
                    liverMap={liverMap}
                    officialChannelMap={officialChannelMap}
                    inOshiCircle={
                      (clip.sourceLiverId ? circle.has(clip.sourceLiverId) : false) ||
                      clip.participantIds.some((id) => circle.has(id))
                    }
                    onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                    onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                    onSelectGameTag={handleSelectCardGameTag}
                  />
                ))}
              </div>
              {remainingClips > 0 && (
                <div className="flex flex-col items-center gap-1.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleClipCount((c) => c + ARCHIVE_PAGE_SIZE)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    <ChevronDown className="h-4 w-4" />
                    {`さらに${Math.min(ARCHIVE_PAGE_SIZE, remainingClips)}件表示`}
                  </button>
                  <p className="text-[11px] text-slate-500">
                    {`${visibleClips.length} / ${filteredClips.length} 件を表示中`}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
              <p className="text-xs font-semibold text-slate-500">
                {clipsData === null || loadingMoreClips
                  ? "非公式切り抜きを読み込み中..."
                  : "条件に一致する非公式切り抜きはまだ登録されていません。"}
              </p>
              {hasActiveClipFilter && clipsData !== null && !loadingMoreClips && (
                <button
                  type="button"
                  onClick={handleResetClipFilters}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  条件をリセット
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: LIVE & Upcoming */}
      {activeTab === "live" && (
        <section key="live" role="tabpanel" className="tab-panel-enter space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Radio className={`h-5 w-5 text-rose-500 ${hasLiveNow ? "animate-pulse" : ""}`} />
              配信中・これからの予定
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                {realtimeLiveItems.length + realtimeUpcomingItems.length > 0
                  ? filteredRealtimeLive.length + filteredRealtimeUpcoming.length
                  : upcoming.length}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("/live")}
              className="text-xs font-bold text-rose-600 hover:underline"
            >
              配信中ライブ専用ページを開く →
            </button>
          </div>

          {realtimeLiveItems.length > 0 || realtimeUpcomingItems.length > 0 ? (
            <div className="space-y-6">
              {filteredRealtimeLive.length > 0 && (
                <div className="space-y-3">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-rose-600">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                    {`現在配信中 (${filteredRealtimeLive.length})`}
                  </h3>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredRealtimeLive.map((item) => (
                      <LiveStreamCard
                        key={item.id}
                        item={item}
                        liver={item.liverId ? liverMap.get(item.liverId) : undefined}
                        isOshi={Boolean(item.liverId && oshiSet.has(item.liverId))}
                        inOshiCircle={Boolean(item.liverId && circle.has(item.liverId))}
                        onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                        onSelectGameTag={handleSelectCardGameTag}
                      />
                    ))}
                  </div>
                </div>
              )}

              {filteredRealtimeUpcoming.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-700">
                    {`これからの予定 (${filteredRealtimeUpcoming.length})`}
                  </h3>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredRealtimeUpcoming.map((item) => (
                      <LiveStreamCard
                        key={item.id}
                        item={item}
                        liver={item.liverId ? liverMap.get(item.liverId) : undefined}
                        isOshi={Boolean(item.liverId && oshiSet.has(item.liverId))}
                        inOshiCircle={Boolean(item.liverId && circle.has(item.liverId))}
                        onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                        onSelectGameTag={handleSelectCardGameTag}
                      />
                    ))}
                  </div>
                </div>
              )}

              {filteredRealtimeLive.length === 0 && filteredRealtimeUpcoming.length === 0 && onlyCircle && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
                  <p className="text-sm font-bold text-slate-700">
                    推し圏内に一致する配信中・予定枠が見つかりませんでした
                  </p>
                  <button
                    type="button"
                    onClick={handleToggleOnlyCircle}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1.5 text-xs font-bold text-pink-700 transition hover:bg-pink-100"
                  >
                    <Heart className="h-3.5 w-3.5" />
                    推し圏内フィルタを解除
                  </button>
                </div>
              )}
            </div>
          ) : upcoming.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((stream, idx) => (
                <div
                  key={stream.id}
                  className="stagger-item flex"
                  style={{ "--stagger-i": Math.min(idx, 10) } as React.CSSProperties}
                >
                  <div className="flex w-full flex-col [&>article]:flex-1">
                    <StreamCard
                      stream={stream}
                      liverMap={liverMap}
                      inOshiCircle={stream.participantIds.some((id) => circle.has(id))}
                      onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                      onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                      onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                      onSelectGameTag={handleSelectCardGameTag}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : allUpcoming.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
              <Radio className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-700">
                現在放送中・予定として登録されている枠はありません。
              </p>
              <p className="mt-1 text-xs text-slate-500">
                最新の配信・動画は公開アーカイブから探すことができます。
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("archives")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
              >
                <Film className="h-3.5 w-3.5" />
                公開アーカイブを見る
              </button>
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <p className="text-sm font-bold text-slate-700">
                推し圏内に一致する配信予定が見つかりませんでした
              </p>
              <p className="mt-1 text-xs text-slate-500">
                「推し圏内のみ」を解除するか、公開アーカイブを検索してみてください。
              </p>
              <button
                type="button"
                onClick={handleToggleOnlyCircle}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3.5 py-1.5 text-xs font-bold text-pink-700 transition hover:bg-pink-100"
              >
                <Heart className="h-3.5 w-3.5" />
                推し圏内フィルタを解除
              </button>
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Birthday Calendar */}
      {activeTab === "birthdays" && (
        <section
          key="birthdays"
          role="tabpanel"
          className="tab-panel-enter editorial-card rounded-3xl p-4 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Cake className="h-5 w-5 shrink-0 text-pink-500" />
              現役ライバー誕生日一覧
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
              {`${filteredBirthdays.length} 名`}
            </span>
          </div>

          {/* Month filter pills */}
          <div className="mb-5 flex flex-wrap gap-1.5">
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
              すべて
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
                  <span>{`${m}月`}</span>
                  <span className={`text-[10px] ${active ? "text-indigo-100" : "text-slate-400"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {filteredBirthdays.length > 0 ? (
            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredBirthdays.map((liver, idx) => (
                <button
                  key={liver.id}
                  type="button"
                  onClick={() => onNavigate(`/livers/${liver.slug}`)}
                  style={{ "--stagger-i": Math.min(idx, 11) } as React.CSSProperties}
                  className={`${idx < 12 ? "stagger-item " : ""}pressable flex min-w-0 items-center gap-2.5 rounded-2xl border p-2.5 text-left hover:border-zinc-900/20 hover:bg-white hover:shadow-sm ${
                    circle.has(liver.id) && oshiIds.length > 0
                      ? "border-rose-200 bg-rose-50/40"
                      : "border-zinc-900/[0.06] bg-zinc-50/60"
                  }`}
                >
                  <LiverAvatar
                    name={liver.nameJa}
                    avatarUrl={liver.avatarUrl}
                    colorHex={liver.colorHex}
                    oshiMark={liver.oshiMark}
                    size="sm"
                    graduated={false}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-extrabold text-slate-900">
                      {liver.nameJa}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1">
                      <BranchBadge branch={liver.branch} size="xs" />
                    </span>
                  </span>
                  <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-indigo-600 ring-1 ring-slate-200">
                    {liver.birthday.replace("-", "/")}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs font-semibold text-slate-500">
              {onlyCircle
                ? "推し圏内に一致する誕生日の現役ライバーが見つかりませんでした。"
                : `${birthdayMonth}月誕生日の現役ライバーは登録されていません。`}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
