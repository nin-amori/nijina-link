import { Hono } from "hono";
import {
  SubmissionInputSchema,
  type ChangelogSnapshot,
  type ChatReplayStatus,
  type ClipMediaFormat,
  type ClipSourceKind,
  type ClipsSnapshot,
  type CommunityReflectionItem,
  type EdgeKind,
  type GraphSnapshot,
  type LiveStreamsResponse,
  type MediaFormat,
  type MetricsSnapshot,
  type Stream,
  type StreamMetrics,
  type SubmissionCategory,
  type SubmissionHistoryItem,
  type SubmissionResearchStatus,
  type TriageDecision,
  type UnofficialClip,
} from "@nijina/schema";
import {
  buildLiveStreamsResponse,
  buildMetricsSnapshot,
  buildPageSeoMeta,
  computeSubmissionHashes,
  DEFAULT_FX_RATES_TO_JPY,
  DEFAULT_SITE_URL,
  evaluateSubmissionWithDecisionsApi,
  generateRobotsTxt,
  generateSitemapXml,
  getOshiCircle,
  getPairSummary,
  hashClientId,
  inferGameTag,
  inferStreamType,
  injectSeoIntoHtml,
  isMembersOnlyStream,
  isValidClientId,
  NIJISANJI_STREAMS_URL,
  parseNijisanjiStreamsHtml,
  researchApprovedSubmission,
  resolveMergedMediaFormat,
} from "@nijina/graph-engine";
import { generateAtomFeedXml } from "@nijina/graph-engine/seo";

export interface Env {
  ASSETS: Fetcher;
  GEMINI_API_KEY?: string;
  APP_ENV?: string;
  NIJINA_DOMAIN?: string;
  DB?: D1Database;
  SNAPSHOTS?: R2Bucket;
  FLAGS?: KVNamespace;
}

const app = new Hono<{ Bindings: Env }>();

function getCanonicalBaseUrl(env: Env): string {
  const domain = env.NIJINA_DOMAIN?.trim();
  if (!domain) return DEFAULT_SITE_URL;
  return `https://${domain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "")}`;
}

// Canonical host redirect: www.nijina.link -> https://nijina.link (301)
// Search-engine protection: always send X-Robots-Tag: noindex, nofollow on *.workers.dev previews
app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  if (url.hostname === "www.nijina.link") {
    return c.redirect(`https://nijina.link${url.pathname}${url.search}`, 301);
  }
  await next();
  if (url.hostname.endsWith(".workers.dev")) {
    c.header("X-Robots-Tag", "noindex, nofollow");
  }
  if (c.res.status < 300 || c.res.status >= 400) {
    if (!c.res.headers.has("X-Content-Type-Options")) {
      c.header("X-Content-Type-Options", "nosniff");
    }
    if (!c.res.headers.has("Referrer-Policy")) {
      c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    }
    if (!c.res.headers.has("Permissions-Policy")) {
      c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    }
    if (!c.res.headers.has("X-Frame-Options")) {
      c.header("X-Frame-Options", "DENY");
    }
  }
});

const SITEMAP_CACHE_CONTROL = "public, max-age=600";
const FEED_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=600";

let cachedSnapshotJson: { cacheKey: string; json: string; etag: string } | null = null;
let cachedSitemap: { cacheKey: string; xml: string; etag: string } | null = null;
let cachedAtomFeed: { cacheKey: string; xml: string; etag: string } | null = null;

function getSnapshotCacheKey(snapshot: GraphSnapshot): string {
  return `${snapshot.version}-${snapshot.generatedAt}-${snapshot.stats.totalStreams}`;
}

app.get("/sitemap.xml", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const snapshotKey = getSnapshotCacheKey(snapshot);
  const baseUrl = getCanonicalBaseUrl(c.env);
  const cacheKey = `${snapshotKey}|${baseUrl}`;
  const etag = `W/"sitemap-${snapshotKey}"`;

  if (matchesIfNoneMatch(c.req.header("If-None-Match"), etag)) {
    return c.body(null, 304, {
      ETag: etag,
      "Cache-Control": SITEMAP_CACHE_CONTROL,
    });
  }

  if (!cachedSitemap || cachedSitemap.cacheKey !== cacheKey) {
    cachedSitemap = {
      cacheKey,
      xml: generateSitemapXml(snapshot, baseUrl),
      etag,
    };
  }

  return c.body(cachedSitemap.xml, 200, {
    "Content-Type": "application/xml; charset=utf-8",
    ETag: cachedSitemap.etag,
    "Cache-Control": SITEMAP_CACHE_CONTROL,
  });
});

app.get("/feed.xml", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const snapshotKey = getSnapshotCacheKey(snapshot);
  const etag = `W/"feed-${snapshotKey}"`;

  if (matchesIfNoneMatch(c.req.header("If-None-Match"), etag)) {
    return c.body(null, 304, {
      ETag: etag,
      "Cache-Control": FEED_CACHE_CONTROL,
    });
  }

  if (!cachedAtomFeed || cachedAtomFeed.cacheKey !== snapshotKey) {
    cachedAtomFeed = {
      cacheKey: snapshotKey,
      xml: generateAtomFeedXml(snapshot),
      etag,
    };
  }

  return c.body(cachedAtomFeed.xml, 200, {
    "Content-Type": "application/atom+xml; charset=utf-8",
    ETag: cachedAtomFeed.etag,
    "Cache-Control": FEED_CACHE_CONTROL,
  });
});

app.get("/robots.txt", (c) => {
  const txt = generateRobotsTxt(getCanonicalBaseUrl(c.env));
  return c.body(txt, 200, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
  });
});

let cachedSnapshot: {
  key: string;
  expiresAt?: number;
  data: GraphSnapshot;
} | null = null;

