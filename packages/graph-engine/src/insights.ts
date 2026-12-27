import type { GraphEdge, Insight, MasterDataset } from "@nijina/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(isoA: string, isoB: string): number {
  const a = new Date(isoA).getTime();
  const b = new Date(isoB).getTime();
  return Math.round(Math.abs(b - a) / DAY_MS);
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Generate a deterministic, collision-free ASCII insight ID for any game/topic tag. */
export function toTopicInsightId(topic: string): string {
  const asciiSlug = topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (/^[a-z0-9\s._-]+$/i.test(topic) && asciiSlug.length > 0) {
    return `ins-topic-${asciiSlug}`;
  }
  let hash = 0x811c9dc5;
  for (let i = 0; i < topic.length; i++) {
    hash ^= topic.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, "0");
  return asciiSlug.length > 0 ? `ins-topic-${asciiSlug}-${hex}` : `ins-topic-${hex}`;
}

function nextOccurrenceDays(mmdd: string, referenceDate: string): number | null {
  const refMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDate);
  const bdayMatch = /^(\d{2})-(\d{2})$/.exec(mmdd);
  if (!refMatch || !bdayMatch) return null;

  const refY = Number(refMatch[1]);
  const refM = Number(refMatch[2]);
  const refD = Number(refMatch[3]);
  if (refM < 1 || refM > 12 || refD < 1 || refD > 31) return null;
  const refDate = new Date(Date.UTC(refY, refM - 1, refD));
  if (
    refDate.getUTCFullYear() !== refY ||
    refDate.getUTCMonth() !== refM - 1 ||
    refDate.getUTCDate() !== refD
  ) {
    return null;
  }

  const m = Number(bdayMatch[1]);
  const d = Number(bdayMatch[2]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const checkDate = new Date(Date.UTC(2024, m - 1, d));
  if (checkDate.getUTCMonth() !== m - 1 || checkDate.getUTCDate() !== d) {
    return null;
  }

  const ref = refDate.getTime();
  const targetDayInYear = (year: number): number => {
    const day = m === 2 && d === 29 && !isLeapYear(year) ? 28 : d;
    return Date.UTC(year, m - 1, day);
  };

  let target = targetDayInYear(refY);
  if (target < ref) {
    target = targetDayInYear(refY + 1);
  }
  return Math.round((target - ref) / DAY_MS);
}

