import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildGraphSnapshot } from "../src/graph-builder.js";
import { loadMasterDataset } from "../src/loader.js";
import {
  buildPageSeoMeta,
  generateAtomFeedXml,
  generateRobotsTxt,
  generateSitemapXml,
  injectSeoIntoHtml,
} from "../src/seo.js";

const dataDir = resolve(import.meta.dirname, "../../../data");

describe("seo & sitemap engine", () => {
  const dataset = loadMasterDataset(dataDir);
  const snapshot = buildGraphSnapshot(dataset, {
    referenceDate: "2026-12-27",
    generatedAt: "2026-12-27T08:00:00.000Z",
  });

  it("generates valid sitemap XML with zero duplicates and accurate lastmod", () => {
    const xml = generateSitemapXml(snapshot, "https://nijina.link");
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain("</urlset>");

    const locs = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1]);
    expect(locs.length).toBeGreaterThanOrEqual(4 + snapshot.livers.length + 10);

    // Zero duplicate URLs
    expect(new Set(locs).size).toBe(locs.length);

    // Contains core routes and all livers
    expect(locs).toContain("https://nijina.link/");
    expect(locs).toContain("https://nijina.link/graph");
    expect(locs).toContain("https://nijina.link/live");
    expect(locs).toContain("https://nijina.link/schedule");
    expect(locs).toContain("https://nijina.link/livers");
    expect(locs).toContain("https://nijina.link/units");
    expect(locs).toContain("https://nijina.link/events");
    expect(locs).toContain("https://nijina.link/stats");
    expect(locs).toContain("https://nijina.link/changelog");
    expect(locs).toContain("https://nijina.link/units/rof-mao");
    expect(locs).toContain("https://nijina.link/events/nijisanji-koshien-2026");
    expect(locs).toContain("https://nijina.link/terms");

    const sampleStream = snapshot.streams[0]!;
    expect(locs).toContain(
      `https://nijina.link/streams/${encodeURIComponent(sampleStream.id)}`
    );
    expect(locs).toContain("https://nijina.link/privacy");
    for (const liver of snapshot.livers) {
      expect(locs).toContain(`https://nijina.link/livers/${liver.slug}`);
    }

    // All pair URLs are normalized slugA < slugB
    const pairLocs = locs.filter((u) => u.startsWith("https://nijina.link/pairs/"));
    expect(pairLocs.length).toBeGreaterThan(0);
    for (const loc of pairLocs) {
      const parts = loc.replace("https://nijina.link/pairs/", "").split("/");
      expect(parts.length).toBe(2);
      expect(parts[0]! < parts[1]!).toBe(true);
    }

    // Every <url> has a valid ISO <lastmod>
    const lastmods = Array.from(xml.matchAll(/<lastmod>(.*?)<\/lastmod>/g), (m) => m[1]);
    expect(lastmods.length).toBe(locs.length);
    for (const lm of lastmods) {
      expect(Number.isNaN(Date.parse(lm!))).toBe(false);
    }

    // Specific liver with streams uses its latest stream publishedAt rather than generatedAt
    const hayatoStreams = snapshot.streams.filter((s) => s.participantIds.includes("hayato-kagami"));
    if (hayatoStreams.length > 0) {
      const latestMs = Math.max(...hayatoStreams.map((s) => Date.parse(s.publishedAt)));
      const expected = new Date(latestMs).toISOString();
      expect(xml).toContain(
        `<loc>https://nijina.link/livers/hayato-kagami</loc>\n    <lastmod>${expected}</lastmod>`
      );
    }
  });

  it("generates robots.txt pointing to sitemap.xml", () => {
    const robots = generateRobotsTxt("https://nijina.link/");
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Disallow: /api/");
    expect(robots).toContain("Sitemap: https://nijina.link/sitemap.xml");
  });

  it("generates valid Atom feed XML with entry limit and XML escaping", () => {
    const baseStream = snapshot.streams[0]!;
    const latestMs = Math.max(...snapshot.streams.map((s) => Date.parse(s.publishedAt)));
    const newestIso = new Date(latestMs + 60_000).toISOString();
    const escapingTestSnapshot = {
      ...snapshot,
      streams: [
        {
          ...baseStream,
          id: "atom-escape-test",
          title: "コラボ配信 A & B <特別編> #1",
          description: "テスト説明 <script>alert(1)</script> & 詳細",
          publishedAt: newestIso,
          gameTag: "Apex Legends & Friends",
        },
        ...snapshot.streams,
      ],
    };

    const xml = generateAtomFeedXml(escapingTestSnapshot, 10);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom"');
    expect(xml).toContain("<id>https://nijina.link/feed.xml</id>");
    expect(xml).toContain("<updated>2026-12-27T08:00:00.000Z</updated>");
    expect(xml).toContain("https://nijina.link/streams/");
    expect(xml).toContain("</feed>");

    const entries = xml.match(/<entry>/g) ?? [];
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.length).toBeLessThanOrEqual(10);

    expect(xml).toContain("<title>コラボ配信 A &amp; B &lt;特別編&gt; #1</title>");
    expect(xml).toContain('<category term="Apex Legends &amp; Friends"/>');
    expect(xml).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; 詳細");
    expect(xml).not.toContain("<特別編>");
    expect(xml).not.toContain("<script>");
  });

  it("builds dynamic SEO meta and JSON-LD for liver and normalized pair pages", () => {
    const home = buildPageSeoMeta(snapshot, "/");
    expect(home.status).toBe(200);
    expect(home.canonicalUrl).toBe("https://nijina.link/");
    expect(home.ogImage).toBe("https://nijina.link/og-image.png");
    expect(home.description).toContain("ex-ID");
    expect(home.description).toContain("ex-KR");
    expect(home.jsonLd.some((x) => x["@type"] === "WebSite")).toBe(true);

    const graphMeta = buildPageSeoMeta(snapshot, "/graph");
    expect(graphMeta.status).toBe(200);
    expect(graphMeta.description).toContain("ex-ID");
    expect(graphMeta.description).toContain("ex-KR");

    const liver = buildPageSeoMeta(snapshot, "/livers/hayato-kagami");
    expect(liver.status).toBe(200);
    expect(liver.title).toContain("加賀美ハヤト");
    expect(liver.ogType).toBe("profile");
    expect(liver.canonicalUrl).toBe("https://nijina.link/livers/hayato-kagami");
    expect(liver.jsonLd.some((x) => x["@type"] === "Person")).toBe(true);
    expect(liver.jsonLd.some((x) => x["@type"] === "BreadcrumbList")).toBe(true);

    // Pair canonical always normalized slugA < slugB
    const pairAB = buildPageSeoMeta(snapshot, "/pairs/mito-tsukino/kenmochi-toya");
    const pairBA = buildPageSeoMeta(snapshot, "/pairs/kenmochi-toya/mito-tsukino");
    expect(pairAB.status).toBe(200);
    expect(pairBA.status).toBe(200);
    expect(pairAB.canonicalUrl).toBe("https://nijina.link/pairs/kenmochi-toya/mito-tsukino");
    expect(pairBA.canonicalUrl).toBe(pairAB.canonicalUrl);

    const terms = buildPageSeoMeta(snapshot, "/terms");
    expect(terms.status).toBe(200);
    expect(terms.title).toContain("利用規約");
    expect(terms.canonicalUrl).toBe("https://nijina.link/terms");
    expect(terms.jsonLd.some((x) => x["@type"] === "WebPage")).toBe(true);

    const privacy = buildPageSeoMeta(snapshot, "/privacy");
    expect(privacy.status).toBe(200);
    expect(privacy.title).toContain("プライバシーポリシー");
    expect(privacy.canonicalUrl).toBe("https://nijina.link/privacy");
    expect(privacy.jsonLd.some((x) => x["@type"] === "WebPage")).toBe(true);

    const events = buildPageSeoMeta(snapshot, "/events");
    expect(events.status).toBe(200);
    expect(events.title).toContain("大型企画");
    expect(events.canonicalUrl).toBe("https://nijina.link/events");
    expect(events.jsonLd.some((x) => x["@type"] === "CollectionPage")).toBe(true);

    const stats = buildPageSeoMeta(snapshot, "/stats");
    expect(stats.status).toBe(200);
    expect(stats.title).toContain("統計・ランキング");
    expect(stats.description).toContain("ex-ID");
    expect(stats.description).toContain("ex-KR");
    expect(stats.canonicalUrl).toBe("https://nijina.link/stats");
    expect(stats.jsonLd.some((x) => x["@type"] === "CollectionPage")).toBe(true);
    expect(stats.jsonLd.some((x) => x["@type"] === "BreadcrumbList")).toBe(true);

    const live = buildPageSeoMeta(snapshot, "/live");
    expect(live.status).toBe(200);
    expect(live.title).toContain("現在配信中のライブ");
    expect(live.canonicalUrl).toBe("https://nijina.link/live");
    expect(live.jsonLd.some((x) => x["@type"] === "CollectionPage")).toBe(true);
    expect(live.jsonLd.some((x) => x["@type"] === "BreadcrumbList")).toBe(true);

    const changelog = buildPageSeoMeta(snapshot, "/changelog");
    expect(changelog.status).toBe(200);
    expect(changelog.title).toContain("更新履歴");
    expect(changelog.canonicalUrl).toBe("https://nijina.link/changelog");
    expect(changelog.jsonLd.some((x) => x["@type"] === "CollectionPage")).toBe(true);
    expect(changelog.jsonLd.some((x) => x["@type"] === "BreadcrumbList")).toBe(true);

    const livers = buildPageSeoMeta(snapshot, "/livers");
    expect(livers.status).toBe(200);
    expect(livers.title).toContain("ライバー一覧");
    expect(livers.canonicalUrl).toBe("https://nijina.link/livers");
    expect(livers.jsonLd.some((x) => x["@type"] === "CollectionPage")).toBe(true);
    expect(livers.jsonLd.some((x) => x["@type"] === "BreadcrumbList")).toBe(true);

    const unit = buildPageSeoMeta(snapshot, "/units/rof-mao");
    expect(unit.status).toBe(200);
    expect(unit.title).toContain("ROF-MAO");
    expect(unit.canonicalUrl).toBe("https://nijina.link/units/rof-mao");
    expect(unit.jsonLd.some((x) => x["@type"] === "Organization")).toBe(true);

    const ev = buildPageSeoMeta(snapshot, "/events/nijisanji-koshien-2026");
    expect(ev.status).toBe(200);
    expect(ev.title).toContain("にじさんじ甲子園2026");
    expect(ev.canonicalUrl).toBe("https://nijina.link/events/nijisanji-koshien-2026");
    expect(ev.jsonLd.some((x) => x["@type"] === "Event")).toBe(true);

    const sampleStream = snapshot.streams[0]!;
    const st = buildPageSeoMeta(snapshot, `/streams/${sampleStream.id}`);
    expect(st.status).toBe(200);
    expect(st.ogType).toBe("video.other");
    expect(st.canonicalUrl).toBe(
      `https://nijina.link/streams/${encodeURIComponent(sampleStream.id)}`
    );
    expect(st.jsonLd.some((x) => x["@type"] === "VideoObject")).toBe(true);
    expect(st.jsonLd.some((x) => x["@type"] === "BreadcrumbList")).toBe(true);

    const stByYt = buildPageSeoMeta(snapshot, `/streams/${sampleStream.youtubeVideoId}`);
    expect(stByYt.status).toBe(200);
    expect(stByYt.canonicalUrl).toBe(st.canonicalUrl);
  });

  it("returns 404 and noindex for nonexistent liver, pair, or unknown path", () => {
    const badLiver = buildPageSeoMeta(snapshot, "/livers/non-existent-seo-check");
    expect(badLiver.status).toBe(404);
    expect(badLiver.robots).toBe("noindex, nofollow");

    const badPair = buildPageSeoMeta(snapshot, "/pairs/hayato-kagami/does-not-exist");
    expect(badPair.status).toBe(404);
    expect(badPair.robots).toBe("noindex, nofollow");

    const unknown = buildPageSeoMeta(snapshot, "/unknown/path");
    expect(unknown.status).toBe(404);
    expect(unknown.robots).toBe("noindex, nofollow");

    const badUnit = buildPageSeoMeta(snapshot, "/units/non-existent-seo-check");
    expect(badUnit.status).toBe(404);
    expect(badUnit.robots).toBe("noindex, nofollow");

    const badEvent = buildPageSeoMeta(snapshot, "/events/non-existent-seo-check");
    expect(badEvent.status).toBe(404);
    expect(badEvent.robots).toBe("noindex, nofollow");

    const badStream = buildPageSeoMeta(snapshot, "/streams/non-existent-seo-check");
    expect(badStream.status).toBe(404);
    expect(badStream.robots).toBe("noindex, nofollow");
  });

  it("injects escaped SEO tags and JSON-LD without duplicating title or description", () => {
    const baseHtml =
      '<!doctype html><html><head><title>Old</title><meta name="description" content="Old desc" /></head><body></body></html>';
    const meta = buildPageSeoMeta(snapshot, "/livers/hayato-kagami");
    const injected = injectSeoIntoHtml(baseHtml, meta);

    expect(injected.match(/<title>/g)?.length).toBe(1);
    expect(injected.match(/<meta name="description"/g)?.length).toBe(1);
    expect(injected).toContain("加賀美ハヤト");
    expect(injected).toContain('<link rel="canonical" href="https://nijina.link/livers/hayato-kagami" />');
    expect(injected).toContain('<script type="application/ld+json">');

    const homeMeta = buildPageSeoMeta(snapshot, "/");
    const homeInjected = injectSeoIntoHtml(baseHtml, homeMeta);
    expect(homeInjected).toContain('<meta property="og:image" content="https://nijina.link/og-image.png" />');
    expect(homeInjected).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });
});
