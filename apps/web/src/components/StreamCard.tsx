import { useState } from "react";
import { Clock, ExternalLink, Play, Radio, Sparkles, X } from "lucide-react";
import type { Liver, Stream } from "@nijina/schema";
import { displayName, formatDateTimeJst, type Lang } from "../lib/api";
import { LiverAvatar } from "./LiverAvatar";

interface StreamCardProps {
  stream: Stream;
  liverMap: Map<string, Liver>;
  lang: Lang;
  inOshiCircle?: boolean;
  onSelectLiver: (slug: string) => void;
  onSelectPair?: (slugA: string, slugB: string) => void;
  onSelectStream?: (streamId: string) => void;
  onSelectGameTag?: (tag: string) => void;
}

const REAL_YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function StreamCard({
  stream,
  liverMap,
  lang,
  inOshiCircle,
  onSelectLiver,
  onSelectPair,
  onSelectStream,
  onSelectGameTag,
}: StreamCardProps) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [playingEmbed, setPlayingEmbed] = useState(false);

  const participants = stream.participantIds
    .map((id) => liverMap.get(id))
    .filter((l): l is Liver => Boolean(l));
  const host = liverMap.get(stream.hostLiverId);
  const isRealYt = REAL_YOUTUBE_ID_RE.test(stream.youtubeVideoId);
  const videoUrl = isRealYt
    ? `https://www.youtube.com/watch?v=${stream.youtubeVideoId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(stream.title)}`;
  const thumbnailUrl = isRealYt
    ? `https://i.ytimg.com/vi/${stream.youtubeVideoId}/mqdefault.jpg`
    : null;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border transition hover:-translate-y-0.5 hover:shadow-md ${
        inOshiCircle
          ? "border-pink-200 bg-gradient-to-br from-white to-pink-50/50"
          : "border-slate-200 bg-white"
      }`}
    >
      {/* Official YouTube Thumbnail / Inline Official Embed Player */}
      {isRealYt && (
        <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
          {playingEmbed ? (
            <>
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${stream.youtubeVideoId}?autoplay=1`}
                title={stream.title}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
              <button
                onClick={() => setPlayingEmbed(false)}
                aria-label={lang === "ja" ? "埋め込み再生を閉じる" : "Close player"}
                className="absolute right-2 top-2 rounded-full bg-slate-900/80 p-1 text-white hover:bg-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              onClick={() => setPlayingEmbed(true)}
              className="group/thumb relative block h-full w-full text-left"
              title={lang === "ja" ? "YouTube公式埋め込みで再生" : "Play official YouTube embed"}
            >
              {thumbnailUrl && !thumbFailed ? (
                <img
                  src={thumbnailUrl}
                  alt={stream.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition duration-300 group-hover/thumb:scale-105"
                  onError={() => setThumbFailed(true)}
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center text-4xl"
                  style={{
                    background: `linear-gradient(135deg, ${host?.colorHex ?? "#6366f1"}, #0f172a)`,
                  }}
                >
                  {host?.oshiMark ?? "🎬"}
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-90 transition group-hover/thumb:bg-black/35">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-600/95 text-white shadow-lg transition group-hover/thumb:scale-110">
                  <Play className="ml-0.5 h-5 w-5 fill-white" />
                </span>
              </div>
              <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                出典: YouTube
              </span>
            </button>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col p-4">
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
          {stream.gameTag &&
            (onSelectGameTag ? (
              <button
                type="button"
                onClick={() => onSelectGameTag(stream.gameTag!)}
                title={`「${stream.gameTag}」の配信一覧を見る`}
                className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 transition hover:bg-indigo-100 hover:text-indigo-900"
              >
                {stream.gameTag}
              </button>
            ) : (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                {stream.gameTag}
              </span>
            ))}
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
          {onSelectStream ? (
            <a
              href={`/streams/${encodeURIComponent(stream.id)}`}
              onClick={(e) => {
                e.preventDefault();
                onSelectStream(stream.id);
              }}
              className="transition hover:text-indigo-700 hover:underline"
            >
              {stream.title}
            </a>
          ) : (
            stream.title
          )}
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {participants.map((liver) => (
            <button
              key={liver.id}
              onClick={() => onSelectLiver(liver.slug)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
            >
              <LiverAvatar
                name={displayName(liver, lang)}
                avatarUrl={liver.avatarUrl}
                colorHex={liver.colorHex}
                oshiMark={liver.oshiMark}
                size="xs"
                graduated={liver.status === "graduated"}
              />
              <span>{displayName(liver, lang)}</span>
            </button>
          ))}
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <span className="truncate">
            {host ? `${lang === "ja" ? "枠主" : "Host"}: ${displayName(host, lang)}` : ""}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            {onSelectStream && (
              <a
                href={`/streams/${encodeURIComponent(stream.id)}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectStream(stream.id);
                }}
                className="font-semibold text-slate-700 hover:text-indigo-700 hover:underline"
              >
                {lang === "ja" ? "詳細" : "Details"}
              </a>
            )}
            {participants.length >= 2 && onSelectPair && (
              <button
                onClick={() => onSelectPair(participants[0].slug, participants[1].slug)}
                className="font-semibold text-indigo-600 hover:underline"
              >
                {lang === "ja" ? "ペア年表 →" : "Pair →"}
              </button>
            )}
            <a
              href={videoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-slate-500 hover:text-slate-800"
            >
              YouTube
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
