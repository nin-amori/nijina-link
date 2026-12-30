import type {
  ChangelogCategory,
  ChangelogScope,
  ChangelogSnapshot,
  CommunityReflectionItem,
  DailyAutoIngestionSummary,
  DataChangeEntry,
  DataChangeFileStat,
  DataChangeTarget,
  DataChangeType,
  SiteUpdateEntry,
  Stream,
  UnofficialClip,
} from "@nijina/schema";
import { resolveMergedMediaFormat } from "./extractor.js";

const LOOP_HEADING_RE =
  /^###\s+Loop\s+(\d+)\s*[（(]\s*(\d{4}-\d{2}-\d{2})\s*[）)]\s*[—–-]\s*(.+)$/;

function cleanMarkdownInline(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function inferLoopCategoryAndScope(
  title: string,
  highlights: string[]
): { category: ChangelogCategory; scope: ChangelogScope; tags: string[] } {
  const joined = `${title} ${highlights.join(" ")}`;

  const hasData =
    /ライバー.*拡充|ライバー.*追加|疎結合帯|データ拡充|curated-streams|qualifiers|rss-streams|unofficial-clips|チャンネルID|アバター|切り抜き/.test(
      joined
    );
  const hasSite =
    /ページ.*新設|UI|コンポーネント|バンドル|コード分割|SEO|sitemap|robots|ヘッダー|フッター|モーダル|グラフ画面|統計|検索|Worker|Poller|ワークフロー|CI|Loop [BC]|スモーク|デザイン|ロゴ|アイコン/.test(
      joined
    );
  const hasAccuracy =
    /誤検出|ガード|inferGameTag|ゲームタグ|抽出精度|正規表現|boilerplate|抽出/.test(title);
  const hasFix = /修正|復旧|解消|ロールバック|バグ|掃除|整理|エラー|ENOBUFS|上限/.test(title);
  const hasUi = /UI|デザイン|ロゴ|アイコン|モバイル|折り返し|バッジ|表示|コンポーネント/.test(
    title
  );
  const hasInfra =
    /運用フロー|Poller|ワークフロー|自動化|Node 24|Preview|Shrink Guard|ドリフト|ロールバック|Cloudflare|GitHub|Loop [AB]|D1 還流/.test(
      title
    );
  const hasFeature = /新設|実装|対応|強化|連携|開通|拡充/.test(title);

  let category: ChangelogCategory = "feature";
  if (hasAccuracy) category = "accuracy";
  else if (hasUi && !/拡充/.test(title)) category = "ui";
  else if (hasInfra) category = "infra";
  else if (hasFix && !/拡充|新設/.test(title)) category = "fix";
  else if (/ライバー|疎結合帯|データ拡充|コラボ.*補完|コラボ.*拡充|関係性修飾.*拡充/.test(title)) {
    category = "data";
  } else if (hasFeature) {
    category = "feature";
  }

  let scope: ChangelogScope = "both";
  if (hasData && !hasSite) scope = "data";
  else if (hasSite && !hasData) scope = "site";
  else if (!hasData && !hasSite) scope = category === "data" ? "data" : "site";

  const tags = new Set<string>();
  if (/ライバー|ex-ID|ex-KR|graduation|卒業/i.test(joined)) tags.add("ライバー");
  if (/コラボ|curated-streams|配信|RSS|アーカイブ/i.test(joined)) tags.add("配信・コラボ");
  if (/関係性修飾|qualifiers/i.test(joined)) tags.add("関係性修飾");
  if (/inferGameTag|ゲームタグ/i.test(joined)) tags.add("ゲームタグ");
  if (/切り抜き|unofficial-clips/i.test(joined)) tags.add("切り抜き");
  if (/誤検出|抽出精度|ガード/i.test(joined)) tags.add("抽出精度");
  if (/UI|デザイン|ロゴ|アイコン|モバイル|ヘッダー|フッター/i.test(joined)) tags.add("UI・UX");
  if (/SEO|sitemap|robots|JSON-LD|Feed|Atom/i.test(joined)) tags.add("SEO");
  if (/Loop C|情報提供|Decisions API|Submissions/i.test(joined)) tags.add("Loop C");
  if (/Poller|D1|R2|KV|CI|ワークフロー|Shrink Guard|ロールバック/i.test(joined)) {
    tags.add("インフラ");
  }

  return {
    category,
    scope,
    tags: Array.from(tags).slice(0, 5),
  };
}

export function parseLoopLogMarkdown(markdown: string): SiteUpdateEntry[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const entries: SiteUpdateEntry[] = [];

  let current: { loopNumber: number; date: string; title: string; rawLines: string[] } | null =
    null;

  const flush = () => {
    if (!current) return;
    const highlights: string[] = [];
    let skippingInternalSection = false;

    for (const rawLine of current.rawLines) {
      if (/^---+$/.test(rawLine.trim())) break;
      if (/^##\s+/.test(rawLine)) break;

      const isTopBullet = /^-\s+/.test(rawLine);
      if (isTopBullet) {
        const stripped = rawLine.replace(/^-\s+/, "").trim();
        if (/^\*{0,2}次回候補\*{0,2}/.test(stripped)) {
          skippingInternalSection = true;
          continue;
        }
        skippingInternalSection = false;
        if (/未コミット変更/.test(stripped)) continue;
        const cleaned = cleanMarkdownInline(stripped);
        if (cleaned.length > 0 && highlights.length < 6) {
          highlights.push(cleaned.length > 220 ? `${cleaned.slice(0, 217)}…` : cleaned);
        }
        continue;
      }

      if (skippingInternalSection) continue;
    }

    const cleanTitle = cleanMarkdownInline(current.title);
    const { category, scope, tags } = inferLoopCategoryAndScope(cleanTitle, highlights);
    entries.push({
      id: `loop-${current.loopNumber}`,
      date: current.date,
      title: cleanTitle,
      category,
      scope,
      source: "loop_log",
      loopNumber: current.loopNumber,
      highlights,
      tags,
    });
    current = null;
  };

  for (const line of lines) {
    if (/^##\s+次回改善候補キュー/.test(line)) {
      flush();
      break;
    }
    const match = line.match(LOOP_HEADING_RE);
    if (match) {
      flush();
      current = {
        loopNumber: Number(match[1]),
        date: match[2]!,
        title: match[3]!.trim(),
        rawLines: [],
      };
      continue;
    }
    if (current) {
      current.rawLines.push(line);
    }
  }
  flush();

  return entries.sort((a, b) => (b.loopNumber ?? 0) - (a.loopNumber ?? 0));
}

export function classifyDataPathTarget(filePath: string): DataChangeTarget | null {
  const normalized = filePath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (normalized.startsWith("data/golden-set/") || normalized.startsWith("data/changelog/")) {
    return null;
  }
  if (normalized.startsWith("data/livers/")) return "livers";
  if (normalized.startsWith("data/groups/")) return "groups";
  if (normalized.startsWith("data/events/")) return "events";
  if (normalized.startsWith("data/relations/")) return "relations";
  if (normalized.startsWith("data/streams/")) return "streams";
  if (normalized.startsWith("data/channels/")) return "official_channels";
  if (normalized.startsWith("data/clips/")) return "clips";
  return null;
}

export function inferDataChangeType(
  commitSubject: string,
  files: DataChangeFileStat[]
): DataChangeType {
  const lower = commitSubject.toLowerCase();
  if (/^fix(?:\(|:|\s)/.test(lower) || /修正|誤検出|復旧|remove false/.test(lower)) {
    return "fix";
  }
  if (
    /sync|rss|自動収集|同期/.test(lower) ||
    (files.length > 0 &&
      files.every(
        (f) =>
          f.path.includes("rss-streams.yaml") ||
          f.path.includes("unofficial-clips.yaml") ||
          f.path.includes("clip-channels.yaml")
      ))
  ) {
    return "sync";
  }
  const totalAdd = files.reduce((sum, f) => sum + f.additions, 0);
  const totalDel = files.reduce((sum, f) => sum + f.deletions, 0);
  if (/add|enrich|拡充|追加|補完|新設/.test(lower) || (totalAdd > 0 && totalAdd > totalDel * 2)) {
    return "add";
  }
  return "update";
}

export function extractAddedYamlEntitiesFromDiff(diffText: string, maxItems = 10): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const lines = diffText.split("\n");

  for (const line of lines) {
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    const content = line.slice(1).trim();
    const match = content.match(/^(?:-\s*)?(nameJa|title|labelJa):\s*(.+)$/);
    if (!match?.[2]) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    value = value.replace(/\\"/g, '"').replace(/\s+/g, " ").trim();
    if (!value || value.length < 2) continue;
    if (seen.has(value)) continue;
    seen.add(value);
    found.push(value.length > 60 ? `${value.slice(0, 57)}…` : value);
    if (found.length >= maxItems) break;
  }

  return found;
}

export function buildDailyAutoIngestion(
  streams: Stream[],
  clips: UnofficialClip[],
  maxDays = 21
): DailyAutoIngestionSummary[] {
  const buckets = new Map<string, DailyAutoIngestionSummary>();

  const ensureBucket = (date: string): DailyAutoIngestionSummary => {
    let b = buckets.get(date);
    if (!b) {
      b = {
        date,
        officialStreams: 0,
        officialVideos: 0,
        officialShorts: 0,
        unofficialVideoClips: 0,
        unofficialShortClips: 0,
      };
      buckets.set(date, b);
    }
    return b;
  };

  for (const s of streams) {
    const date = s.publishedAt.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const b = ensureBucket(date);
    const fmt = resolveMergedMediaFormat({
      primary: s.mediaFormat,
      title: s.title,
      streamType: s.streamType,
    });
    if (fmt === "short") b.officialShorts += 1;
    else if (fmt === "video") b.officialVideos += 1;
    else b.officialStreams += 1;
  }

  for (const c of clips) {
    const date = c.publishedAt.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const b = ensureBucket(date);
    if (c.mediaFormat === "short") b.unofficialShortClips += 1;
    else b.unofficialVideoClips += 1;
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, maxDays);
}

export function buildChangelogSnapshot(input: {
  releases: SiteUpdateEntry[];
  loopEntries: SiteUpdateEntry[];
  dataChanges: DataChangeEntry[];
  streams: Stream[];
  clips: UnofficialClip[];
  inventory: ChangelogSnapshot["inventory"];
  version?: string;
  generatedAt?: string;
}): ChangelogSnapshot {
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const datePart = generatedAt.slice(0, 10).replace(/-/g, "");
  const version = input.version ?? `changelog-${datePart}`;

  const seenSiteIds = new Set<string>();
  const siteUpdates = [...input.releases, ...input.loopEntries]
    .filter((entry) => {
      if (seenSiteIds.has(entry.id)) return false;
      seenSiteIds.add(entry.id);
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      if (a.source !== b.source) return a.source === "release" ? -1 : 1;
      return (b.loopNumber ?? 0) - (a.loopNumber ?? 0);
    });

  const seenDataIds = new Set<string>();
  const dataChanges = [...input.dataChanges]
    .filter((entry) => {
      if (seenDataIds.has(entry.id)) return false;
      seenDataIds.add(entry.id);
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const dailyAutoIngestion = buildDailyAutoIngestion(input.streams, input.clips, 21);

  const communityReflections: CommunityReflectionItem[] = input.streams
    .filter((s) => s.addedVia === "community_loop_c")
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 20)
    .map((s) => ({
      id: `stream-${s.id}`,
      date: s.publishedAt,
      title: s.title,
      category: s.streamType,
      source: "stream_dataset" as const,
      streamId: s.id,
    }));

  const latestLoopNumber = input.loopEntries.reduce(
    (max, e) => Math.max(max, e.loopNumber ?? 0),
    0
  );
  const latestUpdateDate =
    siteUpdates[0]?.date ?? dataChanges[0]?.date.slice(0, 10) ?? generatedAt.slice(0, 10);

  return {
    version,
    generatedAt,
    inventory: input.inventory,
    stats: {
      totalSiteUpdates: siteUpdates.length,
      totalDataChanges: dataChanges.length,
      latestLoopNumber,
      latestUpdateDate,
    },
    siteUpdates,
    dataChanges,
    dailyAutoIngestion,
    communityReflections,
  };
}
