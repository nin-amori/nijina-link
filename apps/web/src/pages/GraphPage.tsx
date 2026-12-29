import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  Focus,
  Globe2,
  Network,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type {
  EdgeKind,
  GraphEdge,
  GraphNode,
  GraphSnapshot,
  RelationQualifierKind,
} from "@nijina/schema";
import {
  findShortestPath,
  getOshiCircle,
  RELATION_QUALIFIER_META,
} from "@nijina/graph-engine";
import { BranchBadge } from "../components/BranchBadge";
import { KnowledgeGraphCanvas } from "../components/KnowledgeGraphCanvas";
import { LiverAvatar } from "../components/LiverAvatar";
import { LiverCombobox } from "../components/LiverCombobox";
import { RelationQualifierBadge } from "../components/RelationQualifierBadge";
import { SectionSubNav } from "../components/SectionSubNav";
import { ShareButtons } from "../components/ShareButtons";

interface GraphPageProps {
  snapshot: GraphSnapshot;
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

const ALLOWED_BRANCHES = ["ALL", "JP", "EN", "ex-ID", "ex-KR"] as const;
type BranchFilter = (typeof ALLOWED_BRANCHES)[number];
const ALLOWED_BRANCH_SET = new Set<string>(ALLOWED_BRANCHES);

const ALLOWED_QUALIFIERS = [
  "respect",
  "same_show",
  "tournament_team",
  "game_team",
  "shared_hobby",
  "same_unit",
  "same_wave",
  "same_event",
  "mentor_junior",
  "combo_nickname",
  "music_partner",
  "other",
] as const satisfies readonly RelationQualifierKind[];
const ALLOWED_QUALIFIER_SET = new Set<string>(ALLOWED_QUALIFIERS);

const EDGE_KIND_LABELS: Record<EdgeKind, string> = {
  collab: "コラボ配信",
  music: "歌・音楽",
  unit: "ユニット",
  wave: "同期",
  event: "大型企画",
  relation: "関係性修飾",
};

export function GraphPage({ snapshot, onNavigate, onOpenSubmit }: GraphPageProps) {
  const [branch, setBranch] = useState<BranchFilter>("ALL");
  const [edgeKind, setEdgeKind] = useState<"ALL" | EdgeKind>("ALL");
  const [qualifierKind, setQualifierKind] = useState<"ALL" | RelationQualifierKind>("ALL");
  const [period, setPeriod] = useState<"ALL" | "1Y" | "30D">("ALL");
  const [includeGraduated, setIncludeGraduated] = useState(true);
  const [hideEventOnlyEdges, setHideEventOnlyEdges] = useState(true);
  const [focusId, setFocusId] = useState<string>("");
  const [groupOrEventFocus, setGroupOrEventFocus] = useState<string>("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);

  const [pathFrom, setPathFrom] = useState("mito-tsukino");
  const [pathTo, setPathTo] = useState("luca-kaneshiro");
  const [showPath, setShowPath] = useState(false);
  const [viewCopied, setViewCopied] = useState(false);

  useEffect(() => {
    const validLiverIds = new Set(snapshot.livers.map((l) => l.id));
    const validGroupIds = new Set(snapshot.groups.map((g) => g.id));
    const validEventIds = new Set(snapshot.events.map((e) => e.id));

    let preset: {
      focus?: string;
      group?: string;
      event?: string;
      from?: string;
      to?: string;
    } | null = null;

    try {
      const raw = sessionStorage.getItem("nijina_graph_preset");
      if (raw) {
        sessionStorage.removeItem("nijina_graph_preset");
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          preset = parsed as {
            focus?: string;
            group?: string;
            event?: string;
            from?: string;
            to?: string;
          };
        }
      }
    } catch {
      // ignore storage or JSON parse errors in restricted contexts
    }

    const params =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;

    const rawFocus = preset?.focus ?? params?.get("focus") ?? "";
    const rawGroup = preset?.group ?? params?.get("group") ?? "";
    const rawEvent = preset?.event ?? params?.get("event") ?? "";
    const rawFrom = preset?.from ?? params?.get("from") ?? "";
    const rawTo = preset?.to ?? params?.get("to") ?? "";
    const rawBranch = params?.get("branch") ?? "";
    const rawQualifier = params?.get("qualifier") ?? "";

    if (rawBranch && ALLOWED_BRANCH_SET.has(rawBranch)) {
      setBranch(rawBranch as BranchFilter);
    }
    if (rawQualifier && ALLOWED_QUALIFIER_SET.has(rawQualifier)) {
      setQualifierKind(rawQualifier as RelationQualifierKind);
      setAdvancedOpen(true);
    }

    if (rawFocus && validLiverIds.has(rawFocus)) {
      setFocusId(rawFocus);
      setGroupOrEventFocus("");
    } else if (rawGroup && validGroupIds.has(rawGroup)) {
      setGroupOrEventFocus(`group:${rawGroup}`);
      setFocusId("");
      setAdvancedOpen(true);
    } else if (rawEvent && validEventIds.has(rawEvent)) {
      setGroupOrEventFocus(`event:${rawEvent}`);
      setFocusId("");
      setAdvancedOpen(true);
    }

    if (rawFrom && rawTo && validLiverIds.has(rawFrom) && validLiverIds.has(rawTo)) {
      setPathFrom(rawFrom);
      setPathTo(rawTo);
      setShowPath(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentViewUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (branch !== "ALL") {
      params.set("branch", branch);
    }
    if (qualifierKind !== "ALL") {
      params.set("qualifier", qualifierKind);
    }
    if (focusId) {
      params.set("focus", focusId);
    } else if (groupOrEventFocus.startsWith("group:")) {
      params.set("group", groupOrEventFocus.slice("group:".length));
    } else if (groupOrEventFocus.startsWith("event:")) {
      params.set("event", groupOrEventFocus.slice("event:".length));
    }
    if (showPath && pathFrom && pathTo) {
      params.set("from", pathFrom);
      params.set("to", pathTo);
    }
    const qs = params.toString();
    return qs ? `https://nijina.link/graph?${qs}` : "https://nijina.link/graph";
  }, [branch, qualifierKind, focusId, groupOrEventFocus, showPath, pathFrom, pathTo]);

  const hasActiveFilter =
    branch !== "ALL" ||
    edgeKind !== "ALL" ||
    qualifierKind !== "ALL" ||
    period !== "ALL" ||
    !includeGraduated ||
    !hideEventOnlyEdges ||
    Boolean(focusId) ||
    Boolean(groupOrEventFocus) ||
    showPath;

  const handleResetFilters = () => {
    setBranch("ALL");
    setEdgeKind("ALL");
    setQualifierKind("ALL");
    setPeriod("ALL");
    setIncludeGraduated(true);
    setHideEventOnlyEdges(true);
    setFocusId("");
    setGroupOrEventFocus("");
    setShowPath(false);
    setSelectedNode(null);
    setSelectedEdge(null);
  };

  const handleCopyViewUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentViewUrl);
      setViewCopied(true);
      window.setTimeout(() => setViewCopied(false), 2000);
    } catch {
      // ignore clipboard failures in restricted contexts
    }
  };

