const baseUrl = (process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:5173").replace(/\/$/, "");

async function assertOk(path: string, check?: (body: string) => void) {
  const res = await fetch(`${baseUrl}${path}`);
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`GET ${path} failed with ${res.status}: ${text.slice(0, 200)}`);
  }
  if (check) check(text);
  console.log(`PASS GET ${path} (${res.status})`);
}

async function run() {
  await assertOk("/", (html) => {
    if (!html.includes("にじナ")) {
      throw new Error("Homepage missing expected brand text 'にじナ'");
    }
  });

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

  await assertOk("/api/pairs/mito-tsukino/kenmochi-toya", (body) => {
    const data = JSON.parse(body);
    if (!data.shortestPath || data.shortestPath.length < 2) {
      throw new Error("Unexpected /api/pairs payload");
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

  console.log(`ALL SMOKE TESTS PASSED against ${baseUrl}`);
}

run().catch((err) => {
  console.error("SMOKE TEST FAILED:", err);
  process.exit(1);
});
