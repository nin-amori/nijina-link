import { useState } from "react";
import { ArrowUpRight, Play, Scissors, X } from "lucide-react";
import type { Liver, OfficialChannel, UnofficialClip } from "@nijina/schema";
import { formatDateTimeJst } from "../lib/api";
import { LiverAvatar } from "./LiverAvatar";

interface ClipCardProps {
  clip: UnofficialClip;
  liverMap: Map<string, Liver>;
  officialChannelMap?: Map<string, OfficialChannel>;
  inOshiCircle?: boolean;
  onSelectLiver: (slug: string) => void;
  onSelectStream?: (streamId: string) => void;
  onSelectGameTag?: (tag: string) => void;
}

export function ClipCard({
  clip,
  liverMap,
  officialChannelMap,
  inOshiCircle,
  onSelectLiver,
  onSelectStream,
  onSelectGameTag,
}: ClipCardProps) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [playingEmbed, setPlayingEmbed] = useState(false);

  const isShort = clip.mediaFormat === "short";
  const clipUrl = isShort
    ? `https://www.youtube.com/shorts/${clip.youtubeVideoId}`
    : `https://www.youtube.com/watch?v=${clip.youtubeVideoId}`;
  const clipChannelUrl = `https://www.youtube.com/channel/${clip.clipChannelId}`;
  const thumbnailUrl = `https://i.ytimg.com/vi/${clip.youtubeVideoId}/mqdefault.jpg`;

  const sourceLiver = clip.sourceLiverId ? liverMap.get(clip.sourceLiverId) : undefined;
  const sourceOfficial = clip.sourceOfficialChannelId
    ? officialChannelMap?.get(clip.sourceOfficialChannelId)
    : undefined;
  const sourceLabel =
    sourceLiver?.nameJa ??
    sourceOfficial?.nameJa ??
    (clip.sourceChannelKind === "official_channel" ? "公式チャンネル" : "公式ライバー");

  const participants = clip.participantIds
    .map((id) => liverMap.get(id))
    .filter((l): l is Liver => Boolean(l));

  return (
    <article
      className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white ${
        inOshiCircle
          ? "editorial-card-hover border border-rose-200/80 shadow-[0_1px_2px_rgba(24,24,27,0.03),0_10px_24px_-16px_rgba(244,63,94,0.18)] ring-1 ring-rose-100 hover:border-rose-300"
          : "editorial-card editorial-card-hover"
      }`}
    >
      {/* Thumbnail / inline privacy-enhanced embed */}
      <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
        {playingEmbed ? (
          <div className="popover-enter relative h-full w-full">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${clip.youtubeVideoId}?autoplay=1`}
              title={clip.title}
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
            {!thumbFailed ? (
              <img
                src={thumbnailUrl}
                alt={clip.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/thumb:scale-[1.04]"
                onError={() => setThumbFailed(true)}
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center text-3xl text-white"
                style={{
                  background: `linear-gradient(135deg, ${sourceLiver?.colorHex ?? "#52525b"}, #09090b)`,
                }}
              >
                <Scissors className="h-8 w-8 opacity-80" />
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/25" />

            <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-md ${
                  isShort ? "bg-rose-600/90" : "bg-amber-600/90"
                }`}
              >
                {isShort ? "切り抜きショート" : "切り抜き動画"}
              </span>
              <span className="rounded-full bg-zinc-950/75 px-2 py-0.5 text-[10px] font-semibold text-zinc-100 backdrop-blur-md">
                非公式
              </span>
              {inOshiCircle && (
                <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-rose-600 shadow-sm backdrop-blur-md">
                  推し圏内
                </span>
              )}
            </div>

            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10 opacity-0 transition-opacity duration-250 group-hover/thumb:opacity-100">
              <span className="inline-flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-zinc-950/78 text-white shadow-[0_10px_28px_-6px_rgba(0,0,0,0.55)] ring-1 ring-white/35 backdrop-blur-md transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/thumb:scale-100">
                <Play className="ml-0.5 h-5 w-5 fill-white" />
              </span>
            </div>
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[11px] font-medium tabular-nums text-zinc-400">
            {formatDateTimeJst(clip.publishedAt)}
          </span>
          {clip.gameTag &&
            (onSelectGameTag ? (
              <button
                type="button"
                onClick={() => onSelectGameTag(clip.gameTag!)}
                className="rounded-full border border-zinc-900/10 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 transition hover:border-zinc-900/25 hover:bg-zinc-900 hover:text-white"
              >
                {clip.gameTag}
              </button>
            ) : (
              <span className="rounded-full border border-zinc-900/10 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                {clip.gameTag}
              </span>
            ))}
        </div>

        <h3 className="line-clamp-2 text-[14px] font-bold leading-snug tracking-[-0.01em] text-zinc-900">
          <a
            href={clipUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="transition hover:text-zinc-600"
          >
            {clip.title}
          </a>
        </h3>

        {/* Clipper attribution & verified official source link */}
        <div className="space-y-1.5 rounded-xl border border-zinc-900/[0.06] bg-zinc-50/80 px-3 py-2 text-[11px]">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <span className="shrink-0 font-semibold text-zinc-500">切り抜きch</span>
            <a
              href={clipChannelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate font-semibold text-zinc-800 hover:underline"
              title={clip.clipChannelName}
            >
              {clip.clipChannelName}
            </a>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-2 border-t border-zinc-900/[0.05] pt-1.5">
            <span className="shrink-0 font-semibold text-emerald-700">切り抜き元</span>
            {clip.sourceStreamId && onSelectStream ? (
              <button
                type="button"
                onClick={() => onSelectStream(clip.sourceStreamId!)}
                className="truncate font-semibold text-zinc-900 hover:underline"
                title={`元動画: ${sourceLabel}`}
              >
                {sourceLabel}
              </button>
            ) : (
              <a
                href={clip.sourceVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 items-center gap-0.5 truncate font-semibold text-zinc-900 hover:underline"
                title={`元動画: ${sourceLabel}`}
              >
                <span className="truncate">{sourceLabel}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0 text-zinc-400" />
              </a>
            )}
          </div>
        </div>

        {participants.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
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
        )}

        <div className="mt-auto flex items-center justify-end gap-3 border-t border-zinc-900/[0.06] pt-2.5 text-[11px] text-zinc-400">
          <a
            href={clip.sourceVideoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 transition hover:underline"
          >
            元動画
            <ArrowUpRight className="h-3 w-3" />
          </a>
          <a
            href={clipUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-medium text-zinc-500 transition hover:text-zinc-900"
          >
            切り抜きYT
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    </article>
  );
}
