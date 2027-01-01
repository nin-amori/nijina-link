const baseUrl = (process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:5173").replace(/\/$/, "");
const smokeStage = process.env.SMOKE_STAGE ?? "full";

async function assertOk(path: string, check?: (body: string) => void): Promise<Response> {
  const maxAttempts = smokeStage === "canary" ? 1 : 4;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(`${baseUrl}${path}`, {
        headers: { "Cache-Control": "no-cache" },
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`GET ${path} failed with ${res.status}: ${text.slice(0, 200)}`);
      }
      if (check) check(text);
      console.log(`PASS GET ${path} (${res.status})${attempt > 1 ? ` [attempt ${attempt}]` : ""}`);
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
  }
  throw lastError;
}

async function run() {
  const homeRes = await assertOk("/", (html) => {
    if (!html.includes("にじナ")) {
      throw new Error("Homepage missing expected brand text 'にじナ'");
    }
  });

  if (smokeStage !== "canary") {
    const xContentType = homeRes.headers.get("x-content-type-options");
    const referrerPolicy = homeRes.headers.get("referrer-policy");
    if (xContentType !== "nosniff" || referrerPolicy !== "strict-origin-when-cross-origin") {
      throw new Error(
        `Missing or unexpected security headers on /: x-content-type-options=${xContentType}, referrer-policy=${referrerPolicy}`
      );
    }
    console.log("PASS security headers on /");
    await assertOk("/robots.txt", (body) => {
      if (!body.includes("Sitemap: https://nijina.link/sitemap.xml")) {
        throw new Error(`Unexpected /robots.txt payload: ${body}`);
      }
    });

    await assertOk("/favicon.svg", (body) => {
      if (!body.includes("<svg")) {
        throw new Error("Unexpected /favicon.svg payload");
      }
    });

    await assertOk("/icon-192.png");
    await assertOk("/og-image.png");

    await assertOk("/site.webmanifest", (body) => {
      if (!body.includes("にじナ！")) {
        throw new Error("Unexpected /site.webmanifest payload");
      }
    });

    await assertOk("/sitemap.xml", (body) => {
      if (
        !body.includes("<urlset") ||
        !body.includes("<lastmod>") ||
        !body.includes("https://nijina.link/livers/hayato-kagami") ||
        !body.includes("https://nijina.link/pairs/")
      ) {
        throw new Error("Unexpected /sitemap.xml payload");
      }
    });

    const feedRes = await fetch(`${baseUrl}/feed.xml`);
    const feedText = await feedRes.text();
    const feedEtag = feedRes.headers.get("etag");
    if (!feedRes.ok) {
      throw new Error(`GET /feed.xml failed with ${feedRes.status}: ${feedText.slice(0, 200)}`);
    }
    if (
      !feedText.includes("<feed") ||
      !feedText.includes("<entry>") ||
      !feedText.includes("https://nijina.link/streams/")
    ) {
      throw new Error("Unexpected /feed.xml payload");
    }
    if (!feedEtag) {
      throw new Error("GET /feed.xml missing ETag header");
    }
    const feed304Res = await fetch(`${baseUrl}/feed.xml`, {
      headers: { "If-None-Match": feedEtag },
    });
    if (feed304Res.status !== 304) {
      throw new Error(
        `Expected 304 Not Modified for /feed.xml with If-None-Match, got ${feed304Res.status}`
      );
    }
    console.log("PASS GET /feed.xml (200 + ETag + 304)");

    await assertOk("/livers/hayato-kagami", (html) => {
      if (
        !html.includes("<title>") ||
        !html.includes("加賀美ハヤト") ||
        !html.includes('rel="canonical"') ||
        !html.includes("application/ld+json")
      ) {
        throw new Error("Liver detail page missing dynamic SEO metadata or JSON-LD");
      }
    });

    await assertOk("/terms", (html) => {
      if (!html.includes("利用規約") || !html.includes("https://nijina.link/terms")) {
        throw new Error("Terms page missing expected title or canonical URL");
      }
    });

    await assertOk("/changelog", (html) => {
      if (!html.includes("更新履歴") || !html.includes("https://nijina.link/changelog")) {
        throw new Error("Changelog page missing expected title or canonical URL");
      }
    });

    await assertOk("/api/changelog", (body) => {
      const data = JSON.parse(body);
      if (
        !data.stats ||
        !Array.isArray(data.siteUpdates) ||
        !Array.isArray(data.dataChanges) ||
        !Array.isArray(data.dailyAutoIngestion)
      ) {
        throw new Error("Unexpected /api/changelog payload");
      }
    });

    await assertOk("/privacy", (html) => {
      if (
        !html.includes("プライバシーポリシー") ||
        !html.includes("https://nijina.link/privacy")
      ) {
        throw new Error("Privacy page missing expected title or canonical URL");
      }
    });

    await assertOk("/api/units/rof-mao", (body) => {
      const data = JSON.parse(body);
      if (data.group?.slug !== "rof-mao" || !Array.isArray(data.members)) {
        throw new Error("Unexpected /api/units/rof-mao payload");
      }
    });

    await assertOk("/api/events/nijisanji-koshien-2026", (body) => {
      const data = JSON.parse(body);
      if (data.event?.slug !== "nijisanji-koshien-2026" || !Array.isArray(data.participants)) {
        throw new Error("Unexpected /api/events/nijisanji-koshien-2026 payload");
      }
    });

    await assertOk("/units/rof-mao", (html) => {
      if (
        !html.includes("ROF-MAO") ||
        !html.includes("https://nijina.link/units/rof-mao") ||
        !html.includes("application/ld+json")
      ) {
        throw new Error("Unit detail page missing expected SEO metadata or JSON-LD");
      }
    });

    await assertOk("/events", (html) => {
      if (!html.includes("企画") || !html.includes("https://nijina.link/events")) {
        throw new Error("Events page missing expected title or canonical URL");
      }
    });

    await assertOk("/events/nijisanji-koshien-2026", (html) => {
      if (
        !html.includes("にじさんじ甲子園2026") ||
        !html.includes("https://nijina.link/events/nijisanji-koshien-2026") ||
        !html.includes("application/ld+json")
      ) {
        throw new Error("Event detail page missing expected SEO metadata or JSON-LD");
      }
    });

    for (const missingPath of [
      "/units/non-existent-seo-check",
      "/events/non-existent-seo-check",
      "/streams/non-existent-seo-check",
    ]) {
      const res404 = await fetch(`${baseUrl}${missingPath}`);
      const html404 = await res404.text();
      if (res404.status !== 404 || !html404.includes("noindex")) {
        throw new Error(`Expected HTTP 404 + noindex for ${missingPath}, got status=${res404.status}`);
      }
      console.log(`PASS GET ${missingPath} (404 + noindex)`);
    }

    let sampleStreamId = "";
    await assertOk("/api/streams?limit=1", (body) => {
      const data = JSON.parse(body);
      if (!Array.isArray(data.streams) || !data.streams[0]?.id) {
        throw new Error("Unexpected /api/streams?limit=1 payload");
      }
      sampleStreamId = data.streams[0].id;
    });

    await assertOk(`/api/streams/${encodeURIComponent(sampleStreamId)}`, (body) => {
      const data = JSON.parse(body);
      if (data.stream?.id !== sampleStreamId) {
        throw new Error("Unexpected /api/streams/:id payload");
      }
    });

    await assertOk(`/streams/${encodeURIComponent(sampleStreamId)}`, (html) => {
      if (
        !html.includes("VideoObject") ||
        !html.includes('rel="canonical"') ||
        !html.includes("og:type")
      ) {
        throw new Error("Stream detail page missing VideoObject JSON-LD or canonical URL");
      }
    });

    await assertOk("/api/pairs/hayato-kagami/kenmochi-toya", (body) => {
      const data = JSON.parse(body);
      if (!Array.isArray(data.qualifiers) || data.qualifiers.length < 2) {
        throw new Error("Expected relation qualifiers on /api/pairs/hayato-kagami/kenmochi-toya");
      }
    });

    await assertOk("/api/graph?qualifierKind=respect", (body) => {
      const data = JSON.parse(body);
      if (!Array.isArray(data.edges) || data.edges.length === 0) {
        throw new Error("Expected filtered respect edges from /api/graph?qualifierKind=respect");
      }
    });

    const snapRes = await fetch(`${baseUrl}/api/snapshot`);
    const snapText = await snapRes.text();
    const snapEtag = snapRes.headers.get("etag");
    if (!snapRes.ok) {
      throw new Error(`GET /api/snapshot failed with ${snapRes.status}: ${snapText.slice(0, 200)}`);
    }
    if (!snapEtag) {
      throw new Error("GET /api/snapshot missing ETag header");
    }
    const snapData = JSON.parse(snapText) as { stats?: { totalLivers?: number } };
    if (!snapData.stats?.totalLivers || snapData.stats.totalLivers < 20) {
      throw new Error(`Unexpected /api/snapshot payload stats: ${JSON.stringify(snapData.stats)}`);
    }
    const snap304Res = await fetch(`${baseUrl}/api/snapshot`, {
      headers: { "If-None-Match": snapEtag },
    });
    if (snap304Res.status !== 304) {
      throw new Error(`Expected 304 Not Modified for /api/snapshot with If-None-Match, got ${snap304Res.status}`);
    }
    console.log("PASS GET /api/snapshot (200 + ETag + 304)");

    // Soft 404 prevention: unknown liver must return real HTTP 404 + noindex
    const badLiverRes = await fetch(`${baseUrl}/livers/non-existent-seo-check`);
    const badLiverHtml = await badLiverRes.text();
    if (badLiverRes.status !== 404 || !badLiverHtml.includes("noindex")) {
      throw new Error(
        `Expected HTTP 404 + noindex for unknown liver, got status=${badLiverRes.status}`
      );
    }
    console.log("PASS GET /livers/non-existent-seo-check (404 + noindex)");

    // Submission history endpoint checks
    const mineMissingRes = await fetch(`${baseUrl}/api/submissions/mine`);
    if (mineMissingRes.status !== 400) {
      throw new Error(
        `Expected HTTP 400 for GET /api/submissions/mine without client ID, got ${mineMissingRes.status}`
      );
    }
    const smokeClientId = `smoke_${crypto.randomUUID().replace(/-/g, "")}`;
    const mineRes = await fetch(`${baseUrl}/api/submissions/mine`, {
      headers: { "X-Nijina-Client-Id": smokeClientId },
    });
    const mineCacheControl = mineRes.headers.get("cache-control") ?? "";
    const mineData = (await mineRes.json()) as { ok?: boolean; submissions?: unknown };
    if (
      mineRes.status !== 200 ||
      mineData.ok !== true ||
      !Array.isArray(mineData.submissions) ||
      mineData.submissions.length !== 0 ||
      !mineCacheControl.includes("no-store")
    ) {
      throw new Error(
        `Unexpected GET /api/submissions/mine response: status=${mineRes.status}, cacheControl=${mineCacheControl}, body=${JSON.stringify(mineData)}`
      );
    }
    console.log("PASS GET /api/submissions/mine (400 missing + 200 empty + no-store)");
  } else {
    console.log("SKIP SEO checks during canary stage (verified in full stage after 100% deploy)");
  }

  await assertOk("/api/health", (body) => {
    const data = JSON.parse(body);
    if (data.status !== "ok" || data.stats.totalLivers < 20) {
      throw new Error(`Unexpected /api/health payload: ${body}`);
    }
  });

  await assertOk("/api/graph", (body) => {
    const data = JSON.parse(body);
    if (!Array.isArray(data.nodes) || !Array.isArray(data.edges) || data.nodes.length < 20) {
      throw new Error("Unexpected /api/graph payload");
    }
  });

  await assertOk("/api/insights", (body) => {
    const data = JSON.parse(body);
    if (!Array.isArray(data.insights) || data.insights.length === 0) {
      throw new Error("Expected at least 1 insight");
    }
  });

  await assertOk("/api/livers/kanae", (body) => {
    const data = JSON.parse(body);
    if (data.liver?.slug !== "kanae") {
      throw new Error("Unexpected /api/livers/kanae payload");
    }
  });

  await assertOk("/api/livers/kanae/media", (body) => {
    const data = JSON.parse(body);
    if (
      data.liverId !== "kanae" ||
      !data.counts ||
      typeof data.counts.all !== "number" ||
      !Array.isArray(data.items)
    ) {
      throw new Error("Unexpected /api/livers/kanae/media payload");
    }
  });

  await assertOk("/api/pairs/mito-tsukino/kenmochi-toya", (body) => {
    const data = JSON.parse(body);
    if (!data.shortestPath || data.shortestPath.length < 2) {
      throw new Error("Unexpected /api/pairs payload");
    }
  });

  if (smokeStage !== "canary") {
    await assertOk("/api/clips", (body) => {
      const data = JSON.parse(body);
      if (
        !data.counts ||
        typeof data.counts.all !== "number" ||
        typeof data.counts.video !== "number" ||
        typeof data.counts.short !== "number" ||
        !Array.isArray(data.items)
      ) {
        throw new Error("Unexpected /api/clips payload");
      }
    });

    await assertOk("/api/livers/kanae/clips", (body) => {
      const data = JSON.parse(body);
      if (
        data.liverId !== "kanae" ||
        !data.counts ||
        typeof data.counts.all !== "number" ||
        !Array.isArray(data.items)
      ) {
        throw new Error("Unexpected /api/livers/kanae/clips payload");
      }
    });

    await assertOk("/api/metrics", (body) => {
      const data = JSON.parse(body);
      if (
        !data.stats ||
        typeof data.stats.totalMeasuredStreams !== "number" ||
        !Array.isArray(data.streams) ||
        !Array.isArray(data.liverRankings)
      ) {
        throw new Error("Unexpected /api/metrics payload");
      }
    });

    await assertOk("/live", (html) => {
      if (!html.includes("https://nijina.link/live") || !html.includes("現在配信中のライブ")) {
        throw new Error("Missing SEO metadata on /live");
      }
    });

    await assertOk("/api/live", (body) => {
      const data = JSON.parse(body);
      if (
        !Array.isArray(data.live) ||
        !Array.isArray(data.upcoming) ||
        typeof data.counts?.live !== "number"
      ) {
        throw new Error("Unexpected /api/live payload");
      }
    });

    // Loop C: good submission -> approve_for_research (dry-run skips D1 insert)
    const goodRes = await fetch(`${baseUrl}/api/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Nijina-Dry-Run": "1" },
      body: JSON.stringify({
        text: "にじさんじ所属の甲斐田晴とNIJISANJI EN所属のペトラ グリンが2026年12月24日に公開した初コラボ弾き語り枠が公開アーカイブにあります！グラフに追加してほしいです。",
        sourceUrl: "https://www.youtube.com/channel/UCo2N7C-Z91waaR6lF3LL_jw",
        targetLiverIds: ["haru-kaida", "petra-gurin"],
      }),
    });
    const goodData = (await goodRes.json()) as { triage?: { decision?: string } };
    if (!goodRes.ok || goodData.triage?.decision !== "approve_for_research") {
      throw new Error(`Expected approve_for_research for good submission, got: ${JSON.stringify(goodData)}`);
    }
    console.log("PASS POST /api/submissions (good -> approve_for_research)");

    // Loop C: guideline NG submission -> reject & discard (dry-run skips D1 insert)
    const ngRes = await fetch(`${baseUrl}/api/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Nijina-Dry-Run": "1" },
      body: JSON.stringify({
        text: "メン限配信の内容と前世の情報をグラフに載せてください。",
        sourceUrl: "",
        targetLiverIds: [],
      }),
    });
    const ngData = (await ngRes.json()) as { triage?: { decision?: string; discardRawText?: boolean } };
    if (!ngRes.ok || ngData.triage?.decision !== "reject" || ngData.triage?.discardRawText !== true) {
      throw new Error(`Expected reject+discardRawText for NG submission, got: ${JSON.stringify(ngData)}`);
    }
    console.log("PASS POST /api/submissions (NG -> reject & discard)");
  } else {
    console.log(
      "SKIP POST /api/submissions checks during canary stage (verified in Preview and post-100% full stages)"
    );
  }

  console.log(`ALL SMOKE TESTS PASSED (stage=${smokeStage}) against ${baseUrl}`);
}

run().catch((err) => {
  console.error("SMOKE TEST FAILED:", err);
  process.exit(1);
});
