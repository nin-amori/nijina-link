import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Cake,
  Compass,
  Film,
  Flame,
  Heart,
  Network,
  Plus,
  Radio,
  Search,
  Shuffle,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type { GraphEdge, GraphNode, GraphSnapshot, Liver, LiveStreamsResponse } from "@nijina/schema";
import { getOshiCircle } from "@nijina/graph-engine";
import { navigateToScheduleGame, navigateToScheduleTab } from "../lib/api";
import { BranchBadge } from "../components/BranchBadge";
import { LiveStreamCard } from "../components/LiveStreamCard";
import { StreamCard } from "../components/StreamCard";
import { KnowledgeGraphCanvas } from "../components/KnowledgeGraphCanvas";
import { LiverAvatar } from "../components/LiverAvatar";
import { RelationQualifierBadge } from "../components/RelationQualifierBadge";
import { Reveal } from "../components/Reveal";

interface HomePageProps {
  snapshot: GraphSnapshot;
  oshiIds: string[];
  liveData?: LiveStreamsResponse | null;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
  onOpenOshi: () => void;
  onToggleOshi: (id: string) => void;
}

const MS_PER_DAY = 86_400_000;
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

type PulseTab = "collab" | "topic";

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function isValidMonthDay(month: number, day: number): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= DAYS_IN_MONTH[month - 1];
}

function resolveBirthdayUtc(year: number, month: number, day: number): number {
  const resolvedDay = month === 2 && day === 29 && !isLeapYear(year) ? 28 : day;
  return Date.UTC(year, month - 1, resolvedDay);
}

function getDaysUntilBirthday(referenceDate: string, birthday: string): number | null {
  const refMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDate);
  const bdayMatch = /^(\d{2})-(\d{2})$/.exec(birthday);
  if (!refMatch || !bdayMatch) return null;

  const refYear = Number(refMatch[1]);
  const refMonth = Number(refMatch[2]);
  const refDay = Number(refMatch[3]);
  const bMonth = Number(bdayMatch[1]);
  const bDay = Number(bdayMatch[2]);

  if (!isValidMonthDay(refMonth, refDay) || !isValidMonthDay(bMonth, bDay)) return null;

  const refUtc = Date.UTC(refYear, refMonth - 1, refDay);
  const refCheck = new Date(refUtc);
  if (
    refCheck.getUTCFullYear() !== refYear ||
    refCheck.getUTCMonth() !== refMonth - 1 ||
    refCheck.getUTCDate() !== refDay
  ) {
    return null;
  }

  let targetUtc = resolveBirthdayUtc(refYear, bMonth, bDay);
  if (targetUtc < refUtc) {
    targetUtc = resolveBirthdayUtc(refYear + 1, bMonth, bDay);
  }
  const diffDays = Math.round((targetUtc - refUtc) / MS_PER_DAY);
  if (!Number.isFinite(diffDays) || diffDays < 0 || diffDays > 30) return null;
  return diffDays;
}

function isNonEventOnlyEdge(edge: GraphEdge): boolean {
  return !(edge.kinds.length === 1 && edge.kinds[0] === "event");
}

function extractTopicGame(titleJa: string): string {
  return titleJa.replace(/^話題のハブ[：:]\s*/, "").trim();
}

