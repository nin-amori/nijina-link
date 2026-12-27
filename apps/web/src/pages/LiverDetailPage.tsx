import { useState } from "react";
import { ArrowLeft, Check, Copy, ExternalLink, Heart, Network, Plus, Sparkles } from "lucide-react";
import type { GraphSnapshot, Liver } from "@nijina/schema";
import { getOshiCircle } from "@nijina/graph-engine";
import { displayName, type Lang } from "../lib/api";
import { KnowledgeGraphCanvas } from "../components/KnowledgeGraphCanvas";
import { StreamCard } from "../components/StreamCard";
import { LiverAvatar } from "../components/LiverAvatar";
import { RelationQualifierBadge } from "../components/RelationQualifierBadge";
import { ShareButtons } from "../components/ShareButtons";

interface LiverDetailPageProps {
  snapshot: GraphSnapshot;
  slug: string;
  lang: Lang;
  oshiIds: string[];
  onToggleOshi: (id: string) => void;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

export function LiverDetailPage({
  snapshot,
  slug,
  lang,
  oshiIds,
  onToggleOshi,
  onNavigate,
  onOpenSubmit,
}: LiverDetailPageProps) {
  const [summaryCopied, setSummaryCopied] = useState(false);
  const liver = snapshot.livers.find((l) => l.slug === slug || l.id === slug);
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

  const streams = snapshot.streams
    .filter((s) => s.participantIds.includes(liver.id))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const groups = snapshot.groups.filter((g) => g.memberIds.includes(liver.id));
  const events = snapshot.events.filter((ev) => ev.participantIds.includes(liver.id));

  const collabCount = streams.filter((s) => s.participantIds.length >= 2).length;
  const crossBranchCount = relations.filter((r) => r.edge.isCrossBranch).length;
  const liverUrl = `https://nijina.link/livers/${encodeURIComponent(liver.slug)}`;
  const liverShareText = `${displayName(liver, "ja")} の活動DB＆関係性グラフ：つながり${relations.length}名・越境リンク${crossBranchCount}件 | にじナ！`;

  const handleCopySummary = async () => {
    const unitNames = groups.map((g) => (lang === "ja" ? g.nameJa : g.nameEn));
    const topConnected = relations.slice(0, 5).map(({ other, edge }) =>
      lang === "ja"
        ? `・${displayName(other, "ja")}（コラボ${edge.collabCount}回${edge.isCrossBranch ? "・越境" : ""}）`
        : `- ${displayName(other, "en")} (${edge.collabCount} collabs${edge.isCrossBranch ? ", cross-branch" : ""})`
    );
    const summaryText = (
      lang === "ja"
        ? [
            `${displayName(liver, "ja")}（${liver.branch}）| にじナ！関係性サマリー`,
            `デビュー: ${liver.debutDate}`,
            ...(unitNames.length > 0 ? [`所属ユニット: ${unitNames.join(" / ")}`] : []),
            `つながり: ${relations.length}名（越境リンク: ${crossBranchCount}件）`,
            ...(topConnected.length > 0 ? ["よく繋がるライバー Top 5:", ...topConnected] : []),
            liverUrl,
            "#にじナ #にじさんじ",
          ]
        : [
            `${displayName(liver, "en")} (${liver.branch}) | nijina.link Relationship Summary`,
            `Debut: ${liver.debutDate}`,
            ...(unitNames.length > 0 ? [`Units: ${unitNames.join(" / ")}`] : []),
            `Connections: ${relations.length} (Cross-branch: ${crossBranchCount})`,
            ...(topConnected.length > 0 ? ["Top 5 Connected Livers:", ...topConnected] : []),
            liverUrl,
            "#にじナ #にじさんじ",
          ]
    ).join("\n");

    try {
      await navigator.clipboard.writeText(summaryText);
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 2000);
    } catch {
      // ignore clipboard failures in restricted contexts
    }
  };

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
        <button
          onClick={() => onNavigate("/graph")}
          className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          グラフに戻る
        </button>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleOpenInGraph}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Network className="h-3.5 w-3.5" />
            {lang === "ja" ? "相関グラフで開く" : "Open in Graph"}
          </button>
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
          >
            {summaryCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                {lang === "ja" ? "コピー済み" : "Copied"}
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                {lang === "ja" ? "関係性サマリーをコピー" : "Copy summary"}
              </>
            )}
          </button>
          <ShareButtons url={liverUrl} text={liverShareText} lang={lang} />
        </div>
      </div>

      {/* Profile Header */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="h-3 w-full" style={{ backgroundColor: liver.colorHex }} />
        <div className="flex flex-col justify-between gap-6 p-6 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            <LiverAvatar
              name={displayName(liver, lang)}
              avatarUrl={liver.avatarUrl}
              colorHex={liver.colorHex}
              oshiMark={liver.oshiMark}
              size="lg"
              graduated={liver.status === "graduated"}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900">
                  {displayName(liver, lang)}
                </h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                  {liver.branch}
                </span>
                {liver.status === "graduated" && (
                  <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    卒業アーカイブ
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-500">
                {lang === "ja" ? liver.nameEn : liver.nameJa} · デビュー {liver.debutDate} · 誕生日{" "}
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
                {lang === "ja" ? liver.summaryJa : liver.summaryEn}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {groups.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => onNavigate(`/units/${g.slug}`)}
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:opacity-85"
                    style={{ backgroundColor: g.colorHex }}
                  >
                    {lang === "ja" ? g.nameJa : g.nameEn}
                  </button>
                ))}
                {events.map((ev) => (
                  <button
                    key={ev.id}
                    onClick={() => onNavigate(`/events/${ev.slug}`)}
                    className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100"
                  >
                    🏆 {lang === "ja" ? ev.nameJa : ev.nameEn}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row md:flex-col">
            <button
              onClick={() => onToggleOshi(liver.id)}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition ${
                isOshi
                  ? "bg-pink-600 text-white shadow-sm"
                  : "border border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100"
              }`}
            >
              <Heart className={`h-4 w-4 ${isOshi ? "fill-white" : ""}`} />
              {isOshi ? "マイ推し登録済み" : "マイ推しに登録"}
            </button>
            <button
              onClick={() => onOpenSubmit([liver.id])}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              この人の情報を提供
            </button>
          </div>
        </div>
      </section>

      {/* Positive Insights + Mini Graph */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              関係性マップ（1ホップ圏内）
            </h2>
            <KnowledgeGraphCanvas
              nodes={miniNodes}
              edges={miniEdges}
              lang={lang}
              selectedNodeId={liver.id}
              darkTheme
              height={340}
              onSelectNode={(n) => {
                if (n && n.id !== liver.id) onNavigate(`/pairs/${liver.slug}/${n.slug}`);
              }}
            />
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-2xl font-extrabold text-slate-900">{relations.length}</div>
              <div className="text-[11px] text-slate-500">つながり</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-2xl font-extrabold text-indigo-600">
                {streams.length > 0 ? Math.round((collabCount / streams.length) * 100) : 0}%
              </div>
              <div className="text-[11px] text-slate-500">コラボ率</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-2xl font-extrabold text-amber-600">{crossBranchCount}</div>
              <div className="text-[11px] text-slate-500">越境リンク</div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-extrabold text-slate-900">
              よく繋がっているライバー Top 8
            </h2>
            <div className="space-y-2">
              {relations.slice(0, 8).map(({ other, edge }) => (
                <button
                  key={edge.id}
                  onClick={() => onNavigate(`/pairs/${liver.slug}/${other.slug}`)}
                  className="flex w-full flex-col gap-1.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-left transition hover:border-indigo-200 hover:bg-indigo-50"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <LiverAvatar
                        name={displayName(other, lang)}
                        avatarUrl={other.avatarUrl}
                        colorHex={other.colorHex}
                        oshiMark={other.oshiMark}
                        size="sm"
                        graduated={other.status === "graduated"}
                      />
                      <span className="text-sm font-bold text-slate-800">
                        {displayName(other, lang)}
                      </span>
                      {edge.isCrossBranch && (
                        <span className="rounded bg-amber-100 px-1.5 text-[9px] font-bold text-amber-800">
                          越境
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-indigo-600">
                      コラボ {edge.collabCount}回 →
                    </span>
                  </div>
                  {(edge.qualifiers ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1 pl-9">
                      {edge.qualifiers.slice(0, 2).map((q) => (
                        <RelationQualifierBadge key={q.id} qualifier={q} lang={lang} compact />
                      ))}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Streams */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">
          出演・ゲスト配信アーカイブ ({streams.length})
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {streams.map((stream) => (
            <StreamCard
              key={stream.id}
              stream={stream}
              liverMap={liverMap}
              lang={lang}
              onSelectLiver={(s) => onNavigate(`/livers/${s}`)}
              onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
              onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
