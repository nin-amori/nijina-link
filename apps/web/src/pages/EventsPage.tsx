import { ArrowRight, Calendar, Trophy, Users } from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import { displayName, type Lang } from "../lib/api";
import { LiverAvatar } from "../components/LiverAvatar";

interface EventsPageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  onNavigate: (path: string) => void;
}

export function EventsPage({ snapshot, lang, onNavigate }: EventsPageProps) {
  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const sortedEvents = [...snapshot.events].sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Trophy className="h-6 w-6 text-amber-500" />
            {lang === "ja" ? "大型箱企画・イベント一覧" : "Box-Wide Events & Projects"}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            {lang === "ja"
              ? `にじさんじの世代・支部を越えて交流が生まれる大型企画（${sortedEvents.length}件）の一覧です。`
              : `Major events and collaborations uniting livers across waves and branches (${sortedEvents.length}).`}
          </p>
        </div>
        <button
          onClick={() => onNavigate("/units")}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <Users className="h-4 w-4 text-indigo-500" />
          {lang === "ja" ? "ユニット一覧を見る" : "View Units"}
        </button>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {sortedEvents.map((ev) => {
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
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                    style={{ backgroundColor: ev.colorHex }}
                  >
                    <Calendar className="h-3 w-3" />
                    {ev.startDate}
                    {ev.endDate ? ` 〜 ${ev.endDate}` : ""}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {participants.length}名参加
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-extrabold text-slate-900 group-hover:text-indigo-700">
                  {lang === "ja" ? ev.nameJa : ev.nameEn}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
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

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]">
                <span className="font-semibold text-slate-500">
                  公式企画枠 {taggedCount} / 参加者コラボ {collabCount}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-indigo-600 group-hover:translate-x-0.5 transition">
                  詳細
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