  const handleFocusChange = (nextFocusId: string) => {
    setFocusId(nextFocusId);
    if (nextFocusId) {
      setGroupOrEventFocus("");
    }
  };

  const handleGroupOrEventChange = (nextValue: string) => {
    setGroupOrEventFocus(nextValue);
    if (nextValue) {
      setFocusId("");
    }
  };

  const activeGroupOrEvent = useMemo(() => {
    if (groupOrEventFocus.startsWith("group:")) {
      const id = groupOrEventFocus.slice("group:".length);
      const group = snapshot.groups.find((g) => g.id === id);
      if (group) {
        return {
          kind: "group" as const,
          id: group.id,
          slug: group.slug,
          name: group.nameJa,
          memberIds: new Set(group.memberIds),
          href: `/units/${group.slug}`,
          colorHex: group.colorHex,
        };
      }
    } else if (groupOrEventFocus.startsWith("event:")) {
      const id = groupOrEventFocus.slice("event:".length);
      const ev = snapshot.events.find((e) => e.id === id);
      if (ev) {
        return {
          kind: "event" as const,
          id: ev.id,
          slug: ev.slug,
          name: ev.nameJa,
          memberIds: new Set(ev.participantIds),
          href: `/events/${ev.slug}`,
          colorHex: ev.colorHex,
        };
      }
    }
    return null;
  }, [groupOrEventFocus, snapshot.groups, snapshot.events]);

