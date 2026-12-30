import { useEffect, useMemo, useRef, useState } from "react";
import type { EdgeKind, GraphEdge, GraphNode } from "@nijina/schema";
import {
  BRANCH_BADGE_COLORS,
  NON_JP_BRANCH_ORDER,
  type NonJpBranch,
} from "../lib/branches";

interface KnowledgeGraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId?: string | null;
  selectedEdgeId?: string | null;
  highlightNodeIds?: Set<string>;
  darkTheme?: boolean;
  height?: number;
  hideLegend?: boolean;
  hideZoomControls?: boolean;
  onSelectNode?: (node: GraphNode | null) => void;
  onSelectEdge?: (edge: GraphEdge | null) => void;
}

const EDGE_COLORS: Record<EdgeKind, string> = {
  collab: "#38bdf8",
  music: "#ec4899",
  wave: "#94a3b8",
  unit: "#a855f7",
  event: "#f59e0b",
  relation: "#e11d48",
};

const EDGE_VIEWPORT_MARGIN = 16;
const PASSIVE_EDGE_CAP = 1200;

function isEventOnlyEdge(edge: GraphEdge): boolean {
  return edge.kinds.length === 1 && edge.kinds[0] === "event";
}

function getPrimaryEdgeColor(edge: GraphEdge): string {
  if (edge.kinds.includes("music")) return EDGE_COLORS.music;
  if (edge.kinds.includes("unit")) return EDGE_COLORS.unit;
  if (edge.kinds.includes("collab")) return EDGE_COLORS.collab;
  if (edge.kinds.includes("event")) return EDGE_COLORS.event;
  if (edge.kinds.includes("relation")) return EDGE_COLORS.relation;
  return EDGE_COLORS.wave;
}

