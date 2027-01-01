import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ExternalLink, Heart, Network, Sparkles } from "lucide-react";
import type {
  ClipMediaFormat,
  GraphSnapshot,
  Liver,
  MediaFormat,
  OfficialChannel,
  Stream,
  UnofficialClip,
} from "@nijina/schema";
import { getOshiCircle, mergeUniqueClips, resolveMergedMediaFormat } from "@nijina/graph-engine";
import { fetchLiverClips, fetchLiverMedia, navigateToScheduleGame, type ClipsApiResponse } from "../lib/api";
import { BranchBadge } from "../components/BranchBadge";
import { Breadcrumb } from "../components/Breadcrumb";
import { ClipCard } from "../components/ClipCard";
import { KnowledgeGraphCanvas } from "../components/KnowledgeGraphCanvas";
import { StreamCard } from "../components/StreamCard";
import { LiverAvatar } from "../components/LiverAvatar";
import { RelationQualifierBadge } from "../components/RelationQualifierBadge";
import { ShareButtons } from "../components/ShareButtons";

type MediaFormatTab = "ALL" | MediaFormat | "clips";
type LiverStreamSubFilter = "ALL" | "host" | "guest" | "collab" | "music";
const STREAM_PAGE_SIZE = 12;
const LIVER_CLIPS_PAGE_LIMIT = 200;

interface LiverClipsState {
  slug: string;
  items: UnofficialClip[];
  officialChannels: OfficialChannel[];
  counts: ClipsApiResponse["counts"];
}

