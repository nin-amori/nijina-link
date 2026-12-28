import Graph from "graphology";
import { bidirectional } from "graphology-shortest-path/unweighted.js";
import type {
  EdgeKind,
  GraphEdge,
  GraphNode,
  GraphSnapshot,
  Liver,
  MasterDataset,
  RelationQualifier,
  Stream,
} from "@nijina/schema";
import { generateInsights } from "./insights.js";
import { getQualifierScaleWeight, sortQualifiers } from "./qualifiers.js";

function pairKey(a: string, b: string): string {
  return a < b ? `${a}__${b}` : `${b}__${a}`;
}

interface EdgeAccumulator {
  source: string;
  target: string;
  kinds: Set<EdgeKind>;
  collabCount: number;
  musicCount: number;
  streamIds: Set<string>;
  sharedGroupIds: Set<string>;
  sharedEventIds: Set<string>;
  qualifiers: RelationQualifier[];
  dates: string[];
}

export function buildGraphologyFromEdges(
  livers: Liver[],
  edges: GraphEdge[]
): Graph {
  const graph = new Graph({ type: "undirected", allowSelfLoops: false });
  for (const liver of livers) {
    graph.addNode(liver.id, { slug: liver.slug, branch: liver.branch, status: liver.status });
  }
  for (const edge of edges) {
    if (graph.hasNode(edge.source) && graph.hasNode(edge.target) && !graph.hasEdge(edge.source, edge.target)) {
      graph.addEdge(edge.source, edge.target, { weight: edge.weight, kinds: edge.kinds });
    }
  }
  return graph;
}

export function findShortestPath(
  livers: Liver[],
  edges: GraphEdge[],
  fromId: string,
  toId: string
): string[] | null {
  if (fromId === toId) return [fromId];
  const graph = buildGraphologyFromEdges(livers, edges);
  if (!graph.hasNode(fromId) || !graph.hasNode(toId)) return null;
  const path = bidirectional(graph, fromId, toId);
  return path ?? null;
}

export function getOshiCircle(
  edges: GraphEdge[],
  oshiIds: string[]
): Set<string> {
  const circle = new Set<string>(oshiIds);
  for (const edge of edges) {
    if (oshiIds.includes(edge.source)) circle.add(edge.target);
    if (oshiIds.includes(edge.target)) circle.add(edge.source);
  }
  return circle;
}

export function getPairSummary(snapshot: GraphSnapshot, slugOrIdA: string, slugOrIdB: string) {
  const liverA = snapshot.livers.find((l) => l.id === slugOrIdA || l.slug === slugOrIdA);
  const liverB = snapshot.livers.find((l) => l.id === slugOrIdB || l.slug === slugOrIdB);
  if (!liverA || !liverB) return null;

  const key = pairKey(liverA.id, liverB.id);
  const edge = snapshot.edges.find((e) => e.id === key) ?? null;

  const sharedStreams = snapshot.streams
    .filter(
      (s) => s.participantIds.includes(liverA.id) && s.participantIds.includes(liverB.id)
    )
    .sort((x, y) => x.publishedAt.localeCompare(y.publishedAt));

  const sharedGroups = snapshot.groups.filter(
    (g) => g.memberIds.includes(liverA.id) && g.memberIds.includes(liverB.id)
  );

  const sharedEvents = snapshot.events.filter(
    (ev) => ev.participantIds.includes(liverA.id) && ev.participantIds.includes(liverB.id)
  );

  const neighborsA = new Set<string>();
  const neighborsB = new Set<string>();
  for (const e of snapshot.edges) {
    if (e.source === liverA.id) neighborsA.add(e.target);
    if (e.target === liverA.id) neighborsA.add(e.source);
    if (e.source === liverB.id) neighborsB.add(e.target);
    if (e.target === liverB.id) neighborsB.add(e.source);
  }
  const mutualIds = Array.from(neighborsA).filter(
    (id) => id !== liverB.id && neighborsB.has(id)
  );
  const mutualLivers = mutualIds
    .map((id) => snapshot.livers.find((l) => l.id === id))
    .filter((l): l is Liver => Boolean(l));

  const shortestPathIds = findShortestPath(snapshot.livers, snapshot.edges, liverA.id, liverB.id);
  const shortestPath = (shortestPathIds ?? [])
    .map((id) => snapshot.livers.find((l) => l.id === id))
    .filter((l): l is Liver => Boolean(l));

  return {
    liverA,
    liverB,
    edge,
    qualifiers: edge?.qualifiers ?? [],
    sharedStreams,
    sharedGroups,
    sharedEvents,
    mutualLivers,
    shortestPath,
    isDirect: Boolean(edge && edge.collabCount > 0),
  };
}

