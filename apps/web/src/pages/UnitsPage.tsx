import { useState } from "react";
import { ArrowRight, Trophy, Users } from "lucide-react";
import type { GraphSnapshot, GroupKind, Liver } from "@nijina/schema";
import { displayName, type Lang } from "../lib/api";
import { LiverAvatar } from "../components/LiverAvatar";

interface UnitsPageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  onNavigate: (path: string) => void;
}

export function UnitsPage({ snapshot, lang, onNavigate }: UnitsPageProps) {
  const [kindFilter, setKindFilter] = useState<"ALL" | GroupKind>("ALL");
  const [branchFilter, setBranchFilter] = useState<"ALL" | "JP" | "EN">("ALL");
  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));

  const filteredGroups = snapshot.groups.filter((g) => {
    if (kindFilter !== "ALL" && g.kind !== kindFilter) return false;
    if (branchFilter !== "ALL" && g.branch !== branchFilter) return false;
    return true;
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {lang === "ja" ? "同期・ユニット・大型企画ハブ" : "Units, Waves & Events"}
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          ライバー同士を結びつける構造ノード（同期・ユニット {snapshot.groups.length}組）と大型箱企画（{snapshot.events.length}件）の一覧です。各カードから専用詳細ページを開けます。
        </p>
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Users className="h-5 w-5 text-indigo-500" />
            同期・公式ユニット・非公式コンビ ({filteredGroups.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-bold">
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

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-bold">
              {(["ALL", "JP", "EN"] as const).map((b) => (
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
                  <span className="text-[11px] font-semibold text-slate-400">
                    {group.branch} · {group.memberIds.length}名
                  </span>
                </div>
                <h3 className="mt-2 text-base font-extrabold text-slate-900 group-hover:text-indigo-700">
                  {lang === "ja" ? group.nameJa : group.nameEn}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {lang === "ja" ? group.descriptionJa : group.descriptionEn}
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
                          name={displayName(l, lang)}
                          avatarUrl={l.avatarUrl}
                          colorHex={l.colorHex}
                          oshiMark={l.oshiMark}
                          size="sm"
                          graduated={l.status === "graduated"}
                        />
                        {displayName(l, lang)}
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
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Trophy className="h-5 w-5 text-amber-500" />
            大型箱企画・イベント ({snapshot.events.length})
          </h2>
          <button
            onClick={() => onNavigate("/events")}
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
          >
            企画一覧ページへ
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {snapshot.events.map((ev) => (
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
                  {lang === "ja" ? ev.nameJa : ev.nameEn}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {lang === "ja" ? ev.descriptionJa : ev.descriptionEn}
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
      </section>
    </div>
  );
}
