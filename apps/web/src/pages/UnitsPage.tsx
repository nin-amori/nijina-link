import { Trophy, Users } from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import { displayName, type Lang } from "../lib/api";

interface UnitsPageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  onNavigate: (path: string) => void;
}

export function UnitsPage({ snapshot, lang, onNavigate }: UnitsPageProps) {
  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {lang === "ja" ? "同期・ユニット・大型企画ハブ" : "Units, Waves & Events"}
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          ライバー同士を結びつける構造ノード（同期・ユニット）と大型箱企画の一覧です。
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <Users className="h-5 w-5 text-indigo-500" />
          同期・公式ユニット・非公式コンビ
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {snapshot.groups.map((group) => (
            <div
              key={group.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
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
                <span className="text-[11px] font-semibold text-slate-400">{group.branch}</span>
              </div>
              <h3 className="mt-2 text-base font-extrabold text-slate-900">
                {lang === "ja" ? group.nameJa : group.nameEn}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {lang === "ja" ? group.descriptionJa : group.descriptionEn}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {group.memberIds.map((id) => {
                  const l = liverMap.get(id);
                  if (!l) return null;
                  return (
                    <button
                      key={id}
                      onClick={() => onNavigate(`/livers/${l.slug}`)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-300"
                    >
                      {l.oshiMark} {displayName(l, lang)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <Trophy className="h-5 w-5 text-amber-500" />
          大型箱企画・イベント
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {snapshot.events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: ev.colorHex }}
              >
                {ev.startDate}
              </span>
              <h3 className="mt-2 text-base font-extrabold text-slate-900">
                {lang === "ja" ? ev.nameJa : ev.nameEn}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {lang === "ja" ? ev.descriptionJa : ev.descriptionEn}
              </p>
              <div className="mt-3 flex flex-wrap gap-1">
                {ev.participantIds.map((id) => {
                  const l = liverMap.get(id);
                  if (!l) return null;
                  return (
                    <button
                      key={id}
                      onClick={() => onNavigate(`/livers/${l.slug}`)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-amber-300"
                    >
                      {l.oshiMark} {displayName(l, lang)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
