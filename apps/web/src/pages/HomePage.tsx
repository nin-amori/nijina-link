import { ArrowRight, Cake, Compass, Film, Flame, Heart, Network, Radio, Shuffle, Sparkles } from "lucide-react";
import type { GraphEdge, GraphSnapshot, Liver } from "@nijina/schema";
import { getOshiCircle } from "@nijina/graph-engine";
import { useState } from "react";
import { displayName, type Lang } from "../lib/api";
import { StreamCard } from "../components/StreamCard";
import { KnowledgeGraphCanvas } from "../components/KnowledgeGraphCanvas";
import { LiverAvatar } from "../components/LiverAvatar";
import { RelationQualifierBadge } from "../components/RelationQualifierBadge";

interface HomePageProps {
  snapshot: GraphSnapshot;
  lang: Lang;
  oshiIds: string[];
  onNavigate: (path: string) => void;
  onOpenSubmit: (targetIds?: string[]) => void;
}

const MS_PER_DAY = 86_400_000;
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function isValidMonthDay(month: number, day: number): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= DAYS_IN_MONTH[month - 1];
}

function resolveBirthdayUtc(year: number, month: number, day: number): number {
  const resolvedDay = month === 2 && day === 29 && !isLeapYear(year) ? 28 : day;
  return Date.UTC(year, month - 1, resolvedDay);
}

function getDaysUntilBirthday(referenceDate: string, birthday: string): number | null {
  const refMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDate);
  const bdayMatch = /^(\d{2})-(\d{2})$/.exec(birthday);
  if (!refMatch || !bdayMatch) return null;

  const refYear = Number(refMatch[1]);
  const refMonth = Number(refMatch[2]);
  const refDay = Number(refMatch[3]);
  const bMonth = Number(bdayMatch[1]);
  const bDay = Number(bdayMatch[2]);

  if (!isValidMonthDay(refMonth, refDay) || !isValidMonthDay(bMonth, bDay)) return null;

  const refUtc = Date.UTC(refYear, refMonth - 1, refDay);
  const refCheck = new Date(refUtc);
  if (
    refCheck.getUTCFullYear() !== refYear ||
    refCheck.getUTCMonth() !== refMonth - 1 ||
    refCheck.getUTCDate() !== refDay
  ) {
    return null;
  }

  let targetUtc = resolveBirthdayUtc(refYear, bMonth, bDay);
  if (targetUtc < refUtc) {
    targetUtc = resolveBirthdayUtc(refYear + 1, bMonth, bDay);
  }
  const diffDays = Math.round((targetUtc - refUtc) / MS_PER_DAY);
  if (!Number.isFinite(diffDays) || diffDays < 0 || diffDays > 30) return null;
  return diffDays;
}

