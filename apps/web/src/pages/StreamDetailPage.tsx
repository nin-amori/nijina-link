import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Play,
  Plus,
  Radio,
  Share2,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import {
  displayName,
  formatDateTimeJst,
  isCrossBranchStream,
  type Lang,
} from "../lib/api";
import { LiverAvatar } from "../components/LiverAvatar";
import { StreamCard } from "../components/StreamCard";

interface StreamDetailPageProps {
  snapshot: GraphSnapshot;
  streamId: string;
  lang: Lang;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

const REAL_YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function StreamDetailPage({
  snapshot,
  streamId,
  lang,
  onNavigate,
  onOpenSubmit,
}: StreamDetailPageProps) {
  const [playingEmbed, setPlayingEmbed] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const stream = snapshot.streams.find(
    (s) => s.id === streamId || s.youtubeVideoId === streamId
  );

  if (!stream) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-700">
          {lang === "ja" ? "配信・動画が見つかりませんでした。" : "Stream not found."}
        </p>
        <button
          onClick={() => onNavigate("/schedule")}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
        >
          {lang === "ja" ? "予定・アーカイブに戻る" : "Back to Schedule"}
        </button>
      </div>
    );
  }

  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const host = liverMap.get(stream.hostLiverId);
  const participants = stream.participantIds
    .map((id) => liverMap.get(id))
    .filter((l): l is Liver => Boolean(l));
  const isCross = isCrossBranchStream(stream, liverMap);
  const isRealYt = REAL_YOUTUBE_ID_RE.test(stream.youtubeVideoId);
  const videoUrl = isRealYt
    ? `https://www.youtube.com/watch?v=${stream.youtubeVideoId}`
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
  const shareText = `${stream.title}${host ? `（枠主: ${displayName(host, "ja")}）` : ""} | にじナ！`;
  const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(canonicalUrl)}`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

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
        <button
          onClick={() => onNavigate(host ? `/livers/${host.slug}` : "/schedule")}
          className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {host
            ? `${displayName(host, lang)} のページに戻る`
            : lang === "ja"
              ? "予定・アーカイブに戻る"
              : "Back to Schedule"}
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                コピー済み
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                URLコピー
              </>
            )}
          </button>
          <a
            href={xShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-700"
          >
            <Share2 className="h-3.5 w-3.5" />
            Xでシェア
          </a>
        </div>
      </div>

      {/* Main Video + Info Card */}
      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative aspect-video w-full bg-slate-900">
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
              onClick={() => setPlayingEmbed(true)}
              className="group relative block h-full w-full text-left"
              title={lang === "ja" ? "YouTube公式埋め込みで再生" : "Play official YouTube embed"}
            >
              {!thumbFailed ? (
                <img
                  src={thumbnailUrl}
                  alt={stream.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                  onError={() => setThumbFailed(true)}
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center text-6xl"
                  style={{
                    background: `linear-gradient(135deg, ${host?.colorHex ?? "#6366f1"}, #0f172a)`,
                  }}
                >
                  {host?.oshiMark ?? "🎬"}
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/40">
                <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-rose-600/95 text-white shadow-xl transition group-hover:scale-110">
                  <Play className="ml-1 h-8 w-8 fill-white" />
                </span>
              </div>
              <span className="absolute bottom-3 right-3 rounded bg-black/75 px-2 py-1 text-[11px] font-semibold text-white">
                出典: YouTube（クリックで公式埋め込み再生）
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
                {lang === "ja"
                  ? "サンプル枠のため公式埋め込みプレビューは利用できません。"
                  : "Sample entry; official embed unavailable."}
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
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                {formatDateTimeJst(stream.publishedAt)}
              </span>
            )}
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
              {streamTypeLabel[stream.streamType] ?? stream.streamType}
            </span>
            {isCross && (
              <span className="rounded-full bg-gradient-to-r from-indigo-500 to-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
                JP×EN 越境
              </span>
            )}
            {stream.gameTag && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                {stream.gameTag}
              </span>
            )}
            {stream.addedVia === "community_loop_c" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                <Sparkles className="h-3 w-3" />
                コミュニティ提供（Loop C）
              </span>
            )}
          </div>

          <h1 className="text-xl font-extrabold leading-snug text-slate-900 sm:text-2xl">
            {stream.title}
          </h1>

          {stream.description ? (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap break-words">
              {stream.description}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              {lang === "ja"
                ? "※この配信・動画の概要文メタデータは現在未登録です。詳細は YouTube 公式ページをご確認ください。"
                : "No description metadata stored yet. Visit the official YouTube page for details."}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <a
              href={videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700"
            >
              YouTube 公式ページで開く
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              onClick={() => onOpenSubmit(stream.participantIds)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              {lang === "ja" ? "出演者・企画情報を補足提案" : "Suggest Update"}
            </button>
            <span className="ml-auto text-[11px] text-slate-400">出典: YouTube</span>
          </div>
        </div>
      </article>

      {/* Participants + Pairs + Units/Events */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Users className="h-4 w-4 text-indigo-500" />
            {lang === "ja"
              ? `出演・関連ライバー（${participants.length}名）`
              : `Featured Livers (${participants.length})`}
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {participants.map((liver) => (
              <button
                key={liver.id}
                onClick={() => onNavigate(`/livers/${liver.slug}`)}
                className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-left transition hover:border-indigo-200 hover:bg-indigo-50"
              >
                <LiverAvatar
                  name={displayName(liver, lang)}
                  avatarUrl={liver.avatarUrl}
                  colorHex={liver.colorHex}
                  oshiMark={liver.oshiMark}
                  size="md"
                  graduated={liver.status === "graduated"}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-slate-900">
                      {displayName(liver, lang)}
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
                  <p className="text-[11px] text-slate-500">{liver.branch}</p>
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
                    {displayName(a, lang)} × {displayName(b, lang)} →
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
          {matchedEvent && (
            <div className="space-y-2">
              <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <Trophy className="h-4 w-4 text-amber-500" />
                関連企画・イベント
              </h2>
              <button
                onClick={() => onNavigate(`/events/${matchedEvent.slug}`)}
                className="w-full rounded-xl border border-amber-200 bg-amber-50 p-3 text-left transition hover:bg-amber-100"
              >
                <div className="text-sm font-extrabold text-amber-900">
                  {lang === "ja" ? matchedEvent.nameJa : matchedEvent.nameEn}
                </div>
                <div className="mt-0.5 text-[11px] text-amber-800">
                  {matchedEvent.startDate}
                  {matchedEvent.endDate ? ` 〜 ${matchedEvent.endDate}` : ""}
                </div>
              </button>
            </div>
          )}

          <div className="space-y-2">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Users className="h-4 w-4 text-indigo-500" />
              関連ユニット・同期
            </h2>
            {relatedGroups.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {relatedGroups.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => onNavigate(`/units/${g.slug}`)}
                    className="rounded-full px-3 py-1 text-xs font-bold text-white transition hover:opacity-85"
                    style={{ backgroundColor: g.colorHex }}
                  >
                    {lang === "ja" ? g.nameJa : g.nameEn}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">紐づくユニット情報はありません。</p>
            )}
          </div>
        </section>
      </div>

      {/* Related Streams */}
      {relatedStreams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            {lang === "ja" ? "同じ出演者の関連配信・動画" : "Related Streams"}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {relatedStreams.map((rel) => (
              <StreamCard
                key={rel.id}
                stream={rel}
                liverMap={liverMap}
                lang={lang}
                onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                onSelectStream={(id) => onNavigate(`/streams/${id}`)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
