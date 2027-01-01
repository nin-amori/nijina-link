import { useState } from "react";
import { ArrowUpRight, Clock, Heart, Play, Radio, Tv, X } from "lucide-react";
import type { Liver, LiveStreamItem } from "@nijina/schema";
import {
  formatDateTimeJst,
  formatLiveElapsed,
  formatUpcomingCountdown,
} from "../lib/api";
import { BranchBadge } from "./BranchBadge";
import { LiverAvatar } from "./LiverAvatar";

interface LiveStreamCardProps {
  item: LiveStreamItem;
  liver?: Liver;
  isOshi?: boolean;
  inOshiCircle?: boolean;
  nowMs?: number;
  onSelectLiver: (slug: string) => void;
  onSelectGameTag?: (tag: string) => void;
}

export function LiveStreamCard({
  item,
  liver,
  isOshi,
  inOshiCircle,
  nowMs,
  onSelectLiver,
  onSelectGameTag,
}: LiveStreamCardProps) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [playingEmbed, setPlayingEmbed] = useState(false);

  const isLive = item.status === "live";
  const canEmbedYouTube = item.platform === "youtube" && Boolean(item.youtubeVideoId);
  const externalLabel =
    item.platform === "youtube" ? "YouTube" : item.platform === "twitch" ? "Twitch" : "開く";

  const cardHighlightClass = isOshi
    ? "editorial-card-hover border border-rose-300 shadow-[0_1px_2px_rgba(24,24,27,0.04),0_12px_28px_-14px_rgba(244,63,94,0.28)] ring-1 ring-rose-200 hover:border-rose-400"
    : inOshiCircle
      ? "editorial-card-hover border border-rose-200/80 shadow-[0_1px_2px_rgba(24,24,27,0.03),0_10px_24px_-16px_rgba(244,63,94,0.18)] ring-1 ring-rose-100 hover:border-rose-300"
      : "editorial-card editorial-card-hover";

  return (
    <article className={`group flex flex-col overflow-hidden rounded-2xl bg-white ${cardHighlightClass}`}>
      {/* Thumbnail / Inline YouTube Embed */}
      <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
        {canEmbedYouTube && playingEmbed ? (
          <div className="popover-enter relative h-full w-full">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${item.youtubeVideoId}?autoplay=1`}
              title={item.title}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
            <button
              type="button"
              onClick={() => setPlayingEmbed(false)}
              aria-label="埋め込み再生を閉じる"
              className="pressable absolute right-2 top-2 rounded-full bg-zinc-950/80 p-1.5 text-white backdrop-blur-md hover:bg-zinc-950"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : canEmbedYouTube ? (
          <button
            type="button"
            onClick={() => setPlayingEmbed(true)}
            className="group/thumb relative block h-full w-full text-left"
            title="YouTube公式埋め込みで視聴"
          >
            {item.thumbnailUrl && !thumbFailed ? (
              <img
                src={item.thumbnailUrl}
                alt={item.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setThumbFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/thumb:scale-[1.04]"
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center text-4xl"
                style={{
                  background: `linear-gradient(135deg, ${liver?.colorHex ?? "#27272a"}, #09090b)`,
                }}
              >
                {liver?.oshiMark ?? "📺"}
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/25" />

            {/* Top-left LIVE / Upcoming badges */}
            <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
              {isLive ? (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/95 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-sm backdrop-blur-md">
                    <Radio className="h-2.5 w-2.5 animate-pulse" />
                    LIVE
                  </span>
                  <span className="rounded-full bg-zinc-950/75 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-md">
                    {formatLiveElapsed(item.startAt, nowMs)}
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-600/90 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-md">
                    <Clock className="h-2.5 w-2.5" />
                    予定
                  </span>
                  <span className="rounded-full bg-zinc-950/75 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-md">
                    {formatUpcomingCountdown(item.startAt, nowMs)}
                  </span>
                </>
              )}
              {(isOshi || inOshiCircle) && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-rose-600 shadow-sm backdrop-blur-md">
                  <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-500" />
                  {isOshi ? "推し" : "推し圏内"}
                </span>
              )}
            </div>

            {/* Hover play hint */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10 opacity-0 transition-opacity duration-200 group-hover/thumb:opacity-100">
              <span className="inline-flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-zinc-950/80 text-white shadow-lg ring-1 ring-white/35 backdrop-blur-md transition-transform duration-300 group-hover/thumb:scale-100">
                <Play className="ml-0.5 h-5 w-5 fill-white" />
              </span>
            </div>
          </button>
        ) : (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group/thumb relative block h-full w-full"
          >
            {item.thumbnailUrl && !thumbFailed ? (
              <img
                src={item.thumbnailUrl}
                alt={item.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setThumbFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/thumb:scale-[1.04]"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-purple-900 via-zinc-900 to-zinc-950 text-white">
                <Tv className="h-8 w-8 text-purple-300" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
                  {externalLabel}
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/25" />
            <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
              {isLive ? (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/95 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-sm backdrop-blur-md">
                    <Radio className="h-2.5 w-2.5 animate-pulse" />
                    LIVE
                  </span>
                  <span className="rounded-full bg-zinc-950/75 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-md">
                    {formatLiveElapsed(item.startAt, nowMs)}
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-600/90 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-md">
                  <Clock className="h-2.5 w-2.5" />
                  {formatUpcomingCountdown(item.startAt, nowMs)}
                </span>
              )}
            </div>
          </a>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium tabular-nums text-zinc-500">
            {isLive ? `${formatDateTimeJst(item.startAt)} 開始` : `${formatDateTimeJst(item.startAt)} 予定`}
          </span>
          {item.platform === "twitch" && (
            <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-700">
              Twitch
            </span>
          )}
          {item.gameTag &&
            (onSelectGameTag ? (
              <button
                type="button"
                onClick={() => onSelectGameTag(item.gameTag!)}
                className="rounded-full border border-zinc-900/10 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 transition hover:border-zinc-900/25 hover:bg-zinc-900 hover:text-white"
              >
                {item.gameTag}
              </button>
            ) : (
              <span className="rounded-full border border-zinc-900/10 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                {item.gameTag}
              </span>
            ))}
        </div>

        <h3 className="line-clamp-2 text-[14px] font-bold leading-snug tracking-[-0.01em] text-zinc-900">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="transition hover:text-zinc-600"
          >
            {item.title}
          </a>
        </h3>

        <div className="mt-3 flex items-center justify-between gap-2">
          {liver ? (
            <button
              type="button"
              onClick={() => onSelectLiver(liver.slug)}
              className="pressable inline-flex min-w-0 items-center gap-2 rounded-full border border-zinc-900/[0.08] bg-zinc-50/70 py-0.5 pl-0.5 pr-2.5 text-left text-xs font-semibold text-zinc-800 hover:border-zinc-900/25 hover:bg-white hover:text-zinc-950"
            >
              <LiverAvatar
                name={liver.nameJa}
                avatarUrl={liver.avatarUrl ?? item.channelAvatarUrl}
                colorHex={liver.colorHex}
                oshiMark={liver.oshiMark}
                size="xs"
                graduated={liver.status === "graduated"}
              />
              <span className="min-w-0 truncate">{liver.nameJa}</span>
              <BranchBadge branch={liver.branch} size="xs" className="shrink-0" />
            </button>
          ) : (
            <div className="inline-flex min-w-0 items-center gap-2 rounded-full border border-zinc-900/[0.08] bg-zinc-50/70 py-0.5 pl-0.5 pr-2.5 text-xs font-semibold text-zinc-700">
              {item.channelAvatarUrl && !avatarFailed ? (
                <img
                  src={item.channelAvatarUrl}
                  alt={item.channelName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-5 w-5 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-bold text-white">
                  公
                </span>
              )}
              <span className="min-w-0 truncate">{item.channelName}</span>
              <span className="shrink-0 rounded bg-zinc-200/80 px-1.5 py-0.5 text-[9px] font-bold text-zinc-600">
                公式ch
              </span>
            </div>
          )}
        </div>

        <div className="mt-auto flex items-center justify-end gap-3 border-t border-zinc-900/[0.06] pt-2.5 text-[11px] text-zinc-400">
          {canEmbedYouTube && !playingEmbed && (
            <button
              type="button"
              onClick={() => setPlayingEmbed(true)}
              className="inline-flex items-center gap-1 font-semibold text-zinc-700 transition hover:text-zinc-950"
            >
              <Play className="h-3 w-3 fill-current" />
              ここで視聴
            </button>
          )}
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group/ext inline-flex items-center gap-0.5 font-semibold text-zinc-600 transition hover:text-zinc-950"
          >
            {externalLabel}
            <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover/ext:-translate-y-0.5 group-hover/ext:translate-x-0.5" />
          </a>
        </div>
      </div>
    </article>
  );
}
