import { Calendar, Globe, Heart, Home, Network, Plus, Users } from "lucide-react";
import type { Lang } from "../lib/api";

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  lang: Lang;
  onToggleLang: () => void;
  oshiCount: number;
  onOpenSubmit: () => void;
}

export function Header({
  currentPath,
  onNavigate,
  lang,
  onToggleLang,
  oshiCount,
  onOpenSubmit,
}: HeaderProps) {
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
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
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
          <div className="hidden items-center gap-1 whitespace-nowrap rounded-full border border-pink-200 bg-pink-50 px-2.5 py-1 text-xs font-semibold text-pink-700 sm:flex">
            <Heart className="h-3.5 w-3.5 shrink-0 fill-pink-500 text-pink-500" />
            <span>
              {lang === "ja" ? `マイ推し ${oshiCount}` : `Oshi ${oshiCount}`}
            </span>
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
