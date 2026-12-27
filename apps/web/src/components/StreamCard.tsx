import { ExternalLink, Radio, Sparkles, Clock } from "lucide-react";
import type { Liver, Stream } from "@nijina/schema";
import { displayName, formatDateTimeJst, isCrossBranchStream, type Lang } from "../lib/api";

interface StreamCardProps {
  stream: Stream;
  liverMap: Map<string, Liver>;
  lang: Lang;
  inOshiCircle?: boolean;
  onSelectLiver: (slug: string) => void;
  onSelectPair?: (slugA: string, slugB: string) => void;
}

export function StreamCard({
  stream,
  liverMap,
  lang,
  inOshiCircle,
  onSelectLiver,
  onSelectPair,
}: StreamCardProps) {
  const participants = stream.participantIds
    .map((id) => liverMap.get(id))
    .filter((l): l is Liver => Boolean(l));
  const isCross = isCrossBranchStream(stream, liverMap);
  const host = liverMap.get(stream.hostLiverId);

  return (
    <article
      className={`group rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md ${
        inOshiCircle
          ? "border-pink-200 bg-gradient-to-br from-white to-pink-50/50"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {stream.status === "live" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
            <Radio className="h-3 w-3 animate-pulse" />
            LIVE
          </span>
        )}
        {stream.status === "upcoming" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
            <Clock className="h-3 w-3" />
            {formatDateTimeJst(stream.scheduledAt ?? stream.publishedAt)}
          </span>
        )}
        {stream.status === "archive" && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
            {formatDateTimeJst(stream.publishedAt)}
          </span>
        )}
        {isCross && (
          <span className="rounded-full bg-gradient-to-r from-indigo-500 to-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
            JP×EN
          </span>
        )}
        {stream.gameTag && (
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            {stream.gameTag}
          </span>
        )}
        {stream.addedVia === "community_loop_c" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
            <Sparkles className="h-3 w-3" />
            Loop C
          </span>
        )}
        {inOshiCircle && (
          <span className="rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-bold text-pink-700">
            {lang === "ja" ? "推し圏内" : "Oshi Circle"}
          </span>
        )}
      </div>

      <h3 className="line-clamp-2 text-sm font-bold leading-snug text-slate-900">
        {stream.title}
      </h3>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {participants.map((liver) => (
          <button
            key={liver.id}
            onClick={() => onSelectLiver(liver.slug)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: liver.colorHex }}
            />
            <span>{liver.oshiMark}</span>
            <span>{displayName(liver, lang)}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
        <span>
          {host ? `${lang === "ja" ? "枠主" : "Host"}: ${displayName(host, lang)}` : ""}
        </span>
        <div className="flex items-center gap-2">
          {participants.length >= 2 && onSelectPair && (
            <button
              onClick={() => onSelectPair(participants[0].slug, participants[1].slug)}
              className="font-semibold text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "ペア年表 →" : "Pair Timeline →"}
            </button>
          )}
          <a
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(stream.title)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 font-medium text-slate-500 hover:text-slate-800"
          >
            YouTube
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </article>
  );
}