export function generateInsights(
  dataset: MasterDataset,
  edges: GraphEdge[],
  referenceDate: string
): Insight[] {
  const liverMap = new Map(dataset.livers.map((l) => [l.id, l]));
  const streamMap = new Map(dataset.streams.map((s) => [s.id, s]));
  const refMs = new Date(`${referenceDate}T23:59:59Z`).getTime();
  const insights: Insight[] = [];

  // 1. First-time collaborations (collabCount === 1, within last 21 days or upcoming)
  for (const edge of edges) {
    if (edge.collabCount !== 1 || edge.streamIds.length !== 1) continue;
    const stream = streamMap.get(edge.streamIds[0]);
    if (!stream || stream.participantIds.length > 2) continue;
    const streamTime = new Date(stream.scheduledAt ?? stream.publishedAt).getTime();
    if (Math.abs(refMs - streamTime) > 21 * DAY_MS) continue;

    const a = liverMap.get(edge.source);
    const b = liverMap.get(edge.target);
    if (!a || !b) continue;

    insights.push({
      id: `ins-first-${edge.id}`,
      kind: "first_collab",
      titleJa: `初コラボ誕生：${a.nameJa} × ${b.nameJa}`,
      titleEn: `First Collab: ${a.nameEn} × ${b.nameEn}`,
      bodyJa: `新しいつながりが生まれました！「${stream.title}」`,
      bodyEn: `A brand-new link formed via "${stream.title}".`,
      liverIds: [a.id, b.id],
      streamId: stream.id,
      occurredAt: stream.scheduledAt ?? stream.publishedAt,
      badge: "NEW COLLAB",
      accentHex: "#EC4899",
    });
  }

  // 2. Long-time reunion (>= 180 days gap between last two collaborations)
  for (const edge of edges) {
    if (edge.collabCount < 2 || edge.streamIds.length < 2) continue;
    const streams = edge.streamIds
      .map((id) => streamMap.get(id))
      .filter((s): s is NonNullable<typeof s> => s !== undefined && s.participantIds.length === 2)
      .sort((x, y) => x.publishedAt.localeCompare(y.publishedAt));

    if (streams.length < 2) continue;
    const latest = streams[streams.length - 1];
    const prev = streams[streams.length - 2];
    const gapDays = daysBetween(prev.publishedAt, latest.publishedAt);
    const latestAgeDays = daysBetween(latest.publishedAt, `${referenceDate}T23:59:59Z`);

    if (gapDays >= 180 && latestAgeDays <= 30) {
      const a = liverMap.get(edge.source);
      const b = liverMap.get(edge.target);
      if (!a || !b) continue;
      const months = Math.max(6, Math.round(gapDays / 30));
      insights.push({
        id: `ins-reunion-${edge.id}`,
        kind: "long_time_reunion",
        titleJa: `お久しぶり再会：${a.nameJa} × ${b.nameJa}`,
        titleEn: `Reunion: ${a.nameEn} × ${b.nameEn}`,
        bodyJa: `約${months}ヶ月ぶり（${gapDays}日ぶり）の2人コラボが実現しました！`,
        bodyEn: `Reunited on stream after ${gapDays} days (~${months} months)!`,
        liverIds: [a.id, b.id],
        streamId: latest.id,
        occurredAt: latest.publishedAt,
        badge: `REUNION ${months}M`,
        accentHex: "#F59E0B",
      });
    }
  }

  // 3. Trending game/topic connecting the most livers in recent 30 days
  const topicLivers = new Map<string, Set<string>>();
  for (const stream of dataset.streams) {
    if (!stream.gameTag) continue;
    if (daysBetween(stream.publishedAt, `${referenceDate}T23:59:59Z`) > 30) continue;
    const set = topicLivers.get(stream.gameTag) ?? new Set<string>();
    for (const pid of stream.participantIds) set.add(pid);
    topicLivers.set(stream.gameTag, set);
  }
  const topTopics = Array.from(topicLivers.entries())
    .filter(([, s]) => s.size >= 2)
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, 2);

  for (const [topic, liverSet] of topTopics) {
    insights.push({
      id: toTopicInsightId(topic),
      kind: "trending_topic",
      titleJa: `話題のハブ：${topic}`,
      titleEn: `Trending Hub: ${topic}`,
      bodyJa: `直近30日で ${liverSet.size} 名のライバーを繋いだ注目トピックです。`,
      bodyEn: `Connected ${liverSet.size} livers across streams in the last 30 days.`,
      liverIds: Array.from(liverSet),
      occurredAt: `${referenceDate}T00:00:00Z`,
      badge: `TREND · ${liverSet.size}名`,
      accentHex: "#06B6D4",
    });
  }

  // 4. Upcoming milestones (birthdays within 35 days)
  for (const liver of dataset.livers) {
    if (liver.status !== "active") continue;
    const inDays = nextOccurrenceDays(liver.birthday, referenceDate);
    if (inDays === null || inDays > 35) continue;
    const isToday = inDays === 0;
    insights.push({
      id: `ins-bday-${liver.id}`,
      kind: "upcoming_milestone",
      titleJa: isToday
        ? `${liver.oshiMark} ${liver.nameJa} 本日お誕生日！`
        : `${liver.oshiMark} ${liver.nameJa} 誕生日まであと ${inDays} 日`,
      titleEn: isToday
        ? `${liver.oshiMark} Happy Birthday ${liver.nameEn}!`
        : `${liver.oshiMark} ${liver.nameEn}'s Birthday in ${inDays} days`,
      bodyJa: `${liver.birthday.replace("-", "/")} はお祝い日！過去のコラボや記念枠を振り返ろう。`,
      bodyEn: `Celebrate on ${liver.birthday}! Explore past milestones and collabs.`,
      liverIds: [liver.id],
      occurredAt: `${referenceDate}T00:00:00Z`,
      badge: isToday ? "HAPPY BIRTHDAY!" : `D-${inDays}`,
      accentHex: liver.colorHex,
    });
  }

  // 5. Recent Loop C community additions
  const communityStreams = dataset.streams.filter((s) => s.addedVia === "community_loop_c");
  for (const stream of communityStreams.slice(0, 2)) {
    const names = stream.participantIds
      .map((id) => liverMap.get(id)?.nameJa)
      .filter(Boolean)
      .join(" × ");
    insights.push({
      id: `ins-community-${stream.id}`,
      kind: "community_update",
      titleJa: `集合知で追加：${names}`,
      titleEn: `Community Update: ${stream.title}`,
      bodyJa: `情報提供 → Decisions API審査 → 裏取り調査を経てグラフに反映されました。`,
      bodyEn: `Verified through Loop C triage & research pipeline.`,
      liverIds: stream.participantIds,
      streamId: stream.id,
      occurredAt: stream.publishedAt,
      badge: "LOOP C VERIFIED",
      accentHex: "#10B981",
    });
  }

  return insights.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}
