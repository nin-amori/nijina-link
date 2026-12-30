import { useState } from "react";
import { ArrowUpRight, Clock, Play, Radio, X } from "lucide-react";
import type { Liver, Stream } from "@nijina/schema";
import { inferMediaFormat } from "@nijina/graph-engine";
import { formatDateTimeJst } from "../lib/api";
import { LiverAvatar } from "./LiverAvatar";

interface StreamCardProps {
  stream: Stream;
  liverMap: Map<string, Liver>;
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
  const mediaFormat = inferMediaFormat({
    mediaFormat: stream.mediaFormat,
    title: stream.title,
    streamType: stream.streamType,
  });
  const videoUrl = isRealYt
    ? mediaFormat === "short"
      ? `https://www.youtube.com/shorts/${stream.youtubeVideoId}`
      : `https://www.youtube.com/watch?v=${stream.youtubeVideoId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(stream.title)}`;
  const thumbnailUrl = isRealYt
    ? `https://i.ytimg.com/vi/${stream.youtubeVideoId}/mqdefault.jpg`
    : null;

  const formatLabel =
    mediaFormat === "short" ? "ショート" : mediaFormat === "video" ? "動画" : "配信";

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl bg-white ${
        inOshiCircle
          ? "editorial-card-hover border border-rose-200/80 shadow-[0_1px_2px_rgba(24,24,27,0.03),0_10px_24px_-16px_rgba(244,63,94,0.18)] ring-1 ring-rose-100 hover:border-rose-300"
          : "editorial-card editorial-card-hover"
      }`}
    >
      {/* Clean artwork-first YouTube thumbnail / Inline Official Embed Player */}
      {isRealYt && (
        <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
          {playingEmbed ? (
            <div className="popover-enter relative h-full w-full">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${stream.youtubeVideoId}?autoplay=1`}
                title={stream.title}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
              <button
                onClick={() => setPlayingEmbed(false)}
                aria-label="埋め込み再生を閉じる"
                className="pressable absolute right-2 top-2 rounded-full bg-zinc-950/80 p-1.5 text-white backdrop-blur-md hover:bg-zinc-950"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setPlayingEmbed(true)}
              className="group/thumb relative block h-full w-full text-left"
              title="YouTube公式埋め込みで再生"
            >
              {thumbnailUrl && !thumbFailed ? (
                <img
                  src={thumbnailUrl}
                  alt={stream.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/thumb:scale-[1.04]"
                  onError={() => setThumbFailed(true)}
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center text-4xl"
                  style={{
                    background: `linear-gradient(135deg, ${host?.colorHex ?? "#27272a"}, #09090b)`,
                  }}
                >
                  {host?.oshiMark ?? "🎬"}
                </div>
              )}

              {/* Subtle gradient scrim only for legibility of corner chips */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20" />

              {/* Top-left format / LIVE badge */}
              <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                {stream.status === "live" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/95 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-md">
                    <Radio className="h-2.5 w-2.5 animate-pulse" />
                    LIVE
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-md ${
                      mediaFormat === "short"
                        ? "bg-rose-600/85"
                        : mediaFormat === "video"
                          ? "bg-zinc-950/80"
                          : "bg-zinc-900/75"
                    }`}
                  >
                    {formatLabel}
                  </span>
                )}
                {inOshiCircle && (
                  <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-rose-600 shadow-sm backdrop-blur-md">
                    推し圏内
                  </span>
                )}
              </div>

              {/* Hover-revealed frosted glass play button (does not block thumbnail art at rest) */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10 opacity-0 transition-opacity duration-250 group-hover/thumb:opacity-100">
                <span className="inline-flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-zinc-950/78 text-white shadow-[0_10px_28px_-6px_rgba(0,0,0,0.55)] ring-1 ring-white/35 backdrop-blur-md transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/thumb:scale-100">
                  <Play className="ml-0.5 h-5 w-5 fill-white" />
                </span>
              </div>

              {/* Bottom corner play hint (mobile only) */}
              <div className="absolute bottom-2 left-2.5 flex items-center sm:hidden">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-zinc-950/70 text-white ring-1 ring-white/20 backdrop-blur-md">
                  <Play className="ml-0.5 h-3 w-3 fill-white" />
                </span>
              </div>
            </button>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          {stream.status === "upcoming" && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums text-sky-700">
              <Clock className="h-3 w-3" />
              {formatDateTimeJst(stream.scheduledAt ?? stream.publishedAt)}
            </span>
          )}
          {stream.status === "archive" && (
            <span className="text-[11px] font-medium tabular-nums text-zinc-400">
              {formatDateTimeJst(stream.publishedAt)}
            </span>
          )}
          {!isRealYt && (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
              {formatLabel}
            </span>
          )}
          {stream.gameTag &&
            (onSelectGameTag ? (
              <button
                type="button"
                onClick={() => onSelectGameTag(stream.gameTag!)}
                title={`「${stream.gameTag}」の配信一覧を見る`}
                className="rounded-full border border-zinc-900/10 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 transition hover:border-zinc-900/25 hover:bg-zinc-900 hover:text-white"
              >
                {stream.gameTag}
              </button>
            ) : (
              <span className="rounded-full border border-zinc-900/10 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                {stream.gameTag}
              </span>
            ))}
        </div>

        <h3 className="line-clamp-2 text-[14px] font-bold leading-snug tracking-[-0.01em] text-zinc-900">
          {onSelectStream ? (
            <a
              href={`/streams/${encodeURIComponent(stream.id)}`}
              onClick={(e) => {
                e.preventDefault();
                onSelectStream(stream.id);
              }}
              className="transition hover:text-zinc-600"
            >
              {stream.title}
            </a>
          ) : (
            stream.title
          )}
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {participants.slice(0, 4).map((liver) => (
            <button
              key={liver.id}
              onClick={() => onSelectLiver(liver.slug)}
              className="pressable inline-flex items-center gap-1.5 rounded-full border border-zinc-900/[0.08] bg-zinc-50/70 py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-zinc-700 hover:border-zinc-900/25 hover:bg-white hover:text-zinc-950"
            >
              <LiverAvatar
                name={liver.nameJa}
                avatarUrl={liver.avatarUrl}
                colorHex={liver.colorHex}
                oshiMark={liver.oshiMark}
                size="xs"
                graduated={liver.status === "graduated"}
              />
              <span>{liver.nameJa}</span>
            </button>
          ))}
          {participants.length > 4 && (
            <span className="tabular-nums rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-500">
              {`+${participants.length - 4}`}
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-end gap-3 border-t border-zinc-900/[0.06] pt-2.5 text-[11px] text-zinc-400">
          {participants.length >= 2 && onSelectPair && (
            <button
              onClick={() => onSelectPair(participants[0].slug, participants[1].slug)}
              className="group/link inline-flex items-center gap-0.5 font-semibold text-zinc-900 transition hover:underline"
            >
              <span>ペア年表</span>
              <span className="inline-block transition-transform duration-200 group-hover/link:translate-x-0.5">→</span>
            </button>
          )}
          <a
            href={videoUrl}
            target="_blank"
            rel="noreferrer"
            className="group/yt inline-flex items-center gap-0.5 font-medium text-zinc-400 transition hover:text-zinc-900"
            title="YouTubeで開く"
          >
            YT
            <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover/yt:-translate-y-0.5 group-hover/yt:translate-x-0.5" />
          </a>
        </div>
      </div>
    </article>
  );
}
