import { useState } from "react";
import { Calendar, Heart } from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import { getOshiCircle } from "@nijina/graph-engine";
import { displayName, type Lang } from "../lib/api";
import { StreamCard } from "../components/StreamCard";

interface SchedulePageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  oshiIds: string[];
  onNavigate: (path: string) => void;
}

export function SchedulePage({ snapshot, lang, oshiIds, onNavigate }: SchedulePageProps) {
  const [onlyCircle, setOnlyCircle] = useState(false);
  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const circle = getOshiCircle(snapshot.edges, oshiIds);

  const upcoming = snapshot.streams
    .filter((s) => s.status === "live" || s.status === "upcoming")
    .filter((s) => !onlyCircle || s.participantIds.some((id) => circle.has(id)))
    .sort((a, b) => (a.scheduledAt ?? a.publishedAt).localeCompare(b.scheduledAt ?? b.publishedAt));

  const sortedBirthdays = [...snapshot.livers]
    .filter((l) => l.status === "active")
    .sort((a, b) => a.birthday.localeCompare(b.birthday));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {lang === "ja" ? "スケジュール＆記念日カレンダー" : "Schedule & Milestones"}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            卒業ライバーは予定欄には表示せず、関係性グラフとアーカイブ年表に記録しています。
          </p>
        </div>

        <button
          onClick={() => setOnlyCircle((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
            onlyCircle
              ? "bg-pink-600 text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${onlyCircle ? "fill-white" : "text-pink-500"}`} />
          推し圏内のみ
        </button>
      </div>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {upcoming.map((stream) => (
          <StreamCard
            key={stream.id}
            stream={stream}
            liverMap={liverMap}
            lang={lang}
            inOshiCircle={stream.participantIds.some((id) => circle.has(id))}
            onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
            onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
            onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
          />
        ))}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <Calendar className="h-5 w-5 text-indigo-500" />
          現役ライバー誕生日一覧
        </h2>
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {sortedBirthdays.map((liver) => (
            <button
              key={liver.id}
              onClick={() => onNavigate(`/livers/${liver.slug}`)}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-left transition hover:border-indigo-200 hover:bg-indigo-50"
            >
              <span className="text-xs font-bold text-slate-800">
                {liver.oshiMark} {displayName(liver, lang)}
              </span>
              <span className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-indigo-600 ring-1 ring-slate-200">
                {liver.birthday.replace("-", "/")}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