export function HomePage({
  snapshot,
  oshiIds,
  liveData,
  onNavigate,
  onOpenOshi,
  onToggleOshi,
}: HomePageProps) {
  const [onlyOshiCircle, setOnlyOshiCircle] = useState(false);
  const [onlyOshiArchives, setOnlyOshiArchives] = useState(false);
  const [pulseTab, setPulseTab] = useState<PulseTab>("collab");
  const [collabExpanded, setCollabExpanded] = useState(false);
  const [anchorIndex, setAnchorIndex] = useState(0);
  const [shuffleKey, setShuffleKey] = useState(0);

  const [heroQuery, setHeroQuery] = useState("");
  const [heroSearchOpen, setHeroSearchOpen] = useState(false);
  const heroSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (!heroSearchRef.current?.contains(e.target as Node)) {
        setHeroSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, []);

  const liverMap = useMemo(
    () => new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l])),
    [snapshot.livers]
  );
  const nodeMap = useMemo(
    () => new Map<string, GraphNode>(snapshot.nodes.map((n) => [n.id, n])),
    [snapshot.nodes]
  );
  const oshiCircle = useMemo(
    () => getOshiCircle(snapshot.edges, oshiIds),
    [snapshot.edges, oshiIds]
  );
  const oshiSet = useMemo(() => new Set(oshiIds), [oshiIds]);

  const topConnectedNodes = useMemo(
    () =>
      [...snapshot.nodes].sort(
        (a, b) => b.degree - a.degree || b.collabCount - a.collabCount
      ),
    [snapshot.nodes]
  );

  // Hero direct search results
  const heroSearchResults = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    if (!q) return { livers: [], groups: [], events: [] };

    const livers = snapshot.livers
      .filter(
        (l) =>
          l.nameJa.toLowerCase().includes(q) ||
          l.nameEn.toLowerCase().includes(q) ||
          l.slug.toLowerCase().includes(q) ||
          l.aliases.some((a) => a.toLowerCase().includes(q))
      )
      .slice(0, 5);

    const groups = snapshot.groups
      .filter(
        (g) =>
          g.nameJa.toLowerCase().includes(q) ||
          g.nameEn.toLowerCase().includes(q) ||
          g.slug.toLowerCase().includes(q)
      )
      .slice(0, 3);

    const events = snapshot.events
      .filter(
        (ev) =>
          ev.nameJa.toLowerCase().includes(q) ||
          ev.nameEn.toLowerCase().includes(q) ||
          ev.slug.toLowerCase().includes(q)
      )
      .slice(0, 2);

    return { livers, groups, events };
  }, [heroQuery, snapshot.livers, snapshot.groups, snapshot.events]);

  const hasHeroResults =
    heroSearchResults.livers.length > 0 ||
    heroSearchResults.groups.length > 0 ||
    heroSearchResults.events.length > 0;

  const firstHeroResultPath =
    heroSearchResults.livers.length > 0
      ? `/livers/${heroSearchResults.livers[0].slug}`
      : heroSearchResults.groups.length > 0
        ? `/units/${heroSearchResults.groups[0].slug}`
        : heroSearchResults.events.length > 0
          ? `/events/${heroSearchResults.events[0].slug}`
          : null;

  const handleHeroKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setHeroSearchOpen(false);
      e.currentTarget.blur();
    } else if (e.key === "Enter" && firstHeroResultPath) {
      e.preventDefault();
      setHeroSearchOpen(false);
      setHeroQuery("");
      onNavigate(firstHeroResultPath);
    }
  };

  // Dedicated radial constellation (1 anchor + 8 strongest neighbors)
  const anchorCandidates = useMemo(() => {
    if (oshiIds.length > 0) {
      const oshiNodes = oshiIds
        .map((id) => nodeMap.get(id))
        .filter((n): n is GraphNode => Boolean(n));
      if (oshiNodes.length > 0) return oshiNodes;
    }
    return topConnectedNodes.slice(0, 12);
  }, [oshiIds, nodeMap, topConnectedNodes]);

  const safeAnchorIdx =
    anchorCandidates.length > 0 ? anchorIndex % anchorCandidates.length : 0;
  const activeAnchor = anchorCandidates[safeAnchorIdx] ?? null;

  const constellation = useMemo(() => {
    if (!activeAnchor) return { nodes: [] as GraphNode[], edges: [] as GraphEdge[] };

    const neighborScores: Array<{ id: string; weight: number }> = [];
    for (const edge of snapshot.edges) {
      if (!isNonEventOnlyEdge(edge)) continue;
      if (edge.source === activeAnchor.id) {
        neighborScores.push({ id: edge.target, weight: edge.weight });
      } else if (edge.target === activeAnchor.id) {
        neighborScores.push({ id: edge.source, weight: edge.weight });
      }
    }
    neighborScores.sort((a, b) => b.weight - a.weight);

    if (neighborScores.length < 4) {
      const seen = new Set(neighborScores.map((n) => n.id));
      for (const edge of snapshot.edges) {
        const otherId =
          edge.source === activeAnchor.id
            ? edge.target
            : edge.target === activeAnchor.id
              ? edge.source
              : null;
        if (!otherId || seen.has(otherId)) continue;
        seen.add(otherId);
        neighborScores.push({ id: otherId, weight: edge.weight });
      }
    }

    const neighborNodes = neighborScores
      .slice(0, 8)
      .map((entry) => nodeMap.get(entry.id))
      .filter((n): n is GraphNode => Boolean(n));

    const rx = 188;
    const ry = 112;
    const positionedNodes: GraphNode[] = [
      { ...activeAnchor, x: 0, y: 0 },
      ...neighborNodes.map((n, i) => {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / neighborNodes.length;
        const jitter = i % 2 === 0 ? 6 : -6;
        return {
          ...n,
          x: Math.cos(angle) * (rx + jitter),
          y: Math.sin(angle) * (ry + jitter * 0.5),
        };
      }),
    ];

    const idSet = new Set(positionedNodes.map((n) => n.id));
    const anchorEdges: GraphEdge[] = [];
    const ringEdges: GraphEdge[] = [];
    for (const edge of snapshot.edges) {
      if (!idSet.has(edge.source) || !idSet.has(edge.target)) continue;
      if (edge.source === activeAnchor.id || edge.target === activeAnchor.id) {
        anchorEdges.push(edge);
      } else if (isNonEventOnlyEdge(edge)) {
        ringEdges.push(edge);
      }
    }
    ringEdges.sort((a, b) => b.weight - a.weight);

    return {
      nodes: positionedNodes,
      edges: [...anchorEdges, ...ringEdges.slice(0, 6)],
    };
  }, [activeAnchor, snapshot.edges, nodeMap]);

  const handleCycleAnchor = () => {
    if (anchorCandidates.length <= 1) return;
    setAnchorIndex((prev) => (prev + 1) % anchorCandidates.length);
    setShuffleKey((k) => k + 1);
  };

  // Real-time LIVE streams (prioritizing oshi)
  const liveNowItems = useMemo(() => {
    const base = liveData?.live ?? [];
    const filtered = onlyOshiCircle
      ? base.filter((item) => item.liverId && oshiCircle.has(item.liverId))
      : base;
    return [...filtered]
      .sort((a, b) => {
        const aOshi = a.liverId && oshiSet.has(a.liverId) ? 1 : 0;
        const bOshi = b.liverId && oshiSet.has(b.liverId) ? 1 : 0;
        if (aOshi !== bOshi) return bOshi - aOshi;
        return Date.parse(b.startAt) - Date.parse(a.startAt);
      })
      .slice(0, 6);
  }, [liveData?.live, onlyOshiCircle, oshiCircle, oshiSet]);

  const totalLiveNow = liveData?.live.length ?? 0;

  // LIVE & Upcoming (snapshot fallback)
  const allLiveAndUpcoming = useMemo(
    () =>
      snapshot.streams
        .filter((s) => s.status === "live" || s.status === "upcoming")
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === "live" ? -1 : 1;
          return (a.scheduledAt ?? a.publishedAt).localeCompare(b.scheduledAt ?? b.publishedAt);
        }),
    [snapshot.streams]
  );

  const liveAndUpcoming = useMemo(
    () =>
      allLiveAndUpcoming.filter(
        (s) => !onlyOshiCircle || s.participantIds.some((id) => oshiCircle.has(id))
      ),
    [allLiveAndUpcoming, onlyOshiCircle, oshiCircle]
  );

  // Latest real YouTube public items (streams / videos / shorts)
  const latestArchives = useMemo(() => {
    const base = snapshot.streams
      .filter((s) => s.status === "archive" && /^[A-Za-z0-9_-]{11}$/.test(s.youtubeVideoId))
      .filter((s) => !onlyOshiArchives || s.participantIds.some((id) => oshiCircle.has(id)));
    return base
      .slice()
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 6);
  }, [snapshot.streams, onlyOshiArchives, oshiCircle]);

  // Popular game tags (top 8)
  const popularGameTags = useMemo(() => {
    const gameTagCounts = new Map<string, number>();
    for (const stream of snapshot.streams) {
      const tag = stream.gameTag?.trim();
      if (!tag) continue;
      gameTagCounts.set(tag, (gameTagCounts.get(tag) ?? 0) + 1);
    }
    return [...gameTagCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8);
  }, [snapshot.streams]);

  // Pulse Grid insights
  const collabInsights = useMemo(
    () =>
      snapshot.insights.filter(
        (i) => i.kind === "first_collab" || i.kind === "long_time_reunion"
      ),
    [snapshot.insights]
  );

  const topicInsights = useMemo(
    () => snapshot.insights.filter((i) => i.kind === "trending_topic"),
    [snapshot.insights]
  );

  const INITIAL_COLLAB_COUNT = 4;
  const displayedCollabs = collabExpanded
    ? collabInsights
    : collabInsights.slice(0, INITIAL_COLLAB_COUNT);
  const remainingCollabs = Math.max(0, collabInsights.length - displayedCollabs.length);

  // Upcoming birthdays (top 5)
  const upcomingBirthdays = useMemo(
    () =>
      snapshot.livers
        .filter((liver) => liver.status === "active")
        .map((liver) => ({
          liver,
          daysUntil: getDaysUntilBirthday(snapshot.referenceDate, liver.birthday),
        }))
        .filter((entry): entry is { liver: Liver; daysUntil: number } => entry.daysUntil !== null)
        .sort(
          (a, b) =>
            a.daysUntil - b.daysUntil ||
            a.liver.nameJa.localeCompare(b.liver.nameJa, "ja")
        )
        .slice(0, 5),
    [snapshot.livers, snapshot.referenceDate]
  );

  // Oshi quick-pick chips for onboarding
  const onboardingLivers = useMemo(
    () =>
      topConnectedNodes
        .filter((n) => n.status === "active")
        .slice(0, 6)
        .map((n) => liverMap.get(n.id))
        .filter((l): l is Liver => Boolean(l)),
    [topConnectedNodes, liverMap]
  );

  const registeredOshiLivers = useMemo(
    () => oshiIds.map((id) => liverMap.get(id)).filter((l): l is Liver => Boolean(l)),
    [oshiIds, liverMap]
  );

  // Oshi recommendations
  const oshiRecommendations = useMemo(() => {
    if (oshiIds.length === 0) return [];
    const recMap = new Map<
      string,
      { liver: Liver; viaOshi: Liver; edge: GraphEdge; score: number }
    >();
    for (const edge of snapshot.edges) {
      const srcOshi = oshiSet.has(edge.source);
      const tgtOshi = oshiSet.has(edge.target);
      if (srcOshi === tgtOshi) continue;
      const oshiId = srcOshi ? edge.source : edge.target;
      const recId = srcOshi ? edge.target : edge.source;
      const recLiver = liverMap.get(recId);
      const viaOshi = liverMap.get(oshiId);
      if (!recLiver || !viaOshi) continue;
      const curatedBonus = (edge.qualifiers ?? []).filter((q) => !q.autoDerived).length * 2.5;
      const score = edge.weight + curatedBonus;
      const prev = recMap.get(recId);
      if (!prev || score > prev.score) {
        recMap.set(recId, { liver: recLiver, viaOshi, edge, score });
      }
    }
    return Array.from(recMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [snapshot.edges, oshiIds.length, oshiSet, liverMap]);

  const handleJumpToGame = (tag: string) => {
    navigateToScheduleGame(tag, onNavigate);
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* 1. Search + Personal Connection Map */}
      <section className="hero-prism-surface relative rounded-3xl border border-zinc-900/[0.08] p-4 shadow-[0_1px_2px_rgba(24,24,27,0.03),0_12px_32px_-20px_rgba(24,24,27,0.16)] sm:p-6 lg:p-8">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-center lg:gap-8">
          <div className="min-w-0 space-y-4 lg:col-span-6">
            <h1 className="text-xl font-bold tracking-[-0.03em] text-zinc-950 sm:text-2xl lg:text-[2rem]">
              にじさんじ関係性・活動DB
            </h1>

            {/* Direct Search */}
            <div ref={heroSearchRef} className="relative max-w-xl">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={heroQuery}
                onFocus={() => setHeroSearchOpen(true)}
                onChange={(e) => {
                  setHeroQuery(e.target.value);
                  setHeroSearchOpen(true);
                }}
                onKeyDown={handleHeroKeyDown}
                placeholder="ライバー・ユニット・企画を検索"
                aria-label="トップページ検索"
                className="w-full rounded-full border border-zinc-900/10 bg-white py-2.5 pl-10 pr-10 text-sm font-medium text-zinc-900 shadow-[0_2px_8px_-4px_rgba(24,24,27,0.08)] outline-none transition placeholder:text-zinc-400 focus:border-zinc-900/35 focus:ring-4 focus:ring-zinc-900/5"
              />
              {heroQuery && (
                <button
                  type="button"
                  onClick={() => setHeroQuery("")}
                  aria-label="検索をクリア"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {heroSearchOpen && heroQuery.trim().length > 0 && (
                <div className="popover-enter absolute left-0 right-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-zinc-900/10 bg-white shadow-[0_18px_42px_-16px_rgba(24,24,27,0.26)]">
                  {hasHeroResults ? (
                    <div className="divide-y divide-zinc-100">
                      {heroSearchResults.livers.length > 0 && (
                        <div>
                          <div className="bg-zinc-50 px-3 py-1.5 text-[10px] font-bold text-zinc-400">
                            ライバー
                          </div>
                          {heroSearchResults.livers.map((l) => (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => {
                                setHeroSearchOpen(false);
                                setHeroQuery("");
                                onNavigate(`/livers/${l.slug}`);
                              }}
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-zinc-50"
                            >
                              <LiverAvatar
                                name={l.nameJa}
                                avatarUrl={l.avatarUrl}
                                colorHex={l.colorHex}
                                oshiMark={l.oshiMark}
                                size="sm"
                                graduated={l.status === "graduated"}
                              />
                              <span className="min-w-0 truncate font-bold text-zinc-900">
                                {l.nameJa}
                              </span>
                              <BranchBadge branch={l.branch} size="xs" className="ml-auto" />
                            </button>
                          ))}
                        </div>
                      )}
                      {heroSearchResults.groups.length > 0 && (
                        <div>
                          <div className="bg-zinc-50 px-3 py-1.5 text-[10px] font-bold text-zinc-400">
                            ユニット・同期
                          </div>
                          {heroSearchResults.groups.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => {
                                setHeroSearchOpen(false);
                                setHeroQuery("");
                                onNavigate(`/units/${g.slug}`);
                              }}
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-zinc-50"
                            >
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                                style={{ backgroundColor: g.colorHex }}
                              >
                                <Users className="h-3.5 w-3.5" />
                              </span>
                              <span className="min-w-0 truncate font-bold text-zinc-900">
                                {g.nameJa}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {heroSearchResults.events.length > 0 && (
                        <div>
                          <div className="bg-zinc-50 px-3 py-1.5 text-[10px] font-bold text-zinc-400">
                            大型企画
                          </div>
                          {heroSearchResults.events.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => {
                                setHeroSearchOpen(false);
                                setHeroQuery("");
                                onNavigate(`/events/${ev.slug}`);
                              }}
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-zinc-50"
                            >
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                                style={{ backgroundColor: ev.colorHex }}
                              >
                                <Trophy className="h-3.5 w-3.5" />
                              </span>
                              <span className="min-w-0 truncate font-bold text-zinc-900">
                                {ev.nameJa}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="px-4 py-3 text-xs text-zinc-500">
                      該当する項目が見つかりませんでした
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate("/graph")}
                className="pressable inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800"
              >
                <Network className="h-4 w-4 text-zinc-300" />
                相関グラフ
              </button>
              <button
                type="button"
                onClick={onOpenOshi}
                className="pressable inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 shadow-[0_1px_2px_rgba(24,24,27,0.03)] hover:border-rose-300 hover:bg-rose-50"
              >
                <Heart
                  className={`h-4 w-4 ${oshiIds.length > 0 ? "fill-rose-500 text-rose-500" : "text-rose-500"}`}
                />
                {oshiIds.length > 0
                  ? `マイ推し (${oshiIds.length})`
                  : "マイ推し登録"}
              </button>
            </div>
          </div>

          {/* Right constellation */}
          <div className="min-w-0 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl bg-[#0C0C0E] p-2.5 shadow-[0_18px_42px_-18px_rgba(9,9,11,0.58)] ring-1 ring-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-2 pt-0.5">
                <div className="flex min-w-0 items-center gap-2">
                  {oshiIds.length > 0 && (
                    <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-400 text-rose-400" />
                  )}
                  <span
                    key={activeAnchor?.id ?? "none"}
                    className="tab-panel-enter truncate text-xs font-bold text-white"
                  >
                    {activeAnchor ? `${activeAnchor.nameJa} のつながり` : "つながりマップ"}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {anchorCandidates.length > 1 && (
                    <button
                      type="button"
                      onClick={handleCycleAnchor}
                      className="pressable inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-zinc-200 hover:bg-white/20"
                    >
                      <Shuffle
                        key={shuffleKey}
                        className={`h-3 w-3 ${shuffleKey > 0 ? "shuffle-spin" : ""}`}
                      />
                      切替
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate("/graph")}
                    className="group inline-flex items-center gap-0.5 text-[11px] font-semibold text-sky-300 transition hover:text-white hover:underline"
                  >
                    <span>全体</span>
                    <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                  </button>
                </div>
              </div>

              <KnowledgeGraphCanvas
                nodes={constellation.nodes}
                edges={constellation.edges}
                selectedNodeId={activeAnchor?.id}
                darkTheme
                height={300}
                hideLegend
                hideZoomControls
                onSelectNode={(node) => {
                  if (node) onNavigate(`/livers/${node.slug}`);
                }}
                onSelectEdge={(edge) => {
                  if (edge) onNavigate(`/pairs/${edge.source}/${edge.target}`);
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Real-time LIVE Now / Upcoming */}
      {totalLiveNow > 0 ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radio className="h-5 w-5 animate-pulse text-rose-500" />
              <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950">
                現在配信中のライブ
              </h2>
              <span className="tabular-nums rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                {totalLiveNow}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {oshiIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyOshiCircle((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    onlyOshiCircle
                      ? "bg-rose-600 text-white shadow-sm"
                      : "border border-zinc-900/10 bg-white text-zinc-700 hover:border-rose-300 hover:text-rose-700"
                  }`}
                >
                  <Heart
                    className={`h-3 w-3 ${onlyOshiCircle ? "fill-white" : "text-rose-500"}`}
                  />
                  推し圏内のみ
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate("/live")}
                className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:underline"
              >
                すべて見る →
              </button>
            </div>
          </div>
          {liveNowItems.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {liveNowItems.map((item) => (
                <LiveStreamCard
                  key={item.id}
                  item={item}
                  liver={item.liverId ? liverMap.get(item.liverId) : undefined}
                  isOshi={Boolean(item.liverId && oshiSet.has(item.liverId))}
                  inOshiCircle={Boolean(item.liverId && oshiCircle.has(item.liverId))}
                  onSelectLiver={(slug) => onNavigate(`/livers/${slug}`)}
                  onSelectGameTag={handleJumpToGame}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-6 text-center text-xs font-semibold text-zinc-500">
              推し圏内で現在配信中の枠はありません（全体では{totalLiveNow}枠配信中）。
              <button
                type="button"
                onClick={() => onNavigate("/live")}
                className="ml-2 font-bold text-rose-600 hover:underline"
              >
                一覧を見る →
              </button>
            </div>
          )}
        </section>
      ) : allLiveAndUpcoming.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radio className="h-5 w-5 text-rose-500" />
              <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950">
                LIVE・本日の配信予定
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyOshiCircle((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  onlyOshiCircle
                    ? "bg-rose-600 text-white shadow-sm"
                    : "border border-zinc-900/10 bg-white text-zinc-700 hover:border-rose-300 hover:text-rose-700"
                }`}
              >
                <Heart
                  className={`h-3 w-3 ${onlyOshiCircle ? "fill-white" : "text-rose-500"}`}
                />
                推し圏内のみ
              </button>
              <button
                type="button"
                onClick={() => navigateToScheduleTab("live", onNavigate)}
                className="text-xs font-semibold text-zinc-600 hover:text-zinc-950 hover:underline"
              >
                すべて見る →
              </button>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {liveAndUpcoming.map((stream) => (
              <StreamCard
                key={stream.id}
                stream={stream}
                liverMap={liverMap}
                inOshiCircle={stream.participantIds.some((id) => oshiCircle.has(id))}
                onSelectLiver={(slug) => onNavigate(`/livers/${slug}`)}
                onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                onSelectGameTag={handleJumpToGame}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. Latest Streams / Videos / Shorts (highest priority for fans) */}
      {latestArchives.length > 0 && (
        <Reveal>
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="h-4.5 w-4.5 text-zinc-500" />
                <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950 sm:text-xl">
                  最新の配信・動画・ショート
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                {oshiIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOnlyOshiArchives((v) => !v)}
                    className={`pressable inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                      onlyOshiArchives
                        ? "bg-rose-600 text-white shadow-sm"
                        : "border border-zinc-900/10 bg-white text-zinc-700 hover:border-rose-300 hover:text-rose-700"
                    }`}
                  >
                    <Heart
                      className={`h-3 w-3 ${onlyOshiArchives ? "fill-white" : "text-rose-500"}`}
                    />
                    推し圏内のみ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigateToScheduleTab("archives", onNavigate)}
                  className="group inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-600 transition hover:text-zinc-950 hover:underline"
                >
                  <span>もっと見る</span>
                  <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {latestArchives.map((stream, idx) => (
                <div
                  key={stream.id}
                  className="stagger-item flex"
                  style={{ "--stagger-i": idx } as React.CSSProperties}
                >
                  <div className="flex w-full flex-col [&>article]:flex-1">
                    <StreamCard
                      stream={stream}
                      liverMap={liverMap}
                      inOshiCircle={stream.participantIds.some((id) => oshiCircle.has(id))}
                      onSelectLiver={(slug) => onNavigate(`/livers/${slug}`)}
                      onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                      onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                      onSelectGameTag={handleJumpToGame}
                    />
                  </div>
                </div>
              ))}
            </div>

            {popularGameTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="mr-1 text-[11px] font-semibold text-zinc-400">
                  人気ゲーム:
                </span>
                {popularGameTags.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleJumpToGame(tag)}
                    className="pressable inline-flex max-w-full items-center gap-1 rounded-full border border-zinc-900/10 bg-white px-3 py-1 text-[11px] font-semibold text-zinc-700 hover:border-zinc-900/25 hover:bg-zinc-950 hover:text-white"
                  >
                    <span className="truncate">{tag}</span>
                    <span className="tabular-nums shrink-0 opacity-60">{count}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </Reveal>
      )}

      {/* 4. Bento Pulse Grid: Notable Connections + Birthdays */}
      <Reveal delayMs={40}>
        <section className="grid gap-5 lg:grid-cols-12">
        <div className="editorial-card min-w-0 space-y-4 rounded-3xl p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Flame className="h-4.5 w-4.5 shrink-0 text-amber-500" />
              <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950">
                注目のつながり・話題
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="注目トピック種別"
              className="flex flex-wrap gap-1 rounded-full bg-zinc-900/[0.05] p-1 text-[11px] font-semibold"
            >
              <button
                type="button"
                role="tab"
                aria-selected={pulseTab === "collab"}
                onClick={() => setPulseTab("collab")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                  pulseTab === "collab"
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                <span>初コラボ・再会</span>
                <span className={`tabular-nums text-[10px] ${pulseTab === "collab" ? "text-zinc-300" : "text-zinc-400"}`}>
                  {collabInsights.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pulseTab === "topic"}
                onClick={() => setPulseTab("topic")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                  pulseTab === "topic"
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                <span>話題のゲームハブ</span>
                <span className={`tabular-nums text-[10px] ${pulseTab === "topic" ? "text-zinc-300" : "text-zinc-400"}`}>
                  {topicInsights.length}
                </span>
              </button>
            </div>
          </div>

          {pulseTab === "collab" ? (
            <div key="collab" className="tab-panel-enter space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {displayedCollabs.map((ins, idx) => {
                  const pairLivers = ins.liverIds
                    .slice(0, 2)
                    .map((id) => liverMap.get(id))
                    .filter((l): l is Liver => Boolean(l));
                  const isClickablePair = pairLivers.length >= 2;
                  return (
                    <button
                      key={ins.id}
                      type="button"
                      onClick={() => {
                        if (isClickablePair) {
                          onNavigate(`/pairs/${pairLivers[0].slug}/${pairLivers[1].slug}`);
                        }
                      }}
                      style={{ "--stagger-i": idx } as React.CSSProperties}
                      className="stagger-item pressable group relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-zinc-900/[0.08] bg-zinc-50/40 p-4 text-left hover:-translate-y-0.5 hover:border-zinc-900/20 hover:bg-white hover:shadow-[0_12px_28px_-16px_rgba(24,24,27,0.18)]"
                    >
                      <div
                        className="absolute inset-y-3 left-0 w-[3px] rounded-r-full"
                        style={{ backgroundColor: ins.accentHex }}
                      />
                      <div className="space-y-2.5 pl-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center -space-x-2">
                            {pairLivers.map((liver) => (
                              <LiverAvatar
                                key={liver.id}
                                name={liver.nameJa}
                                avatarUrl={liver.avatarUrl}
                                colorHex={liver.colorHex}
                                oshiMark={liver.oshiMark}
                                size="sm"
                                graduated={liver.status === "graduated"}
                              />
                            ))}
                          </div>
                          <span
                            className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: ins.accentHex }}
                          >
                            {ins.badge}
                          </span>
                        </div>
                        <div>
                          <h3 className="text-sm font-bold leading-snug text-zinc-900">
                            {ins.titleJa}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                            {ins.bodyJa}
                          </p>
                        </div>
                      </div>
                      {isClickablePair && (
                        <div className="mt-3 flex items-center justify-end pl-1 text-[11px] font-semibold text-zinc-900 group-hover:underline">
                          <span>ペア年表 →</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {collabInsights.length > INITIAL_COLLAB_COUNT && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setCollabExpanded((v) => !v)}
                    className="pressable rounded-full border border-zinc-900/10 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 hover:border-zinc-900/25 hover:bg-zinc-50"
                  >
                    {collabExpanded
                      ? "折りたたむ"
                      : `さらに表示（残り ${remainingCollabs} 件）`}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div key="topic" className="tab-panel-enter grid gap-3 sm:grid-cols-2">
              {topicInsights.map((ins) => {
                const gameName = extractTopicGame(ins.titleJa);
                const avatars = ins.liverIds
                  .slice(0, 6)
                  .map((id) => liverMap.get(id))
                  .filter((l): l is Liver => Boolean(l));
                const extraCount = Math.max(0, ins.liverIds.length - avatars.length);
                return (
                  <button
                    key={ins.id}
                    type="button"
                    onClick={() => handleJumpToGame(gameName)}
                    className="group flex flex-col justify-between gap-3 rounded-2xl border border-zinc-900/[0.08] bg-zinc-50/40 p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-zinc-900/20 hover:bg-white hover:shadow-[0_12px_28px_-16px_rgba(24,24,27,0.18)]"
                  >
                    <div className="space-y-2">
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: ins.accentHex }}
                      >
                        {ins.badge}
                      </span>
                      <h3 className="text-base font-bold text-zinc-900">
                        {gameName}
                      </h3>
                      <p className="text-xs leading-relaxed text-zinc-500">{ins.bodyJa}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center -space-x-2">
                        {avatars.map((liver) => (
                          <LiverAvatar
                            key={liver.id}
                            name={liver.nameJa}
                            avatarUrl={liver.avatarUrl}
                            colorHex={liver.colorHex}
                            oshiMark={liver.oshiMark}
                            size="sm"
                            graduated={liver.status === "graduated"}
                          />
                        ))}
                        {extraCount > 0 && (
                          <span className="tabular-nums inline-flex h-6 items-center justify-center rounded-full bg-zinc-200 px-1.5 text-[10px] font-bold text-zinc-700 ring-2 ring-white">
                            +{extraCount}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-zinc-900 group-hover:underline">
                        配信一覧 →
                      </span>
                    </div>
                  </button>
                );
              })}
              {topicInsights.length === 0 && (
                <p className="col-span-full py-6 text-center text-xs text-zinc-500">
                  現在表示できるゲームハブはありません。
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right 4 cols: Upcoming birthdays */}
        <aside className="flex min-w-0 flex-col justify-between gap-4 rounded-3xl border border-rose-200/60 bg-gradient-to-b from-rose-50/50 via-white to-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.03),0_10px_24px_-18px_rgba(244,63,94,0.16)] lg:col-span-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-zinc-950">
                <Cake className="h-4.5 w-4.5 shrink-0 text-rose-500" />
                <span>誕生日</span>
              </h2>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-600 ring-1 ring-rose-200">
                30日以内
              </span>
            </div>

            {upcomingBirthdays.length > 0 ? (
              <div className="space-y-2">
                {upcomingBirthdays.map(({ liver, daysUntil }) => {
                  const isToday = daysUntil === 0;
                  return (
                    <button
                      key={liver.id}
                      type="button"
                      onClick={() => onNavigate(`/livers/${liver.slug}`)}
                      className={`flex w-full min-w-0 items-center gap-2.5 rounded-2xl border p-2.5 text-left transition hover:shadow-sm ${
                        isToday
                          ? "border-rose-300 bg-rose-50/80 hover:border-rose-400"
                          : "border-zinc-900/[0.06] bg-white hover:border-rose-200"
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
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-zinc-900">
                            {liver.nameJa}
                          </span>
                          <BranchBadge branch={liver.branch} size="xs" />
                        </div>
                        <div className="tabular-nums text-[10px] font-medium text-zinc-400">
                          {liver.birthday.replace("-", "/")}
                        </div>
                      </div>
                      <span
                        className={`tabular-nums shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isToday
                            ? "bg-rose-600 text-white"
                            : "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70"
                        }`}
                      >
                        {isToday ? "今日！" : `あと${daysUntil}日`}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-rose-200 bg-white/80 p-6 text-center text-xs text-zinc-500">
                直近30日以内の誕生日はありません。
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigateToScheduleTab("birthdays", onNavigate)}
            className="pressable group w-full rounded-full border border-rose-200 bg-white py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            カレンダーを見る <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">→</span>
          </button>
        </aside>
        </section>
      </Reveal>

      {/* 5. Oshi Recommendations OR compact 1-row quick pick */}
      {oshiIds.length === 0 ? (
        <Reveal delayMs={60}>
          <section className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200/60 bg-gradient-to-r from-rose-50/60 via-white to-white px-4 py-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
            <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
            マイ推しを登録:
          </span>
          {onboardingLivers.map((liver) => (
            <button
              key={liver.id}
              type="button"
              onClick={() => onToggleOshi(liver.id)}
              className="pressable inline-flex items-center gap-1.5 rounded-full border border-zinc-900/10 bg-white py-1 pl-1 pr-2.5 text-xs font-semibold text-zinc-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              <LiverAvatar
                name={liver.nameJa}
                avatarUrl={liver.avatarUrl}
                colorHex={liver.colorHex}
                oshiMark={liver.oshiMark}
                size="xs"
                graduated={false}
              />
              <span>{liver.nameJa}</span>
              <Plus className="h-3 w-3 text-rose-500" />
            </button>
          ))}
          </section>
        </Reveal>
      ) : (
        oshiRecommendations.length > 0 && (
          <Reveal delayMs={60}>
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <Compass className="h-4.5 w-4.5 text-zinc-500" />
                <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950 sm:text-xl">
                  マイ推しからのおすすめ
                </h2>
                <div className="flex items-center -space-x-1.5">
                  {registeredOshiLivers.slice(0, 5).map((l) => (
                    <LiverAvatar
                      key={l.id}
                      name={l.nameJa}
                      avatarUrl={l.avatarUrl}
                      colorHex={l.colorHex}
                      oshiMark={l.oshiMark}
                      size="xs"
                      graduated={l.status === "graduated"}
                    />
                  ))}
                  {registeredOshiLivers.length > 5 && (
                    <span className="tabular-nums inline-flex h-4 items-center rounded-full bg-rose-100 px-1 text-[9px] font-bold text-rose-700">
                      +{registeredOshiLivers.length - 5}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenOshi}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50"
              >
                <Heart className="h-3 w-3 fill-rose-500 text-rose-500" />
                {`編集 (${oshiIds.length})`}
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {oshiRecommendations.map(({ liver, viaOshi, edge }, idx) => (
                <div
                  key={liver.id}
                  style={{ "--stagger-i": idx } as React.CSSProperties}
                  className="stagger-item editorial-card editorial-card-hover flex flex-col justify-between gap-3 rounded-2xl p-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3">
                      <LiverAvatar
                        name={liver.nameJa}
                        avatarUrl={liver.avatarUrl}
                        colorHex={liver.colorHex}
                        oshiMark={liver.oshiMark}
                        size="md"
                        graduated={liver.status === "graduated"}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-zinc-900">
                            {liver.nameJa}
                          </span>
                          <BranchBadge branch={liver.branch} size="xs" />
                        </div>
                        <p className="truncate text-[11px] font-medium text-rose-600">
                          {`${viaOshi.nameJa} とつながり`}
                        </p>
                      </div>
                    </div>

                    {(edge.qualifiers ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {edge.qualifiers.slice(0, 2).map((q) => (
                          <RelationQualifierBadge key={q.id} qualifier={q} compact />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 border-t border-zinc-900/[0.06] pt-2.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/livers/${liver.slug}`)}
                      className="flex-1 rounded-full border border-zinc-900/10 bg-zinc-50 py-1.5 text-zinc-700 transition hover:bg-zinc-100"
                    >
                      詳細
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/pairs/${viaOshi.slug}/${liver.slug}`)}
                      className="pressable flex-1 rounded-full bg-zinc-950 py-1.5 text-white hover:bg-zinc-800"
                    >
                      ペア年表 →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
          </Reveal>
        )
      )}
    </div>
  );
}
