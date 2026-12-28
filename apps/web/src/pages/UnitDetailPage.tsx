import { useState } from "react";
import { ArrowLeft, Calendar, Network, Plus, Sparkles, Users } from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import { displayName, navigateToScheduleGame, type Lang } from "../lib/api";
import { BranchBadge } from "../components/BranchBadge";
import { KnowledgeGraphCanvas } from "../components/KnowledgeGraphCanvas";
import { LiverAvatar } from "../components/LiverAvatar";
import { StreamCard } from "../components/StreamCard";
import { ShareButtons } from "../components/ShareButtons";

interface UnitDetailPageProps {
  snapshot: GraphSnapshot;
  slug: string;
  lang: Lang;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

export function UnitDetailPage({
  snapshot,
  slug,
  lang,
  onNavigate,
  onOpenSubmit,
}: UnitDetailPageProps) {
  const [streamTab, setStreamTab] = useState<"unit" | "all">("unit");
  const group = snapshot.groups.find((g) => g.slug === slug || g.id === slug);

  if (!group) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-700">
          {lang === "ja" ? "ユニットが見つかりませんでした。" : "Unit not found."}
        </p>
        <button
          onClick={() => onNavigate("/units")}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
        >
          {lang === "ja" ? "ユニット一覧に戻る" : "Back to Units"}
        </button>
      </div>
    );
  }

  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const memberSet = new Set(group.memberIds);
  const members = group.memberIds
    .map((id) => liverMap.get(id))
    .filter((l): l is Liver => Boolean(l));

  const subNodes = snapshot.nodes.filter((n) => memberSet.has(n.id));
  const subEdges = snapshot.edges.filter(
    (e) => memberSet.has(e.source) && memberSet.has(e.target)
  );

  const memberStreams = snapshot.streams
    .filter((s) => s.participantIds.some((id) => memberSet.has(id)))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const unitCollabStreams = memberStreams.filter(
    (s) => s.participantIds.filter((id) => memberSet.has(id)).length >= 2
  );

  const displayedStreams = (streamTab === "unit" ? unitCollabStreams : memberStreams).slice(0, 24);

  const kindLabel =
    group.kind === "wave"
      ? lang === "ja"
        ? "同期"
        : "Wave"
      : group.kind === "official_unit"
        ? lang === "ja"
          ? "公式ユニット"
          : "Official Unit"
        : lang === "ja"
          ? "コンビ・非公式"
          : "Combo / Unofficial";

  const unitUrl = `https://nijina.link/units/${encodeURIComponent(group.slug)}`;
  const unitShareText = `${group.nameJa}（${members.length}名・ユニット内コラボ${unitCollabStreams.length}件）の関係性グラフ | にじナ！`;

  const handleOpenInGraph = () => {
    try {
      sessionStorage.setItem("nijina_graph_preset", JSON.stringify({ group: group.id }));
    } catch {
      // ignore storage errors in restricted contexts
    }
    onNavigate("/graph");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => onNavigate("/units")}
          className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {lang === "ja" ? "ユニット一覧に戻る" : "Back to Units"}
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenInGraph}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
          >
            <Network className="h-3.5 w-3.5" />
            {lang === "ja" ? "相関グラフで開く" : "Open in Graph"}
          </button>
          <ShareButtons url={unitUrl} text={unitShareText} lang={lang} />
        </div>
      </div>

      {/* Header Card */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="h-3 w-full" style={{ backgroundColor: group.colorHex }} />
        <div className="flex flex-col justify-between gap-6 p-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: group.colorHex }}
              >
                {kindLabel}
              </span>
              <BranchBadge branch={group.branch} size="md" />
              {group.formedDate && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  <Calendar className="h-3 w-3" />
                  結成・デビュー {group.formedDate}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {lang === "ja" ? group.nameJa : group.nameEn}
            </h1>
            <p className="text-xs font-medium text-slate-500">
              {lang === "ja" ? group.nameEn : group.nameJa}
            </p>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-700">
              {lang === "ja" ? group.descriptionJa : group.descriptionEn}
            </p>
          </div>

          <button
            onClick={() => onOpenSubmit(group.memberIds)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            {lang === "ja" ? "このユニットの情報を提供" : "Submit Unit Tip"}
          </button>
        </div>
      </section>

      {/* Stats + Members + Sub-graph */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Users className="h-4 w-4 text-indigo-500" />
              {lang === "ja"
                ? `所属メンバー（${members.length}名）`
                : `Members (${members.length})`}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {members.map((liver) => (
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
                      {liver.status === "graduated" && (
                        <span className="shrink-0 rounded bg-slate-700 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          卒業
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <BranchBadge branch={liver.branch} size="xs" />
                      <span>デビュー {liver.debutDate}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xl font-extrabold text-slate-900">{members.length}</div>
              <div className="text-[11px] text-slate-500">メンバー</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xl font-extrabold text-indigo-600">
                {unitCollabStreams.length}
              </div>
              <div className="text-[11px] text-slate-500">ユニット内コラボ</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xl font-extrabold text-slate-900">{memberStreams.length}</div>
              <div className="text-[11px] text-slate-500">関連配信合計</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xl font-extrabold text-amber-600">{subEdges.length}</div>
              <div className="text-[11px] text-slate-500">メンバー間リンク</div>
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              {lang === "ja" ? "ユニット内相関グラフ" : "Internal Relation Map"}
            </h2>
            <KnowledgeGraphCanvas
              nodes={subNodes}
              edges={subEdges}
              lang={lang}
              darkTheme
              height={280}
              onSelectNode={(n) => {
                if (n) onNavigate(`/livers/${n.slug}`);
              }}
            />
          </div>

          {subEdges.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-xs font-extrabold text-slate-800">
                {lang === "ja" ? "ペア詳細ショートカット" : "Member Pairs"}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {subEdges
                  .slice()
                  .sort((a, b) => b.weight - a.weight)
                  .slice(0, 10)
                  .map((edge) => {
                    const a = liverMap.get(edge.source);
                    const b = liverMap.get(edge.target);
                    if (!a || !b) return null;
                    return (
                      <button
                        key={edge.id}
                        onClick={() => onNavigate(`/pairs/${a.slug}/${b.slug}`)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50"
                      >
                        {displayName(a, lang)} × {displayName(b, lang)}
                        {edge.collabCount > 0 && (
                          <span className="ml-1 text-indigo-600">({edge.collabCount})</span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Streams */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            {lang === "ja" ? "関連配信アーカイブ" : "Related Streams"}
          </h2>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold">
            <button
              onClick={() => setStreamTab("unit")}
              className={`rounded-lg px-3 py-1.5 transition ${
                streamTab === "unit"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ユニット内コラボ ({unitCollabStreams.length})
            </button>
            <button
              onClick={() => setStreamTab("all")}
              className={`rounded-lg px-3 py-1.5 transition ${
                streamTab === "all"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              メンバー全配信 ({memberStreams.length})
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
                lang={lang}
                onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
                onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
                onSelectGameTag={(tag) => navigateToScheduleGame(tag, onNavigate)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            {lang === "ja"
              ? "ユニット内コラボの記録はまだありません。「メンバー全配信」タブに切り替えるか、情報提供フォームからお知らせください。"
              : "No unit collab streams recorded yet. Switch to all member streams or submit a tip."}
          </div>
        )}
      </section>
    </div>
  );
}