export function KnowledgeGraphCanvas({
  nodes,
  edges,
  selectedNodeId,
  selectedEdgeId,
  highlightNodeIds,
  darkTheme = true,
  height = 540,
  hideLegend = false,
  hideZoomControls = false,
  onSelectNode,
  onSelectEdge,
}: KnowledgeGraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(() => ({
    width: Math.max(300, typeof window !== "undefined" ? Math.min(800, window.innerWidth - 32) : 800),
    height,
  }));
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const avatarCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const cameraRef = useRef({ zoom: 0.92, panX: 0, panY: 0 });
  const targetCameraRef = useRef({ zoom: 0.92, panX: 0, panY: 0 });
  const rafRef = useRef<number | null>(null);
  const drawFrameRef = useRef<(time: number) => boolean>(() => false);
  const startLoopRef = useRef<() => void>(() => {});
  const reducedMotionRef = useRef(
    typeof window !== "undefined"
      ? (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false)
      : false
  );
  const canvasSizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 0,
    height: 0,
    dpr: 0,
  });
  const renderedEdgesRef = useRef<GraphEdge[]>([]);
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  }>({ dragging: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0, moved: false });

  useEffect(() => {
    const startLoop = () => {
      if (rafRef.current !== null) return;
      const tick = (now: number) => {
        const keepRunning = drawFrameRef.current(now);
        if (keepRunning) {
          rafRef.current = window.requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
        }
      };
      rafRef.current = window.requestAnimationFrame(tick);
    };
    startLoopRef.current = startLoop;
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (el.clientWidth > 0) {
      setSize({ width: Math.max(300, Math.floor(el.clientWidth)), height });
    }
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect;
      setSize({ width: Math.max(300, Math.floor(rect.width)), height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      const nextZoom = Math.max(0.4, Math.min(2.6, targetCameraRef.current.zoom * factor));
      targetCameraRef.current.zoom = nextZoom;
      if (reducedMotionRef.current) {
        cameraRef.current.zoom = nextZoom;
      }
      startLoopRef.current();
    };
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, []);

  // Preload official YouTube channel avatars once (direct CDN reference, never re-hosted)
  useEffect(() => {
    let active = true;
    for (const node of nodes) {
      if (!node.avatarUrl || avatarCacheRef.current.has(node.avatarUrl)) continue;
      const img = new Image();
      img.referrerPolicy = "no-referrer";
      img.onload = () => {
        if (active) setAvatarVersion((v) => v + 1);
      };
      img.src = node.avatarUrl;
      avatarCacheRef.current.set(node.avatarUrl, img);
    }
    return () => {
      active = false;
    };
  }, [nodes]);

  // Fit bounds when node set changes dramatically
  useEffect(() => {
    if (nodes.length === 0) return;
    const xs = nodes.map((n) => n.x);
    const ys = nodes.map((n) => n.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(220, maxX - minX + 180);
    const spanY = Math.max(220, maxY - minY + 210);
    const fitZoom = Math.min(1.5, Math.max(0.45, Math.min(size.width / spanX, (size.height - 28) / spanY)));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const targetPanX = -centerX * fitZoom;
    const targetPanY = -centerY * fitZoom - 16;
    targetCameraRef.current = { zoom: fitZoom, panX: targetPanX, panY: targetPanY };
    if (reducedMotionRef.current || canvasSizeRef.current.width === 0) {
      cameraRef.current = { zoom: fitZoom, panX: targetPanX, panY: targetPanY };
    }
    startLoopRef.current();
  }, [nodes.length, size.width, size.height]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const visibleBranchBadges = useMemo(() => {
    const present = new Set<NonJpBranch>();
    for (const node of nodes) {
      if (node.branch !== "JP") present.add(node.branch);
    }
    return NON_JP_BRANCH_ORDER.filter((branch) => present.has(branch));
  }, [nodes]);

  const { nonEventEdges, eventOnlyEdges } = useMemo(() => {
    const nonEvent: GraphEdge[] = [];
    const eventOnly: GraphEdge[] = [];
    for (const edge of edges) {
      if (isEventOnlyEdge(edge)) {
        eventOnly.push(edge);
      } else {
        nonEvent.push(edge);
      }
    }
    // Draw higher-weight non-event edges cleanly on top; keep strongest event-only edges when capped.
    nonEvent.sort((a, b) => a.weight - b.weight);
    eventOnly.sort((a, b) => b.weight - a.weight);
    return { nonEventEdges: nonEvent, eventOnlyEdges: eventOnly };
  }, [edges]);

  const toScreen = (x: number, y: number) => ({
    sx: size.width / 2 + cameraRef.current.panX + x * cameraRef.current.zoom,
    sy: size.height / 2 + cameraRef.current.panY + y * cameraRef.current.zoom,
  });

  useEffect(() => {
    drawFrameRef.current = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return false;
      const ctx = canvas.getContext("2d");
      if (!ctx) return false;

      // Smooth camera interpolation (lerp) when not dragging directly
      const cam = cameraRef.current;
      const tgt = targetCameraRef.current;
      let cameraMoving = false;
      if (!dragRef.current.dragging) {
        const dz = tgt.zoom - cam.zoom;
        const dx = tgt.panX - cam.panX;
        const dy = tgt.panY - cam.panY;
        if (Math.abs(dz) > 0.0008 || Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
          cam.zoom += dz * 0.2;
          cam.panX += dx * 0.2;
          cam.panY += dy * 0.2;
          cameraMoving = true;
        } else {
          cam.zoom = tgt.zoom;
          cam.panX = tgt.panX;
          cam.panY = tgt.panY;
        }
      }

      const zoom = cam.zoom;
      const panX = cam.panX;
      const panY = cam.panY;

      const dpr = window.devicePixelRatio || 1;
      if (
        canvasSizeRef.current.width !== size.width ||
        canvasSizeRef.current.height !== size.height ||
        canvasSizeRef.current.dpr !== dpr
      ) {
        canvas.width = size.width * dpr;
        canvas.height = size.height * dpr;
        canvasSizeRef.current = { width: size.width, height: size.height, dpr };
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background
      if (darkTheme) {
        const grad = ctx.createRadialGradient(
          size.width / 2,
          size.height / 2,
          30,
          size.width / 2,
          size.height / 2,
          Math.max(size.width, size.height) * 0.72
        );
        grad.addColorStop(0, "#1c1c20");
        grad.addColorStop(1, "#0c0c0e");
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = "#f8fafc";
      }
      ctx.fillRect(0, 0, size.width, size.height);

      // Subtle grid dots
      ctx.fillStyle = darkTheme ? "rgba(161,161,170,0.12)" : "rgba(100,116,139,0.14)";
      for (let gx = 20; gx < size.width; gx += 32) {
        for (let gy = 20; gy < size.height; gy += 32) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      const activeNodeId = hoveredNodeId ?? selectedNodeId;
      const hasPathHighlight = Boolean(highlightNodeIds && highlightNodeIds.size > 0);
      const neighborIds = new Set<string>();
      if (activeNodeId) {
        neighborIds.add(activeNodeId);
        for (const e of edges) {
          if (e.source === activeNodeId) neighborIds.add(e.target);
          if (e.target === activeNodeId) neighborIds.add(e.source);
        }
      }

      const offsetX = size.width / 2 + panX;
      const offsetY = size.height / 2 + panY;
      const cullMin = -EDGE_VIEWPORT_MARGIN;
      const cullMaxX = size.width + EDGE_VIEWPORT_MARGIN;
      const cullMaxY = size.height + EDGE_VIEWPORT_MARGIN;

      const visibleEventOnly: GraphEdge[] = [];
      const visibleNonEvent: GraphEdge[] = [];
      const topEdges: GraphEdge[] = [];

      const classifyEdge = (edge: GraphEdge, targetList: GraphEdge[]) => {
        const a = nodeMap.get(edge.source);
        const b = nodeMap.get(edge.target);
        if (!a || !b) return;
        const pax = offsetX + a.x * zoom;
        const pbx = offsetX + b.x * zoom;
        if ((pax > pbx ? pax : pbx) < cullMin || (pax < pbx ? pax : pbx) > cullMaxX) {
          return;
        }
        const pay = offsetY + a.y * zoom;
        const pby = offsetY + b.y * zoom;
        if ((pay > pby ? pay : pby) < cullMin || (pay < pby ? pay : pby) > cullMaxY) {
          return;
        }

        const isSelected = edge.id === selectedEdgeId;
        const isIncident =
          Boolean(activeNodeId) && (edge.source === activeNodeId || edge.target === activeNodeId);
        const isPathHighlighted =
          hasPathHighlight &&
          highlightNodeIds!.has(edge.source) &&
          highlightNodeIds!.has(edge.target);

        if (isSelected || isIncident || isPathHighlighted) {
          topEdges.push(edge);
        } else {
          targetList.push(edge);
        }
      };

      for (const edge of eventOnlyEdges) classifyEdge(edge, visibleEventOnly);
      for (const edge of nonEventEdges) classifyEdge(edge, visibleNonEvent);

      const passiveCount = visibleNonEvent.length + visibleEventOnly.length;
      const eventDrawLimit =
        passiveCount > PASSIVE_EDGE_CAP
          ? Math.max(0, PASSIVE_EDGE_CAP - visibleNonEvent.length)
          : visibleEventOnly.length;

      const renderedEdges = renderedEdgesRef.current;
      renderedEdges.length = 0;

      const strokeEdge = (edge: GraphEdge, isTop: boolean) => {
        const a = nodeMap.get(edge.source);
        const b = nodeMap.get(edge.target);
        if (!a || !b) return;
        const pax = offsetX + a.x * zoom;
        const pay = offsetY + a.y * zoom;
        const pbx = offsetX + b.x * zoom;
        const pby = offsetY + b.y * zoom;

        const isSelected = isTop && edge.id === selectedEdgeId;
        const isPathHighlighted =
          isTop &&
          hasPathHighlight &&
          highlightNodeIds!.has(edge.source) &&
          highlightNodeIds!.has(edge.target);

        ctx.beginPath();
        ctx.moveTo(pax, pay);
        ctx.lineTo(pbx, pby);
        ctx.strokeStyle = getPrimaryEdgeColor(edge);

        if (isSelected || isPathHighlighted) {
          ctx.globalAlpha = 0.98;
          ctx.lineWidth = Math.max(3, Math.min(6, edge.weight * 0.7));
          if (isPathHighlighted && !reducedMotionRef.current) {
            ctx.setLineDash([8, 6]);
            ctx.lineDashOffset = -now * 0.025;
          }
        } else if (activeNodeId) {
          ctx.globalAlpha = isTop ? 0.85 : 0.08;
          ctx.lineWidth = isTop ? Math.max(1.8, Math.min(4.5, edge.weight * 0.55)) : 1;
        } else {
          ctx.globalAlpha = darkTheme ? 0.42 : 0.5;
          ctx.lineWidth = Math.max(1.1, Math.min(4, edge.weight * 0.45));
        }

        ctx.stroke();
        ctx.setLineDash([]);
        renderedEdges.push(edge);
      };

      // Draw capped pure-event edges underneath (highest-weight kept, painted last among them)
      for (let i = eventDrawLimit - 1; i >= 0; i--) {
        strokeEdge(visibleEventOnly[i], false);
      }
      // Always draw non-event / higher-weight edges cleanly on top
      for (const edge of visibleNonEvent) {
        strokeEdge(edge, false);
      }
      // Always draw selected, incident, and shortest-path edges on top
      for (const edge of topEdges) {
        strokeEdge(edge, true);
      }

      ctx.globalAlpha = 1;

      const pulsePhase = reducedMotionRef.current ? 0 : (Math.sin(now / 420) + 1) * 0.5;

      // Draw nodes
      for (const node of nodes) {
        const sx = offsetX + node.x * zoom;
        const sy = offsetY + node.y * zoom;
        const baseRadius = Math.max(11, Math.min(24, 10 + node.degree * 0.85));
        const radius = baseRadius * Math.min(1.25, Math.max(0.72, zoom));
        const isSelected = node.id === selectedNodeId;
        const isHovered = node.id === hoveredNodeId;
        const isHighlighted = highlightNodeIds?.has(node.id) ?? false;
        const dimmed =
          Boolean(activeNodeId) && !neighborIds.has(node.id) && !isHighlighted;

        ctx.globalAlpha = dimmed ? 0.22 : node.status === "graduated" ? 0.78 : 1;

        // Breathing halo glow
        if (isSelected || isHovered || isHighlighted) {
          const haloExpand = isHovered ? 9 : 6 + pulsePhase * 5.5;
          ctx.beginPath();
          ctx.arc(sx, sy, radius + haloExpand, 0, Math.PI * 2);
          const alphaHex = isHovered ? "55" : pulsePhase > 0.5 ? "44" : "2c";
          ctx.fillStyle = `${node.colorHex}${alphaHex}`;
          ctx.fill();
        }

        // Main circle: draw official YouTube avatar clipped cleanly, fallback to color + oshi mark
        const cachedImg = node.avatarUrl ? avatarCacheRef.current.get(node.avatarUrl) : undefined;
        const hasLoadedAvatar = Boolean(cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0);

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = node.colorHex;
        ctx.fill();

        if (hasLoadedAvatar && cachedImg) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1, radius - 1.5), 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(cachedImg, sx - radius, sy - radius, radius * 2, radius * 2);
          ctx.restore();
        } else {
          ctx.font = `${Math.max(10, Math.floor(radius * 0.95))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(node.oshiMark, sx, sy + 0.5);
        }

        // Ring border (liver color accent ring; dashed for graduated archive)
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.lineWidth = isSelected || isHighlighted ? 3.5 : hasLoadedAvatar ? 2.5 : 2;
        ctx.strokeStyle =
          node.status === "graduated"
            ? darkTheme
              ? "#cbd5e1"
              : "#64748b"
            : hasLoadedAvatar
              ? node.colorHex
              : darkTheme
                ? "#ffffff"
                : "#0f172a";
        if (node.status === "graduated") {
          ctx.setLineDash([3, 2]);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Branch badge for EN / ex-ID / ex-KR
        if (node.branch !== "JP") {
          ctx.fillStyle = BRANCH_BADGE_COLORS[node.branch];
          ctx.beginPath();
          ctx.arc(sx + radius * 0.75, sy - radius * 0.75, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = darkTheme ? "#0c0c0e" : "#ffffff";
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // Pass 2: Priority-ordered labels with bounding-box collision avoidance
      const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      const prioritizedNodes = [...nodes].sort((a, b) => {
        const aPri =
          a.id === selectedNodeId || a.id === hoveredNodeId || (highlightNodeIds?.has(a.id) ?? false)
            ? 2
            : neighborIds.has(a.id)
              ? 1
              : 0;
        const bPri =
          b.id === selectedNodeId || b.id === hoveredNodeId || (highlightNodeIds?.has(b.id) ?? false)
            ? 2
            : neighborIds.has(b.id)
              ? 1
              : 0;
        if (aPri !== bPri) return bPri - aPri;
        return b.degree - a.degree;
      });

      for (const node of prioritizedNodes) {
        const sx = offsetX + node.x * zoom;
        const sy = offsetY + node.y * zoom;
        const baseRadius = Math.max(11, Math.min(24, 10 + node.degree * 0.85));
        const radius = baseRadius * Math.min(1.25, Math.max(0.72, zoom));
        const isSelected = node.id === selectedNodeId;
        const isHovered = node.id === hoveredNodeId;
        const isHighlighted = highlightNodeIds?.has(node.id) ?? false;
        const isCritical = isSelected || isHovered || isHighlighted;
        const dimmed = Boolean(activeNodeId) && !neighborIds.has(node.id) && !isHighlighted;

        const label = node.nameJa;
        ctx.font = `${isCritical ? "700" : "600"} 11px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
        const textWidth = ctx.measureText(label).width;
        const lx = sx;
        const ly = sy + radius + 12;
        const box = {
          x1: lx - textWidth / 2 - 4,
          y1: ly - 7.5,
          x2: lx + textWidth / 2 + 4,
          y2: ly + 7.5,
        };

        const collides = placedBoxes.some(
          (b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)
        );
        if (collides && !isCritical) continue;

        placedBoxes.push(box);
        ctx.globalAlpha = dimmed ? 0.28 : 1;
        ctx.fillStyle = darkTheme ? "rgba(12,12,14,0.84)" : "rgba(255,255,255,0.92)";
        ctx.fillRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);
        ctx.fillStyle = darkTheme ? "#fafafa" : "#18181b";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, lx, ly + 0.5);
      }
      ctx.globalAlpha = 1;

      const hasAmbientAnim =
        !reducedMotionRef.current &&
        (Boolean(activeNodeId) || hasPathHighlight);
      return cameraMoving || hasAmbientAnim;
    };

    startLoopRef.current();
  }, [nodes, edges, nodeMap, nonEventEdges, eventOnlyEdges, size, hoveredNodeId, selectedNodeId, selectedEdgeId, highlightNodeIds, darkTheme, avatarVersion]);

  const hitTestNode = (clientX: number, clientY: number): GraphNode | null => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { zoom } = cameraRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      const { sx, sy } = toScreen(node.x, node.y);
      const radius = Math.max(14, Math.min(26, 10 + node.degree * 0.85)) * Math.min(1.25, Math.max(0.72, zoom));
      const dx = mx - sx;
      const dy = my - sy;
      if (dx * dx + dy * dy <= (radius + 4) * (radius + 4)) return node;
    }
    return null;
  };

  const hitTestEdge = (clientX: number, clientY: number): GraphEdge | null => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { zoom, panX, panY } = cameraRef.current;
    const offsetX = size.width / 2 + panX;
    const offsetY = size.height / 2 + panY;
    const cullMin = -EDGE_VIEWPORT_MARGIN;
    const cullMaxX = size.width + EDGE_VIEWPORT_MARGIN;
    const cullMaxY = size.height + EDGE_VIEWPORT_MARGIN;
    const renderedEdges = renderedEdgesRef.current;

    let best: GraphEdge | null = null;
    let bestDist = 7;
    let bestDistSq = bestDist * bestDist;

    // Reverse draw order so top-most rendered edges (selected/incident/higher-weight) win ties.
    for (let i = renderedEdges.length - 1; i >= 0; i--) {
      const edge = renderedEdges[i];
      const a = nodeMap.get(edge.source);
      const b = nodeMap.get(edge.target);
      if (!a || !b) continue;
      const pax = offsetX + a.x * zoom;
      const pbx = offsetX + b.x * zoom;
      const minX = pax < pbx ? pax : pbx;
      const maxX = pax > pbx ? pax : pbx;
      if (maxX < cullMin || minX > cullMaxX || mx < minX - bestDist || mx > maxX + bestDist) {
        continue;
      }
      const pay = offsetY + a.y * zoom;
      const pby = offsetY + b.y * zoom;
      const minY = pay < pby ? pay : pby;
      const maxY = pay > pby ? pay : pby;
      if (maxY < cullMin || minY > cullMaxY || my < minY - bestDist || my > maxY + bestDist) {
        continue;
      }
      const dx = pbx - pax;
      const dy = pby - pay;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) continue;
      const t = Math.max(0, Math.min(1, ((mx - pax) * dx + (my - pay) * dy) / lenSq));
      const distX = mx - (pax + t * dx);
      const distY = my - (pay + t * dy);
      const distSq = distX * distX + distY * distY;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestDist = Math.sqrt(distSq);
        best = edge;
      }
    }
    return best;
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-2xl border ${
        darkTheme ? "border-white/[0.08] bg-[#0C0C0E]" : "border-zinc-200 bg-zinc-50"
      }`}
      style={{ height }}
    >
      <canvas
        ref={canvasRef}
        className="block w-full"
        style={{ height, cursor: isDragging ? "grabbing" : hoveredNodeId ? "pointer" : "grab" }}
        onPointerDown={(e) => {
          dragRef.current = {
            dragging: true,
            startX: e.clientX,
            startY: e.clientY,
            origPanX: cameraRef.current.panX,
            origPanY: cameraRef.current.panY,
            moved: false,
          };
          setIsDragging(true);
          (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (dragRef.current.dragging) {
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
            const nextPanX = dragRef.current.origPanX + dx;
            const nextPanY = dragRef.current.origPanY + dy;
            cameraRef.current.panX = nextPanX;
            cameraRef.current.panY = nextPanY;
            targetCameraRef.current.panX = nextPanX;
            targetCameraRef.current.panY = nextPanY;
            drawFrameRef.current(performance.now());
          } else {
            const hit = hitTestNode(e.clientX, e.clientY);
            setHoveredNodeId(hit?.id ?? null);
          }
        }}
        onPointerUp={(e) => {
          const moved = dragRef.current.moved;
          dragRef.current.dragging = false;
          setIsDragging(false);
          if (!moved) {
            const hitNode = hitTestNode(e.clientX, e.clientY);
            if (hitNode) {
              onSelectNode?.(hitNode);
              return;
            }
            const hitEdge = hitTestEdge(e.clientX, e.clientY);
            if (hitEdge) {
              onSelectEdge?.(hitEdge);
              return;
            }
            onSelectNode?.(null);
            onSelectEdge?.(null);
          }
        }}
      />

      {/* Legend */}
      {!hideLegend && (
      <div
        className={`pointer-events-none absolute bottom-3 left-3 flex max-w-[calc(100%-5.5rem)] flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl px-3 py-1.5 text-[10px] font-semibold ${
          darkTheme
            ? "bg-slate-900/80 text-slate-200 ring-1 ring-slate-700"
            : "bg-white/90 text-slate-700 ring-1 ring-slate-200"
        }`}
      >
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-4 rounded bg-sky-400" />
          コラボ
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-4 rounded bg-pink-500" />
          音楽
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-4 rounded bg-purple-500" />
          ユニット
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full border border-dashed border-slate-400 bg-slate-500" />
          卒業記録
        </span>
        {visibleBranchBadges.map((branch) => (
          <span key={branch} className="inline-flex items-center gap-1">
            <span
              className={`h-2.5 w-2.5 rounded-full ring-1 ${
                darkTheme ? "ring-slate-950/80" : "ring-white"
              }`}
              style={{ backgroundColor: BRANCH_BADGE_COLORS[branch] }}
            />
            {branch}
          </span>
        ))}
      </div>
      )}

      {/* Zoom Controls */}
      {!hideZoomControls && (
      <div className="absolute bottom-3 right-3 flex items-center gap-1">
        <button
          onClick={() => {
            targetCameraRef.current.zoom = Math.max(0.4, targetCameraRef.current.zoom * 0.84);
            if (reducedMotionRef.current) cameraRef.current.zoom = targetCameraRef.current.zoom;
            startLoopRef.current();
          }}
          className="pressable rounded-full bg-zinc-900/85 px-2.5 py-1 text-xs font-bold text-white ring-1 ring-white/10 backdrop-blur-md hover:bg-zinc-800"
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          onClick={() => {
            targetCameraRef.current.zoom = Math.min(2.6, targetCameraRef.current.zoom * 1.19);
            if (reducedMotionRef.current) cameraRef.current.zoom = targetCameraRef.current.zoom;
            startLoopRef.current();
          }}
          className="pressable rounded-full bg-zinc-900/85 px-2.5 py-1 text-xs font-bold text-white ring-1 ring-white/10 backdrop-blur-md hover:bg-zinc-800"
          aria-label="Zoom in"
        >
          ＋
        </button>
      </div>
      )}
    </div>
  );
}
