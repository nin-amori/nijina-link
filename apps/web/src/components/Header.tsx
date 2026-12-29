import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  BarChart3,
  Calendar,
  Film,
  Heart,
  Home,
  Network,
  Plus,
  Search,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import { LiverAvatar } from "./LiverAvatar";
import { BrandLogo } from "./BrandLogo";
import { BranchBadge } from "./BranchBadge";

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  oshiCount: number;
  onOpenOshi?: () => void;
  onOpenSubmit: () => void;
  livers: Liver[];
  groups?: GraphSnapshot["groups"];
  events?: GraphSnapshot["events"];
  streams?: GraphSnapshot["streams"];
}

export function Header({
  currentPath,
  onNavigate,
  oshiCount,
  onOpenOshi,
  onOpenSubmit,
  livers,
  groups = [],
  events = [],
  streams = [],
}: HeaderProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = searchRef.current?.contains(target) ?? false;
      const inMobile = mobileSearchRef.current?.contains(target) ?? false;
      const inToggle = mobileToggleRef.current?.contains(target) ?? false;
      if (!inDesktop && !inMobile && !inToggle) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onGlobalKeyDown = (e: globalThis.KeyboardEvent) => {
      const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      const isSlash = e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey;
      if (!isCmdK && !isSlash) return;

      if (isSlash) {
        const el = document.activeElement as HTMLElement | null;
        if (el) {
          const tag = el.tagName;
          if (
            tag === "INPUT" ||
            tag === "TEXTAREA" ||
            tag === "SELECT" ||
            el.isContentEditable
          ) {
            return;
          }
        }
      }

      e.preventDefault();
      if (window.innerWidth >= 640) {
        setOpen(true);
        desktopInputRef.current?.focus();
      } else {
        setMobileSearchOpen(true);
        setOpen(true);
        mobileInputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onGlobalKeyDown);
    return () => document.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  const { liverMatches, groupMatches, eventMatches, streamMatches, topPath } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        liverMatches: [] as Liver[],
        groupMatches: [] as GraphSnapshot["groups"],
        eventMatches: [] as GraphSnapshot["events"],
        streamMatches: [] as GraphSnapshot["streams"],
        topPath: null as string | null,
      };
    }

    const matchedLivers = livers
      .filter((l) => {
        if (l.nameJa.toLowerCase().includes(q)) return true;
        if (l.nameEn.toLowerCase().includes(q)) return true;
        if (l.slug.toLowerCase().includes(q)) return true;
        return l.aliases.some((a) => a.toLowerCase().includes(q));
      })
      .slice(0, 5);

    const matchedGroups = groups
      .filter((g) => {
        if (g.nameJa.toLowerCase().includes(q)) return true;
        if (g.nameEn.toLowerCase().includes(q)) return true;
        return g.slug.toLowerCase().includes(q);
      })
      .slice(0, 3);

    const matchedEvents = events
      .filter((ev) => {
        if (ev.nameJa.toLowerCase().includes(q)) return true;
        if (ev.nameEn.toLowerCase().includes(q)) return true;
        return ev.slug.toLowerCase().includes(q);
      })
      .slice(0, 2);

    const matchedStreams = streams
      .filter((s) => {
        if (s.isMembersOnly) return false;
        if (s.title.toLowerCase().includes(q)) return true;
        return (s.gameTag ?? "").toLowerCase().includes(q);
      })
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 3);

    const first =
      matchedLivers.length > 0
        ? `/livers/${matchedLivers[0].slug}`
        : matchedGroups.length > 0
          ? `/units/${matchedGroups[0].slug}`
          : matchedEvents.length > 0
            ? `/events/${matchedEvents[0].slug}`
            : matchedStreams.length > 0
              ? `/streams/${encodeURIComponent(matchedStreams[0].id)}`
              : null;

    return {
      liverMatches: matchedLivers,
      groupMatches: matchedGroups,
      eventMatches: matchedEvents,
      streamMatches: matchedStreams,
      topPath: first,
    };
  }, [query, livers, groups, events, streams]);

  const isQueryEmpty = query.trim().length === 0;

  const quickJumpItems = useMemo(
    () => [
      { path: "/livers", label: "ライバー一覧", icon: User },
      { path: "/graph", label: "相関グラフ", icon: Network },
      { path: "/stats", label: "統計・ランキング", icon: BarChart3 },
      { path: "/schedule", label: "配信アーカイブ", icon: Calendar },
      { path: "/units", label: "ユニット・同期", icon: Users },
      { path: "/events", label: "大型企画", icon: Trophy },
    ],
    []
  );

  const navPaths = useMemo(() => {
    if (isQueryEmpty) {
      return quickJumpItems.map((item) => item.path);
    }
    return [
      ...liverMatches.map((l) => `/livers/${l.slug}`),
      ...groupMatches.map((g) => `/units/${g.slug}`),
      ...eventMatches.map((ev) => `/events/${ev.slug}`),
      ...streamMatches.map((s) => `/streams/${encodeURIComponent(s.id)}`),
    ];
  }, [isQueryEmpty, quickJumpItems, liverMatches, groupMatches, eventMatches, streamMatches]);

  const safeActiveIndex =
    navPaths.length > 0 ? Math.min(activeIndex, navPaths.length - 1) : -1;

  const hasResults =
    liverMatches.length > 0 ||
    groupMatches.length > 0 ||
    eventMatches.length > 0 ||
    streamMatches.length > 0;

  const selectResult = (path: string) => {
    onNavigate(path);
    setQuery("");
    setActiveIndex(0);
    setOpen(false);
    setMobileSearchOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>, isMobile = false) => {
    if (e.key === "Escape") {
      setOpen(false);
      if (isMobile) setMobileSearchOpen(false);
      e.currentTarget.blur();
    } else if (e.key === "ArrowDown") {
      if (navPaths.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev + 1) % navPaths.length);
    } else if (e.key === "ArrowUp") {
      if (navPaths.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev - 1 + navPaths.length) % navPaths.length);
    } else if (e.key === "Enter") {
      const targetPath =
        safeActiveIndex >= 0 && navPaths[safeActiveIndex]
          ? navPaths[safeActiveIndex]
          : topPath;
      if (targetPath) {
        e.preventDefault();
        selectResult(targetPath);
      }
    }
  };

  const groupKindLabel = (kind: GraphSnapshot["groups"][number]["kind"]) => {
    if (kind === "wave") return "同期";
    if (kind === "official_unit") return "公式";
    return "非公式";
  };

  const renderQuickJump = () => (
    <div className="py-1">
      <div className="bg-slate-50/80 px-3 py-1 text-[10px] font-bold tracking-wide text-slate-400">
        クイック移動
      </div>
      {quickJumpItems.map((item, idx) => {
        const Icon = item.icon;
        const isActive = safeActiveIndex === idx;
        return (
          <button
            key={item.path}
            type="button"
            onMouseEnter={() => setActiveIndex(idx)}
            onClick={() => selectResult(item.path)}
            className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition ${
              isActive ? "bg-indigo-50 ring-1 ring-inset ring-indigo-200" : "hover:bg-indigo-50"
            }`}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 truncate font-bold text-slate-900">
              {item.label}
            </span>
            <span className="ml-auto shrink-0 font-mono text-[10px] text-slate-400">
              {item.path}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderResults = () => {
    if (!hasResults) {
      return (
        <div className="px-3 py-2.5 text-xs text-slate-500">
          該当する項目が見つかりません
        </div>
      );
    }

    const groupOffset = liverMatches.length;
    const eventOffset = liverMatches.length + groupMatches.length;
    const streamOffset = liverMatches.length + groupMatches.length + eventMatches.length;

    return (
      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
        {liverMatches.length > 0 && (
          <div>
            <div className="bg-slate-50/80 px-3 py-1 text-[10px] font-bold tracking-wide text-slate-400">
              ライバー
            </div>
            {liverMatches.map((liver, idx) => {
              const isActive = safeActiveIndex === idx;
              return (
                <button
                  key={liver.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectResult(`/livers/${liver.slug}`)}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition ${
                    isActive
                      ? "bg-indigo-50 ring-1 ring-inset ring-indigo-200"
                      : "hover:bg-indigo-50"
                  }`}
                >
                  <LiverAvatar
                    name={liver.nameJa}
                    avatarUrl={liver.avatarUrl}
                    colorHex={liver.colorHex}
                    oshiMark={liver.oshiMark}
                    size="sm"
                    graduated={liver.status === "graduated"}
                  />
                  <span className="min-w-0 truncate font-bold text-slate-900">
                    {liver.nameJa}
                  </span>
                  {liver.status === "graduated" ? (
                    <span className="ml-auto shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                      卒業
                    </span>
                  ) : (
                    <BranchBadge branch={liver.branch} size="xs" className="ml-auto" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {groupMatches.length > 0 && (
          <div>
            <div className="bg-slate-50/80 px-3 py-1 text-[10px] font-bold tracking-wide text-slate-400">
              ユニット・同期
            </div>
            {groupMatches.map((group, idx) => {
              const flatIdx = groupOffset + idx;
              const isActive = safeActiveIndex === flatIdx;
              return (
                <button
                  key={group.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(flatIdx)}
                  onClick={() => selectResult(`/units/${group.slug}`)}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition ${
                    isActive
                      ? "bg-indigo-50 ring-1 ring-inset ring-indigo-200"
                      : "hover:bg-indigo-50"
                  }`}
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: group.colorHex }}
                  >
                    <Users className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 truncate font-bold text-slate-900">
                    {group.nameJa}
                  </span>
                  <span className="ml-auto shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                    {groupKindLabel(group.kind)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {eventMatches.length > 0 && (
          <div>
            <div className="bg-slate-50/80 px-3 py-1 text-[10px] font-bold tracking-wide text-slate-400">
              大型企画
            </div>
            {eventMatches.map((ev, idx) => {
              const flatIdx = eventOffset + idx;
              const isActive = safeActiveIndex === flatIdx;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(flatIdx)}
                  onClick={() => selectResult(`/events/${ev.slug}`)}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition ${
                    isActive
                      ? "bg-indigo-50 ring-1 ring-inset ring-indigo-200"
                      : "hover:bg-indigo-50"
                  }`}
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: ev.colorHex }}
                  >
                    <Trophy className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 truncate font-bold text-slate-900">
                    {ev.nameJa}
                  </span>
                  <span className="ml-auto shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                    {ev.startDate}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {streamMatches.length > 0 && (
          <div>
            <div className="bg-slate-50/80 px-3 py-1 text-[10px] font-bold tracking-wide text-slate-400">
              公開配信・動画
            </div>
            {streamMatches.map((stream, idx) => {
              const flatIdx = streamOffset + idx;
              const isActive = safeActiveIndex === flatIdx;
              return (
                <button
                  key={stream.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(flatIdx)}
                  onClick={() => selectResult(`/streams/${encodeURIComponent(stream.id)}`)}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition ${
                    isActive
                      ? "bg-indigo-50 ring-1 ring-inset ring-indigo-200"
                      : "hover:bg-indigo-50"
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                    <Film className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 truncate font-bold text-slate-900">
                    {stream.title}
                  </span>
                  {stream.gameTag && (
                    <span className="ml-auto shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                      {stream.gameTag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const navItems = [
    {
      path: "/",
      label: "ホーム",
      icon: Home,
      isActive: (p: string) => p === "/",
    },
    {
      path: "/graph",
      label: "グラフ・統計",
      icon: Network,
      isActive: (p: string) => p === "/graph" || p === "/stats",
    },
    {
      path: "/livers",
      label: "ライバー",
      icon: User,
      isActive: (p: string) =>
        p === "/livers" || p.startsWith("/livers/") || p.startsWith("/pairs/"),
    },
    {
      path: "/schedule",
      label: "配信・予定",
      icon: Calendar,
      isActive: (p: string) => p === "/schedule" || p.startsWith("/streams/"),
    },
    {
      path: "/units",
      label: "ユニット・企画",
      icon: Users,
      isActive: (p: string) =>
        p === "/units" ||
        p.startsWith("/units/") ||
        p === "/events" ||
        p.startsWith("/events/"),
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-zinc-900/[0.06] bg-[#F7F7F5]/85 backdrop-blur-xl">
        <div className="rainbow-border h-[2px] w-full" />
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6">
          <button
            onClick={() => onNavigate("/")}
            className="flex shrink-0 items-center transition hover:opacity-80"
            aria-label="にじナ！ ホーム"
          >
            <BrandLogo />
          </button>

          <nav aria-label="メインナビゲーション" className="hidden shrink-0 items-center gap-0.5 rounded-full border border-zinc-900/[0.06] bg-white/75 p-1 shadow-[0_1px_2px_rgba(24,24,27,0.03)] lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.isActive(currentPath);
              return (
                <button
                  key={item.path}
                  onClick={() => onNavigate(item.path)}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
                    active
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-950"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-white" : "text-zinc-400"}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Desktop / Tablet Omni-Search */}
            <div ref={searchRef} className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                ref={desktopInputRef}
                type="search"
                value={query}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                }}
                onKeyDown={(e) => handleKeyDown(e, false)}
                placeholder="検索..."
                aria-label="全体検索"
                className={`w-36 rounded-full border border-zinc-900/10 bg-white/90 py-1.5 pl-8 text-xs font-medium text-zinc-900 outline-none transition focus:w-48 focus:border-zinc-900/30 focus:bg-white focus:ring-2 focus:ring-zinc-900/5 xl:w-40 xl:focus:w-48 ${
                  !query && !open ? "pr-7" : "pr-3"
                }`}
              />
              {!query && !open && (
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold leading-none text-zinc-400">
                  /
                </kbd>
              )}
              {open && (
                <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-zinc-900/10 bg-white shadow-[0_16px_40px_-16px_rgba(24,24,27,0.22)]">
                  {isQueryEmpty ? renderQuickJump() : renderResults()}
                </div>
              )}
            </div>

            {/* Mobile Search Toggle */}
            <button
              ref={mobileToggleRef}
              type="button"
              onClick={() => {
                setMobileSearchOpen((prev) => {
                  const next = !prev;
                  if (next) setOpen(true);
                  return next;
                });
              }}
              aria-label="検索を開く"
              aria-expanded={mobileSearchOpen}
              className="flex shrink-0 items-center justify-center rounded-full border border-zinc-900/10 bg-white p-1.5 text-zinc-700 transition hover:bg-zinc-50 sm:hidden"
            >
              {mobileSearchOpen ? (
                <X className="h-4 w-4 shrink-0" />
              ) : (
                <Search className="h-4 w-4 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenOshi}
              aria-label={`マイ推し管理（${oshiCount}名）`}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-rose-200/80 bg-white px-2 py-1 text-xs font-semibold text-rose-700 shadow-[0_1px_2px_rgba(24,24,27,0.03)] transition hover:border-rose-300 hover:bg-rose-50 sm:px-2.5"
            >
              <Heart
                className={`h-3.5 w-3.5 shrink-0 ${oshiCount > 0 ? "fill-rose-500 text-rose-500" : "text-rose-500"}`}
              />
              <span className="hidden xl:inline">マイ推し</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  oshiCount > 0 ? "bg-rose-500 text-white" : "bg-rose-50 text-rose-700"
                }`}
              >
                {oshiCount}
              </span>
            </button>

            <button
              onClick={onOpenSubmit}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-zinc-800 sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">情報提供</span>
            </button>
          </div>
        </div>

        {/* Mobile Omni-Search Drawer */}
        {mobileSearchOpen && (
          <div
            ref={mobileSearchRef}
            className="border-t border-zinc-900/[0.06] bg-white/95 px-4 py-2.5 sm:hidden"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                ref={mobileInputRef}
                type="search"
                value={query}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                }}
                onKeyDown={(e) => handleKeyDown(e, true)}
                placeholder="ライバー・ユニット・企画を検索..."
                aria-label="全体検索"
                className="w-full rounded-full border border-zinc-900/10 bg-zinc-50 py-2 pl-10 pr-4 text-sm font-medium text-zinc-900 outline-none transition focus:border-zinc-900/30 focus:bg-white"
              />
              {open && (
                <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-zinc-900/10 bg-white shadow-xl">
                  {isQueryEmpty ? renderQuickJump() : renderResults()}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile / Tablet Fixed Bottom Navigation */}
      <nav
        aria-label="モバイルナビゲーション"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-zinc-900/[0.08] bg-white/92 px-1 pb-[max(env(safe-area-inset-bottom),0.35rem)] pt-1.5 backdrop-blur-xl lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive(currentPath);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 transition ${
                active
                  ? "text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-800"
              }`}
            >
              {active && (
                <span className="absolute -top-1.5 h-[2px] w-6 rounded-full bg-zinc-950" />
              )}
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className={`max-w-full truncate text-[10px] tracking-tight ${active ? "font-bold" : "font-medium"}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
