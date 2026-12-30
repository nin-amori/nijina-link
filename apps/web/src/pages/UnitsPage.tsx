import { useMemo, useState } from "react";
import { ArrowRight, Search, Trophy, Users, X } from "lucide-react";
import type { GraphSnapshot, GroupKind, Liver } from "@nijina/schema";
import { BranchBadge } from "../components/BranchBadge";
import { LiverAvatar } from "../components/LiverAvatar";
import { SectionSubNav } from "../components/SectionSubNav";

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

  return (
    <div className="min-w-0 space-y-6">
      <SectionSubNav
        currentPath="/units"
        onNavigate={onNavigate}
        ariaLabel="ユニット・企画の切替"
        items={[
          { label: "ユニット・同期", path: "/units", icon: Users, count: snapshot.groups.length },
          { label: "大型企画", path: "/events", icon: Trophy, count: snapshot.events.length },
        ]}
      />

      <header>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-[-0.02em] text-zinc-950">
          <Users className="h-6 w-6 shrink-0 text-zinc-700" />
          <span>ユニット・同期</span>
          <span className="tabular-nums inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
            {`${filteredGroups.length} / ${snapshot.groups.length}組`}
          </span>
        </h1>
      </header>

      <div className="editorial-card flex flex-wrap items-center gap-2 rounded-3xl p-3">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ユニット名・説明・メンバー名で検索..."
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

        <div className="flex max-w-full flex-wrap rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.04] p-1 text-[11px] font-semibold">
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
              className={`pressable rounded-full px-3 py-1 ${
                kindFilter === key
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.04] p-1 text-[11px] font-semibold">
          {(["ALL", "JP", "EN", "ex-ID", "ex-KR"] as const).map((b) => (
            <button
              key={b}
              onClick={() => setBranchFilter(b)}
              className={`pressable rounded-full px-2.5 py-1 ${
                branchFilter === b
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              {b === "ALL" ? "ALL" : b}
            </button>
          ))}
        </div>
      </div>

      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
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
          {filteredGroups.map((group, idx) => (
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
              style={{ "--stagger-i": Math.min(idx, 11) } as React.CSSProperties}
              className={`${idx < 12 ? "stagger-item " : ""}editorial-card editorial-card-hover group flex cursor-pointer flex-col justify-between rounded-2xl p-5`}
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
                <h2 className="mt-2 text-base font-extrabold text-slate-900 group-hover:text-indigo-700">
                  {group.nameJa}
                </h2>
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
    </div>
  );
}
