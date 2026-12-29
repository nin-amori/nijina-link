import { useState } from "react";
import { Calendar, Network, Plus, Sparkles, Trophy, Users } from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import { navigateToScheduleGame } from "../lib/api";
import { BranchBadge } from "../components/BranchBadge";
import { Breadcrumb } from "../components/Breadcrumb";
import { KnowledgeGraphCanvas } from "../components/KnowledgeGraphCanvas";
import { LiverAvatar } from "../components/LiverAvatar";
import { StreamCard } from "../components/StreamCard";
import { ShareButtons } from "../components/ShareButtons";

interface EventDetailPageProps {
  snapshot: GraphSnapshot;
  slug: string;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

export function EventDetailPage({
  snapshot,
  slug,
  onNavigate,
  onOpenSubmit,
}: EventDetailPageProps) {
  const [streamTab, setStreamTab] = useState<"tagged" | "collabs">("tagged");
  const ev = snapshot.events.find((e) => e.slug === slug || e.id === slug);

  if (!ev) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-700">
          企画・イベントが見つかりませんでした。
        </p>
        <button
          onClick={() => onNavigate("/events")}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
        >
          企画一覧に戻る
        </button>
      </div>
    );
  }

  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const participantSet = new Set(ev.participantIds);
  const participants = ev.participantIds
    .map((id) => liverMap.get(id))
    .filter((l): l is Liver => Boolean(l));

  const subNodes = snapshot.nodes.filter((n) => participantSet.has(n.id));
  const subEdges = snapshot.edges.filter(
    (e) => participantSet.has(e.source) && participantSet.has(e.target)
  );

  const taggedStreams = snapshot.streams
    .filter((s) => s.eventId === ev.id)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const collabStreams = snapshot.streams
    .filter((s) => s.participantIds.filter((id) => participantSet.has(id)).length >= 2)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const effectiveTab = taggedStreams.length === 0 && streamTab === "tagged" ? "collabs" : streamTab;
  const displayedStreams = (effectiveTab === "tagged" ? taggedStreams : collabStreams).slice(0, 24);

  const eventUrl = `https://nijina.link/events/${encodeURIComponent(ev.slug)}`;
  const eventShareText = `${ev.nameJa}（参加${participants.length}名・関連コラボ${collabStreams.length}件）の相関グラフ | にじナ！`;

  const handleOpenInGraph = () => {
    try {
      sessionStorage.setItem("nijina_graph_preset", JSON.stringify({ event: ev.id }));
    } catch {
      // ignore storage errors in restricted contexts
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
            { label: "ユニット・企画", path: "/units" },
            { label: "大型企画", path: "/events" },
            { label: ev.nameJa },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenInGraph}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
          >
            <Network className="h-3.5 w-3.5" />
            相関グラフで開く
          </button>
          <ShareButtons url={eventUrl} text={eventShareText} />
        </div>
      </div>

      {/* Header with ambient theme color glow */}
      <section
        className="editorial-card overflow-hidden rounded-3xl"
        style={{
          backgroundImage: `radial-gradient(640px circle at 0% 0%, ${ev.colorHex}20, transparent 58%)`,
        }}
      >
        <div className="h-1 w-full" style={{ backgroundColor: ev.colorHex }} />
        <div className="flex flex-col justify-between gap-6 p-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: ev.colorHex }}
              >
                <Trophy className="h-3 w-3" />
                大型企画
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                <Calendar className="h-3.5 w-3.5" />
                {ev.startDate}
                {ev.endDate ? ` 〜 ${ev.endDate}` : ""}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {ev.nameJa}
            </h1>
            <p className="text-xs font-medium text-slate-500">
              {ev.nameEn}
            </p>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-700">
              {ev.descriptionJa}
            </p>
          </div>

          <button
            onClick={() => onOpenSubmit(ev.participantIds.slice(0, 10))}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            この企画の情報を提供
          </button>
        </div>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
          <div className="text-2xl font-extrabold text-slate-900">{participants.length}</div>
          <div className="text-[11px] text-slate-500">参加ライバー</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
          <div className="text-2xl font-extrabold text-indigo-600">{subEdges.length}</div>
          <div className="text-[11px] text-slate-500">参加者間リンク</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
          <div className="text-2xl font-extrabold text-emerald-600">{collabStreams.length}</div>
          <div className="text-[11px] text-slate-500">関連コラボ配信</div>
        </div>
      </div>

      {/* Sub-graph + Roster */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Sparkles className="h-4 w-4 text-amber-500" />
              参加者相関グラフ
            </h2>
            <KnowledgeGraphCanvas
              nodes={subNodes}
              edges={subEdges}
              darkTheme
              height={340}
              onSelectNode={(n) => {
                if (n) onNavigate(`/livers/${n.slug}`);
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Users className="h-4 w-4 text-indigo-500" />
              {`参加ライバー（${participants.length}名）`}
            </h2>
            <div className="flex max-h-[340px] flex-wrap gap-2 overflow-y-auto pr-1">
              {participants.map((liver) => (
                <button
                  key={liver.id}
                  onClick={() => onNavigate(`/livers/${liver.slug}`)}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-3 text-xs font-bold text-slate-800 transition hover:border-amber-300 hover:bg-amber-50"
                >
                  <LiverAvatar
                    name={liver.nameJa}
                    avatarUrl={liver.avatarUrl}
                    colorHex={liver.colorHex}
                    oshiMark={liver.oshiMark}
                    size="sm"
                    graduated={liver.status === "graduated"}
                  />
                  <span>{liver.nameJa}</span>
                  <BranchBadge branch={liver.branch} size="xs" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Streams */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            関連配信アーカイブ
          </h2>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold">
            <button
              onClick={() => setStreamTab("tagged")}
              className={`rounded-lg px-3 py-1.5 transition ${
                effectiveTab === "tagged"
                  ? "bg-amber-500 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              企画タグ付き ({taggedStreams.length})
            </button>
            <button
              onClick={() => setStreamTab("collabs")}
              className={`rounded-lg px-3 py-1.5 transition ${
                effectiveTab === "collabs"
                  ? "bg-amber-500 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              参加者コラボ ({collabStreams.length})
            </button>
          </div>
        </div>

        {displayedStreams.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {displayedStreams.map((stream) => (
              <StreamCard
                key={stream.id}
                stream={stream}
                liverMap={liverMap}
                onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                onSelectGameTag={(tag) => navigateToScheduleGame(tag, onNavigate)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            関連配信はまだ記録されていません。情報提供フォームから公開アーカイブをお知らせください。
          </div>
        )}
      </section>
    </div>
  );
}
