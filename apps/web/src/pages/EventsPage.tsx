import { useMemo, useState } from "react";
import { ArrowRight, BarChart3, Calendar, Network, Search, Trophy, Users, X } from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import { displayName, type Lang } from "../lib/api";
import { LiverAvatar } from "../components/LiverAvatar";

interface EventsPageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  onNavigate: (path: string) => void;
}

export function EventsPage({ snapshot, lang, onNavigate }: EventsPageProps) {
  const [query, setQuery] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const liverMap = useMemo(
    () => new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l])),
    [snapshot.livers]
  );
  const sortedEvents = useMemo(
    () => [...snapshot.events].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [snapshot.events]
  );

  const eventYears = useMemo(() => {
    const years = new Set<string>();
    for (const ev of sortedEvents) {
      const y = ev.startDate.slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    }
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [sortedEvents]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredEvents = useMemo(() => {
    return sortedEvents.filter((ev) => {
      if (yearFilter !== "ALL" && ev.startDate.slice(0, 4) !== yearFilter) {
        return false;
      }
      if (normalizedQuery.length === 0) return true;
      const parts: string[] = [
        ev.nameJa,
        ev.nameEn,
        ev.descriptionJa,
        ev.descriptionEn,
      ];
      for (const id of ev.participantIds) {
        const l = liverMap.get(id);
        if (!l) continue;
        parts.push(l.nameJa, l.nameEn, ...l.aliases);
      }
      return parts.join(" ").toLowerCase().includes(normalizedQuery);
    });
  }, [sortedEvents, liverMap, normalizedQuery, yearFilter]);

  return (
    <div className="min-w-0 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Trophy className="h-6 w-6 shrink-0 text-amber-500" />
            <span>{lang === "ja" ? "大型箱企画・イベント一覧" : "Box-Wide Events & Projects"}</span>
            <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-extrabold text-amber-700 ring-1 ring-amber-200">
              {lang === "ja"
                ? `${filteredEvents.length} / ${sortedEvents.length}件`
                : `${filteredEvents.length} / ${sortedEvents.length}`}
            </span>
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {lang === "ja"
              ? `にじさんじの世代・支部を越えて交流が生まれる大型企画（${sortedEvents.length}件）の一覧です。`
              : `Major events and collaborations uniting livers across waves and branches (${sortedEvents.length}).`}
          </p>
        </div>

        <nav
          aria-label={lang === "ja" ? "関連ページ" : "Related pages"}
          className="flex min-w-0 flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => onNavigate("/livers")}
            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Users className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            <span className="truncate">{lang === "ja" ? "ライバー一覧" : "Livers"}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/stats")}
            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span className="truncate">{lang === "ja" ? "統計・ランキング" : "Stats"}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/graph")}
            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Network className="h-3.5 w-3.5 shrink-0 text-sky-500" />
            <span className="truncate">{lang === "ja" ? "相関グラフ" : "Graph"}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/units")}
            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm transition hover:bg-slate-100"
          >
            <span className="truncate">{lang === "ja" ? "ユニット一覧" : "Units"}</span>
          </button>
        </nav>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === "ja"
                ? "企画名・説明・参加ライバー名で検索..."
                : "Search events, descriptions, or participants..."
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={lang === "ja" ? "検索をクリア" : "Clear search"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {eventYears.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setYearFilter("ALL")}
              aria-pressed={yearFilter === "ALL"}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                yearFilter === "ALL"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
              }`}
            >
              {lang === "ja" ? "すべて" : "All"}
            </button>
            {eventYears.map((y) => {
              const active = yearFilter === y;
              return (
                <button
                  key={y}
                  type="button"
                  onClick={() => setYearFilter(y)}
                  aria-pressed={active}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? "bg-amber-600 text-white shadow-sm"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                  }`}
                >
                  {y}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <p className="text-xs font-semibold text-slate-500">
            {lang === "ja"
              ? "条件に一致する大型企画が見つかりませんでした。"
              : "No matching events found."}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setYearFilter("ALL");
            }}
            className="mt-3 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100"
          >
            {lang === "ja" ? "条件をリセット" : "Reset filters"}
          </button>
        </div>
      ) : (
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filteredEvents.map((ev) => {
          const participantSet = new Set(ev.participantIds);
          const participants = ev.participantIds
            .map((id) => liverMap.get(id))
            .filter((l): l is Liver => Boolean(l));
          const taggedCount = snapshot.streams.filter((s) => s.eventId === ev.id).length;
          const collabCount = snapshot.streams.filter(
            (s) => s.participantIds.filter((id) => participantSet.has(id)).length >= 2
          ).length;

          return (
            <button
              key={ev.id}
              onClick={() => onNavigate(`/events/${ev.slug}`)}
              className="group flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                    style={{ backgroundColor: ev.colorHex }}
                  >
                    <Calendar className="h-3 w-3 shrink-0" />
                    <span className="truncate">
                      {ev.startDate}
                      {ev.endDate ? ` 〜 ${ev.endDate}` : ""}
                    </span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {participants.length}名参加
                  </span>
                </div>

                <h2 className="mt-3 break-words text-lg font-extrabold text-slate-900 group-hover:text-indigo-700">
                  {lang === "ja" ? ev.nameJa : ev.nameEn}
                </h2>
                <p className="mt-1.5 break-words text-xs leading-relaxed text-slate-600">
                  {lang === "ja" ? ev.descriptionJa : ev.descriptionEn}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {participants.slice(0, 8).map((l) => (
                    <LiverAvatar
                      key={l.id}
                      name={displayName(l, lang)}
                      avatarUrl={l.avatarUrl}
                      colorHex={l.colorHex}
                      oshiMark={l.oshiMark}
                      size="sm"
                      graduated={l.status === "graduated"}
                    />
                  ))}
                  {participants.length > 8 && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      +{participants.length - 8}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px]">
                <span className="font-semibold text-slate-500">
                  公式企画枠 {taggedCount} / 参加者コラボ {collabCount}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-indigo-600 transition group-hover:translate-x-0.5">
                  詳細
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
      )}
    </div>
  );
}
