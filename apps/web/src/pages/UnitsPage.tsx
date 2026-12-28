import { useMemo, useState } from "react";
import { ArrowRight, BarChart3, Network, Search, Trophy, Users, X } from "lucide-react";
import type { GraphSnapshot, GroupKind, Liver } from "@nijina/schema";
import { BranchBadge } from "../components/BranchBadge";
import { LiverAvatar } from "../components/LiverAvatar";

interface UnitsPageProps {
  snapshot: GraphSnapshot;
  onNavigate: (path: string) => void;
}

function matchesEntityQuery(
  item: { nameJa: string; nameEn: string; descriptionJa: string; descriptionEn: string },
  liverIds: string[],
  liverMap: Map<string, Liver>,
  normalizedQuery: string
): boolean {
  if (normalizedQuery.length === 0) return true;
  const parts: string[] = [
    item.nameJa,
    item.nameEn,
    item.descriptionJa,
    item.descriptionEn,
  ];
  for (const id of liverIds) {
    const l = liverMap.get(id);
    if (!l) continue;
    parts.push(l.nameJa, l.nameEn, ...l.aliases);
  }
  return parts.join(" ").toLowerCase().includes(normalizedQuery);
}

export function UnitsPage({ snapshot, onNavigate }: UnitsPageProps) {
  const [kindFilter, setKindFilter] = useState<"ALL" | GroupKind>("ALL");
  const [branchFilter, setBranchFilter] = useState<"ALL" | "JP" | "EN" | "ex-ID" | "ex-KR">("ALL");
  const [query, setQuery] = useState("");
  const liverMap = useMemo(
    () => new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l])),
    [snapshot.livers]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(
    () =>
      snapshot.groups.filter((g) => {
        if (kindFilter !== "ALL" && g.kind !== kindFilter) return false;
        if (branchFilter !== "ALL" && g.branch !== branchFilter) return false;
        return matchesEntityQuery(g, g.memberIds, liverMap, normalizedQuery);
      }),
    [snapshot.groups, kindFilter, branchFilter, liverMap, normalizedQuery]
  );

  const filteredEvents = useMemo(
    () =>
      snapshot.events.filter((ev) =>
        matchesEntityQuery(ev, ev.participantIds, liverMap, normalizedQuery)
      ),
    [snapshot.events, liverMap, normalizedQuery]
  );

  return (
    <div className="min-w-0 space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="text-2xl font-extrabold text-slate-900">
            同期・ユニット・大型企画ハブ
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {`ライバー同士を結びつける構造ノード（同期・ユニット ${snapshot.groups.length}組）と大型箱企画（${snapshot.events.length}件）の一覧です。各カードから専用詳細ページを開けます。`}
          </p>
        </div>

        <nav
          aria-label="関連ページ"
          className="flex min-w-0 flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => onNavigate("/livers")}
            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Users className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            <span className="truncate">ライバー一覧</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/stats")}
            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span className="truncate">統計・ランキング</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/graph")}
            className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Network className="h-3.5 w-3.5 shrink-0 text-sky-500" />
            <span className="truncate">相関グラフ</span>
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
            placeholder="ユニット名・企画名・説明・メンバー名で検索..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="検索をクリア"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {normalizedQuery.length > 0 && (
          <span className="text-[11px] font-bold text-slate-500">
            {`ユニット ${filteredGroups.length} / 企画 ${filteredEvents.length}`}
          </span>
        )}
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex min-w-0 items-center gap-2 text-lg font-extrabold text-slate-900">
            <Users className="h-5 w-5 shrink-0 text-indigo-500" />
            <span className="min-w-0 break-words">
              {`同期・公式ユニット・非公式コンビ (${filteredGroups.length})`}
            </span>
          </h2>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="flex max-w-full flex-wrap rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-bold">
              {(
                [
                  ["ALL", "すべて"],
                  ["official_unit", "公式ユニット"],
                  ["wave", "同期"],
                  ["unofficial_combo", "コンビ"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setKindFilter(key)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    kindFilter === key
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-bold">
              {(["ALL", "JP", "EN", "ex-ID", "ex-KR"] as const).map((b) => (
                <button
                  key={b}
                  onClick={() => setBranchFilter(b)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    branchFilter === b
                      ? "bg-slate-800 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {b === "ALL" ? "ALL" : b}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
            <p className="text-xs font-semibold text-slate-500">
              条件に一致するユニット・同期が見つかりませんでした。
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setKindFilter("ALL");
                setBranchFilter("ALL");
              }}
              className="mt-3 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
            >
              条件をリセット
            </button>
          </div>
        ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredGroups.map((group) => (
            <div
              key={group.id}
              onClick={() => onNavigate(`/units/${group.slug}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onNavigate(`/units/${group.slug}`);
                }
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                    style={{ backgroundColor: group.colorHex }}
                  >
                    {group.kind === "wave"
                      ? "同期"
                      : group.kind === "official_unit"
                        ? "公式ユニット"
                        : "コンビ・非公式"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                    <BranchBadge branch={group.branch} size="xs" />
                    <span>{group.memberIds.length}名</span>
                  </span>
                </div>
                <h3 className="mt-2 text-base font-extrabold text-slate-900 group-hover:text-indigo-700">
                  {group.nameJa}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {group.descriptionJa}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {group.memberIds.map((id) => {
                    const l = liverMap.get(id);
                    if (!l) return null;
                    return (
                      <button
                        key={id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate(`/livers/${l.slug}`);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-0.5 pl-1 pr-2 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                      >
                        <LiverAvatar
                          name={l.nameJa}
                          avatarUrl={l.avatarUrl}
                          colorHex={l.colorHex}
                          oshiMark={l.oshiMark}
                          size="sm"
                          graduated={l.status === "graduated"}
                        />
                        {l.nameJa}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end border-t border-slate-100 pt-2.5 text-[11px] font-bold text-indigo-600">
                <span className="inline-flex items-center gap-1 transition group-hover:translate-x-0.5">
                  ユニット詳細を見る
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex min-w-0 items-center gap-2 text-lg font-extrabold text-slate-900">
            <Trophy className="h-5 w-5 shrink-0 text-amber-500" />
            <span className="min-w-0 break-words">
              {`大型箱企画・イベント (${filteredEvents.length})`}
            </span>
          </h2>
          <button
            onClick={() => onNavigate("/events")}
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
          >
            企画一覧ページへ
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
            <p className="text-xs font-semibold text-slate-500">
              キーワードに一致する大型企画が見つかりませんでした。
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-3 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100"
            >
              検索をクリア
            </button>
          </div>
        ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {filteredEvents.map((ev) => (
            <div
              key={ev.id}
              onClick={() => onNavigate(`/events/${ev.slug}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onNavigate(`/events/${ev.slug}`);
                }
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                    style={{ backgroundColor: ev.colorHex }}
                  >
                    {ev.startDate}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {ev.participantIds.length}名参加
                  </span>
                </div>
                <h3 className="mt-2 text-base font-extrabold text-slate-900 group-hover:text-indigo-700">
                  {ev.nameJa}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {ev.descriptionJa}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-end border-t border-slate-100 pt-2.5 text-[11px] font-bold text-amber-600">
                <span className="inline-flex items-center gap-1 transition group-hover:translate-x-0.5">
                  企画詳細を見る
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
        )}
      </section>
    </div>
  );
}
