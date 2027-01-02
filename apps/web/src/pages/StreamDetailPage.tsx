import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Coins,
  ExternalLink,
  Eye,
  Gift,
  MessageSquare,
  Network,
  Play,
  Plus,
  Radio,
  Scissors,
  ThumbsUp,
  Trophy,
  Users,
} from "lucide-react";
import type {
  GraphSnapshot,
  Liver,
  OfficialChannel,
  StreamMetrics,
  UnofficialClip,
} from "@nijina/schema";
import {
  fetchStreamClips,
  fetchStreamMetrics,
  formatDateTimeJst,
  navigateToScheduleGame,
} from "../lib/api";
import { LiverAvatar } from "../components/LiverAvatar";
import { BranchBadge } from "../components/BranchBadge";
import { Breadcrumb } from "../components/Breadcrumb";
import { ClipCard } from "../components/ClipCard";
import { StreamCard } from "../components/StreamCard";
import { ShareButtons } from "../components/ShareButtons";

interface StreamDetailPageProps {
  snapshot: GraphSnapshot;
  streamId: string;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

const REAL_YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function StreamDetailPage({
  snapshot,
  streamId,
  onNavigate,
  onOpenSubmit,
}: StreamDetailPageProps) {
  const [playingEmbedStreamId, setPlayingEmbedStreamId] = useState<string | null>(null);
  const [failedThumbStreamId, setFailedThumbStreamId] = useState<string | null>(null);
  const [streamClipsData, setStreamClipsData] = useState<{
    streamId: string;
    items: UnofficialClip[];
    officialChannels: OfficialChannel[];
  } | null>(null);
  const [streamMetrics, setStreamMetrics] = useState<{
    streamId: string;
    metrics: StreamMetrics | null;
  } | null>(null);

  const stream = snapshot.streams.find(
    (s) => s.id === streamId || s.youtubeVideoId === streamId
  );

  useEffect(() => {
    if (!stream) return;
    let active = true;
    fetchStreamClips(stream.id).then((data) => {
      if (active && data && Array.isArray(data.items)) {
        setStreamClipsData({
          streamId: stream.id,
          items: data.items,
          officialChannels: data.officialChannels,
        });
      }
    });
    fetchStreamMetrics(stream.id).then((data) => {
      if (active && data) {
        setStreamMetrics({ streamId: stream.id, metrics: data.metrics });
      }
    });
    return () => {
      active = false;
    };
  }, [stream?.id]);

  const activeMetrics =
    stream && streamMetrics?.streamId === stream.id ? streamMetrics.metrics : null;
  const playingEmbed = Boolean(stream && playingEmbedStreamId === stream.id);
  const thumbFailed = Boolean(stream && failedThumbStreamId === stream.id);

  const officialChannelMap = useMemo(
    () => new Map((streamClipsData?.officialChannels ?? []).map((c) => [c.id, c])),
    [streamClipsData?.officialChannels]
  );

  const streamClips =
    stream && streamClipsData?.streamId === stream.id ? streamClipsData.items : [];

  if (!stream) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-700">
          配信・動画が見つかりませんでした。
        </p>
        <button
          onClick={() => onNavigate("/schedule")}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
        >
          予定・アーカイブに戻る
        </button>
      </div>
    );
  }

  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const host = liverMap.get(stream.hostLiverId);
  const participants = stream.participantIds
    .map((id) => liverMap.get(id))
    .filter((l): l is Liver => Boolean(l));
  const isRealYt = REAL_YOUTUBE_ID_RE.test(stream.youtubeVideoId);
  const isShort = stream.mediaFormat === "short" || /#shorts?\b/i.test(stream.title);
  const videoUrl = isRealYt
    ? isShort
      ? `https://www.youtube.com/shorts/${stream.youtubeVideoId}`
      : `https://www.youtube.com/watch?v=${stream.youtubeVideoId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(stream.title)}`;
  const thumbnailUrl = isRealYt
    ? `https://i.ytimg.com/vi/${stream.youtubeVideoId}/hqdefault.jpg`
    : null;

  const matchedEvent = stream.eventId
    ? snapshot.events.find((e) => e.id === stream.eventId)
    : undefined;

  const participantSet = new Set(stream.participantIds);
  const relatedGroups = snapshot.groups
    .filter((g) => {
      const overlap = g.memberIds.filter((mid) => participantSet.has(mid)).length;
      return overlap >= 2 || (host && g.memberIds.includes(host.id));
    })
    .slice(0, 6);

  const pairShortcuts: Array<{ a: Liver; b: Liver }> = [];
  for (let i = 0; i < participants.length && pairShortcuts.length < 10; i++) {
    for (let j = i + 1; j < participants.length && pairShortcuts.length < 10; j++) {
      pairShortcuts.push({ a: participants[i], b: participants[j] });
    }
  }

  const relatedStreams = snapshot.streams
    .filter(
      (s) =>
        s.id !== stream.id &&
        (s.participantIds.some((id) => participantSet.has(id)) ||
          s.hostLiverId === stream.hostLiverId)
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 6);

  const canonicalUrl = `https://nijina.link/streams/${encodeURIComponent(stream.id)}`;
  const shareText = `${stream.title}${host ? `（枠主: ${host.nameJa}）` : ""} | にじナ！`;

  const streamTypeLabel: Record<string, string> = {
    live: "通常配信",
    collab: "コラボ配信",
    music: "歌・音楽",
    event: "企画・大会",
    anniversary: "記念・誕生日",
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb
          onNavigate={onNavigate}
          items={[
            { label: "ホーム", path: "/" },
            { label: "配信・予定", path: "/schedule" },
            { label: stream.title },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              try {
                if (participants.length >= 2) {
                  sessionStorage.setItem(
                    "nijina_graph_preset",
                    JSON.stringify({ from: participants[0].id, to: participants[1].id })
                  );
                } else if (host) {
                  sessionStorage.setItem(
                    "nijina_graph_preset",
                    JSON.stringify({ focus: host.id })
                  );
                }
              } catch {
                // ignore storage errors in restricted contexts
              }
              onNavigate("/graph");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
          >
            <Network className="h-3.5 w-3.5" />
            相関グラフで開く
          </button>
          <ShareButtons url={canonicalUrl} text={shareText} />
        </div>
      </div>

      {/* Main Video + Info Card */}
      <article className="editorial-card overflow-hidden rounded-3xl">
        <div className="relative aspect-video w-full bg-zinc-950">
          {isRealYt && playingEmbed ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${stream.youtubeVideoId}?autoplay=1`}
              title={stream.title}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : isRealYt && thumbnailUrl ? (
            <button
              onClick={() => setPlayingEmbedStreamId(stream.id)}
              className="group relative block h-full w-full text-left"
              title="YouTube公式埋め込みで再生"
            >
              {!thumbFailed ? (
                <img
                  src={thumbnailUrl}
                  alt={stream.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                  onError={() => setFailedThumbStreamId(stream.id)}
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center text-6xl"
                  style={{
                    background: `linear-gradient(135deg, ${host?.colorHex ?? "#27272a"}, #09090b)`,
                  }}
                >
                  {host?.oshiMark ?? "🎬"}
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-zinc-950/75 text-white shadow-xl ring-1 ring-white/30 backdrop-blur-md transition duration-200 group-hover:scale-105 group-hover:bg-zinc-950/90">
                  <Play className="ml-1 h-7 w-7 fill-white" />
                </span>
              </div>
              <span className="absolute bottom-3.5 right-3.5 rounded-full bg-zinc-950/70 px-3 py-1 text-[11px] font-medium text-white/95 backdrop-blur-md">
                クリックで再生
              </span>
            </button>
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-white"
              style={{
                background: `linear-gradient(135deg, ${host?.colorHex ?? "#4f46e5"}, #0f172a)`,
              }}
            >
              <div className="text-5xl">{host?.oshiMark ?? "🎬"}</div>
              <p className="text-xs font-medium text-white/80">
                この動画は公式埋め込みプレビューに対応していません。
              </p>
            </div>
          )}
        </div>

        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center gap-2">
            {stream.status === "live" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <Radio className="h-3 w-3 animate-pulse" />
                LIVE
              </span>
            )}
            {stream.status === "upcoming" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                <Clock className="h-3 w-3" />
                予定 {formatDateTimeJst(stream.scheduledAt ?? stream.publishedAt)}
              </span>
            )}
            {stream.status === "archive" && (
              <span className="tabular-nums rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
                {formatDateTimeJst(stream.publishedAt)}
              </span>
            )}
            <span className="rounded-full bg-zinc-950 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {isShort ? "ショート" : stream.mediaFormat === "video" ? "動画" : "配信"}
            </span>
            <span className="rounded-full border border-zinc-900/10 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
              {streamTypeLabel[stream.streamType] ?? stream.streamType}
            </span>
            {stream.gameTag && (
              <button
                type="button"
                onClick={() => navigateToScheduleGame(stream.gameTag!, onNavigate)}
                title={`「${stream.gameTag}」の配信一覧を見る`}
                className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
              >
                {stream.gameTag}
              </button>
            )}
          </div>

          <h1 className="text-xl font-extrabold leading-snug text-slate-900 sm:text-2xl">
            {stream.title}
          </h1>

          {stream.description && (
            <div className="rounded-2xl border border-zinc-900/[0.06] bg-zinc-50/70 p-4 text-sm leading-relaxed text-zinc-700 whitespace-pre-wrap break-words">
              {stream.description}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-zinc-900/[0.06] pt-4">
            <a
              href={videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-zinc-800"
            >
              YouTube で開く
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              onClick={() => onOpenSubmit(stream.participantIds)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900/10 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-900/25 hover:bg-zinc-50"
            >
              <Plus className="h-4 w-4" />
              出演者・企画情報を補足提案
            </button>
          </div>
        </div>
      </article>

      {/* Archive Metrics Card (when collected) */}
      {activeMetrics && (
        <section className="editorial-card space-y-3 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900">
              アーカイブ集計（再生・高評価・スパチャ・ギフト）
            </h2>
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold text-zinc-600">
              {activeMetrics.chatReplayStatus === "complete"
                ? "チャットリプレイ全件解析"
                : activeMetrics.chatReplayStatus === "partial"
                  ? `チャットリプレイ一部解析（${activeMetrics.replayPagesScanned}p）`
                  : activeMetrics.chatReplayStatus === "unavailable"
                    ? "チャットリプレイなし"
                    : "リプレイ未解析"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3">
              <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-500">
                <Eye className="h-3 w-3 text-sky-500" />
                再生数
              </div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-zinc-950">
                {activeMetrics.viewCount.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3">
              <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-500">
                <ThumbsUp className="h-3 w-3 text-indigo-500" />
                高評価
              </div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-zinc-950">
                {activeMetrics.likeCount !== undefined
                  ? activeMetrics.likeCount.toLocaleString()
                  : "-"}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3">
              <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-500">
                <Coins className="h-3 w-3 text-amber-500" />
                スパチャ（参考円）
              </div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-zinc-950">
                {`¥${activeMetrics.superChatAmountJpy.toLocaleString()}`}
              </div>
              <div className="text-[10px] text-zinc-400">
                {`SC ${activeMetrics.superChatCount} / ステッカー ${activeMetrics.superStickerCount}`}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3">
              <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-500">
                <Gift className="h-3 w-3 text-emerald-500" />
                ギフト
              </div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-zinc-950">
                {`${activeMetrics.membershipGiftCount.toLocaleString()}個`}
              </div>
              <div className="text-[10px] text-zinc-400">
                {`加入ログ ${activeMetrics.membershipJoinCount}`}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3">
              <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-500">
                <MessageSquare className="h-3 w-3 text-rose-500" />
                チャット数
              </div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-zinc-950">
                {activeMetrics.chatMessageCount.toLocaleString()}
              </div>
            </div>
          </div>

          {Object.keys(activeMetrics.currencyBreakdown).length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {Object.entries(activeMetrics.currencyBreakdown)
                .sort(([, a], [, b]) => b - a)
                .map(([code, amt]) => (
                  <span
                    key={code}
                    className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-700"
                  >
                    {`${code} ${amt.toLocaleString()}`}
                  </span>
                ))}
            </div>
          )}
        </section>
      )}

      {/* Participants + Pairs + Units/Events */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          className={`space-y-4 rounded-2xl border border-zinc-900/[0.08] bg-white p-5 ${
            matchedEvent || relatedGroups.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
          }`}
        >
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Users className="h-4 w-4 text-indigo-500" />
            {`出演・関連ライバー（${participants.length}名）`}
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {participants.map((liver) => (
              <button
                key={liver.id}
                onClick={() => onNavigate(`/livers/${liver.slug}`)}
                className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-left transition hover:border-indigo-200 hover:bg-indigo-50"
              >
                <LiverAvatar
                  name={liver.nameJa}
                  avatarUrl={liver.avatarUrl}
                  colorHex={liver.colorHex}
                  oshiMark={liver.oshiMark}
                  size="md"
                  graduated={liver.status === "graduated"}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-slate-900">
                      {liver.nameJa}
                    </span>
                    {host?.id === liver.id && (
                      <span className="shrink-0 rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                        枠主
                      </span>
                    )}
                    {liver.status === "graduated" && (
                      <span className="shrink-0 rounded bg-slate-700 px-1.5 py-0.5 text-[9px] font-bold text-white">
                        卒業
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5">
                    <BranchBadge branch={liver.branch} size="xs" />
                  </div>
                </div>
              </button>
            ))}
          </div>

          {pairShortcuts.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <h3 className="mb-2 text-xs font-extrabold text-slate-700">
                ペア関係性・コラボ年表
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {pairShortcuts.map(({ a, b }) => (
                  <button
                    key={`${a.id}-${b.id}`}
                    onClick={() => onNavigate(`/pairs/${a.slug}/${b.slug}`)}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    {a.nameJa} × {b.nameJa} →
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {(matchedEvent || relatedGroups.length > 0) && (
          <section className="space-y-4 rounded-2xl border border-zinc-900/[0.08] bg-white p-5 lg:col-span-5">
            {matchedEvent && (
              <div className="space-y-2">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  関連企画・イベント
                </h2>
                <button
                  onClick={() => onNavigate(`/events/${matchedEvent.slug}`)}
                  className="w-full rounded-xl border border-amber-200 bg-amber-50 p-3 text-left transition hover:bg-amber-100"
                >
                  <div className="text-sm font-bold text-amber-900">
                    {matchedEvent.nameJa}
                  </div>
                  <div className="tabular-nums mt-0.5 text-[11px] text-amber-800">
                    {matchedEvent.startDate}
                    {matchedEvent.endDate ? ` 〜 ${matchedEvent.endDate}` : ""}
                  </div>
                </button>
              </div>
            )}

            {relatedGroups.length > 0 && (
              <div className="space-y-2">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
                  <Users className="h-4 w-4 text-zinc-500" />
                  関連ユニット・同期
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {relatedGroups.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => onNavigate(`/units/${g.slug}`)}
                      className="rounded-full px-3 py-1 text-xs font-bold text-white transition hover:opacity-85"
                      style={{ backgroundColor: g.colorHex }}
                    >
                      {g.nameJa}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Unofficial Clips referencing this stream */}
      {streamClips.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Scissors className="h-5 w-5 text-amber-600" />
            {`この配信の非公式切り抜き（${streamClips.length}件）`}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {streamClips.map((clip) => (
              <ClipCard
                key={clip.id}
                clip={clip}
                liverMap={liverMap}
                officialChannelMap={officialChannelMap}
                onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                onSelectGameTag={(tag) => navigateToScheduleGame(tag, onNavigate)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Related Streams */}
      {relatedStreams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            同じ出演者の関連配信・動画
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {relatedStreams.map((rel) => (
              <StreamCard
                key={rel.id}
                stream={rel}
                liverMap={liverMap}
                onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                onSelectGameTag={(tag) => navigateToScheduleGame(tag, onNavigate)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
