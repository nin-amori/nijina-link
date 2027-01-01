import type { GraphSnapshot, Liver } from "@nijina/schema";

export const DEFAULT_SITE_URL = "https://nijina.link";
export const SITE_NAME = "にじナ！";

export interface PageSeoMeta {
  status: 200 | 404;
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: "website" | "profile" | "article" | "video.other";
  ogImage?: string;
  robots: string;
  jsonLd: Array<Record<string, unknown>>;
}

function normalizeBaseUrl(baseUrl = DEFAULT_SITE_URL): string {
  return baseUrl.replace(/\/+$/, "");
}

function normalizePath(pathname: string): string {
  const withoutQuery = pathname.split("?")[0]?.split("#")[0] ?? "/";
  if (!withoutQuery || withoutQuery === "/") return "/";
  const withLeading = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  return withLeading.replace(/\/+$/, "") || "/";
}

function safeDecodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

export function normalizePairSlugs(slugA: string, slugB: string): [string, string] {
  return slugA < slugB ? [slugA, slugB] : [slugB, slugA];
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function safeJsonLdString(data: Record<string, unknown>): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

function pickLatestIsoDate(candidates: Array<string | undefined>, fallback: string): string {
  let best: string | null = null;
  let bestMs = Number.NEGATIVE_INFINITY;

  for (const raw of candidates) {
    if (!raw) continue;
    const ms = Date.parse(raw);
    if (!Number.isNaN(ms) && ms > bestMs) {
      bestMs = ms;
      best = new Date(ms).toISOString();
    }
  }

  if (best) return best;
  const fallbackMs = Date.parse(fallback);
  return Number.isNaN(fallbackMs) ? new Date().toISOString() : new Date(fallbackMs).toISOString();
}

interface SitemapEntry {
  loc: string;
  lastmod: string;
  changefreq: "hourly" | "daily" | "weekly" | "monthly";
  priority: string;
}

export function generateSitemapXml(
  snapshot: GraphSnapshot,
  baseUrl = DEFAULT_SITE_URL
): string {
  const base = normalizeBaseUrl(baseUrl);
  const snapshotLastmod = pickLatestIsoDate([snapshot.generatedAt], snapshot.generatedAt);

  const liverById = new Map<string, Liver>();
  const latestStreamByLiverId = new Map<string, string>();
  const streamPublishedById = new Map<string, string>();

  for (const liver of snapshot.livers) {
    liverById.set(liver.id, liver);
  }

  for (const stream of snapshot.streams) {
    streamPublishedById.set(stream.id, stream.publishedAt);
    const streamMs = Date.parse(stream.publishedAt);
    if (Number.isNaN(streamMs)) continue;

    for (const pid of stream.participantIds) {
      const prev = latestStreamByLiverId.get(pid);
      if (!prev || streamMs > Date.parse(prev)) {
        latestStreamByLiverId.set(pid, stream.publishedAt);
      }
    }
  }

  const entries: SitemapEntry[] = [];
  const seen = new Set<string>();

  const pushEntry = (entry: SitemapEntry) => {
    if (seen.has(entry.loc)) return;
    seen.add(entry.loc);
    entries.push(entry);
  };

  // Core routes
  pushEntry({
    loc: `${base}/`,
    lastmod: snapshotLastmod,
    changefreq: "hourly",
    priority: "1.0",
  });
  pushEntry({
    loc: `${base}/graph`,
    lastmod: snapshotLastmod,
    changefreq: "daily",
    priority: "0.9",
  });
  pushEntry({
    loc: `${base}/live`,
    lastmod: snapshotLastmod,
    changefreq: "hourly",
    priority: "0.95",
  });
  pushEntry({
    loc: `${base}/schedule`,
    lastmod: snapshotLastmod,
    changefreq: "hourly",
    priority: "0.9",
  });
  pushEntry({
    loc: `${base}/livers`,
    lastmod: snapshotLastmod,
    changefreq: "daily",
    priority: "0.85",
  });
  pushEntry({
    loc: `${base}/units`,
    lastmod: snapshotLastmod,
    changefreq: "weekly",
    priority: "0.7",
  });
  pushEntry({
    loc: `${base}/events`,
    lastmod: snapshotLastmod,
    changefreq: "weekly",
    priority: "0.7",
  });
  pushEntry({
    loc: `${base}/stats`,
    lastmod: snapshotLastmod,
    changefreq: "daily",
    priority: "0.8",
  });
  pushEntry({
    loc: `${base}/changelog`,
    lastmod: snapshotLastmod,
    changefreq: "daily",
    priority: "0.7",
  });
  pushEntry({
    loc: `${base}/terms`,
    lastmod: snapshotLastmod,
    changefreq: "monthly",
    priority: "0.3",
  });
  pushEntry({
    loc: `${base}/privacy`,
    lastmod: snapshotLastmod,
    changefreq: "monthly",
    priority: "0.3",
  });

  // Unit detail pages (sorted by slug)
  const sortedGroups = [...snapshot.groups].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const group of sortedGroups) {
    const memberDates = group.memberIds.map((id) => latestStreamByLiverId.get(id));
    pushEntry({
      loc: `${base}/units/${encodeURIComponent(group.slug)}`,
      lastmod: pickLatestIsoDate(memberDates, snapshotLastmod),
      changefreq: "weekly",
      priority: "0.75",
    });
  }

  // Event detail pages (sorted by slug)
  const sortedEvents = [...snapshot.events].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const ev of sortedEvents) {
    const eventStreamDates = snapshot.streams
      .filter((s) => s.eventId === ev.id)
      .map((s) => s.publishedAt);
    pushEntry({
      loc: `${base}/events/${encodeURIComponent(ev.slug)}`,
      lastmod: pickLatestIsoDate([...eventStreamDates, ev.endDate, ev.startDate], snapshotLastmod),
      changefreq: "monthly",
      priority: "0.7",
    });
  }

  // Liver detail pages (sorted by slug for deterministic XML diffs)
  const sortedLivers = [...snapshot.livers].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const liver of sortedLivers) {
    pushEntry({
      loc: `${base}/livers/${encodeURIComponent(liver.slug)}`,
      lastmod: pickLatestIsoDate([latestStreamByLiverId.get(liver.id)], snapshotLastmod),
      changefreq: liver.status === "active" ? "daily" : "monthly",
      priority: "0.8",
    });
  }

  // Pair relation pages (normalized slugA < slugB)
  const pairEntries: SitemapEntry[] = [];
  for (const edge of snapshot.edges) {
    const a = liverById.get(edge.source);
    const b = liverById.get(edge.target);
    if (!a || !b || a.slug === b.slug) continue;
    const [slugA, slugB] = normalizePairSlugs(a.slug, b.slug);
    const loc = `${base}/pairs/${encodeURIComponent(slugA)}/${encodeURIComponent(slugB)}`;
    const edgeStreamDates = edge.streamIds.map((id) => streamPublishedById.get(id));
    pairEntries.push({
      loc,
      lastmod: pickLatestIsoDate([edge.lastCollabAt, ...edgeStreamDates], snapshotLastmod),
      changefreq: "weekly",
      priority: "0.6",
    });
  }
  pairEntries.sort((x, y) => (x.loc < y.loc ? -1 : x.loc > y.loc ? 1 : 0));
  for (const entry of pairEntries) {
    pushEntry(entry);
  }

  // Stream / Video detail pages (sorted by publishedAt desc, then id)
  const sortedStreams = [...snapshot.streams].sort((a, b) => {
    const cmp = b.publishedAt.localeCompare(a.publishedAt);
    if (cmp !== 0) return cmp;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  for (const stream of sortedStreams) {
    pushEntry({
      loc: `${base}/streams/${encodeURIComponent(stream.id)}`,
      lastmod: pickLatestIsoDate([stream.publishedAt], snapshotLastmod),
      changefreq: "monthly",
      priority: "0.65",
    });
  }

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
    lines.push(`    <priority>${entry.priority}</priority>`);
    lines.push("  </url>");
  }

  lines.push("</urlset>");
  return `${lines.join("\n")}\n`;
}