  const filtered = useMemo(() => {
    let nodes = snapshot.nodes.filter((n) => {
      if (!includeGraduated && n.status === "graduated") return false;
      if (branch !== "ALL" && n.branch !== branch) return false;
      if (activeGroupOrEvent && !activeGroupOrEvent.memberIds.has(n.id)) return false;
      return true;
    });
    const nodeIds = new Set(nodes.map((n) => n.id));
    const refMs = new Date(`${snapshot.referenceDate}T23:59:59Z`).getTime();
    const maxAgeMs =
      period === "30D"
        ? 30 * 24 * 60 * 60 * 1000
        : period === "1Y"
          ? 365 * 24 * 60 * 60 * 1000
          : null;

    let edges = snapshot.edges.filter((e) => {
      if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) return false;
      if (edgeKind !== "ALL" && !e.kinds.includes(edgeKind)) return false;
      if (
        qualifierKind !== "ALL" &&
        !(e.qualifiers ?? []).some((q) => q.kind === qualifierKind)
      ) {
        return false;
      }
      if (maxAgeMs !== null) {
        if (!e.lastCollabAt) return false;
        const ts = new Date(e.lastCollabAt).getTime();
        if (Number.isNaN(ts) || refMs - ts > maxAgeMs) return false;
      }
      return true;
    });

    if (qualifierKind !== "ALL") {
      const connectedIds = new Set<string>();
      for (const e of edges) {
        connectedIds.add(e.source);
        connectedIds.add(e.target);
      }
      nodes = nodes.filter((n) => connectedIds.has(n.id));
    }

    if (focusId && nodeIds.has(focusId)) {
      const circle = getOshiCircle(edges, [focusId]);
      nodes = nodes.filter((n) => circle.has(n.id));
      const focusedIds = new Set(nodes.map((n) => n.id));
      edges = edges.filter((e) => focusedIds.has(e.source) && focusedIds.has(e.target));
    }

    const shouldOmitEventOnly =
      hideEventOnlyEdges &&
      edgeKind === "ALL" &&
      qualifierKind === "ALL" &&
      !activeGroupOrEvent &&
      !focusId;

    let omittedEventOnlyCount = 0;
    if (shouldOmitEventOnly) {
      const kept: GraphEdge[] = [];
      for (const e of edges) {
        if (e.kinds.length === 1 && e.kinds[0] === "event") {
          omittedEventOnlyCount += 1;
        } else {
          kept.push(e);
        }
      }
      edges = kept;
    }

    return { nodes, edges, omittedEventOnlyCount };
  }, [
    snapshot,
    branch,
    edgeKind,
    qualifierKind,
    period,
    includeGraduated,
    hideEventOnlyEdges,
    focusId,
    activeGroupOrEvent,
  ]);

  const visibleNodeIds = useMemo(
    () => new Set(filtered.nodes.map((n) => n.id)),
    [filtered.nodes]
  );
  const visibleEdgeIds = useMemo(
    () => new Set(filtered.edges.map((e) => e.id)),
    [filtered.edges]
  );
  const activeSelectedNode =
    selectedNode && visibleNodeIds.has(selectedNode.id) ? selectedNode : null;
  const activeSelectedEdge =
    selectedEdge && visibleEdgeIds.has(selectedEdge.id) ? selectedEdge : null;

  const shortestPathIds = useMemo(() => {
    if (!showPath) return null;
    return findShortestPath(snapshot.livers, snapshot.edges, pathFrom, pathTo);
  }, [showPath, snapshot, pathFrom, pathTo]);

  const highlightNodeIds = useMemo(
    () => (shortestPathIds ? new Set(shortestPathIds) : undefined),
    [shortestPathIds]
  );

  const liverMap = useMemo(
    () => new Map(snapshot.livers.map((l) => [l.id, l])),
    [snapshot.livers]
  );

  const pathShare = useMemo(() => {
    if (!shortestPathIds || shortestPathIds.length === 0) return null;
    const hopCount = shortestPathIds.length - 1;
    const names = shortestPathIds.map((id) => {
      const liver = liverMap.get(id);
      return liver ? liver.nameJa : id;
    });
    const chain = names.join(" → ");
    const fromName = names[0];
    const toName = names[names.length - 1];
    const url = `https://nijina.link/pairs/${pathFrom}/${pathTo}`;
    const text =
      hopCount === 0
        ? `${fromName} のつながりをにじナ！でチェック！ #にじナ #にじさんじ`
        : `${fromName} と ${toName} は ${hopCount} ホップで接続！（${chain}） #にじナ #にじさんじ`;
    return { hopCount, url, text };
  }, [shortestPathIds, liverMap, pathFrom, pathTo]);

  const activeAdvancedCount =
    (edgeKind !== "ALL" ? 1 : 0) +
    (qualifierKind !== "ALL" ? 1 : 0) +
    (period !== "ALL" ? 1 : 0) +
    (groupOrEventFocus ? 1 : 0) +
    (!includeGraduated ? 1 : 0) +
    (!hideEventOnlyEdges ? 1 : 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionSubNav
          currentPath="/graph"
          onNavigate={onNavigate}
          ariaLabel="グラフ・統計の切替"
          items={[
            { label: "相関グラフ", path: "/graph", icon: Network },
            { label: "統計・ランキング", path: "/stats", icon: BarChart3 },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyViewUrl}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            {viewCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                コピー済み
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                この表示を共有
              </>
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-2.5">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-zinc-950">
          相関グラフ
        </h1>
        <span className="tabular-nums text-xs font-medium text-zinc-500">
          {`${filtered.nodes.length}名 · ${filtered.edges.length.toLocaleString()}つながり`}
        </span>
      </div>

      {/* 2-Tier Filter Bar */}
      <div className="editorial-card space-y-3 rounded-3xl p-3.5 sm:p-4">
        {/* Primary row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap gap-0.5 rounded-full bg-zinc-900/[0.05] p-1 text-xs font-semibold">
            {ALLOWED_BRANCHES.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBranch(b)}
                className={`rounded-full px-3 py-1 transition ${
                  branch === b ? "bg-zinc-950 text-white shadow-sm" : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {b === "ALL" ? "すべて" : b}
              </button>
            ))}
          </div>

          <div className="min-w-0 flex-1 basis-56 sm:max-w-xs">
            <LiverCombobox
              livers={snapshot.livers}
              value={focusId}
              onChange={handleFocusChange}
              allowEmpty
              emptyLabel="ユニバース（全体表示）"
              ariaLabel="ライバーフォーカス"
            />
          </div>

          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            aria-expanded={advancedOpen}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              advancedOpen || activeAdvancedCount > 0
                ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>詳細フィルタ</span>
            {activeAdvancedCount > 0 && (
              <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                {activeAdvancedCount}
              </span>
            )}
          </button>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              リセット
            </button>
          )}
        </div>

        {/* Collapsible Advanced Panel */}
        {advancedOpen && (
          <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3">
            <select
              value={edgeKind}
              onChange={(e) => setEdgeKind(e.target.value as "ALL" | EdgeKind)}
              aria-label="関係性の種別"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">すべての関係性</option>
              <option value="collab">コラボ配信</option>
              <option value="music">歌・音楽</option>
              <option value="unit">ユニット</option>
              <option value="wave">同期</option>
              <option value="event">大型企画</option>
              <option value="relation">関係性修飾</option>
            </select>

            <select
              value={qualifierKind}
              onChange={(e) => setQualifierKind(e.target.value as "ALL" | RelationQualifierKind)}
              className="rounded-lg border border-rose-200 bg-rose-50/40 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              aria-label="関係性修飾タグフィルタ"
            >
              <option value="ALL">すべての修飾タグ</option>
              {ALLOWED_QUALIFIERS.map((k) => (
                <option key={k} value={k}>
                  {RELATION_QUALIFIER_META[k].labelJa}
                </option>
              ))}
            </select>

            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold" role="group" aria-label="Period filter">
              {(
                [
                  { id: "ALL", label: "全期間" },
                  { id: "1Y", label: "直近1年" },
                  { id: "30D", label: "直近30日" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    period === p.id ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <select
              value={groupOrEventFocus}
              onChange={(e) => handleGroupOrEventChange(e.target.value)}
              className="max-w-full rounded-lg border border-indigo-200 bg-indigo-50/40 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              aria-label="ユニット・企画フォーカス"
            >
              <option value="">ユニット・企画指定なし</option>
              <optgroup label="ユニット・同期">
                {snapshot.groups.map((g) => (
                  <option key={g.id} value={`group:${g.id}`}>
                    {g.nameJa}
                  </option>
                ))}
              </optgroup>
              <optgroup label="大型企画">
                {snapshot.events.map((ev) => (
                  <option key={ev.id} value={`event:${ev.id}`}>
                    {ev.nameJa}
                  </option>
                ))}
              </optgroup>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={includeGraduated}
                onChange={(e) => setIncludeGraduated(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              卒業ライバーを含む
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={hideEventOnlyEdges}
                onChange={(e) => setHideEventOnlyEdges(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>
                大型企画のみの線を省略
                {filtered.omittedEventOnlyCount > 0 && (
                  <span className="ml-1 text-[11px] font-normal text-slate-500">
                    {`（${filtered.omittedEventOnlyCount}件省略中）`}
                  </span>
                )}
              </span>
            </label>
          </div>
        )}

        {activeGroupOrEvent && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: activeGroupOrEvent.colorHex }}
              />
              {activeGroupOrEvent.kind === "group" ? "ユニット・同期" : "大型企画"}
              : {activeGroupOrEvent.name}
            </span>
            <button
              type="button"
              onClick={() => onNavigate(activeGroupOrEvent.href)}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-indigo-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {activeGroupOrEvent.kind === "group" ? "ユニット詳細へ" : "企画詳細へ"}
            </button>
            <button
              type="button"
              onClick={() => setGroupOrEventFocus("")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              解除
            </button>
          </div>
        )}
      </div>

      {/* Main Graph + Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <KnowledgeGraphCanvas
            nodes={filtered.nodes}
            edges={filtered.edges}
            selectedNodeId={activeSelectedNode?.id}
            selectedEdgeId={activeSelectedEdge?.id}
            highlightNodeIds={highlightNodeIds}
            darkTheme
            height={560}
            onSelectNode={(n) => {
              setSelectedNode(n);
              if (n) setSelectedEdge(null);
            }}
            onSelectEdge={(e) => {
              setSelectedEdge(e);
              if (e) setSelectedNode(null);
            }}
          />

          {/* Mobile Quick Selection Bar (below canvas, visible < lg) */}
          {(activeSelectedNode || activeSelectedEdge) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-3 lg:hidden">
              {activeSelectedNode && (
                <>
                  <div className="flex min-w-0 items-center gap-2">
                    <LiverAvatar
                      name={activeSelectedNode.nameJa}
                      avatarUrl={activeSelectedNode.avatarUrl}
                      colorHex={activeSelectedNode.colorHex}
                      oshiMark={activeSelectedNode.oshiMark}
                      size="sm"
                      graduated={activeSelectedNode.status === "graduated"}
                    />
                    <span className="truncate text-sm font-extrabold text-slate-900">
                      {activeSelectedNode.nameJa}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleFocusChange(activeSelectedNode.id)}
                      className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-indigo-700"
                    >
                      フォーカス
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/livers/${activeSelectedNode.slug}`)}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                    >
                      詳細へ
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedNode(null)}
                      aria-label="選択を解除"
                      className="rounded-lg p-1 text-slate-500 hover:bg-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}
              {activeSelectedEdge && (
                <>
                  <span className="min-w-0 truncate text-xs font-extrabold text-slate-900">
                    {`${liverMap.get(activeSelectedEdge.source)?.nameJa ?? ""} × ${liverMap.get(activeSelectedEdge.target)?.nameJa ?? ""}`}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/pairs/${activeSelectedEdge.source}/${activeSelectedEdge.target}`)
                      }
                      className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                    >
                      年表を見る
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedEdge(null)}
                      aria-label="選択を解除"
                      className="rounded-lg p-1 text-slate-500 hover:bg-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <aside className="space-y-4 lg:col-span-4">
          {/* Inspector */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-extrabold text-slate-900">
              インスペクター
            </h2>

            {activeSelectedNode && (
              <div className="mt-3 space-y-3">
                <div className="flex items-center gap-3">
                  <LiverAvatar
                    name={activeSelectedNode.nameJa}
                    avatarUrl={activeSelectedNode.avatarUrl}
                    colorHex={activeSelectedNode.colorHex}
                    oshiMark={activeSelectedNode.oshiMark}
                    size="md"
                    graduated={activeSelectedNode.status === "graduated"}
                  />
                  <div>
                    <div className="text-base font-extrabold text-slate-900">
                      {activeSelectedNode.nameJa}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <BranchBadge branch={activeSelectedNode.branch} size="xs" />
                      <span>
                        · {activeSelectedNode.status === "graduated" ? "卒業アーカイブ" : "現役"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="font-extrabold text-slate-900">{activeSelectedNode.degree}</div>
                    <div className="text-[10px] text-slate-500">つながり</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="font-extrabold text-slate-900">{activeSelectedNode.collabCount}</div>
                    <div className="text-[10px] text-slate-500">コラボ数</div>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => onNavigate(`/livers/${activeSelectedNode.slug}`)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    ライバー詳細ページへ
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleFocusChange(activeSelectedNode.id)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Focus className="h-3.5 w-3.5" />
                    この人の1ホップ圏内に絞る
                  </button>
                  <button
                    onClick={() => onOpenSubmit([activeSelectedNode.id])}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-pink-200 bg-pink-50 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    このライバーの関係性を提供
                  </button>
                </div>
              </div>
            )}

            {activeSelectedEdge && (
              <div className="mt-3 space-y-3">
                <div className="text-sm font-extrabold text-slate-900">
                  {liverMap.get(activeSelectedEdge.source)!.nameJa} ×{" "}
                  {liverMap.get(activeSelectedEdge.target)!.nameJa}
                </div>
                <div className="flex flex-wrap gap-1">
                  {activeSelectedEdge.kinds.map((k) => (
                    <span
                      key={k}
                      className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700"
                    >
                      {EDGE_KIND_LABELS[k] ?? k}
                    </span>
                  ))}
                </div>
                <div className="text-xs text-slate-600">
                  共演回数: <strong>{activeSelectedEdge.collabCount}</strong> 回 ／ 楽曲:{" "}
                  <strong>{activeSelectedEdge.musicCount}</strong> 回
                </div>
                {(activeSelectedEdge.qualifiers ?? []).length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-100 pt-2">
                    <div className="text-[11px] font-bold text-slate-500">
                      関係性修飾タグ ({activeSelectedEdge.qualifiers.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeSelectedEdge.qualifiers.slice(0, 6).map((q) => (
                        <RelationQualifierBadge key={q.id} qualifier={q} />
                      ))}
                      {activeSelectedEdge.qualifiers.length > 6 && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          +{activeSelectedEdge.qualifiers.length - 6}
                        </span>
                      )}
                    </div>
                  </div>
                )}
                <button
                  onClick={() =>
                    onNavigate(`/pairs/${activeSelectedEdge.source}/${activeSelectedEdge.target}`)
                  }
                  className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  2人のコラボ年表を見る
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {!activeSelectedNode && !activeSelectedEdge && (
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                グラフ上の<strong>ライバー（丸）</strong>をクリックするとプロフィール＆フォーカス切替、
                <strong>関係線</strong>をクリックすると2人の共演詳細と年表リンクが表示されます。
              </p>
            )}
          </div>

          {/* Shortest Path Finder */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Globe2 className="h-4 w-4 text-amber-500" />
              最短経路ファインダー（六次の隔たり）
            </div>
            <div className="mt-3 space-y-2">
              <LiverCombobox
                livers={snapshot.livers}
                value={pathFrom}
                onChange={setPathFrom}
                ariaLabel="出発ライバー"
              />
              <LiverCombobox
                livers={snapshot.livers}
                value={pathTo}
                onChange={setPathTo}
                ariaLabel="到着ライバー"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => setShowPath(true)}
                  className="flex-1 rounded-lg bg-amber-500 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
                >
                  経路をハイライト
                </button>
                <button
                  onClick={() => onNavigate(`/pairs/${pathFrom}/${pathTo}`)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  詳細
                </button>
              </div>
              {showPath && shortestPathIds && pathShare && (
                <div className="mt-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900">
                  <div className="font-bold">
                    {pathShare.hopCount === 0
                      ? "同一ライバーです（0 ホップ）"
                      : `${pathShare.hopCount} ホップで接続！`}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {shortestPathIds.map((id, i) => (
                      <span key={id} className="inline-flex items-center gap-1">
                        <span className="font-semibold">
                          {liverMap.get(id)?.nameJa ?? id}
                        </span>
                        {i < shortestPathIds.length - 1 && <span>→</span>}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-amber-200/70 pt-2">
                    <ShareButtons
                      compact
                      url={pathShare.url}
                      text={pathShare.text}
                    />
                  </div>
                </div>
              )}
              {showPath && !shortestPathIds && (
                <div className="mt-2 rounded-xl bg-slate-100 p-2.5 text-xs text-slate-600">
                  現在のデータでは接続経路が見つかりませんでした
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