interface LiverDetailPageProps {
  snapshot: GraphSnapshot;
  slug: string;
  oshiIds: string[];
  onToggleOshi: (id: string) => void;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

export function LiverDetailPage({
  snapshot,
  slug,
  oshiIds,
  onToggleOshi,
  onNavigate,
}: LiverDetailPageProps) {
  const [formatTab, setFormatTab] = useState<MediaFormatTab>("ALL");
  const [subFilter, setSubFilter] = useState<LiverStreamSubFilter>("ALL");
  const [visibleStreamCount, setVisibleStreamCount] = useState(STREAM_PAGE_SIZE);
  const [liveMedia, setLiveMedia] = useState<{ slug: string; items: Stream[]; source: string } | null>(null);
  const [liverClipsData, setLiverClipsData] = useState<LiverClipsState | null>(null);
  const [loadingMoreClips, setLoadingMoreClips] = useState(false);
  const [clipFormatFilter, setClipFormatFilter] = useState<"ALL" | ClipMediaFormat>("ALL");
  const liver = snapshot.livers.find((l) => l.slug === slug || l.id === slug);

  useEffect(() => {
    setFormatTab("ALL");
    setSubFilter("ALL");
    setClipFormatFilter("ALL");
    setVisibleStreamCount(STREAM_PAGE_SIZE);
    setLoadingMoreClips(false);
  }, [liver?.slug]);

  useEffect(() => {
    if (!liver) return;
    let active = true;
    fetchLiverMedia(liver.slug).then((data) => {
      if (active && data && Array.isArray(data.items)) {
        setLiveMedia({ slug: liver.slug, items: data.items, source: data.source });
      }
    });
    fetchLiverClips(liver.slug, LIVER_CLIPS_PAGE_LIMIT).then((data) => {
      if (active && data && Array.isArray(data.items)) {
        setLiverClipsData({
          slug: liver.slug,
          items: data.items,
          officialChannels: data.officialChannels,
          counts: data.counts,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [liver?.slug]);

  const activeLiverClipsData = liver && liverClipsData?.slug === liver.slug ? liverClipsData : null;
  const liverClips = activeLiverClipsData?.items ?? [];
  const totalAllClips = activeLiverClipsData?.counts.all ?? liverClips.length;
  const totalVideoClips = activeLiverClipsData?.counts.video ?? liverClips.filter((c) => c.mediaFormat === "video").length;
  const totalShortClips = activeLiverClipsData?.counts.short ?? liverClips.filter((c) => c.mediaFormat === "short").length;

  const officialChannelMap = useMemo(
    () => new Map((liverClipsData?.officialChannels ?? []).map((c) => [c.id, c])),
    [liverClipsData?.officialChannels]
  );

  const filteredClips = useMemo(
    () =>
      clipFormatFilter === "ALL"
        ? liverClips
        : liverClips.filter((c) => c.mediaFormat === clipFormatFilter),
    [liverClips, clipFormatFilter]
  );

  const liverStreams = useMemo(() => {
    if (!liver) return [];
    const byVideoId = new Map<string, Stream>();
    for (const s of snapshot.streams) {
      if (!s.participantIds.includes(liver.id) && s.hostLiverId !== liver.id) continue;
      byVideoId.set(s.youtubeVideoId, {
        ...s,
        mediaFormat: resolveMergedMediaFormat({
          primary: s.mediaFormat,
          title: s.title,
          streamType: s.streamType,
        }),
      });
    }
    if (liveMedia && liveMedia.slug === liver.slug) {
      for (const s of liveMedia.items) {
        const prev = byVideoId.get(s.youtubeVideoId);
        const fmt = resolveMergedMediaFormat({
          primary: s.mediaFormat,
          secondary: prev?.mediaFormat,
          title: s.title,
          streamType: s.streamType,
        });
        byVideoId.set(s.youtubeVideoId, prev ? { ...prev, mediaFormat: fmt } : { ...s, mediaFormat: fmt });
      }
    }
    return Array.from(byVideoId.values()).sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt)
    );
  }, [snapshot.streams, liver, liveMedia]);

  const formatCounts = useMemo(() => {
    const counts: Record<MediaFormatTab, number> = {
      ALL: liverStreams.length,
      stream: 0,
      video: 0,
      short: 0,
      clips: totalAllClips,
    };
    for (const s of liverStreams) {
      const fmt = s.mediaFormat ?? "stream";
      counts[fmt] += 1;
    }
    return counts;
  }, [liverStreams, totalAllClips]);

  const subFilterCounts = useMemo(() => {
    const scoped =
      formatTab === "ALL" || formatTab === "clips"
        ? liverStreams
        : liverStreams.filter((s) => (s.mediaFormat ?? "stream") === formatTab);
    const counts: Record<LiverStreamSubFilter, number> = {
      ALL: scoped.length,
      host: 0,
      guest: 0,
      collab: 0,
      music: 0,
    };
    for (const s of scoped) {
      if (liver && s.hostLiverId === liver.id) counts.host += 1;
      else counts.guest += 1;
      if (s.participantIds.length >= 2) counts.collab += 1;
      if (s.streamType === "music") counts.music += 1;
    }
    return counts;
  }, [liverStreams, formatTab, liver]);

  const filteredLiverStreams = useMemo(() => {
    if (formatTab === "clips") return [];
    return liverStreams.filter((s) => {
      if (formatTab !== "ALL" && (s.mediaFormat ?? "stream") !== formatTab) return false;
      if (subFilter === "host") return Boolean(liver && s.hostLiverId === liver.id);
      if (subFilter === "guest") return Boolean(liver && s.hostLiverId !== liver.id);
      if (subFilter === "collab") return s.participantIds.length >= 2;
      if (subFilter === "music") return s.streamType === "music";
      return true;
    });
  }, [liverStreams, formatTab, subFilter, liver]);

  if (!liver) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-700">ライバーが見つかりませんでした。</p>
        <button
          onClick={() => onNavigate("/")}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
        >
          ホームに戻る
        </button>
      </div>
    );
  }

  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const isOshi = oshiIds.includes(liver.id);
  const circle = getOshiCircle(snapshot.edges, [liver.id]);
  const miniNodes = snapshot.nodes.filter((n) => circle.has(n.id));
  const miniNodeIds = new Set(miniNodes.map((n) => n.id));
  const miniEdges = snapshot.edges.filter(
    (e) => miniNodeIds.has(e.source) && miniNodeIds.has(e.target)
  );

  const relations = snapshot.edges
    .filter((e) => e.source === liver.id || e.target === liver.id)
    .sort((a, b) => b.weight - a.weight)
    .map((edge) => ({
      edge,
      other: liverMap.get(edge.source === liver.id ? edge.target : edge.source)!,
    }))
    .filter((r) => Boolean(r.other));

  const streams = liverStreams;
  const displayedStreams = filteredLiverStreams.slice(0, visibleStreamCount);
  const remainingStreams = Math.max(0, filteredLiverStreams.length - displayedStreams.length);

  const totalFilteredClips =
    clipFormatFilter === "ALL"
      ? totalAllClips
      : clipFormatFilter === "video"
        ? totalVideoClips
        : totalShortClips;
  const displayedClips = filteredClips.slice(0, visibleStreamCount);
  const remainingLoadedClips = Math.max(0, filteredClips.length - displayedClips.length);
  const hasMoreRemoteClips = liverClips.length < totalAllClips;
  const remainingTotalClips = Math.max(0, totalFilteredClips - displayedClips.length);

  const handleShowMoreClips = async () => {
    const nextVisible = visibleStreamCount + STREAM_PAGE_SIZE;
    setVisibleStreamCount(nextVisible);
    if (!liver || loadingMoreClips || !hasMoreRemoteClips || nextVisible <= filteredClips.length) {
      return;
    }
    setLoadingMoreClips(true);
    try {
      const data = await fetchLiverClips(liver.slug, LIVER_CLIPS_PAGE_LIMIT, liverClips.length);
      if (data && Array.isArray(data.items) && data.items.length > 0) {
        setLiverClipsData((prev) =>
          prev && prev.slug === liver.slug
            ? {
                ...prev,
                items: mergeUniqueClips(prev.items, data.items),
                counts: data.counts,
              }
            : prev
        );
      }
    } finally {
      setLoadingMoreClips(false);
    }
  };

  const groups = snapshot.groups.filter((g) => g.memberIds.includes(liver.id));
  const events = snapshot.events.filter((ev) => ev.participantIds.includes(liver.id));

  const liverUrl = `https://nijina.link/livers/${encodeURIComponent(liver.slug)}`;
  const liverShareText = `${liver.nameJa} の活動DB＆関係性グラフ：つながり${relations.length}名・公開配信${streams.length}件 | にじナ！`;

  const handleOpenInGraph = () => {
    try {
      sessionStorage.setItem("nijina_graph_preset", JSON.stringify({ focus: liver.id }));
    } catch {
      // ignore storage failures in restricted contexts
    }
    onNavigate("/graph");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb
          onNavigate={onNavigate}
          items={[
            { label: "ホーム", path: "/" },
            { label: "ライバー", path: "/livers" },
            { label: liver.nameJa },
          ]}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <ShareButtons url={liverUrl} text={liverShareText} />
        </div>
      </div>

      {/* Profile Header with ambient theme color glow */}
      <section
        className="editorial-card overflow-hidden rounded-3xl"
        style={{
          backgroundImage: `radial-gradient(640px circle at 0% 0%, ${liver.colorHex}22, transparent 58%)`,
        }}
      >
        <div className="h-1 w-full" style={{ backgroundColor: liver.colorHex }} />
        <div className="flex flex-col justify-between gap-6 p-6 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            <LiverAvatar
              name={liver.nameJa}
              avatarUrl={liver.avatarUrl}
              colorHex={liver.colorHex}
              oshiMark={liver.oshiMark}
              size="lg"
              graduated={liver.status === "graduated"}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900">
                  {liver.nameJa}
                </h1>
                <BranchBadge branch={liver.branch} size="md" />
                {liver.status === "graduated" && (
                  <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    卒業アーカイブ
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-500">
                {liver.nameEn} · デビュー {liver.debutDate} · 誕生日{" "}
                {liver.birthday.replace("-", "/")} ·{" "}
                <a
                  href={`https://www.youtube.com/channel/${liver.youtubeChannelId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 hover:underline"
                >
                  出典: 公式YouTube
                  <ExternalLink className="h-3 w-3" />
                </a>
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-700">
                {liver.summaryJa}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {groups.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => onNavigate(`/units/${g.slug}`)}
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:opacity-85"
                    style={{ backgroundColor: g.colorHex }}
                  >
                    {g.nameJa}
                  </button>
                ))}
                {events.map((ev) => (
                  <button
                    key={ev.id}
                    onClick={() => onNavigate(`/events/${ev.slug}`)}
                    className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100"
                  >
                    🏆 {ev.nameJa}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row md:flex-col">
            <button
              onClick={() => onToggleOshi(liver.id)}
              className={`pressable inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold ${
                isOshi
                  ? "bg-rose-600 text-white shadow-sm"
                  : "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
              }`}
            >
              <Heart
                key={isOshi ? "on" : "off"}
                className={`h-4 w-4 ${isOshi ? "heart-pop fill-white" : ""}`}
              />
              {isOshi ? "マイ推し登録済み" : "マイ推しに登録"}
            </button>
            <button
              type="button"
              onClick={handleOpenInGraph}
              className="pressable inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <Network className="h-3.5 w-3.5" />
              相関グラフで開く
            </button>
          </div>
        </div>
      </section>

      {/* Positive Insights + Mini Graph */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="editorial-card rounded-3xl p-4">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-zinc-900">
              <Sparkles className="h-4 w-4 text-zinc-500" />
              関係性マップ（1ホップ圏内）
            </h2>
            <KnowledgeGraphCanvas
              nodes={miniNodes}
              edges={miniEdges}
              selectedNodeId={liver.id}
              darkTheme
              height={280}
              onSelectNode={(n) => {
                if (n && n.id !== liver.id) onNavigate(`/pairs/${liver.slug}/${n.slug}`);
              }}
            />
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xl font-extrabold text-slate-900">{relations.length}</div>
              <div className="text-[10px] text-slate-500">つながり</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xl font-extrabold text-sky-600">{formatCounts.stream}</div>
              <div className="text-[10px] text-slate-500">配信</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xl font-extrabold text-violet-600">{formatCounts.video}</div>
              <div className="text-[10px] text-slate-500">動画</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xl font-extrabold text-rose-600">{formatCounts.short}</div>
              <div className="text-[10px] text-slate-500">ショート</div>
            </div>
          </div>

          <div className="editorial-card rounded-3xl p-4">
            <h2 className="mb-3 text-sm font-bold text-zinc-900">
              よく繋がっているライバー
            </h2>
            <div className="space-y-2">
              {relations.slice(0, 6).map(({ other, edge }) => (
                <button
                  key={edge.id}
                  onClick={() => onNavigate(`/pairs/${liver.slug}/${other.slug}`)}
                  className="pressable group flex w-full flex-col gap-1.5 rounded-2xl border border-zinc-900/[0.06] bg-zinc-50/60 px-3 py-2 text-left hover:border-zinc-900/20 hover:bg-white hover:shadow-sm"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <LiverAvatar
                        name={other.nameJa}
                        avatarUrl={other.avatarUrl}
                        colorHex={other.colorHex}
                        oshiMark={other.oshiMark}
                        size="sm"
                        graduated={other.status === "graduated"}
                      />
                      <span className="text-sm font-bold text-zinc-900">
                        {other.nameJa}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-zinc-900">
                      <span>コラボ {edge.collabCount}回</span>
                      <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                    </span>
                  </div>
                  {(edge.qualifiers ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1 pl-9">
                      {edge.qualifiers.slice(0, 2).map((q) => (
                        <RelationQualifierBadge key={q.id} qualifier={q} compact />
                      ))}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Media: Streams / Videos / Shorts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950">
            {formatTab === "clips"
              ? `非公式切り抜き一覧 (${totalFilteredClips})`
              : `配信・動画・ショート一覧 (${filteredLiverStreams.length})`}
          </h2>

          <div
            role="tablist"
            aria-label="メディア形式"
            className="flex max-w-full flex-wrap gap-1 rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.05] p-1 text-xs font-semibold"
          >
            {(
              [
                ["ALL", "すべて"],
                ["stream", "配信"],
                ["video", "動画"],
                ["short", "ショート"],
                ["clips", "非公式切り抜き"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={formatTab === key}
                onClick={() => {
                  setFormatTab(key);
                  setVisibleStreamCount(STREAM_PAGE_SIZE);
                }}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 transition ${
                  formatTab === key
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                <span>{label}</span>
                <span className={`tabular-nums text-[10px] ${formatTab === key ? "text-zinc-300" : "text-zinc-400"}`}>
                  {formatCounts[key]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {formatTab === "clips" ? (
          <div key="clips-panel" className="tab-panel-enter space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["ALL", "すべて", totalAllClips],
                  ["video", "切り抜き動画", totalVideoClips],
                  ["short", "切り抜きショート", totalShortClips],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setClipFormatFilter(key);
                    setVisibleStreamCount(STREAM_PAGE_SIZE);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    clipFormatFilter === key
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                  }`}
                >
                  <span>{label}</span>
                  <span className={`text-[10px] ${clipFormatFilter === key ? "text-slate-300" : "text-slate-400"}`}>
                    {count}
                  </span>
                </button>
              ))}
            </div>

            {displayedClips.length > 0 ? (
              <>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {displayedClips.map((clip) => (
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

                {(remainingLoadedClips > 0 || (hasMoreRemoteClips && remainingTotalClips > 0)) && (
                  <div className="flex flex-col items-center gap-1.5 pt-2">
                    <button
                      type="button"
                      onClick={() => void handleShowMoreClips()}
                      disabled={loadingMoreClips}
                      className="pressable inline-flex items-center gap-1.5 rounded-full border border-zinc-900/12 bg-white px-5 py-2 text-xs font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-60"
                    >
                      <ChevronDown className="h-4 w-4" />
                      {loadingMoreClips
                        ? "読み込み中..."
                        : `さらに${Math.min(STREAM_PAGE_SIZE, remainingTotalClips > 0 ? remainingTotalClips : STREAM_PAGE_SIZE)}件表示`}
                    </button>
                    <p className="text-[11px] text-zinc-500">
                      {`${displayedClips.length} / ${totalFilteredClips} 件を表示中`}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-xs text-zinc-500">
                このライバーを元動画・出演対象とする非公式切り抜きはまだ登録されていません。
              </div>
            )}
          </div>
        ) : (
          <>
        {/* Sub-filter chips */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["ALL", "すべて"],
              ["host", "本人枠"],
              ["guest", "ゲスト出演"],
              ["collab", "コラボ"],
              ["music", "歌・音楽"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSubFilter(key);
                setVisibleStreamCount(STREAM_PAGE_SIZE);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                subFilter === key
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              }`}
            >
              <span>{label}</span>
              <span className={`text-[10px] ${subFilter === key ? "text-slate-300" : "text-slate-400"}`}>
                {subFilterCounts[key]}
              </span>
            </button>
          ))}
        </div>

        {displayedStreams.length > 0 ? (
          <div key={`${formatTab}-${subFilter}`} className="tab-panel-enter space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {displayedStreams.map((stream, idx) => (
                <div
                  key={stream.id}
                  className="stagger-item flex"
                  style={{ "--stagger-i": Math.min(idx, 10) } as React.CSSProperties}
                >
                  <div className="flex w-full flex-col [&>article]:flex-1">
                    <StreamCard
                      stream={stream}
                      liverMap={liverMap}
                      onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                      onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                      onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                      onSelectGameTag={(tag) => navigateToScheduleGame(tag, onNavigate)}
                    />
                  </div>
                </div>
              ))}
            </div>

            {remainingStreams > 0 && (
              <div className="flex flex-col items-center gap-1.5 pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleStreamCount((c) => c + STREAM_PAGE_SIZE)}
                  className="pressable inline-flex items-center gap-1.5 rounded-full border border-zinc-900/12 bg-white px-5 py-2 text-xs font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50"
                >
                  <ChevronDown className="h-4 w-4" />
                  {`さらに${Math.min(STREAM_PAGE_SIZE, remainingStreams)}件表示`}
                </button>
                <p className="text-[11px] text-zinc-500">
                  {`${displayedStreams.length} / ${filteredLiverStreams.length} 件を表示中`}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="tab-panel-enter rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-xs text-zinc-500">
            この条件に該当する配信・動画・ショートはまだ登録されていません。
          </div>
        )}
          </>
        )}
      </section>
    </div>
  );
}
