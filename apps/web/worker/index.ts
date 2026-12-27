import { Hono } from "hono";
import {
  SubmissionInputSchema,
  type EdgeKind,
  type GraphSnapshot,
} from "@nijina/schema";
import {
  buildPageSeoMeta,
  DEFAULT_SITE_URL,
  evaluateSubmissionWithDecisionsApi,
  generateRobotsTxt,
  generateSitemapXml,
  getOshiCircle,
  getPairSummary,
  injectSeoIntoHtml,
  researchApprovedSubmission,
} from "@nijina/graph-engine";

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
});

app.get("/sitemap.xml", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  const xml = generateSitemapXml(snapshot, getCanonicalBaseUrl(c.env));
  return c.body(xml, 200, {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=600",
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
  const etag = `W/"${snapshot.version}-${snapshot.generatedAt}-${snapshot.stats.totalStreams}"`;

  if (matchesIfNoneMatch(c.req.header("If-None-Match"), etag)) {
    return c.body(null, 304, {
      ETag: etag,
      "Cache-Control": SNAPSHOT_CACHE_CONTROL,
    });
  }

  return c.body(JSON.stringify(snapshot), 200, {
    "Content-Type": "application/json; charset=utf-8",
    ETag: etag,
    "Cache-Control": SNAPSHOT_CACHE_CONTROL,
  });
});

app.get("/api/health", async (c) => {
  const snapshot = await loadSnapshot(c.env, c.req.url);
  let liveTelemetry:
    | {
        d1Streams: number;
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
      const subRows = await c.env.DB.prepare(
        "SELECT decision, COUNT(*) AS cnt FROM submissions GROUP BY decision"
      ).all<{ decision: string; cnt: number }>();
      const byDecision = new Map<string, number>(
        (subRows.results ?? []).map((r) => [r.decision, Number(r.cnt)])
      );
      liveTelemetry = {
        d1Streams: Number(streamRow?.cnt ?? 0),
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

  return c.json({
    version: snapshot.version,
    referenceDate: snapshot.referenceDate,
    streams: upcomingAndLive,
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
  if (c.env.DB && !dryRun) {
    const id = `sub-${crypto.randomUUID()}`;
    await c.env.DB.prepare(
      `INSERT INTO submissions (
        id, text_content, source_url, target_liver_ids_json, decision, category,
        actionability_score, violation_prob, spam_prob, related_prob,
        triage_model, triage_mode, research_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        triage.evaluatedAt
      )
      .run();
  }

  return c.json({
    ok: true,
    dryRun,
    triage,
    research,
  });
});

// HTML route SEO injection + static asset fallback (SPA)
app.get("*", async (c) => {
  const url = new URL(c.req.url);
  const pathname = url.pathname;
  const isStaticAsset =
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/data/") ||
    /\.[a-zA-Z0-9]+$/.test(pathname);

  if (pathname.startsWith("/api/") || isStaticAsset) {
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