function computeLayout(livers: Liver[], edges: GraphEdge[]): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const jpLivers = livers.filter((l) => l.branch === "JP");
  const enLivers = livers.filter((l) => l.branch !== "JP");

  // Initial deterministic cluster layout: JP left-center ring, EN/ex-ID right ring
  const jpOuterRadius = Math.max(290, jpLivers.length * 11);
  const enOuterRadius = Math.max(220, enLivers.length * 22);
  jpLivers.forEach((liver, i) => {
    const angle = (i / Math.max(jpLivers.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 3 === 0 ? jpOuterRadius * 0.58 : jpOuterRadius;
    positions.set(liver.id, {
      x: -240 + Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    });
  });

  enLivers.forEach((liver, i) => {
    const angle = (i / Math.max(enLivers.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? enOuterRadius * 0.72 : enOuterRadius;
    positions.set(liver.id, {
      x: 380 + Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    });
  });

  // Deterministic force refinement scaled to node count
  const ids = livers.map((l) => l.id);
  const branchMap = new Map(livers.map((l) => [l.id, l.branch]));
  const repulsionConstant = 26000 + livers.length * 650;

  for (let iter = 0; iter < 75; iter++) {
    const forces = new Map<string, { fx: number; fy: number }>();
    for (const id of ids) forces.set(id, { fx: 0, fy: 0 });

    // Repulsion
    for (let i = 0; i < ids.length; i++) {
      const aId = ids[i];
      const pa = positions.get(aId)!;
      for (let j = i + 1; j < ids.length; j++) {
        const bId = ids[j];
        const pb = positions.get(bId)!;
        const dx = pa.x - pb.x;
        const dy = pa.y - pb.y;
        const distSq = dx * dx + dy * dy + 35;
        const force = repulsionConstant / distSq;
        const dist = Math.sqrt(distSq);
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        forces.get(aId)!.fx += fx;
        forces.get(aId)!.fy += fy;
        forces.get(bId)!.fx -= fx;
        forces.get(bId)!.fy -= fy;
      }
    }

    // Attraction along edges
    for (const e of edges) {
      const pa = positions.get(e.source);
      const pb = positions.get(e.target);
      if (!pa || !pb) continue;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const targetDist = e.isCrossBranch ? 310 : 175;
      const pull = (dist - targetDist) * Math.min(0.055, 0.013 * e.weight);
      const fx = (dx / dist) * pull;
      const fy = (dy / dist) * pull;
      forces.get(e.source)!.fx += fx;
      forces.get(e.source)!.fy += fy;
      forces.get(e.target)!.fx -= fx;
      forces.get(e.target)!.fy -= fy;
    }

    // Gentle branch gravity
    for (const id of ids) {
      const p = positions.get(id)!;
      const f = forces.get(id)!;
      const anchorX = branchMap.get(id) === "JP" ? -230 : 350;
      f.fx += (anchorX - p.x) * 0.015;
      f.fy += (0 - p.y) * 0.018;
      p.x += Math.max(-20, Math.min(20, f.fx * 0.25));
      p.y += Math.max(-20, Math.min(20, f.fy * 0.25));
    }
  }

  for (const [, p] of positions) {
    p.x = Math.round(p.x * 10) / 10;
    p.y = Math.round(p.y * 10) / 10;
  }

  return positions;
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** Format a Date into a YYYY-MM-DD calendar date in Asia/Tokyo (UTC+9, no DST). */
export function formatJstDate(date: Date = new Date()): string {
  return new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Resolve snapshot referenceDate from a valid YYYY-MM-DD override or today's JST date. */
export function resolveSnapshotReferenceDate(
  override?: string,
  now: Date = new Date()
): string {
  const trimmed = override?.trim();
  if (trimmed) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const parsed = new Date(Date.UTC(year, month - 1, day));
      if (
        parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month - 1 &&
        parsed.getUTCDate() === day
      ) {
        return trimmed;
      }
    }
  }
  return formatJstDate(now);
}

export function buildGraphSnapshot(
  dataset: MasterDataset,
  options?: { version?: string; referenceDate?: string; generatedAt?: string }
): GraphSnapshot {
  const referenceDate = options?.referenceDate ?? "2026-12-27";
  const generatedAt = options?.generatedAt ?? new Date("2026-12-27T06:00:00Z").toISOString();
  const version = options?.version ?? `v0.1.0-${referenceDate.replace(/-/g, "")}`;

  const liverMap = new Map(dataset.livers.map((l) => [l.id, l]));
  const accMap = new Map<string, EdgeAccumulator>();

  function getAcc(a: string, b: string): EdgeAccumulator {
    const key = pairKey(a, b);
    let acc = accMap.get(key);
    if (!acc) {
      const [source, target] = a < b ? [a, b] : [b, a];
      acc = {
        source,
        target,
        kinds: new Set<EdgeKind>(),
        collabCount: 0,
        musicCount: 0,
        streamIds: new Set<string>(),
        sharedGroupIds: new Set<string>(),
        sharedEventIds: new Set<string>(),
        qualifiers: [],
        dates: [],
      };
      accMap.set(key, acc);
    }
    return acc;
  }

  // Structural edges from waves & units
  for (const group of dataset.groups) {
    const edgeKind: EdgeKind = group.kind === "wave" ? "wave" : "unit";
    for (let i = 0; i < group.memberIds.length; i++) {
      for (let j = i + 1; j < group.memberIds.length; j++) {
        const acc = getAcc(group.memberIds[i], group.memberIds[j]);
        acc.kinds.add(edgeKind);
        acc.sharedGroupIds.add(group.id);
      }
    }
  }

  // Event edges
  for (const ev of dataset.events) {
    for (let i = 0; i < ev.participantIds.length; i++) {
      for (let j = i + 1; j < ev.participantIds.length; j++) {
        const acc = getAcc(ev.participantIds[i], ev.participantIds[j]);
        acc.kinds.add("event");
        acc.sharedEventIds.add(ev.id);
      }
    }
  }

  // Activity edges from streams
  const sortedStreams: Stream[] = [...dataset.streams].sort((a, b) =>
    a.publishedAt.localeCompare(b.publishedAt)
  );

  for (const stream of sortedStreams) {
    const uniqueParticipants = Array.from(new Set(stream.participantIds));
    if (uniqueParticipants.length < 2) continue;
    for (let i = 0; i < uniqueParticipants.length; i++) {
      for (let j = i + 1; j < uniqueParticipants.length; j++) {
        const acc = getAcc(uniqueParticipants[i], uniqueParticipants[j]);
        acc.kinds.add(stream.streamType === "music" ? "music" : "collab");
        acc.collabCount += 1;
        if (stream.streamType === "music") acc.musicCount += 1;
        acc.streamIds.add(stream.id);
        acc.dates.push(stream.scheduledAt ?? stream.publishedAt);
      }
    }
  }

  // Curated relation qualifiers (respect, show, team, hobby, mentor/junior, etc.)
  for (const rel of dataset.relations ?? []) {
    if (rel.fromLiverId === rel.toLiverId) continue;
    const acc = getAcc(rel.fromLiverId, rel.toLiverId);
    acc.kinds.add("relation");
    acc.qualifiers.push(rel);
  }

  const groupMap = new Map(dataset.groups.map((g) => [g.id, g]));
  const eventMap = new Map(dataset.events.map((ev) => [ev.id, ev]));

  const edges: GraphEdge[] = Array.from(accMap.entries()).map(([id, acc]) => {
    const srcLiver = liverMap.get(acc.source)!;
    const tgtLiver = liverMap.get(acc.target)!;
    const sortedDates = [...acc.dates].sort();
    const isCrossBranch = srcLiver.branch !== tgtLiver.branch;

    // Auto-derive structural & activity qualifiers alongside curated tags
    const derivedQualifiers: RelationQualifier[] = [];
    for (const groupId of acc.sharedGroupIds) {
      const group = groupMap.get(groupId);
      if (!group) continue;
      const kind =
        group.kind === "wave"
          ? "same_wave"
          : group.kind === "official_unit"
            ? "same_unit"
            : "combo_nickname";
      const scale = group.kind === "unofficial_combo" ? "medium" : "major";
      const prefixJa =
        group.kind === "wave" ? "同期" : group.kind === "official_unit" ? "同ユニット" : "コンビ";
      const prefixEn =
        group.kind === "wave" ? "Same Wave" : group.kind === "official_unit" ? "Same Unit" : "Combo";
      derivedQualifiers.push({
        id: `auto-grp-${id}-${groupId}`,
        fromLiverId: acc.source,
        toLiverId: acc.target,
        directed: false,
        kind,
        scale,
        labelJa: `${prefixJa}: ${group.nameJa}`,
        labelEn: `${prefixEn}: ${group.nameEn}`,
        detailJa: group.descriptionJa,
        detailEn: group.descriptionEn,
        autoDerived: true,
        addedVia: "auto_derived",
      });
    }

    for (const eventId of acc.sharedEventIds) {
      const ev = eventMap.get(eventId);
      if (!ev) continue;
      derivedQualifiers.push({
        id: `auto-ev-${id}-${eventId}`,
        fromLiverId: acc.source,
        toLiverId: acc.target,
        directed: false,
        kind: "same_event",
        scale: "medium",
        labelJa: `同企画: ${ev.nameJa}`,
        labelEn: `Same Event: ${ev.nameEn}`,
        detailJa: ev.descriptionJa,
        detailEn: ev.descriptionEn,
        autoDerived: true,
        addedVia: "auto_derived",
      });
    }

    if (acc.musicCount >= 1) {
      derivedQualifiers.push({
        id: `auto-music-${id}`,
        fromLiverId: acc.source,
        toLiverId: acc.target,
        directed: false,
        kind: "music_partner",
        scale: "medium",
        labelJa: `音楽コラボ ${acc.musicCount}回`,
        labelEn: `Music Collab x${acc.musicCount}`,
        detailJa: "歌枠・歌ってみた・音楽企画での共演記録があります。",
        detailEn: "Collaborated on music or vocal streams.",
        autoDerived: true,
        addedVia: "auto_derived",
      });
    }

    const seenQualIds = new Set<string>();
    const mergedQualifiers = [...acc.qualifiers, ...derivedQualifiers].filter((q) => {
      if (seenQualIds.has(q.id)) return false;
      seenQualIds.add(q.id);
      return true;
    });
    const qualifiers = sortQualifiers(mergedQualifiers);
    const curatedWeight = acc.qualifiers.reduce(
      (sum, q) => sum + getQualifierScaleWeight(q.scale),
      0
    );

    const weight =
      acc.collabCount * 1.6 +
      acc.musicCount * 1.0 +
      acc.sharedGroupIds.size * 2.2 +
      acc.sharedEventIds.size * 0.9 +
      curatedWeight;

    return {
      id,
      source: acc.source,
      target: acc.target,
      kinds: Array.from(acc.kinds),
      weight: Math.round(weight * 100) / 100,
      collabCount: acc.collabCount,
      musicCount: acc.musicCount,
      firstCollabAt: sortedDates[0],
      lastCollabAt: sortedDates[sortedDates.length - 1],
      isCrossBranch,
      streamIds: Array.from(acc.streamIds),
      sharedGroupIds: Array.from(acc.sharedGroupIds),
      sharedEventIds: Array.from(acc.sharedEventIds),
      qualifiers,
    };
  });

  const positions = computeLayout(dataset.livers, edges);

  const nodes: GraphNode[] = dataset.livers.map((liver) => {
    const incident = edges.filter((e) => e.source === liver.id || e.target === liver.id);
    const collabCount = incident.reduce((sum, e) => sum + e.collabCount, 0);
    const crossBranchCount = incident.filter((e) => e.isCrossBranch && e.collabCount > 0).length;
    const pos = positions.get(liver.id) ?? { x: 0, y: 0 };
    return {
      id: liver.id,
      slug: liver.slug,
      nameJa: liver.nameJa,
      nameEn: liver.nameEn,
      branch: liver.branch,
      status: liver.status,
      colorHex: liver.colorHex,
      oshiMark: liver.oshiMark,
      ...(liver.avatarUrl ? { avatarUrl: liver.avatarUrl } : {}),
      x: pos.x,
      y: pos.y,
      degree: incident.length,
      collabCount,
      crossBranchCount,
      waveId: liver.waveId,
      unitIds: liver.unitIds,
    };
  });

  const insights = generateInsights(dataset, edges, referenceDate);

  return {
    version,
    generatedAt,
    referenceDate,
    stats: {
      totalLivers: dataset.livers.length,
      activeLivers: dataset.livers.filter((l) => l.status === "active").length,
      graduatedLivers: dataset.livers.filter((l) => l.status === "graduated").length,
      jpLivers: dataset.livers.filter((l) => l.branch === "JP").length,
      enLivers: dataset.livers.filter((l) => l.branch === "EN").length,
      totalStreams: dataset.streams.length,
      totalEdges: edges.length,
      crossBranchEdges: edges.filter((e) => e.isCrossBranch).length,
    },
    livers: dataset.livers,
    groups: dataset.groups,
    events: dataset.events,
    streams: dataset.streams,
    nodes,
    edges,
    insights,
  };
}