export function HomePage({ snapshot, lang, oshiIds, onNavigate, onOpenSubmit }: HomePageProps) {
  const [onlyOshiCircle, setOnlyOshiCircle] = useState(false);
  const liverMap = new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l]));
  const oshiCircle = getOshiCircle(snapshot.edges, oshiIds);

  const allLiveAndUpcoming = snapshot.streams
    .filter((s) => s.status === "live" || s.status === "upcoming")
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "live" ? -1 : 1;
      return (a.scheduledAt ?? a.publishedAt).localeCompare(b.scheduledAt ?? b.publishedAt);
    });
  const liveAndUpcoming = allLiveAndUpcoming.filter(
    (s) => !onlyOshiCircle || s.participantIds.some((id) => oshiCircle.has(id))
  );

  const firstAndReunion = snapshot.insights.filter(
    (i) => i.kind === "first_collab" || i.kind === "long_time_reunion"
  );
  const otherInsights = snapshot.insights.filter(
    (i) => i.kind !== "first_collab" && i.kind !== "long_time_reunion"
  );

  // Oshi Discovery: non-oshi livers most strongly connected to user's oshiIds
  const oshiSet = new Set(oshiIds);
  const recMap = new Map<
    string,
    { liver: Liver; viaOshi: Liver; edge: GraphEdge; score: number }
  >();
  for (const edge of snapshot.edges) {
    const srcOshi = oshiSet.has(edge.source);
    const tgtOshi = oshiSet.has(edge.target);
    if (srcOshi === tgtOshi) continue;
    const oshiId = srcOshi ? edge.source : edge.target;
    const recId = srcOshi ? edge.target : edge.source;
    const recLiver = liverMap.get(recId);
    const viaOshi = liverMap.get(oshiId);
    if (!recLiver || !viaOshi) continue;
    const curatedBonus = (edge.qualifiers ?? []).filter((q) => !q.autoDerived).length * 2.5;
    const score = edge.weight + curatedBonus;
    const prev = recMap.get(recId);
    if (!prev || score > prev.score) {
      recMap.set(recId, { liver: recLiver, viaOshi, edge, score });
    }
  }
  const oshiRecommendations = Array.from(recMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  // Latest real YouTube public archive streams
  const latestArchives = snapshot.streams
    .filter((s) => s.status === "archive" && /^[A-Za-z0-9_-]{11}$/.test(s.youtubeVideoId))
    .slice()
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 6);

  // Popular game tags sorted by frequency descending (top 6)
  const gameTagCounts = new Map<string, number>();
  for (const stream of snapshot.streams) {
    const tag = stream.gameTag?.trim();
    if (!tag) continue;
    gameTagCounts.set(tag, (gameTagCounts.get(tag) ?? 0) + 1);
  }
  const popularGameTags = [...gameTagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6);

  const featuredEdges = snapshot.edges.filter(
    (edge) => edge.collabCount >= 1 || (edge.qualifiers && edge.qualifiers.length > 0)
  );
  const candidateEdges = featuredEdges.length > 0 ? featuredEdges : snapshot.edges;

  const handleRandomLiver = () => {
    if (snapshot.livers.length === 0) return;
    const picked = snapshot.livers[Math.floor(Math.random() * snapshot.livers.length)];
    onNavigate(`/livers/${picked.slug}`);
  };

  const handleRandomPair = () => {
    if (candidateEdges.length === 0) return;
    const picked = candidateEdges[Math.floor(Math.random() * candidateEdges.length)];
    const liverA = liverMap.get(picked.source);
    const liverB = liverMap.get(picked.target);
    if (!liverA || !liverB) return;
    onNavigate(`/pairs/${liverA.slug}/${liverB.slug}`);
  };

  const handleRandomUnit = () => {
    if (snapshot.groups.length === 0) return;
    const picked = snapshot.groups[Math.floor(Math.random() * snapshot.groups.length)];
    onNavigate(`/units/${picked.slug}`);
  };

  const handleJumpToGame = (tag: string) => {
    try {
      sessionStorage.setItem("nijina_schedule_game_preset", tag);
    } catch {
      // Ignore storage access errors (e.g. private browsing restrictions)
    }
    onNavigate("/schedule");
  };

  // Active liver birthdays within the next 30 days relative to snapshot.referenceDate
  const upcomingBirthdays = snapshot.livers
    .filter((liver) => liver.status === "active")
    .map((liver) => ({
      liver,
      daysUntil: getDaysUntilBirthday(snapshot.referenceDate, liver.birthday),
    }))
    .filter((entry): entry is { liver: Liver; daysUntil: number } => entry.daysUntil !== null)
    .sort(
      (a, b) =>
        a.daysUntil - b.daysUntil ||
        displayName(a.liver, lang).localeCompare(displayName(b.liver, lang), lang)
    )
    .slice(0, 8);

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-xl sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-pink-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="min-w-0 space-y-5 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-sky-200 ring-1 ring-white/15">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              {lang === "ja"
                ? "JP・EN・ex-ID・ex-KR・卒業ライバー横断ナレッジグラフ"
                : "JP / EN / ex-ID / ex-KR / Graduated Knowledge Graph"}
            </div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              {lang === "ja" ? (
                <>
                  にじさんじの「今」と
                  <span className="bg-gradient-to-r from-sky-300 via-pink-300 to-amber-200 bg-clip-text text-transparent">
                    「つながり」
                  </span>
                  を、ひと目で。
                </>
              ) : (
                <>
                  Explore NIJISANJI&apos;s{" "}
                  <span className="bg-gradient-to-r from-sky-300 via-pink-300 to-amber-200 bg-clip-text text-transparent">
                    Now &amp; Links
                  </span>
                </>
              )}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              {lang === "ja"
                ? "初コラボ誕生・お久しぶり再会・推し圏内スケジュール・A×Bペア年表・最短経路探索を、3つの自律ループと集合知トリアージで育て続ける非公式ファンハブ。"
                : "Track live schedules, first-time collabs, reunions, pair timelines, and shortest paths across the entire community."}
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate("/graph")}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-sky-50"
              >
                <Network className="h-4 w-4 text-indigo-600" />
                {lang === "ja" ? "関係性グラフを開く" : "Open Graph Explorer"}
              </button>
              <button
                onClick={() => onNavigate("/pairs/mito-tsukino/luca-kaneshiro")}
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-white ring-1 ring-white/20 transition hover:bg-white/20"
              >
                {lang === "ja" ? "六次の隔たりを試す" : "Try Shortest Path"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              {[
                { label: lang === "ja" ? "収録ライバー" : "Livers", value: snapshot.stats.totalLivers },
                { label: lang === "ja" ? "関係性エッジ" : "Edges", value: snapshot.stats.totalEdges },
                { label: lang === "ja" ? "公開配信" : "Streams", value: snapshot.stats.totalStreams },
                { label: lang === "ja" ? "卒業記録" : "Graduated", value: snapshot.stats.graduatedLivers },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10"
                >
                  <div className="text-xl font-extrabold text-white">{stat.value}</div>
                  <div className="text-[11px] font-medium text-slate-300">{stat.label}</div>
                </div>
              ))}
            </div>

            <div>
              <a
                href="/stats"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/stats");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-200 transition hover:text-white hover:underline"
              >
                {lang === "ja" ? "統計・ランキングを見る →" : "View Stats & Rankings →"}
              </a>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <KnowledgeGraphCanvas
              nodes={snapshot.nodes}
              edges={snapshot.edges}
              lang={lang}
              darkTheme
              height={320}
              onSelectNode={(node) => {
                if (node) onNavigate(`/livers/${node.slug}`);
              }}
              onSelectEdge={(edge) => {
                if (edge) onNavigate(`/pairs/${edge.source}/${edge.target}`);
              }}
            />
            <p className="mt-2 text-right text-[11px] text-slate-400">
              {lang === "ja"
                ? "ノードクリックで詳細、線クリックでペア年表へ移動"
                : "Click a node for profile or an edge for pair timeline"}
            </p>
          </div>
        </div>
      </section>

      {/* LIVE & Upcoming Schedule with Oshi Circle Filter */}
      {allLiveAndUpcoming.length > 0 && (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Radio className="h-5 w-5 text-rose-500" />
            <h2 className="text-xl font-extrabold text-slate-900">
              {lang === "ja" ? "LIVE・本日の注目スケジュール" : "LIVE & Upcoming Streams"}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setOnlyOshiCircle((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                onlyOshiCircle
                  ? "bg-pink-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-pink-300 hover:text-pink-700"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${onlyOshiCircle ? "fill-white" : "text-pink-500"}`} />
              {lang === "ja"
                ? `マイ推し圏内のみ (${oshiCircle.size}名)`
                : `Oshi Circle (${oshiCircle.size})`}
            </button>
            <button
              onClick={() => onNavigate("/schedule")}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "すべて見る →" : "View all →"}
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {liveAndUpcoming.map((stream) => (
            <StreamCard
              key={stream.id}
              stream={stream}
              liverMap={liverMap}
              lang={lang}
              inOshiCircle={stream.participantIds.some((id) => oshiCircle.has(id))}
              onSelectLiver={(slug) => onNavigate(`/livers/${slug}`)}
              onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
              onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
            />
          ))}
        </div>
        {liveAndUpcoming.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            {lang === "ja"
              ? "現在のマイ推し圏内に該当する予定はありません。ライバー詳細画面からマイ推しを追加できます。"
              : "No streams match your current oshi circle."}
          </div>
        )}
      </section>
      )}

      {/* Upcoming Birthdays (Next 30 Days, Active Livers) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Cake className="h-5 w-5 shrink-0 text-pink-500" />
            <h2 className="text-xl font-extrabold text-slate-900">
              {lang === "ja"
                ? "直近30日の誕生日カレンダー（現役ライバー）"
                : "Upcoming Birthdays (Next 30 Days)"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("/schedule")}
            className="shrink-0 text-xs font-bold text-indigo-600 hover:underline"
          >
            {lang === "ja" ? "誕生日一覧を見る →" : "All birthdays →"}
          </button>
        </div>

        {upcomingBirthdays.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {upcomingBirthdays.map(({ liver, daysUntil }) => {
              const isToday = daysUntil === 0;
              return (
                <button
                  key={liver.id}
                  type="button"
                  onClick={() => onNavigate(`/livers/${liver.slug}`)}
                  className={`flex min-w-0 items-center gap-3 rounded-2xl border p-3 text-left shadow-sm transition hover:shadow-md ${
                    isToday
                      ? "border-pink-300 bg-gradient-to-br from-pink-50 via-white to-amber-50 hover:border-pink-400"
                      : "border-slate-200 bg-white hover:border-indigo-200"
                  }`}
                >
                  <LiverAvatar
                    name={displayName(liver, lang)}
                    avatarUrl={liver.avatarUrl}
                    colorHex={liver.colorHex}
                    oshiMark={liver.oshiMark}
                    size="md"
                    graduated={false}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold text-slate-900">
                        {displayName(liver, lang)}
                      </span>
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                        {liver.branch}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="shrink-0 text-[11px] font-bold text-slate-500">
                        {liver.birthday.replace("-", "/")}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          isToday
                            ? "bg-pink-600 text-white"
                            : "bg-indigo-50 text-indigo-700"
                        }`}
                      >
                        {isToday
                          ? lang === "ja"
                            ? "🎂 今日が誕生日！"
                            : "🎂 Birthday Today!"
                          : lang === "ja"
                            ? `あと ${daysUntil} 日`
                            : `In ${daysUntil}d`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-xs font-medium text-slate-500">
            {lang === "ja"
              ? "直近30日以内に誕生日を迎える現役ライバーの登録はありません。"
              : "No active livers have birthdays in the next 30 days."}
          </div>
        )}
      </section>

      {/* Oshi Discovery Recommendations */}
      {oshiRecommendations.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-indigo-500" />
              <h2 className="text-xl font-extrabold text-slate-900">
                {lang === "ja" ? "マイ推しからのおすすめ発見" : "Discover From Your Oshi"}
              </h2>
            </div>
            <button
              onClick={() => onNavigate("/graph")}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "グラフで全体を見る →" : "Explore graph →"}
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {oshiRecommendations.map(({ liver, viaOshi, edge }) => (
              <div
                key={liver.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-3">
                    <LiverAvatar
                      name={displayName(liver, lang)}
                      avatarUrl={liver.avatarUrl}
                      colorHex={liver.colorHex}
                      oshiMark={liver.oshiMark}
                      size="md"
                      graduated={liver.status === "graduated"}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-slate-900">
                          {displayName(liver, lang)}
                        </span>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                          {liver.branch}
                        </span>
                      </div>
                      <p className="truncate text-[11px] font-medium text-pink-600">
                        {lang === "ja"
                          ? `${displayName(viaOshi, lang)} とつながり`
                          : `Connected via ${displayName(viaOshi, lang)}`}
                      </p>
                    </div>
                  </div>

                  {(edge.qualifiers ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {edge.qualifiers.slice(0, 2).map((q) => (
                        <RelationQualifierBadge key={q.id} qualifier={q} lang={lang} compact />
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 border-t border-slate-100 pt-2.5 text-[11px] font-bold">
                  <button
                    onClick={() => onNavigate(`/livers/${liver.slug}`)}
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-slate-700 transition hover:bg-slate-100"
                  >
                    {lang === "ja" ? "プロフィール" : "Profile"}
                  </button>
                  <button
                    onClick={() => onNavigate(`/pairs/${viaOshi.slug}/${liver.slug}`)}
                    className="flex-1 rounded-lg bg-indigo-50 py-1.5 text-indigo-700 transition hover:bg-indigo-100"
                  >
                    {lang === "ja" ? "ペア年表 →" : "Pair →"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Latest Public Video Archives */}
      {latestArchives.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Film className="h-5 w-5 text-sky-500" />
              <h2 className="text-xl font-extrabold text-slate-900">
                {lang === "ja" ? "最新の公開配信・動画アーカイブ" : "Latest Public Archives"}
              </h2>
            </div>
            <button
              onClick={() => onNavigate("/schedule")}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "スケジュール・一覧へ →" : "View schedule →"}
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {latestArchives.map((stream) => (
              <StreamCard
                key={stream.id}
                stream={stream}
                liverMap={liverMap}
                lang={lang}
                inOshiCircle={stream.participantIds.some((id) => oshiCircle.has(id))}
                onSelectLiver={(slug) => onNavigate(`/livers/${slug}`)}
                onSelectPair={(a, b) => onNavigate(`/pairs/${a}/${b}`)}
                onSelectStream={(id) => onNavigate(`/streams/${encodeURIComponent(id)}`)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Serendipity & Game Tag Archives */}
      <section className="min-w-0 space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Shuffle className="h-5 w-5 shrink-0 text-indigo-500" />
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              {lang === "ja" ? "おまかせ発見＆ゲーム別アーカイブ" : "Serendipity & Game Archives"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("/schedule")}
            className="shrink-0 text-xs font-bold text-indigo-600 hover:underline"
          >
            {lang === "ja" ? "アーカイブ検索へ →" : "Search archives →"}
          </button>
        </div>

        <div className="flex min-w-0 flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleRandomLiver}
            disabled={snapshot.livers.length === 0}
            className="inline-flex min-w-0 items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Shuffle className="h-3.5 w-3.5 shrink-0" />
            <span>{lang === "ja" ? "ランダムにライバーを見る" : "Random Liver"}</span>
          </button>
          <button
            type="button"
            onClick={handleRandomPair}
            disabled={candidateEdges.length === 0}
            className="inline-flex min-w-0 items-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-4 py-2 text-xs font-bold text-pink-700 transition hover:bg-pink-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Shuffle className="h-3.5 w-3.5 shrink-0" />
            <span>{lang === "ja" ? "ランダムに注目ペアを見る" : "Random Featured Pair"}</span>
          </button>
          <button
            type="button"
            onClick={handleRandomUnit}
            disabled={snapshot.groups.length === 0}
            className="inline-flex min-w-0 items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-700 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Shuffle className="h-3.5 w-3.5 shrink-0" />
            <span>{lang === "ja" ? "ランダムにユニットを見る" : "Random Unit"}</span>
          </button>
        </div>

        {popularGameTags.length > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <span className="mr-0.5 text-[11px] font-bold text-slate-500">
              {lang === "ja" ? "人気ゲーム:" : "Popular games:"}
            </span>
            {popularGameTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleJumpToGame(tag)}
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                <span className="truncate">{tag}</span>
                <span className="shrink-0 text-slate-400">({count})</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Relationship Insights */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Flame className="h-5 w-5 text-amber-500" />
          <h2 className="text-xl font-extrabold text-slate-900">
            {lang === "ja" ? "関係性インサイト・お知らせ" : "Relationship Insights"}
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {firstAndReunion.map((ins) => (
            <div
              key={ins.id}
              className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              <div
                className="absolute inset-y-0 left-0 w-1.5"
                style={{ backgroundColor: ins.accentHex }}
              />
              <div className="flex items-start justify-between gap-3">
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white"
                  style={{ backgroundColor: ins.accentHex }}
                >
                  {ins.badge}
                </span>
                {ins.liverIds.length >= 2 && (
                  <button
                    onClick={() => onNavigate(`/pairs/${ins.liverIds[0]}/${ins.liverIds[1]}`)}
                    className="text-xs font-bold text-indigo-600 hover:underline"
                  >
                    {lang === "ja" ? "年表を見る →" : "Timeline →"}
                  </button>
                )}
              </div>
              <h3 className="mt-2.5 text-base font-extrabold text-slate-900">
                {lang === "ja" ? ins.titleJa : ins.titleEn}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {lang === "ja" ? ins.bodyJa : ins.bodyEn}
              </p>
            </div>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {otherInsights.slice(0, 6).map((ins) => (
            <div
              key={ins.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-indigo-200"
            >
              <span
                className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{ backgroundColor: `${ins.accentHex}1f`, color: ins.accentHex }}
              >
                {ins.badge}
              </span>
              <h3 className="mt-2 text-sm font-bold text-slate-900">
                {lang === "ja" ? ins.titleJa : ins.titleEn}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {lang === "ja" ? ins.bodyJa : ins.bodyEn}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Livers Quick Picker */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">
            {lang === "ja" ? "収録ライバー（JP / EN / ex-ID / ex-KR / 卒業アーカイブ）" : "Featured Livers"}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/livers"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/livers");
              }}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "全ライバー一覧・詳細フィルタ →" : "All Livers & Filters →"}
            </a>
            <button
              onClick={() => onOpenSubmit()}
              className="text-xs font-bold text-slate-600 hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "＋ 他の関係性・情報を提供する" : "+ Suggest a link"}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {snapshot.livers.map((liver) => (
            <button
              key={liver.id}
              onClick={() => onNavigate(`/livers/${liver.slug}`)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1 pr-3 text-xs font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50"
            >
              <LiverAvatar
                name={displayName(liver, lang)}
                avatarUrl={liver.avatarUrl}
                colorHex={liver.colorHex}
                oshiMark={liver.oshiMark}
                size="sm"
                graduated={liver.status === "graduated"}
              />
              <span>{displayName(liver, lang)}</span>
              {liver.branch !== "JP" && (
                <span className="rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-800">
                  {liver.branch}
                </span>
              )}
              {liver.status === "graduated" && (
                <span className="rounded bg-slate-200 px-1 text-[9px] font-bold text-slate-600">
                  卒業
                </span>
              )}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