export function generateAtomFeedXml(snapshot: GraphSnapshot, limit = 40): string {
  const maxEntries = Math.max(1, Math.min(limit, 100));
  const liverById = new Map<string, Liver>();
  for (const liver of snapshot.livers) {
    liverById.set(liver.id, liver);
  }

  const publicStreams = snapshot.streams
    .filter((s) => !s.isMembersOnly)
    .slice()
    .sort((a, b) => {
      const cmp = b.publishedAt.localeCompare(a.publishedAt);
      if (cmp !== 0) return cmp;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
    .slice(0, maxEntries);

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ja">',
    `  <id>${DEFAULT_SITE_URL}/feed.xml</id>`,
    "  <title>にじナ！最新公開配信フィード</title>",
    "  <subtitle>にじさんじ非公式ナレッジグラフ＆活動データベースの最新公開配信・動画更新フィード（メンバーシップ限定は除外）</subtitle>",
    `  <link href="${DEFAULT_SITE_URL}/feed.xml" rel="self" type="application/atom+xml"/>`,
    `  <link href="${DEFAULT_SITE_URL}/" rel="alternate" type="text/html"/>`,
    `  <updated>${escapeXml(snapshot.generatedAt)}</updated>`,
  ];

  for (const s of publicStreams) {
    const streamUrl = `${DEFAULT_SITE_URL}/streams/${encodeURIComponent(s.id)}`;
    const host = liverById.get(s.hostLiverId);
    const hostNameJa = host?.nameJa ?? SITE_NAME;
    const participantNames = s.participantIds
      .map((pid) => liverById.get(pid)?.nameJa)
      .filter((name): name is string => Boolean(name))
      .slice(0, 5);

    const summaryParts: string[] = [];
    if (host?.nameJa) {
      summaryParts.push(`主催: ${host.nameJa}`);
    }
    if (participantNames.length > 0) {
      summaryParts.push(`出演: ${participantNames.join("・")}`);
    }
    const descSnippet = s.description.replace(/\s+/g, " ").trim().slice(0, 140);
    if (descSnippet) {
      summaryParts.push(descSnippet);
    }
    const summaryText = summaryParts.join(" / ") || s.title;

    lines.push("  <entry>");
    lines.push(`    <id>${escapeXml(streamUrl)}</id>`);
    lines.push(`    <title>${escapeXml(s.title)}</title>`);
    lines.push(`    <link href="${escapeXml(streamUrl)}" rel="alternate" type="text/html"/>`);
    lines.push(`    <updated>${escapeXml(s.publishedAt)}</updated>`);
    lines.push(`    <published>${escapeXml(s.publishedAt)}</published>`);
    lines.push(`    <author><name>${escapeXml(hostNameJa)}</name></author>`);
    if (s.gameTag) {
      lines.push(`    <category term="${escapeXml(s.gameTag)}"/>`);
    }
    lines.push(`    <summary type="text">${escapeXml(summaryText)}</summary>`);
    lines.push("  </entry>");
  }

  lines.push("</feed>");
  return `${lines.join("\n")}\n`;
}

export function generateRobotsTxt(baseUrl = DEFAULT_SITE_URL): string {
  const base = normalizeBaseUrl(baseUrl);
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "",
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");
}

function buildBreadcrumbList(
  items: Array<{ name: string; url: string }>
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function findLiverBySlugOrId(snapshot: GraphSnapshot, key: string): Liver | undefined {
  return snapshot.livers.find((l) => l.slug === key || l.id === key);
}

export function buildPageSeoMeta(
  snapshot: GraphSnapshot,
  pathname: string,
  baseUrl = DEFAULT_SITE_URL
): PageSeoMeta {
  const base = normalizeBaseUrl(baseUrl);
  const path = normalizePath(pathname);
  const defaultOgImage = `${base}/og-image.png`;

  const defaultDesc =
    "にじさんじの「今」と「つながり」が見える非公式ナレッジグラフ＆活動データベース（JP・EN・ex-ID・ex-KR・卒業ライバー対応）。ANYCOLOR株式会社公式とは無関係です。";

  if (path === "/") {
    return {
      status: 200,
      title: `${SITE_NAME} | にじさんじ非公式ナレッジグラフ＆活動DB`,
      description: defaultDesc,
      canonicalUrl: `${base}/`,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          alternateName: "nijina.link",
          url: `${base}/`,
          inLanguage: "ja",
          description: defaultDesc,
          potentialAction: {
            "@type": "SearchAction",
            target: `${base}/graph?q={search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        },
      ],
    };
  }

  if (path === "/graph") {
    const title = `関係性ナレッジグラフ | ${SITE_NAME}`;
    const description = `にじさんじJP・EN・ex-ID・ex-KR・卒業ライバー計${snapshot.stats.totalLivers}名・${snapshot.stats.totalEdges}本のコラボ・ユニット関係性を探索できる非公式ナレッジグラフ。`;
    const url = `${base}/graph`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "関係性グラフ", url },
        ]),
      ],
    };
  }

  if (path === "/schedule") {
    const title = `配信スケジュール＆アーカイブ | ${SITE_NAME}`;
    const description = `にじさんじライバーの公開配信・コラボ予定・最新アーカイブを横断チェック。推しサークルフィルタ対応（非公式）。`;
    const url = `${base}/schedule`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "スケジュール", url },
        ]),
      ],
    };
  }

  if (path === "/units") {
    const title = `ユニット・期生・グループ一覧 | ${SITE_NAME}`;
    const description = `にじさんじの公式ユニット・期生・JP/EN横断コラボグループ（${snapshot.groups.length}組）のメンバー構成と関係性を一覧表示。`;
    const url = `${base}/units`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "ユニット一覧", url },
        ]),
      ],
    };
  }

  if (path === "/events") {
    const title = `大型企画・イベント一覧 | ${SITE_NAME}`;
    const description = `にじさんじ甲子園・にじさんじGTA・マリカ杯・麻雀杯など、大型箱企画・イベント（${snapshot.events.length}件）の参加ライバーと関係性を一覧表示。`;
    const url = `${base}/events`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "企画一覧", url },
        ]),
      ],
    };
  }

  const unitMatch = path.match(/^\/units\/([^/]+)$/);
  if (unitMatch) {
    const rawSlug = safeDecodeSegment(unitMatch[1]);
    const group = rawSlug
      ? snapshot.groups.find((g) => g.slug === rawSlug || g.id === rawSlug)
      : undefined;
    if (!group) {
      return {
        status: 404,
        title: `ユニットが見つかりません | ${SITE_NAME}`,
        description: "指定されたユニットページは存在しません。",
        canonicalUrl: `${base}${path}`,
        ogType: "website",
        robots: "noindex, nofollow",
        jsonLd: [],
      };
    }

    const url = `${base}/units/${encodeURIComponent(group.slug)}`;
    const memberLivers = group.memberIds
      .map((id) => snapshot.livers.find((l) => l.id === id))
      .filter((l): l is Liver => Boolean(l));
    const title = `${group.nameJa}（${group.nameEn}）のメンバー・コラボ関係性 | ${SITE_NAME}`;
    const descPrefix = group.descriptionJa ? `${group.descriptionJa} ` : "";
    const description = `${descPrefix}${memberLivers.map((l) => l.nameJa).join("・")}の${memberLivers.length}名によるユニット内コラボ履歴と関係性グラフ（非公式）。`;

    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "article",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          name: group.nameJa,
          alternateName: group.nameEn,
          url,
          description,
          ...(group.formedDate ? { foundingDate: group.formedDate } : {}),
          member: memberLivers.map((l) => ({
            "@type": "Person",
            name: l.nameJa,
            url: `${base}/livers/${encodeURIComponent(l.slug)}`,
          })),
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "ユニット一覧", url: `${base}/units` },
          { name: group.nameJa, url },
        ]),
      ],
    };
  }

  const eventMatch = path.match(/^\/events\/([^/]+)$/);
  if (eventMatch) {
    const rawSlug = safeDecodeSegment(eventMatch[1]);
    const ev = rawSlug
      ? snapshot.events.find((e) => e.slug === rawSlug || e.id === rawSlug)
      : undefined;
    if (!ev) {
      return {
        status: 404,
        title: `企画・イベントが見つかりません | ${SITE_NAME}`,
        description: "指定された企画・イベントページは存在しません。",
        canonicalUrl: `${base}${path}`,
        ogType: "website",
        robots: "noindex, nofollow",
        jsonLd: [],
      };
    }

    const url = `${base}/events/${encodeURIComponent(ev.slug)}`;
    const title = `${ev.nameJa} の参加ライバー・関係性・関連配信 | ${SITE_NAME}`;
    const descPrefix = ev.descriptionJa ? `${ev.descriptionJa} ` : "";
    const description = `${descPrefix}参加ライバー${ev.participantIds.length}名の相関グラフと関連アーカイブをまとめた非公式ページ。`;

    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "article",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Event",
          name: ev.nameJa,
          alternateName: ev.nameEn,
          startDate: ev.startDate,
          ...(ev.endDate ? { endDate: ev.endDate } : {}),
          url,
          description,
          eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
          location: {
            "@type": "VirtualLocation",
            url,
          },
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "企画一覧", url: `${base}/events` },
          { name: ev.nameJa, url },
        ]),
      ],
    };
  }

  if (path === "/stats") {
    const title = `統計・ランキング | ${SITE_NAME}`;
    const description = `にじさんじJP・EN・ex-ID・ex-KR・卒業ライバー計${snapshot.stats.totalLivers}名のつながり数・コラボ回数ランキング、注目コラボペア、関係性修飾カテゴリ分布、デビュー年別統計をまとめた非公式ダッシュボード。`;
    const url = `${base}/stats`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "統計・ランキング", url },
        ]),
      ],
    };
  }

  if (path === "/live") {
    const title = `現在配信中のライブ一覧 | ${SITE_NAME}`;
    const description =
      "にじさんじ（JP・EN・ex-ID・ex-KR）および公式チャンネルの現在配信中ライブと直近の配信予定をリアルタイムに近い鮮度で一覧表示（非公式・メン限除外）。";
    const url = `${base}/live`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "現在配信中のライブ", url },
        ]),
      ],
    };
  }

  if (path === "/changelog") {
    const title = `更新履歴・データ変更ログ | ${SITE_NAME}`;
    const description = `にじナ！（nijina.link）のサイト更新履歴、自律改善ログ、ライバー（${snapshot.stats.totalLivers}名）・配信（${snapshot.stats.totalStreams}件）・関係性データ・非公式切り抜きの追加・変更履歴を一覧できます。`;
    const url = `${base}/changelog`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "更新履歴・データ変更ログ", url },
        ]),
      ],
    };
  }

  if (path === "/terms") {
    const title = `利用規約 | ${SITE_NAME}`;
    const description =
      "にじナ！（nijina.link）の利用規約。非公式ファンサイトの位置づけ、著作権・出典明記、情報提供機能（Loop C）のルール、禁止事項、運営者情報（Amori）を記載しています。";
    const url = `${base}/terms`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "利用規約", url },
        ]),
      ],
    };
  }

  if (path === "/privacy") {
    const title = `プライバシーポリシー | ${SITE_NAME}`;
    const description =
      "にじナ！（nijina.link）のプライバシーポリシー。localStorage利用、情報提供フォーム（Gemini API審査・原文破棄ルール）、外部サービス、運営者連絡先（Amori）について記載しています。";
    const url = `${base}/privacy`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "プライバシーポリシー", url },
        ]),
      ],
    };
  }

  if (path === "/livers") {
    const title = `ライバー一覧 | ${SITE_NAME}`;
    const description = `にじさんじJP・EN・ex-ID・ex-KR・卒業ライバー計${snapshot.stats.totalLivers}名を検索・フィルタ・並び替えできる非公式ライバー一覧ディレクトリ。`;
    const url = `${base}/livers`;
    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "website",
      ogImage: defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "ライバー一覧", url },
        ]),
      ],
    };
  }

  const liverMatch = path.match(/^\/livers\/([^/]+)$/);
  if (liverMatch) {
    const rawSlug = safeDecodeSegment(liverMatch[1]);
    const liver = rawSlug ? findLiverBySlugOrId(snapshot, rawSlug) : undefined;
    if (!liver) {
      return {
        status: 404,
        title: `ライバーが見つかりません | ${SITE_NAME}`,
        description: "指定されたライバーページは存在しません。",
        canonicalUrl: `${base}${path}`,
        ogType: "website",
        robots: "noindex, nofollow",
        jsonLd: [],
      };
    }

    const url = `${base}/livers/${encodeURIComponent(liver.slug)}`;
    const statusLabel = liver.status === "graduated" ? "（卒業）" : "";
    const title = `${liver.nameJa}（${liver.nameEn}）${statusLabel} の活動DB・コラボ関係性 | ${SITE_NAME}`;
    const summarySnippet = liver.summaryJa ? `${liver.summaryJa} ` : "";
    const description = `${summarySnippet}${liver.branch}所属・${liver.nameJa}の配信履歴、コラボ関係性、所属ユニットをまとめた非公式データベースページ。`;
    const personLd: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "Person",
      name: liver.nameJa,
      alternateName: [liver.nameEn, ...liver.aliases],
      url,
      description,
      affiliation: {
        "@type": "Organization",
        name: liver.branch === "EN" ? "NIJISANJI EN" : "にじさんじ",
      },
      sameAs: [`https://www.youtube.com/channel/${liver.youtubeChannelId}`],
    };
    if (liver.avatarUrl) {
      personLd.image = liver.avatarUrl;
    }

    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "profile",
      ogImage: liver.avatarUrl ?? defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        personLd,
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "関係性グラフ", url: `${base}/graph` },
          { name: liver.nameJa, url },
        ]),
      ],
    };
  }

  const pairMatch = path.match(/^\/pairs\/([^/]+)\/([^/]+)$/);
  if (pairMatch) {
    const rawA = safeDecodeSegment(pairMatch[1]);
    const rawB = safeDecodeSegment(pairMatch[2]);
    const liverA = rawA ? findLiverBySlugOrId(snapshot, rawA) : undefined;
    const liverB = rawB ? findLiverBySlugOrId(snapshot, rawB) : undefined;

    if (!liverA || !liverB || liverA.id === liverB.id) {
      return {
        status: 404,
        title: `ペア情報が見つかりません | ${SITE_NAME}`,
        description: "指定されたライバー同士の関係性ページは存在しません。",
        canonicalUrl: `${base}${path}`,
        ogType: "website",
        robots: "noindex, nofollow",
        jsonLd: [],
      };
    }

    const [normA, normB] = normalizePairSlugs(liverA.slug, liverB.slug);
    const orderedA = liverA.slug === normA ? liverA : liverB;
    const orderedB = liverA.slug === normA ? liverB : liverA;
    const url = `${base}/pairs/${encodeURIComponent(normA)}/${encodeURIComponent(normB)}`;

    const edge = snapshot.edges.find(
      (e) =>
        (e.source === orderedA.id && e.target === orderedB.id) ||
        (e.source === orderedB.id && e.target === orderedA.id)
    );
    const edgeNote = edge && edge.collabCount > 0 ? `コラボ配信${edge.collabCount}件・` : "";
    const topQualifiers = (edge?.qualifiers ?? []).slice(0, 3).map((q) => q.labelJa);
    const qualNote = topQualifiers.length > 0 ? ` 関係性: ${topQualifiers.join(" / ")}。` : "";
    const title = `${orderedA.nameJa} × ${orderedB.nameJa} の関係性・コラボ履歴 | ${SITE_NAME}`;
    const description = `${orderedA.nameJa}（${orderedA.nameEn}）と${orderedB.nameJa}（${orderedB.nameEn}）の${edgeNote}共通ユニット・最短つながり経路をまとめた非公式ページ。${qualNote}`;

    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "article",
      ogImage: orderedA.avatarUrl ?? orderedB.avatarUrl ?? defaultOgImage,
      robots: "index, follow",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          url,
          description,
          inLanguage: "ja",
        },
        buildBreadcrumbList([
          { name: SITE_NAME, url: `${base}/` },
          { name: "関係性グラフ", url: `${base}/graph` },
          { name: `${orderedA.nameJa} × ${orderedB.nameJa}`, url },
        ]),
      ],
    };
  }

  const streamMatch = path.match(/^\/streams\/([^/]+)$/);
  if (streamMatch) {
    const rawId = safeDecodeSegment(streamMatch[1]);
    const stream = rawId
      ? snapshot.streams.find((s) => s.id === rawId || s.youtubeVideoId === rawId)
      : undefined;
    if (!stream) {
      return {
        status: 404,
        title: `配信・動画が見つかりません | ${SITE_NAME}`,
        description: "指定された配信・動画ページは存在しません。",
        canonicalUrl: `${base}${path}`,
        ogType: "website",
        robots: "noindex, nofollow",
        jsonLd: [],
      };
    }

    const url = `${base}/streams/${encodeURIComponent(stream.id)}`;
    const host = snapshot.livers.find((l) => l.id === stream.hostLiverId);
    const participantNames = stream.participantIds
      .map((id) => snapshot.livers.find((l) => l.id === id)?.nameJa)
      .filter((n): n is string => Boolean(n));
    const isRealYt = /^[A-Za-z0-9_-]{11}$/.test(stream.youtubeVideoId);
    const ogImage = isRealYt
      ? `https://i.ytimg.com/vi/${stream.youtubeVideoId}/hqdefault.jpg`
      : defaultOgImage;
    const title = `${stream.title} | ${host?.nameJa ?? SITE_NAME} | ${SITE_NAME}`;
    const gameNote = stream.gameTag ? `（${stream.gameTag}）` : "";
    const castNote =
      participantNames.length > 0 ? `出演: ${participantNames.join("・")}。` : "";
    const descSnippet = stream.description.trim().slice(0, 110);
    const description =
      `${castNote}${gameNote}${descSnippet ? ` ${descSnippet}` : ""} にじさんじ公開配信・動画の非公式アーカイブ詳細ページ。`.trim();

    const videoLd: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: stream.title,
      description,
      thumbnailUrl: [ogImage],
      uploadDate: stream.publishedAt,
      url,
      ...(isRealYt
        ? {
            embedUrl: `https://www.youtube-nocookie.com/embed/${stream.youtubeVideoId}`,
            contentUrl: `https://www.youtube.com/watch?v=${stream.youtubeVideoId}`,
          }
        : {}),
      ...(host
        ? {
            author: {
              "@type": "Person",
              name: host.nameJa,
              url: `${base}/livers/${encodeURIComponent(host.slug)}`,
            },
          }
        : {}),
    };

    const breadcrumbs = [{ name: SITE_NAME, url: `${base}/` }];
    if (host) {
      breadcrumbs.push({
        name: host.nameJa,
        url: `${base}/livers/${encodeURIComponent(host.slug)}`,
      });
    } else {
      breadcrumbs.push({ name: "予定・アーカイブ", url: `${base}/schedule` });
    }
    breadcrumbs.push({ name: stream.title, url });

    return {
      status: 200,
      title,
      description,
      canonicalUrl: url,
      ogType: "video.other",
      ogImage,
      robots: "index, follow",
      jsonLd: [videoLd, buildBreadcrumbList(breadcrumbs)],
    };
  }

  return {
    status: 404,
    title: `ページが見つかりません | ${SITE_NAME}`,
    description: "お探しのページは存在しないか、移動された可能性があります。",
    canonicalUrl: `${base}${path}`,
    ogType: "website",
    robots: "noindex, nofollow",
    jsonLd: [],
  };
}