async function loadSnapshot(env: Env, requestUrl: string): Promise<GraphSnapshot> {
  if (env.SNAPSHOTS && env.FLAGS) {
    try {
      const activeKey = await env.FLAGS.get("active_snapshot_key");
      if (activeKey && cachedSnapshot?.key === activeKey) {
        return cachedSnapshot.data;
      }
      if (activeKey) {
        const obj = await env.SNAPSHOTS.get(activeKey);
        if (obj) {
          const data = (await obj.json()) as GraphSnapshot;
          cachedSnapshot = { key: activeKey, data };
          return data;
        }
      }
    } catch (err) {
      console.warn(JSON.stringify({ event: "snapshot_r2_fallback", error: String(err) }));
    }
  }

  if (
    cachedSnapshot?.key === "__assets__" &&
    cachedSnapshot.expiresAt &&
    Date.now() < cachedSnapshot.expiresAt
  ) {
    return cachedSnapshot.data;
  }

  try {
    const res = await env.ASSETS.fetch(
      new Request(new URL("/data/snapshot.json", requestUrl))
    );
    if (!res.ok) {
      throw new Error(`ASSETS fetch returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as GraphSnapshot;
    cachedSnapshot = {
      key: "__assets__",
      expiresAt: Date.now() + 30_000,
      data,
    };
    return data;
  } catch (err) {
    if (cachedSnapshot) {
      console.warn(
        JSON.stringify({
          event: "snapshot_assets_fallback_stale",
          key: cachedSnapshot.key,
          error: String(err),
        })
      );
      return cachedSnapshot.data;
    }
    throw new Error(
      `Failed to load graph snapshot from R2/KV or ASSETS fallback: ${String(err)}`
    );
  }
}

const SNAPSHOT_CACHE_CONTROL = "public, max-age=120, stale-while-revalidate=300";

function stripWeakPrefix(tag: string): string {
  const trimmed = tag.trim();
  return trimmed.startsWith("W/") ? trimmed.slice(2) : trimmed;
}

function matchesIfNoneMatch(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const trimmed = ifNoneMatch.trim();
  if (!trimmed) return false;
  if (trimmed === "*") return true;

  const targetOpaque = stripWeakPrefix(etag);
  const candidates = trimmed.match(/(?:W\/)?"[^"]*"|\*/g);
  if (!candidates) return false;

  return candidates.some(
    (candidate) => candidate === "*" || stripWeakPrefix(candidate) === targetOpaque
  );
}

app.get("/api/snapshot", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const cacheKey = getSnapshotCacheKey(snapshot);
  const etag = `W/"${cacheKey}"`;

  if (matchesIfNoneMatch(c.req.header("If-None-Match"), etag)) {
    return c.body(null, 304, {
      ETag: etag,
      "Cache-Control": SNAPSHOT_CACHE_CONTROL,
    });
  }

  if (!cachedSnapshotJson || cachedSnapshotJson.cacheKey !== cacheKey) {
    cachedSnapshotJson = {
      cacheKey,
      json: JSON.stringify(snapshot),
      etag,
    };
  }

  return c.body(cachedSnapshotJson.json, 200, {
    "Content-Type": "application/json; charset=utf-8",
    ETag: cachedSnapshotJson.etag,
    "Cache-Control": SNAPSHOT_CACHE_CONTROL,
  });
});

app.get("/api/health", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  let liveTelemetry:
    | {
        d1Streams: number;
        d1Clips?: number;
        submissionsApproved: number;
        submissionsRejected: number;
        submissionsHold: number;
      }
    | undefined;

  if (c.env.DB) {
    try {
      const streamRow = await c.env.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM streams"
      ).first<{ cnt: number }>();
      let d1Clips: number | undefined;
      try {
        const clipRow = await c.env.DB.prepare(
          "SELECT COUNT(*) AS cnt FROM clips"
        ).first<{ cnt: number }>();
        d1Clips = Number(clipRow?.cnt ?? 0);
      } catch {
        // clips table not migrated yet
      }
      const subRows = await c.env.DB.prepare(
        "SELECT decision, COUNT(*) AS cnt FROM submissions GROUP BY decision"
      ).all<{ decision: string; cnt: number }>();
      const byDecision = new Map<string, number>(
        (subRows.results ?? []).map((r) => [r.decision, Number(r.cnt)])
      );
      liveTelemetry = {
        d1Streams: Number(streamRow?.cnt ?? 0),
        ...(d1Clips !== undefined ? { d1Clips } : {}),
        submissionsApproved: byDecision.get("approve_for_research") ?? 0,
        submissionsRejected: byDecision.get("reject") ?? 0,
        submissionsHold: byDecision.get("hold") ?? 0,
      };
    } catch (err) {
      console.warn(JSON.stringify({ event: "health_telemetry_error", error: String(err) }));
    }
  }

  return c.json({
    status: "ok",
    app: "nijina.link",
    env: c.env.APP_ENV ?? "local",
    version: snapshot.version,
    generatedAt: snapshot.generatedAt,
    triageMode: c.env.GEMINI_API_KEY ? "gemini_decisions_api" : "local_fallback",
    bindings: {
      hasDb: Boolean(c.env.DB),
      hasR2: Boolean(c.env.SNAPSHOTS),
      hasKv: Boolean(c.env.FLAGS),
    },
    ...(liveTelemetry ? { liveTelemetry } : {}),
    stats: snapshot.stats,
  });
});

app.get("/api/graph", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const branch = c.req.query("branch") ?? "ALL";
  const includeGraduated = c.req.query("includeGraduated") !== "false";
  const edgeType = c.req.query("edgeType") ?? "ALL";
  const qualifierKind = c.req.query("qualifierKind") ?? "ALL";
  const focusId = c.req.query("focusId") ?? "";

  let nodes = snapshot.nodes.filter((n) => {
    if (!includeGraduated && n.status === "graduated") return false;
    if (branch !== "ALL" && n.branch !== branch) return false;
    return true;
  });

  const nodeIds = new Set(nodes.map((n) => n.id));
  let edges = snapshot.edges.filter((e) => {
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) return false;
    if (edgeType !== "ALL" && !e.kinds.includes(edgeType as EdgeKind)) return false;
    if (
      qualifierKind !== "ALL" &&
      !(e.qualifiers ?? []).some((q) => q.kind === qualifierKind)
    ) {
      return false;
    }
    return true;
  });

  if (qualifierKind !== "ALL") {
    const activeIds = new Set<string>();
    for (const e of edges) {
      activeIds.add(e.source);
      activeIds.add(e.target);
    }
    nodes = nodes.filter((n) => activeIds.has(n.id));
  }

  if (focusId && nodeIds.has(focusId)) {
    const circle = getOshiCircle(edges, [focusId]);
    nodes = nodes.filter((n) => circle.has(n.id));
    const focusedIds = new Set(nodes.map((n) => n.id));
    edges = edges.filter((e) => focusedIds.has(e.source) && focusedIds.has(e.target));
  }

  return c.json({
    version: snapshot.version,
    referenceDate: snapshot.referenceDate,
    stats: snapshot.stats,
    nodes,
    edges,
    livers: snapshot.livers,
    groups: snapshot.groups,
    events: snapshot.events,
  });
});

app.get("/api/insights", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  return c.json({
    version: snapshot.version,
    referenceDate: snapshot.referenceDate,
    insights: snapshot.insights,
    stats: snapshot.stats,
  });
});

const LIVE_CACHE_TTL_MS = 60_000;
const LIVE_FORCE_REFRESH_COOLDOWN_MS = 15_000;
const LIVE_FETCH_TIMEOUT_MS = 6_000;
const LIVE_EDGE_CACHE_URL = "https://nijina-internal.cache/api/live/v1";

let cachedLiveStreams: {
  expiresAt: number;
  data: LiveStreamsResponse;
} | null = null;
let lastLiveForceRefreshMs = 0;

function getEdgeCache(): Cache | null {
  try {
    const cacheStorage = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

async function loadLiveStreams(
  env: Env,
  requestUrl: string,
  opts?: { forceRefresh?: boolean; waitUntil?: (promise: Promise<unknown>) => void }
): Promise<LiveStreamsResponse> {
  const now = Date.now();
  const allowForce =
    Boolean(opts?.forceRefresh) && now - lastLiveForceRefreshMs >= LIVE_FORCE_REFRESH_COOLDOWN_MS;

  if (!allowForce && cachedLiveStreams && now < cachedLiveStreams.expiresAt) {
    return cachedLiveStreams.data;
  }

  const edgeCache = getEdgeCache();
  const cacheKey = new Request(LIVE_EDGE_CACHE_URL, { method: "GET" });

  if (!allowForce && edgeCache) {
    try {
      const hit = await edgeCache.match(cacheKey);
      if (hit) {
        const data = (await hit.json()) as LiveStreamsResponse;
        cachedLiveStreams = { expiresAt: now + LIVE_CACHE_TTL_MS, data };
        return data;
      }
    } catch {
      // Ignore cache read failures
    }
  }

  if (allowForce) {
    lastLiveForceRefreshMs = now;
  }

  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), LIVE_FETCH_TIMEOUT_MS);
  try {
    const [snapshot, upstreamRes] = await Promise.all([
      loadSnapshot(env, requestUrl),
      fetch(NIJISANJI_STREAMS_URL, {
        signal: abortController.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; nijina-link/0.4; +https://nijina.link)",
          "Accept-Language": "ja,en;q=0.9",
        },
      }),
    ]);
    if (!upstreamRes.ok) {
      throw new Error(`nijisanji.jp/streams returned HTTP ${upstreamRes.status}`);
    }
    const html = await upstreamRes.text();
    const parsed = parseNijisanjiStreamsHtml(html, snapshot.livers, now);
    const response = buildLiveStreamsResponse(parsed, {
      fetchedAt: new Date(now).toISOString(),
      source: "nijisanji_official",
      stale: false,
    });
    cachedLiveStreams = { expiresAt: now + LIVE_CACHE_TTL_MS, data: response };

    if (edgeCache) {
      const cacheRes = new Response(JSON.stringify(response), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": `public, max-age=${Math.floor(LIVE_CACHE_TTL_MS / 1000)}`,
        },
      });
      const putPromise = edgeCache.put(cacheKey, cacheRes).catch(() => {});
      if (opts?.waitUntil) {
        opts.waitUntil(putPromise);
      } else {
        await putPromise;
      }
    }
    return response;
  } catch (err) {
    console.warn(JSON.stringify({ event: "live_streams_fetch_error", error: String(err) }));
    if (cachedLiveStreams) {
      return {
        ...cachedLiveStreams.data,
        source: "cache",
        stale: true,
      };
    }
    return buildLiveStreamsResponse(
      { live: [], upcoming: [] },
      {
        fetchedAt: new Date(now).toISOString(),
        source: "unavailable",
        stale: true,
      }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

app.get("/api/live", async (c) => {
  const forceRefresh = c.req.query("refresh") === "1";
  let waitUntil: ((promise: Promise<unknown>) => void) | undefined;
  try {
    waitUntil = (p) => c.executionCtx.waitUntil(p);
  } catch {
    waitUntil = undefined;
  }
  const data = await loadLiveStreams(c.env, c.req.url, { forceRefresh, waitUntil });
  return c.json(data, 200, {
    "Cache-Control": forceRefresh
      ? "no-store"
      : "public, max-age=30, stale-while-revalidate=60",
  });
});

app.get("/api/schedule", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const oshiParam = c.req.query("oshi") ?? "";
  const oshiIds = oshiParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const circle = oshiIds.length > 0 ? getOshiCircle(snapshot.edges, oshiIds) : null;

  const upcomingAndLive = snapshot.streams
    .filter((s) => s.status === "live" || s.status === "upcoming")
    .sort((a, b) => (a.scheduledAt ?? a.publishedAt).localeCompare(b.scheduledAt ?? b.publishedAt))
    .map((stream) => ({
      ...stream,
      inOshiCircle: circle ? stream.participantIds.some((id) => circle.has(id)) : false,
    }));

  let liveFeed: LiveStreamsResponse | undefined;
  try {
    liveFeed = await loadLiveStreams(c.env, c.req.url);
  } catch {
    liveFeed = undefined;
  }

  return c.json({
    version: snapshot.version,
    referenceDate: snapshot.referenceDate,
    streams: upcomingAndLive,
    ...(liveFeed ? { live: liveFeed.live, upcoming: liveFeed.upcoming, liveCounts: liveFeed.counts, liveFetchedAt: liveFeed.fetchedAt } : {}),
    circleIds: circle ? Array.from(circle) : [],
  });
});

app.get("/api/livers/:slug", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const slug = c.req.param("slug");
  const liver = snapshot.livers.find((l) => l.slug === slug || l.id === slug);
  if (!liver) {
    return c.json({ error: "Liver not found" }, 404);
  }

  const incidentEdges = snapshot.edges
    .filter((e) => e.source === liver.id || e.target === liver.id)
    .sort((a, b) => b.weight - a.weight);

  const relations = incidentEdges
    .map((edge) => {
      const otherId = edge.source === liver.id ? edge.target : edge.source;
      const other = snapshot.livers.find((l) => l.id === otherId);
      if (!other) return null;
      return { liver: other, edge };
    })
    .filter(Boolean);

  const streams = snapshot.streams
    .filter((s) => s.participantIds.includes(liver.id))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const groups = snapshot.groups.filter((g) => g.memberIds.includes(liver.id));
  const events = snapshot.events.filter((ev) => ev.participantIds.includes(liver.id));

  const gameCounts = new Map<string, number>();
  for (const s of streams) {
    if (s.gameTag) gameCounts.set(s.gameTag, (gameCounts.get(s.gameTag) ?? 0) + 1);
  }
  const topGames = Array.from(gameCounts.entries())
    .map(([game, count]) => ({ game, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const collabStreams = streams.filter((s) => s.participantIds.length >= 2).length;
  const crossBranchStreams = streams.filter((s) => {
    const branches = new Set(
      s.participantIds
        .map((id) => snapshot.livers.find((l) => l.id === id)?.branch)
        .filter(Boolean)
    );
    return branches.size >= 2;
  }).length;

  return c.json({
    liver,
    relations,
    streams,
    groups,
    events,
    insights: {
      totalStreams: streams.length,
      collabRatio: streams.length > 0 ? Math.round((collabStreams / streams.length) * 100) : 0,
      crossBranchStreams,
      topGames,
    },
  });
});

app.get("/api/livers/:slug/media", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const slug = c.req.param("slug");
  const liver = snapshot.livers.find((l) => l.slug === slug || l.id === slug);
  if (!liver) {
    return c.json({ error: "Liver not found" }, 404);
  }

  const formatParam = c.req.query("format") ?? "all";
  const formatFilter: "all" | MediaFormat =
    formatParam === "video" || formatParam === "short" || formatParam === "stream"
      ? formatParam
      : "all";
  const limitRaw = Number(c.req.query("limit") ?? "120");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.floor(limitRaw)), 300) : 120;
  const offsetRaw = Number(c.req.query("offset") ?? "0");
  const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.floor(offsetRaw)) : 0;

  const byVideoId = new Map<string, Stream>();
  for (const s of snapshot.streams) {
    if (!s.participantIds.includes(liver.id) && s.hostLiverId !== liver.id) continue;
    const mediaFormat = resolveMergedMediaFormat({
      primary: s.mediaFormat,
      title: s.title,
      streamType: s.streamType,
    });
    byVideoId.set(s.youtubeVideoId, { ...s, mediaFormat });
  }

  let source: "d1+snapshot" | "snapshot" = "snapshot";
  if (c.env.DB) {
    interface D1MediaRow {
      id: string;
      youtube_video_id: string;
      title: string;
      description: string | null;
      host_liver_id: string;
      participant_ids_json: string | null;
      published_at: string;
      scheduled_at: string | null;
      status: string;
      stream_type: string;
      media_format?: string | null;
      game_tag: string | null;
      event_id: string | null;
      added_via: string | null;
    }

    try {
      let rows: D1MediaRow[] = [];
      try {
        const res = await c.env.DB.prepare(
          `SELECT id, youtube_video_id, title, description, host_liver_id, participant_ids_json,
                  published_at, scheduled_at, status, stream_type, media_format, game_tag, event_id, added_via
           FROM streams
           WHERE host_liver_id = ? AND is_members_only = 0
           ORDER BY published_at DESC
           LIMIT 300`
        )
          .bind(liver.id)
          .all<D1MediaRow>();
        rows = res.results ?? [];
      } catch (colErr) {
        if (/no such column:\s*media_format/i.test(String(colErr))) {
          const fallback = await c.env.DB.prepare(
            `SELECT id, youtube_video_id, title, description, host_liver_id, participant_ids_json,
                    published_at, scheduled_at, status, stream_type, game_tag, event_id, added_via
             FROM streams
             WHERE host_liver_id = ? AND is_members_only = 0
             ORDER BY published_at DESC
             LIMIT 300`
          )
            .bind(liver.id)
            .all<D1MediaRow>();
          rows = fallback.results ?? [];
        } else {
          throw colErr;
        }
      }

      source = "d1+snapshot";
      for (const row of rows) {
        if (!row.youtube_video_id || !row.title) continue;
        const cleanDesc = (row.description ?? "").slice(0, 600);
        if (isMembersOnlyStream({ title: row.title, description: cleanDesc })) continue;

        let participantIds: string[] = [row.host_liver_id];
        if (row.participant_ids_json) {
          try {
            const parsed = JSON.parse(row.participant_ids_json);
            if (Array.isArray(parsed) && parsed.length > 0) {
              participantIds = parsed.filter((x): x is string => typeof x === "string");
            }
          } catch {
            // keep host-only fallback
          }
        }
        if (!participantIds.includes(row.host_liver_id)) {
          participantIds = [row.host_liver_id, ...participantIds];
        }

        const existing = byVideoId.get(row.youtube_video_id);
        if (existing) {
          // Prefer snapshot's richer participant/game metadata, fill mediaFormat from D1 when explicit
          const d1Format: MediaFormat | undefined =
            row.media_format === "video" ||
            row.media_format === "short" ||
            row.media_format === "stream"
              ? row.media_format
              : undefined;
          const mergedFormat = resolveMergedMediaFormat({
            primary: d1Format,
            secondary: existing.mediaFormat,
            title: existing.title,
            streamType: existing.streamType,
          });
          byVideoId.set(row.youtube_video_id, {
            ...existing,
            mediaFormat: mergedFormat,
          });
          continue;
        }

        const d1Format: MediaFormat | undefined =
          row.media_format === "video" ||
          row.media_format === "short" ||
          row.media_format === "stream"
            ? row.media_format
            : undefined;
        const status: Stream["status"] =
          row.status === "live" || row.status === "upcoming" || row.status === "unavailable"
            ? row.status
            : "archive";
        const addedVia: Stream["addedVia"] =
          row.added_via === "community_loop_c" || row.added_via === "master"
            ? row.added_via
            : "auto_sync";
        const streamType = inferStreamType(
          row.title,
          participantIds.length,
          addedVia === "auto_sync" ? undefined : row.stream_type
        );
        const gameTag = inferGameTag(
          row.title,
          addedVia === "auto_sync" ? undefined : row.game_tag,
          streamType,
          {
            publishedAt: row.published_at,
            hostLiverId: row.host_liver_id,
            description: cleanDesc,
          }
        );
        const mediaFormat = resolveMergedMediaFormat({
          primary: d1Format,
          title: row.title,
          streamType,
        });

        byVideoId.set(row.youtube_video_id, {
          id: row.id || `yt-${row.youtube_video_id}`,
          youtubeVideoId: row.youtube_video_id,
          title: row.title,
          description: cleanDesc,
          hostLiverId: row.host_liver_id,
          participantIds,
          publishedAt: row.published_at,
          ...(row.scheduled_at ? { scheduledAt: row.scheduled_at } : {}),
          status,
          streamType,
          mediaFormat,
          ...(gameTag ? { gameTag } : {}),
          ...(row.event_id ? { eventId: row.event_id } : {}),
          isMembersOnly: false,
          addedVia,
        });
      }
    } catch (err) {
      console.warn(JSON.stringify({ event: "liver_media_d1_fallback", liverId: liver.id, error: String(err) }));
    }
  }

  const allItems = Array.from(byVideoId.values()).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );

  const counts = {
    all: allItems.length,
    stream: 0,
    video: 0,
    short: 0,
    host: 0,
    guest: 0,
    collab: 0,
  };
  for (const item of allItems) {
    const fmt = item.mediaFormat ?? "stream";
    counts[fmt] += 1;
    if (item.hostLiverId === liver.id) counts.host += 1;
    else counts.guest += 1;
    if (item.participantIds.length >= 2) counts.collab += 1;
  }

  const filtered =
    formatFilter === "all"
      ? allItems
      : allItems.filter((item) => (item.mediaFormat ?? "stream") === formatFilter);

  return c.json(
    {
      liverId: liver.id,
      slug: liver.slug,
      source,
      counts,
      total: filtered.length,
      items: filtered.slice(offset, offset + limit),
    },
    200,
    { "Cache-Control": "public, max-age=60, stale-while-revalidate=180" }
  );
});

app.get("/api/units", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  return c.json({
    version: snapshot.version,
    groups: snapshot.groups,
  });
});

app.get("/api/units/:slug", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const slug = c.req.param("slug");
  const group = snapshot.groups.find((g) => g.slug === slug || g.id === slug);
  if (!group) {
    return c.json({ error: "Unit not found" }, 404);
  }
  const memberSet = new Set(group.memberIds);
  const members = group.memberIds
    .map((id) => snapshot.livers.find((l) => l.id === id))
    .filter(Boolean);
  const edges = snapshot.edges.filter(
    (e) => memberSet.has(e.source) && memberSet.has(e.target)
  );
  const memberStreams = snapshot.streams
    .filter((s) => s.participantIds.some((id) => memberSet.has(id)))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const unitCollabStreams = memberStreams.filter(
    (s) => s.participantIds.filter((id) => memberSet.has(id)).length >= 2
  );
  return c.json({
    group,
    members,
    edges,
    unitCollabStreams,
    memberStreams,
  });
});

app.get("/api/events", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  return c.json({
    version: snapshot.version,
    events: snapshot.events,
  });
});

app.get("/api/events/:slug", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const slug = c.req.param("slug");
  const event = snapshot.events.find((e) => e.slug === slug || e.id === slug);
  if (!event) {
    return c.json({ error: "Event not found" }, 404);
  }
  const participantSet = new Set(event.participantIds);
  const participants = event.participantIds
    .map((id) => snapshot.livers.find((l) => l.id === id))
    .filter(Boolean);
  const edges = snapshot.edges.filter(
    (e) => participantSet.has(e.source) && participantSet.has(e.target)
  );
  const taggedStreams = snapshot.streams
    .filter((s) => s.eventId === event.id)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const participantCollabStreams = snapshot.streams
    .filter((s) => s.participantIds.filter((id) => participantSet.has(id)).length >= 2)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return c.json({
    event,
    participants,
    edges,
    taggedStreams,
    participantCollabStreams,
  });
});

app.get("/api/streams", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const limitRaw = Number(c.req.query("limit") ?? "30");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.floor(limitRaw)), 100) : 30;
  const liverId = c.req.query("liverId") ?? "";
  const type = c.req.query("type") ?? "";

  const streams = snapshot.streams
    .filter((s) => {
      if (liverId && !s.participantIds.includes(liverId) && s.hostLiverId !== liverId) return false;
      if (type && s.streamType !== type) return false;
      return true;
    })
    .slice()
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, limit);

  return c.json({
    version: snapshot.version,
    total: snapshot.streams.length,
    streams,
  });
});

app.get("/api/streams/:id", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const id = c.req.param("id");
  const stream = snapshot.streams.find((s) => s.id === id || s.youtubeVideoId === id);
  if (!stream) {
    return c.json({ error: "Stream not found" }, 404);
  }

  const host = snapshot.livers.find((l) => l.id === stream.hostLiverId) ?? null;
  const participants = stream.participantIds
    .map((pid) => snapshot.livers.find((l) => l.id === pid))
    .filter(Boolean);
  const event = stream.eventId
    ? (snapshot.events.find((e) => e.id === stream.eventId) ?? null)
    : null;
  const pSet = new Set(stream.participantIds);
  const sharedGroups = snapshot.groups.filter((g) => {
    const overlap = g.memberIds.filter((mid) => pSet.has(mid)).length;
    return overlap >= 2 || (host && g.memberIds.includes(host.id));
  });
  const relatedStreams = snapshot.streams
    .filter(
      (s) =>
        s.id !== stream.id &&
        (s.participantIds.some((pid) => pSet.has(pid)) || s.hostLiverId === stream.hostLiverId)
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 6);

  return c.json({
    stream,
    host,
    participants,
    event,
    sharedGroups,
    relatedStreams,
  });
});

let cachedClipsSnapshot: {
  key: string;
  expiresAt?: number;
  data: ClipsSnapshot;
} | null = null;

async function loadClipsSnapshot(env: Env, requestUrl: string): Promise<ClipsSnapshot> {
  if (env.SNAPSHOTS && env.FLAGS) {
    try {
      const activeKey = await env.FLAGS.get("active_clips_key");
      if (activeKey && cachedClipsSnapshot?.key === activeKey) {
        return cachedClipsSnapshot.data;
      }
      if (activeKey) {
        const obj = await env.SNAPSHOTS.get(activeKey);
        if (obj) {
          const data = (await obj.json()) as ClipsSnapshot;
          cachedClipsSnapshot = { key: activeKey, data };
          return data;
        }
      }
    } catch (err) {
      console.warn(JSON.stringify({ event: "clips_r2_fallback", error: String(err) }));
    }
  }

  if (
    cachedClipsSnapshot?.key === "__assets__" &&
    cachedClipsSnapshot.expiresAt &&
    Date.now() < cachedClipsSnapshot.expiresAt
  ) {
    return cachedClipsSnapshot.data;
  }

  try {
    const res = await env.ASSETS.fetch(new Request(new URL("/data/clips.json", requestUrl)));
    if (res.ok) {
      const data = (await res.json()) as ClipsSnapshot;
      cachedClipsSnapshot = {
        key: "__assets__",
        expiresAt: Date.now() + 60_000,
        data,
      };
      return data;
    }
  } catch (err) {
    console.warn(JSON.stringify({ event: "clips_assets_fallback", error: String(err) }));
  }

  return (
    cachedClipsSnapshot?.data ?? {
      version: "clips-empty",
      generatedAt: new Date().toISOString(),
      stats: {
        totalClips: 0,
        videoClips: 0,
        shortClips: 0,
        clipChannels: 0,
        liverSourcedClips: 0,
        officialChannelSourcedClips: 0,
      },
      officialChannels: [],
      clips: [],
    }
  );
}

interface ClipFilter {
  format?: "all" | ClipMediaFormat;
  sourceKind?: "all" | ClipSourceKind;
  liverId?: string;
  sourceVideoId?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

async function queryClips(env: Env, requestUrl: string, filter: ClipFilter) {
  const clipsSnapshot = await loadClipsSnapshot(env, requestUrl);
  const byVideoId = new Map<string, UnofficialClip>();
  for (const clip of clipsSnapshot.clips) {
    byVideoId.set(clip.youtubeVideoId, clip);
  }

  let source: "d1+snapshot" | "snapshot" = "snapshot";
  if (env.DB) {
    interface D1ClipRow {
      id: string;
      youtube_video_id: string;
      title: string;
      description: string | null;
      media_format: string;
      clip_channel_id: string;
      clip_channel_name: string;
      source_video_id: string;
      source_video_url: string;
      source_channel_id: string;
      source_channel_kind: string;
      source_liver_id: string | null;
      source_official_channel_id: string | null;
      source_stream_id: string | null;
      participant_ids_json: string | null;
      published_at: string;
      game_tag: string | null;
      added_via: string | null;
    }

    try {
      const res = await env.DB.prepare(
        `SELECT id, youtube_video_id, title, description, media_format,
                clip_channel_id, clip_channel_name, source_video_id, source_video_url,
                source_channel_id, source_channel_kind, source_liver_id, source_official_channel_id,
                source_stream_id, participant_ids_json, published_at, game_tag, added_via
         FROM clips
         WHERE is_members_only = 0
         ORDER BY published_at DESC
         LIMIT 500`
      ).all<D1ClipRow>();
      source = "d1+snapshot";
      for (const row of res.results ?? []) {
        if (!row.youtube_video_id || !row.title) continue;
        if (isMembersOnlyStream({ title: row.title, description: row.description ?? "" })) {
          continue;
        }
        if (byVideoId.has(row.youtube_video_id)) continue;
        let participantIds: string[] = [];
        if (row.participant_ids_json) {
          try {
            const parsed = JSON.parse(row.participant_ids_json);
            if (Array.isArray(parsed)) {
              participantIds = parsed.filter((x): x is string => typeof x === "string");
            }
          } catch {
            participantIds = [];
          }
        }
        byVideoId.set(row.youtube_video_id, {
          id: row.id || `clip-${row.youtube_video_id}`,
          youtubeVideoId: row.youtube_video_id,
          title: row.title,
          description: (row.description ?? "").slice(0, 600),
          mediaFormat: row.media_format === "short" ? "short" : "video",
          clipChannelId: row.clip_channel_id,
          clipChannelName: row.clip_channel_name,
          sourceVideoId: row.source_video_id,
          sourceVideoUrl: row.source_video_url,
          sourceChannelId: row.source_channel_id,
          sourceChannelKind:
            row.source_channel_kind === "official_channel" ? "official_channel" : "liver",
          ...(row.source_liver_id ? { sourceLiverId: row.source_liver_id } : {}),
          ...(row.source_official_channel_id
            ? { sourceOfficialChannelId: row.source_official_channel_id }
            : {}),
          ...(row.source_stream_id ? { sourceStreamId: row.source_stream_id } : {}),
          participantIds,
          publishedAt: row.published_at,
          ...(row.game_tag ? { gameTag: row.game_tag } : {}),
          isMembersOnly: false,
          addedVia:
            row.added_via === "poller" || row.added_via === "community_loop_c"
              ? row.added_via
              : "auto_sync",
        });
      }
    } catch (err) {
      if (!/no such table:/i.test(String(err))) {
        console.warn(JSON.stringify({ event: "clips_d1_fallback", error: String(err) }));
      }
    }
  }

  let scoped = Array.from(byVideoId.values()).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
  if (filter.liverId) {
    const lid = filter.liverId;
    scoped = scoped.filter((c) => c.sourceLiverId === lid || c.participantIds.includes(lid));
  }
  if (filter.sourceVideoId) {
    const svid = filter.sourceVideoId;
    scoped = scoped.filter((c) => c.sourceVideoId === svid);
  }

  const counts = {
    all: scoped.length,
    video: 0,
    short: 0,
    liverSourced: 0,
    officialChannelSourced: 0,
  };
  for (const clip of scoped) {
    if (clip.mediaFormat === "short") counts.short += 1;
    else counts.video += 1;
    if (clip.sourceChannelKind === "official_channel") counts.officialChannelSourced += 1;
    else counts.liverSourced += 1;
  }

  let filtered = scoped;
  if (filter.format && filter.format !== "all") {
    filtered = filtered.filter((c) => c.mediaFormat === filter.format);
  }
  if (filter.sourceKind && filter.sourceKind !== "all") {
    filtered = filtered.filter((c) => c.sourceChannelKind === filter.sourceKind);
  }
  if (filter.q && filter.q.trim()) {
    const qLower = filter.q.trim().toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.title.toLowerCase().includes(qLower) ||
        c.clipChannelName.toLowerCase().includes(qLower) ||
        (c.gameTag ?? "").toLowerCase().includes(qLower)
    );
  }

  const limit = Math.min(Math.max(1, Math.floor(filter.limit ?? 48)), 200);
  const offset = Math.max(0, Math.floor(filter.offset ?? 0));

  return {
    version: clipsSnapshot.version,
    source,
    counts,
    total: filtered.length,
    officialChannels: clipsSnapshot.officialChannels,
    items: filtered.slice(offset, offset + limit),
  };
}

app.get("/api/clips", async (c) => {
  const formatParam = c.req.query("format") ?? "all";
  const format: "all" | ClipMediaFormat =
    formatParam === "video" || formatParam === "short" ? formatParam : "all";
  const sourceKindParam = c.req.query("sourceKind") ?? "all";
  const sourceKind: "all" | ClipSourceKind =
    sourceKindParam === "liver" || sourceKindParam === "official_channel"
      ? sourceKindParam
      : "all";
  const limitRaw = Number(c.req.query("limit") ?? "48");
  const offsetRaw = Number(c.req.query("offset") ?? "0");

  const payload = await queryClips(c.env, c.req.url, {
    format,
    sourceKind,
    liverId: c.req.query("liverId") || undefined,
    sourceVideoId: c.req.query("sourceVideoId") || undefined,
    q: c.req.query("q") || undefined,
    limit: Number.isFinite(limitRaw) ? limitRaw : 48,
    offset: Number.isFinite(offsetRaw) ? offsetRaw : 0,
  });

  return c.json(payload, 200, {
    "Cache-Control": "public, max-age=60, stale-while-revalidate=180",
  });
});

app.get("/api/livers/:slug/clips", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const slug = c.req.param("slug");
  const liver = snapshot.livers.find((l) => l.slug === slug || l.id === slug);
  if (!liver) {
    return c.json({ error: "Liver not found" }, 404);
  }
  const formatParam = c.req.query("format") ?? "all";
  const format: "all" | ClipMediaFormat =
    formatParam === "video" || formatParam === "short" ? formatParam : "all";
  const limitRaw = Number(c.req.query("limit") ?? "60");
  const offsetRaw = Number(c.req.query("offset") ?? "0");

  const payload = await queryClips(c.env, c.req.url, {
    format,
    liverId: liver.id,
    limit: Number.isFinite(limitRaw) ? limitRaw : 60,
    offset: Number.isFinite(offsetRaw) ? offsetRaw : 0,
  });

  return c.json(
    { liverId: liver.id, slug: liver.slug, ...payload },
    200,
    { "Cache-Control": "public, max-age=60, stale-while-revalidate=180" }
  );
});

app.get("/api/streams/:id/clips", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const id = c.req.param("id");
  const stream = snapshot.streams.find((s) => s.id === id || s.youtubeVideoId === id);
  const sourceVideoId = stream ? stream.youtubeVideoId : id;
  if (!/^[A-Za-z0-9_-]{11}$/.test(sourceVideoId)) {
    return c.json({ error: "Stream not found" }, 404);
  }

  const payload = await queryClips(c.env, c.req.url, {
    sourceVideoId,
    limit: 60,
    offset: 0,
  });

  return c.json(
    { streamId: stream?.id ?? id, sourceVideoId, ...payload },
    200,
    { "Cache-Control": "public, max-age=60, stale-while-revalidate=180" }
  );
});

let cachedChangelogSnapshot: {
  key: string;
  expiresAt?: number;
  data: ChangelogSnapshot;
} | null = null;

async function loadChangelogSnapshot(env: Env, requestUrl: string): Promise<ChangelogSnapshot> {
  if (env.SNAPSHOTS && env.FLAGS) {
    try {
      const activeKey = await env.FLAGS.get("active_changelog_key");
      if (activeKey && cachedChangelogSnapshot?.key === activeKey) {
        return cachedChangelogSnapshot.data;
      }
      if (activeKey) {
        const obj = await env.SNAPSHOTS.get(activeKey);
        if (obj) {
          const data = (await obj.json()) as ChangelogSnapshot;
          cachedChangelogSnapshot = { key: activeKey, data };
          return data;
        }
      }
    } catch (err) {
      console.warn(JSON.stringify({ event: "changelog_r2_fallback", error: String(err) }));
    }
  }

  if (
    cachedChangelogSnapshot?.key === "__assets__" &&
    cachedChangelogSnapshot.expiresAt &&
    Date.now() < cachedChangelogSnapshot.expiresAt
  ) {
    return cachedChangelogSnapshot.data;
  }

  try {
    const res = await env.ASSETS.fetch(new Request(new URL("/data/changelog.json", requestUrl)));
    if (res.ok) {
      const data = (await res.json()) as ChangelogSnapshot;
      cachedChangelogSnapshot = {
        key: "__assets__",
        expiresAt: Date.now() + 60_000,
        data,
      };
      return data;
    }
  } catch (err) {
    console.warn(JSON.stringify({ event: "changelog_assets_fallback", error: String(err) }));
  }

  return (
    cachedChangelogSnapshot?.data ?? {
      version: "changelog-empty",
      generatedAt: new Date().toISOString(),
      inventory: {
        totalLivers: 0,
        activeLivers: 0,
        graduatedLivers: 0,
        totalGroups: 0,
        totalEvents: 0,
        totalRelations: 0,
        totalStreams: 0,
        totalOfficialChannels: 0,
        totalClips: 0,
        totalEdges: 0,
      },
      stats: {
        totalSiteUpdates: 0,
        totalDataChanges: 0,
        latestLoopNumber: 0,
        latestUpdateDate: new Date().toISOString().slice(0, 10),
      },
      siteUpdates: [],
      dataChanges: [],
      dailyAutoIngestion: [],
      communityReflections: [],
    }
  );
}

app.get("/api/changelog", async (c) => {
  const base = await loadChangelogSnapshot(c.env, c.req.url);
  let liveFeed:
    | {
        d1Streams?: number;
        d1Clips?: number;
        recentStreams: Array<{
          id: string;
          title: string;
          publishedAt: string;
          updatedAt: string;
          mediaFormat: string;
          hostLiverId: string;
        }>;
        recentClips: Array<{
          id: string;
          title: string;
          publishedAt: string;
          updatedAt: string;
          mediaFormat: string;
          clipChannelName: string;
          sourceVideoUrl: string;
          youtubeVideoId: string;
        }>;
      }
    | undefined;
  let communityReflections: CommunityReflectionItem[] = [...base.communityReflections];

  if (c.env.DB) {
    try {
      const streamCountRow = await c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM streams").first<{
        cnt: number;
      }>();
      const recentStreamRows = await c.env.DB.prepare(
        `SELECT id, title, published_at, updated_at, host_liver_id
         FROM streams
         WHERE is_members_only = 0
         ORDER BY updated_at DESC, published_at DESC
         LIMIT 8`
      ).all<{
        id: string;
        title: string;
        published_at: string;
        updated_at: string;
        host_liver_id: string;
      }>();

      let d1Clips: number | undefined;
      let recentClips: NonNullable<typeof liveFeed>["recentClips"] = [];
      try {
        const clipCountRow = await c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM clips").first<{
          cnt: number;
        }>();
        d1Clips = Number(clipCountRow?.cnt ?? 0);
        const clipRows = await c.env.DB.prepare(
          `SELECT id, youtube_video_id, title, media_format, clip_channel_name, source_video_url, published_at, updated_at
           FROM clips
           WHERE is_members_only = 0
           ORDER BY updated_at DESC, published_at DESC
           LIMIT 8`
        ).all<{
          id: string;
          youtube_video_id: string;
          title: string;
          media_format: string;
          clip_channel_name: string;
          source_video_url: string;
          published_at: string;
          updated_at: string;
        }>();
        recentClips = (clipRows.results ?? []).map((row) => ({
          id: row.id,
          youtubeVideoId: row.youtube_video_id,
          title: row.title,
          mediaFormat: row.media_format,
          clipChannelName: row.clip_channel_name,
          sourceVideoUrl: row.source_video_url,
          publishedAt: row.published_at,
          updatedAt: row.updated_at,
        }));
      } catch {
        // clips table not migrated yet
      }

      liveFeed = {
        d1Streams: Number(streamCountRow?.cnt ?? 0),
        ...(d1Clips !== undefined ? { d1Clips } : {}),
        recentStreams: (recentStreamRows.results ?? []).map((row) => ({
          id: row.id,
          title: row.title,
          publishedAt: row.published_at,
          updatedAt: row.updated_at,
          mediaFormat: "stream",
          hostLiverId: row.host_liver_id,
        })),
        recentClips,
      };

      // Only expose approved & reflected Loop C items (never rejected/held/pending/client_id_hash)
      const subRows = await c.env.DB.prepare(
        `SELECT id, text_content, category, pr_url, created_at
         FROM submissions
         WHERE decision = 'approve_for_research'
           AND research_status IN ('verified_tier1', 'pr_created_tier2')
           AND text_content IS NOT NULL
         ORDER BY created_at DESC
         LIMIT 15`
      ).all<{
        id: string;
        text_content: string;
        category: string;
        pr_url: string | null;
        created_at: string;
      }>();

      const fromD1: CommunityReflectionItem[] = (subRows.results ?? []).map((row) => ({
        id: `d1-${row.id}`,
        date: row.created_at,
        title: row.text_content.slice(0, 120),
        category: row.category,
        source: "d1_submission",
        ...(row.pr_url ? { prUrl: row.pr_url } : {}),
      }));
      if (fromD1.length > 0) {
        communityReflections = [...fromD1, ...communityReflections]
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 25);
      }
    } catch (err) {
      console.warn(JSON.stringify({ event: "changelog_d1_fallback", error: String(err) }));
    }
  }

  return c.json(
    {
      ...base,
      communityReflections,
      ...(liveFeed ? { liveFeed } : {}),
    },
    200,
    { "Cache-Control": "public, max-age=120, stale-while-revalidate=300" }
  );
});

let cachedMetricsSnapshot: {
  key: string;
  expiresAt?: number;
  data: MetricsSnapshot;
} | null = null;

async function loadMetricsSnapshot(env: Env, requestUrl: string): Promise<MetricsSnapshot> {
  if (env.SNAPSHOTS && env.FLAGS) {
    try {
      const activeKey = await env.FLAGS.get("active_metrics_key");
      if (activeKey && cachedMetricsSnapshot?.key === activeKey) {
        return cachedMetricsSnapshot.data;
      }
      if (activeKey) {
        const obj = await env.SNAPSHOTS.get(activeKey);
        if (obj) {
          const data = (await obj.json()) as MetricsSnapshot;
          cachedMetricsSnapshot = { key: activeKey, data };
          return data;
        }
      }
    } catch (err) {
      console.warn(JSON.stringify({ event: "metrics_r2_fallback", error: String(err) }));
    }
  }

  if (
    cachedMetricsSnapshot?.key === "__assets__" &&
    cachedMetricsSnapshot.expiresAt &&
    Date.now() < cachedMetricsSnapshot.expiresAt
  ) {
    return cachedMetricsSnapshot.data;
  }

  try {
    const res = await env.ASSETS.fetch(new Request(new URL("/data/metrics.json", requestUrl)));
    if (res.ok) {
      const data = (await res.json()) as MetricsSnapshot;
      cachedMetricsSnapshot = {
        key: "__assets__",
        expiresAt: Date.now() + 60_000,
        data,
      };
      return data;
    }
  } catch (err) {
    console.warn(JSON.stringify({ event: "metrics_assets_fallback", error: String(err) }));
  }

  return (
    cachedMetricsSnapshot?.data ??
    buildMetricsSnapshot([], { version: "metrics-empty", fxRatesBaseJpy: DEFAULT_FX_RATES_TO_JPY })
  );
}

async function loadMergedMetricsSnapshot(env: Env, requestUrl: string): Promise<MetricsSnapshot> {
  const base = await loadMetricsSnapshot(env, requestUrl);
  if (!env.DB) return base;

  interface D1MetricRow {
    youtube_video_id: string;
    stream_id: string;
    host_liver_id: string;
    title: string;
    published_at: string;
    media_format: string;
    view_count: number;
    like_count: number | null;
    duration_seconds: number | null;
    chat_replay_status: string;
    chat_message_count: number;
    super_chat_count: number;
    super_sticker_count: number;
    super_chat_amount_jpy: number;
    currency_breakdown_json: string | null;
    membership_gift_count: number;
    membership_gift_events: number;
    membership_join_count: number;
    replay_pages_scanned: number;
    collected_at: string;
  }

  try {
    const res = await env.DB.prepare(
      `SELECT youtube_video_id, stream_id, host_liver_id, title, published_at, media_format,
              view_count, like_count, duration_seconds, chat_replay_status, chat_message_count,
              super_chat_count, super_sticker_count, super_chat_amount_jpy, currency_breakdown_json,
              membership_gift_count, membership_gift_events, membership_join_count,
              replay_pages_scanned, collected_at
       FROM stream_metrics
       ORDER BY published_at DESC
       LIMIT 2000`
    ).all<D1MetricRow>();

    const rows = res.results ?? [];
    if (rows.length === 0) return base;

    const merged = new Map<string, StreamMetrics>(
      base.streams.map((s) => [s.youtubeVideoId, s])
    );
    for (const row of rows) {
      let currencyBreakdown: Record<string, number> = {};
      if (row.currency_breakdown_json) {
        try {
          const parsed = JSON.parse(row.currency_breakdown_json);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            currencyBreakdown = parsed as Record<string, number>;
          }
        } catch {
          currencyBreakdown = {};
        }
      }
      const prev = merged.get(row.youtube_video_id);
      if (prev && prev.collectedAt > row.collected_at) continue;
      merged.set(row.youtube_video_id, {
        youtubeVideoId: row.youtube_video_id,
        streamId: row.stream_id,
        hostLiverId: row.host_liver_id,
        title: row.title,
        publishedAt: row.published_at,
        mediaFormat:
          row.media_format === "video" || row.media_format === "short"
            ? row.media_format
            : "stream",
        viewCount: Number(row.view_count ?? 0),
        ...(row.like_count !== null && row.like_count !== undefined
          ? { likeCount: Number(row.like_count) }
          : {}),
        ...(row.duration_seconds !== null && row.duration_seconds !== undefined
          ? { durationSeconds: Number(row.duration_seconds) }
          : {}),
        chatReplayStatus:
          row.chat_replay_status === "complete" ||
          row.chat_replay_status === "partial" ||
          row.chat_replay_status === "unavailable"
            ? (row.chat_replay_status as ChatReplayStatus)
            : "not_scanned",
        chatMessageCount: Number(row.chat_message_count ?? 0),
        superChatCount: Number(row.super_chat_count ?? 0),
        superStickerCount: Number(row.super_sticker_count ?? 0),
        superChatAmountJpy: Number(row.super_chat_amount_jpy ?? 0),
        currencyBreakdown,
        membershipGiftCount: Number(row.membership_gift_count ?? 0),
        membershipGiftEvents: Number(row.membership_gift_events ?? 0),
        membershipJoinCount: Number(row.membership_join_count ?? 0),
        replayPagesScanned: Number(row.replay_pages_scanned ?? 0),
        collectedAt: row.collected_at,
      });
    }

    return buildMetricsSnapshot(Array.from(merged.values()), {
      version: base.version,
      generatedAt: base.generatedAt,
      fxRatesBaseJpy: base.fxRatesBaseJpy,
    });
  } catch (err) {
    if (!/no such table:/i.test(String(err))) {
      console.warn(JSON.stringify({ event: "metrics_d1_fallback", error: String(err) }));
    }
    return base;
  }
}

app.get("/api/metrics", async (c) => {
  const liverId = c.req.query("liverId")?.trim() || "";
  const full = await loadMergedMetricsSnapshot(c.env, c.req.url);
  if (!liverId) {
    return c.json(full, 200, {
      "Cache-Control": "public, max-age=120, stale-while-revalidate=300",
    });
  }
  const filtered = buildMetricsSnapshot(
    full.streams.filter((s) => s.hostLiverId === liverId),
    {
      version: full.version,
      generatedAt: full.generatedAt,
      fxRatesBaseJpy: full.fxRatesBaseJpy,
    }
  );
  return c.json(filtered, 200, {
    "Cache-Control": "public, max-age=120, stale-while-revalidate=300",
  });
});

app.get("/api/streams/:id/metrics", async (c) => {
  const id = c.req.param("id");
  const full = await loadMergedMetricsSnapshot(c.env, c.req.url);
  const found =
    full.streams.find((s) => s.streamId === id || s.youtubeVideoId === id) ?? null;
  return c.json(
    {
      metrics: found,
      fxRatesBaseJpy: full.fxRatesBaseJpy,
    },
    200,
    { "Cache-Control": "public, max-age=120, stale-while-revalidate=300" }
  );
});

app.get("/api/pairs/:a/:b", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const summary = getPairSummary(snapshot, c.req.param("a"), c.req.param("b"));
  if (!summary) {
    return c.json({ error: "Pair not found" }, 404);
  }
  return c.json(summary);
});

app.post("/api/submissions", async (c) => {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = SubmissionInputSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const input = parsed.data;
  const dryRun = c.req.header("X-Nijina-Dry-Run") === "1";

  const rawClientId = c.req.header("X-Nijina-Client-Id")?.trim() ?? "";
  let clientIdHash: string | null = null;
  if (rawClientId) {
    if (!isValidClientId(rawClientId)) {
      return c.json({ ok: false, error: "無効なブラウザ識別子です。" }, 400);
    }
    clientIdHash = await hashClientId(rawClientId);
  }

  const { contentHash, urlHash } = await computeSubmissionHashes(input.text, input.sourceUrl);

  // Deduplication checks against D1 (skip during smoke-test dry runs)
  if (c.env.DB && !dryRun) {
    interface DuplicateRow {
      id: string;
      decision: TriageDecision;
      research_status: SubmissionResearchStatus;
      reason_ja: string | null;
      research_summary: string | null;
      pr_url: string | null;
      created_at: string;
      client_id_hash: string | null;
    }

    const existingByContent = await c.env.DB.prepare(
      `SELECT id, decision, research_status, reason_ja, research_summary, pr_url, created_at, client_id_hash
       FROM submissions
       WHERE content_hash = ?
       ORDER BY created_at DESC
       LIMIT 1`
    )
      .bind(contentHash)
      .first<DuplicateRow>();

    if (existingByContent) {
      const isSelf = Boolean(clientIdHash && existingByContent.client_id_hash === clientIdHash);
      const isGlobalActive =
        existingByContent.decision === "approve_for_research" &&
        existingByContent.research_status !== "discarded";

      if (isSelf || isGlobalActive) {
        return c.json(
          {
            ok: false,
            duplicate: true,
            duplicateScope: isSelf ? "self" : "global",
            error: isSelf
              ? "同じ内容の情報提供をすでに送信済みです。「自分の投稿履歴」から結果を確認できます。"
              : "同じ内容の情報提供がすでに受付・調査中です。",
            existing: isSelf
              ? {
                  id: existingByContent.id,
                  decision: existingByContent.decision,
                  researchStatus: existingByContent.research_status,
                  reasonJa: existingByContent.reason_ja,
                  prUrl: existingByContent.pr_url,
                  createdAt: existingByContent.created_at,
                }
              : {
                  decision: existingByContent.decision,
                  researchStatus: existingByContent.research_status,
                  createdAt: existingByContent.created_at,
                },
          },
          409
        );
      }
    }

    if (urlHash) {
      const existingByUrl = await c.env.DB.prepare(
        `SELECT id, decision, research_status, reason_ja, pr_url, created_at, client_id_hash
         FROM submissions
         WHERE url_hash = ?
           AND decision = 'approve_for_research'
           AND research_status IN ('pending', 'verified_tier1', 'pr_created_tier2')
         ORDER BY created_at DESC
         LIMIT 1`
      )
        .bind(urlHash)
        .first<Omit<DuplicateRow, "research_summary">>();

      if (existingByUrl) {
        const isSelf = Boolean(clientIdHash && existingByUrl.client_id_hash === clientIdHash);
        return c.json(
          {
            ok: false,
            duplicate: true,
            duplicateScope: isSelf ? "self" : "global",
            error: "この参考URLに関する情報提供はすでに受付・調査中です。",
            existing: isSelf
              ? {
                  id: existingByUrl.id,
                  decision: existingByUrl.decision,
                  researchStatus: existingByUrl.research_status,
                  reasonJa: existingByUrl.reason_ja,
                  prUrl: existingByUrl.pr_url,
                  createdAt: existingByUrl.created_at,
                }
              : {
                  decision: existingByUrl.decision,
                  researchStatus: existingByUrl.research_status,
                  createdAt: existingByUrl.created_at,
                },
          },
          409
        );
      }
    }
  }

  const triage = await evaluateSubmissionWithDecisionsApi(input, c.env.GEMINI_API_KEY);
  const research = await researchApprovedSubmission(input, triage, c.env.GEMINI_API_KEY);

  // Structured audit log (never log raw text when discardRawText is true)
  console.log(
    JSON.stringify({
      event: "loop_c_submission_triage",
      dryRun,
      decision: triage.decision,
      category: triage.category.choice,
      score: triage.actionabilityScore.score,
      violationProb: triage.isGuidelineViolation.probability,
      spamProb: triage.isSpamOrAbuse.probability,
      discardRawText: triage.discardRawText,
      mode: triage.mode,
      tier: research.tier,
    })
  );

  // Persist to D1 if bound in production (skip during smoke-test dry runs)
  const id = `sub-${crypto.randomUUID()}`;
  if (c.env.DB && !dryRun) {
    await c.env.DB.prepare(
      `INSERT INTO submissions (
        id, text_content, source_url, target_liver_ids_json, decision, category,
        actionability_score, violation_prob, spam_prob, related_prob,
        triage_model, triage_mode, research_status,
        client_id_hash, content_hash, url_hash, reason_ja, research_summary, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        triage.discardRawText ? null : input.text,
        triage.discardRawText ? null : input.sourceUrl || null,
        JSON.stringify(input.targetLiverIds),
        triage.decision,
        triage.category.choice,
        triage.actionabilityScore.score,
        triage.isGuidelineViolation.probability,
        triage.isSpamOrAbuse.probability,
        triage.isNijisanjiRelated.probability,
        triage.model,
        triage.mode,
        triage.discardRawText ? "discarded" : "pending",
        clientIdHash,
        contentHash,
        urlHash,
        triage.reasonJa,
        triage.discardRawText ? null : research.summary.slice(0, 600),
        triage.evaluatedAt
      )
      .run();
  }

  return c.json({
    ok: true,
    submissionId: dryRun ? "dry-run" : id,
    triage,
    research,
  });
});

app.get("/api/submissions/mine", async (c) => {
  c.header("Cache-Control", "no-store, private");

  const rawClientId = c.req.header("X-Nijina-Client-Id")?.trim() ?? "";
  if (!isValidClientId(rawClientId)) {
    return c.json({ ok: false, error: "有効なブラウザ識別子が必要です。" }, 400);
  }

  const clientIdHash = await hashClientId(rawClientId);
  if (!c.env.DB) {
    return c.json({ ok: true, submissions: [] satisfies SubmissionHistoryItem[] });
  }

  interface SubmissionHistoryRow {
    id: string;
    text_content: string | null;
    source_url: string | null;
    target_liver_ids_json: string;
    decision: TriageDecision;
    category: SubmissionCategory;
    actionability_score: number;
    research_status: SubmissionResearchStatus;
    reason_ja: string | null;
    research_summary: string | null;
    pr_url: string | null;
    created_at: string;
  }

  const rows = await c.env.DB.prepare(
    `SELECT id, text_content, source_url, target_liver_ids_json, decision, category,
            actionability_score, research_status, reason_ja, research_summary, pr_url, created_at
     FROM submissions
     WHERE client_id_hash = ?
     ORDER BY created_at DESC
     LIMIT 30`
  )
    .bind(clientIdHash)
    .all<SubmissionHistoryRow>();

  const submissions: SubmissionHistoryItem[] = (rows.results ?? []).map((row) => {
    let targetLiverIds: string[] = [];
    try {
      const parsed = JSON.parse(row.target_liver_ids_json);
      if (Array.isArray(parsed)) {
        targetLiverIds = parsed.filter((x): x is string => typeof x === "string");
      }
    } catch {
      targetLiverIds = [];
    }

    const isRejected = row.decision === "reject";
    return {
      id: row.id,
      textPreview: isRejected || !row.text_content ? null : row.text_content.slice(0, 180),
      sourceUrl: isRejected ? null : (row.source_url ?? null),
      targetLiverIds,
      decision: row.decision,
      category: row.category,
      actionabilityScore: Number(row.actionability_score),
      researchStatus: row.research_status,
      reasonJa: row.reason_ja ?? null,
      researchSummary: row.research_summary ?? null,
      prUrl: row.pr_url ?? null,
      createdAt: row.created_at,
    };
  });

  return c.json({ ok: true, submissions });
});

// HTML route SEO injection + static asset fallback (SPA)
app.get("*", async (c) => {
  const url = new URL(c.req.url);
  const pathname = url.pathname;
  const isStaticAsset =
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/data/") ||
    /\.[a-zA-Z0-9]+$/.test(pathname);

  if (pathname.startsWith("/api/")) {
    return c.json({ error: "Not found" }, 404, { "Cache-Control": "no-store" });
  }

  if (isStaticAsset) {
    return c.env.ASSETS.fetch(c.req.raw);
  }

  // Fetch the SPA shell cleanly without conditional headers so we always receive HTML to inject
  const shellRes = await c.env.ASSETS.fetch(
    new Request(new URL("/", c.req.url).toString(), {
      method: "GET",
      headers: { Accept: "text/html" },
    })
  );

  if (!shellRes.ok) {
    return shellRes;
  }

  const contentType = shellRes.headers.get("Content-Type") ?? "";
  if (!contentType.includes("text/html")) {
    return shellRes;
  }

  const snapshot = await loadSnapshot(c.env, c.req.url);
  const meta = buildPageSeoMeta(snapshot, pathname, getCanonicalBaseUrl(c.env));
  const rawHtml = await shellRes.text();
  const html = injectSeoIntoHtml(rawHtml, meta);

  return new Response(html, {
    status: meta.status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": meta.status === 200 ? "public, max-age=300" : "no-store",
      "X-Robots-Tag": meta.robots,
    },
  });
});

// Non-GET fallback to static assets
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
