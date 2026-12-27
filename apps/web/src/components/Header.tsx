import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Globe, Heart, Home, Network, Plus, Search, Users } from "lucide-react";
import type { Liver } from "@nijina/schema";
import { displayName, type Lang } from "../lib/api";
import { LiverAvatar } from "./LiverAvatar";

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  lang: Lang;
  onToggleLang: () => void;
  oshiCount: number;
  onOpenSubmit: () => void;
  livers: Liver[];
}

export function Header({
  currentPath,
  onNavigate,
  lang,
  onToggleLang,
  oshiCount,
  onOpenSubmit,
  livers,
}: HeaderProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return livers
      .filter((l) => {
        if (l.nameJa.toLowerCase().includes(q)) return true;
        if (l.nameEn.toLowerCase().includes(q)) return true;
        if (l.slug.toLowerCase().includes(q)) return true;
        return l.aliases.some((a) => a.toLowerCase().includes(q));
      })
      .slice(0, 7);
  }, [query, livers]);

  const navItems = [
    { path: "/", labelJa: "ホーム", labelEn: "Home", icon: Home },
    { path: "/graph", labelJa: "関係性グラフ", labelEn: "Graph", icon: Network },
    { path: "/schedule", labelJa: "予定・記念日", labelEn: "Schedule", icon: Calendar },
    { path: "/units", labelJa: "ユニット・企画", labelEn: "Units", icon: Users },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="rainbow-border h-1 w-full" />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          onClick={() => onNavigate("/")}
          className="flex shrink-0 items-center gap-2.5 text-left transition hover:opacity-85"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-pink-500 text-sm font-black text-white shadow-sm">
            虹
          </span>
          <div className="whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                にじナ！
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                UNOFFICIAL
              </span>
            </div>
            <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
              nijina.link — {lang === "ja" ? "つながりが見える活動DB" : "Knowledge Graph Hub"}
            </p>
          </div>
        </button>

        <nav className="hidden shrink-0 items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.path === "/" ? currentPath === "/" : currentPath.startsWith(item.path);
            return (
              <button
                key={item.path}
                onClick={() => onNavigate(item.path)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {lang === "ja" ? item.labelJa : item.labelEn}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {/* Quick Search */}
          <div ref={searchRef} className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setOpen(false);
                } else if (e.key === "Enter" && matches.length > 0) {
                  onNavigate(`/livers/${matches[0].slug}`);
                  setQuery("");
                  setOpen(false);
                }
              }}
              placeholder={lang === "ja" ? "検索..." : "Search..."}
              aria-label={lang === "ja" ? "ライバー検索" : "Search livers"}
              className="w-36 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs font-medium text-slate-800 outline-none transition focus:w-48 focus:border-indigo-400 focus:bg-white xl:w-44 xl:focus:w-52"
            />
            {open && query.trim().length > 0 && (
              <div className="absolute right-0 top-full z-50 mt-1.5 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                {matches.length > 0 ? (
                  matches.map((liver) => (
                    <button
                      key={liver.id}
                      onClick={() => {
                        onNavigate(`/livers/${liver.slug}`);
                        setQuery("");
                        setOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition hover:bg-indigo-50"
                    >
                      <LiverAvatar
                        name={displayName(liver, lang)}
                        avatarUrl={liver.avatarUrl}
                        colorHex={liver.colorHex}
                        oshiMark={liver.oshiMark}
                        size="sm"
                        graduated={liver.status === "graduated"}
                      />
                      <span className="font-bold text-slate-900">
                        {displayName(liver, lang)}
                      </span>
                      <span className="ml-auto rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                        {liver.status === "graduated" ? "卒業" : liver.branch}
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-2.5 text-xs text-slate-500">
                    {lang === "ja" ? "該当するライバーが見つかりません" : "No matching livers"}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="hidden items-center gap-1 whitespace-nowrap rounded-full border border-pink-200 bg-pink-50 px-2.5 py-1 text-xs font-semibold text-pink-700 xl:flex">
            <Heart className="h-3.5 w-3.5 shrink-0 fill-pink-500 text-pink-500" />
            <span>{lang === "ja" ? `マイ推し ${oshiCount}` : `Oshi ${oshiCount}`}</span>
          </div>

          <button
            onClick={onToggleLang}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            title="Switch Language"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            {lang === "ja" ? "EN" : "JA"}
          </button>

          <button
            onClick={onOpenSubmit}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-indigo-600 to-pink-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95 sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">
              {lang === "ja" ? "情報を提供" : "Submit Tip"}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Nav */}
      <nav className="flex items-center justify-around border-t border-slate-100 px-2 py-1.5 lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.path === "/" ? currentPath === "/" : currentPath.startsWith(item.path);
          return (
            <button
              key={item.path}
              onClick={() => onNavigate(item.path)}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[10px] font-semibold ${
                active ? "text-indigo-700" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4" />
              {lang === "ja" ? item.labelJa : item.labelEn}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