export function injectSeoIntoHtml(html: string, meta: PageSeoMeta): string {
  const escapedTitle = escapeHtml(meta.title);
  const escapedDesc = escapeHtml(meta.description);
  const escapedCanonical = escapeHtml(meta.canonicalUrl);
  const escapedRobots = escapeHtml(meta.robots);

  const extraTags: string[] = [
    `<meta name="robots" content="${escapedRobots}" />`,
    `<link rel="canonical" href="${escapedCanonical}" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:locale" content="ja_JP" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:title" content="${escapedTitle}" />`,
    `<meta property="og:description" content="${escapedDesc}" />`,
    `<meta property="og:url" content="${escapedCanonical}" />`,
    `<meta name="twitter:card" content="${meta.ogImage ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${escapedTitle}" />`,
    `<meta name="twitter:description" content="${escapedDesc}" />`,
  ];

  if (meta.ogImage) {
    const escapedImg = escapeHtml(meta.ogImage);
    extraTags.push(`<meta property="og:image" content="${escapedImg}" />`);
    extraTags.push(`<meta name="twitter:image" content="${escapedImg}" />`);
  }

  for (const ld of meta.jsonLd) {
    extraTags.push(`<script type="application/ld+json">${safeJsonLdString(ld)}</script>`);
  }

  let output = html;
  if (/<title>[\s\S]*?<\/title>/i.test(output)) {
    output = output.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapedTitle}</title>`);
  } else {
    extraTags.unshift(`<title>${escapedTitle}</title>`);
  }

  const descTag = `<meta name="description" content="${escapedDesc}" />`;
  if (/<meta\s+name=["']description["'][^>]*>/i.test(output)) {
    output = output.replace(/<meta\s+name=["']description["'][^>]*>/i, () => descTag);
  } else {
    extraTags.unshift(descTag);
  }

  const injection = `    ${extraTags.join("\n    ")}\n`;
  if (/<\/head>/i.test(output)) {
    return output.replace(/<\/head>/i, () => `${injection}  </head>`);
  }
  return `${output}\n${injection}`;
}
