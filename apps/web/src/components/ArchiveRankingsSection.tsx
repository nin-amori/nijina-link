import { useEffect, useMemo, useState } from "react";
import {
  Coins,
  Eye,
  Gift,
  MessageSquare,
  ThumbsUp,
  Trophy,
} from "lucide-react";
import type { Liver, MetricsSnapshot } from "@nijina/schema";
import { fetchMetrics, formatShortDate } from "../lib/api";
import { LiverAvatar } from "./LiverAvatar";

interface ArchiveRankingsSectionProps {
  livers: Liver[];
  onNavigate: (path: string) => void;
}

type MetricRankKey = "superchat" | "gifts" | "views" | "likes" | "chat";
type ScopeMode = "streams" | "livers";

function rankBadgeClass(rank: number): string {
  if (rank === 1) return "bg-amber-400 text-amber-950";
  if (rank === 2) return "bg-slate-300 text-slate-900";
  if (rank === 3) return "bg-orange-300 text-orange-950";
  return "bg-slate-100 text-slate-600";
}

function replayStatusLabel(status: string): { label: string; className: string } {
  if (status === "complete") {
    return { label: "全件解析", className: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  if (status === "partial") {
    return { label: "一部解析", className: "bg-amber-50 text-amber-800 border-amber-200" };
  }
  if (status === "unavailable") {
    return { label: "リプレイなし", className: "bg-zinc-100 text-zinc-500 border-zinc-200" };
  }
  return { label: "未解析", className: "bg-zinc-50 text-zinc-400 border-zinc-200" };
}

function formatYen(amount: number): string {
  return `¥${Math.round(amount).toLocaleString("ja-JP")}`;
}

export function ArchiveRankingsSection({
  livers,
  onNavigate,
}: ArchiveRankingsSectionProps) {
  const [data, setData] = useState<MetricsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [metricTab, setMetricTab] = useState<MetricRankKey>("superchat");
  const [scope, setScope] = useState<ScopeMode>("streams");

  useEffect(() => {
    let active = true;
    fetchMetrics().then((res) => {
      if (active) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const liverMap = useMemo(
    () => new Map<string, Liver>(livers.map((l) => [l.id, l])),
    [livers]
  );

  const rankedStreams = useMemo(() => {
    const list = [...(data?.streams ?? [])];
    const sorter = (a: (typeof list)[number], b: (typeof list)[number]) => {
      if (metricTab === "superchat") {
        if (b.superChatAmountJpy !== a.superChatAmountJpy) {
          return b.superChatAmountJpy - a.superChatAmountJpy;
        }
        return b.superChatCount - a.superChatCount;
      }
      if (metricTab === "gifts") {
        if (b.membershipGiftCount !== a.membershipGiftCount) {
          return b.membershipGiftCount - a.membershipGiftCount;
        }
        return b.membershipJoinCount - a.membershipJoinCount;
      }
      if (metricTab === "views") return b.viewCount - a.viewCount;
      if (metricTab === "likes") return (b.likeCount ?? 0) - (a.likeCount ?? 0);
      return b.chatMessageCount - a.chatMessageCount;
    };

    const filtered = list.filter((s) => {
      if (metricTab === "superchat") return s.superChatAmountJpy > 0 || s.superChatCount > 0;
      if (metricTab === "gifts") return s.membershipGiftCount > 0 || s.membershipJoinCount > 0;
      if (metricTab === "likes") return (s.likeCount ?? 0) > 0;
      if (metricTab === "chat") return s.chatMessageCount > 0;
      return s.viewCount > 0;
    });
    return filtered.sort(sorter).slice(0, 15);
  }, [data?.streams, metricTab]);

  const rankedLivers = useMemo(() => {
    const list = [...(data?.liverRankings ?? [])];
    const sorter = (a: (typeof list)[number], b: (typeof list)[number]) => {
      if (metricTab === "superchat") return b.totalSuperChatJpy - a.totalSuperChatJpy;
      if (metricTab === "gifts") return b.totalMembershipGifts - a.totalMembershipGifts;
      if (metricTab === "views") return b.totalViews - a.totalViews;
      if (metricTab === "likes") return b.totalLikes - a.totalLikes;
      return b.totalChatMessages - a.totalChatMessages;
    };
    const filtered = list.filter((l) => {
      if (metricTab === "superchat") return l.totalSuperChatJpy > 0 || l.totalSuperChatCount > 0;
      if (metricTab === "gifts") return l.totalMembershipGifts > 0 || l.totalMembershipJoins > 0;
      if (metricTab === "likes") return l.totalLikes > 0;
      if (metricTab === "chat") return l.totalChatMessages > 0;
      return l.totalViews > 0;
    });
    return filtered.sort(sorter).slice(0, 15);
  }, [data?.liverRankings, metricTab]);

  if (loading) {
    return (
      <div className="editorial-card rounded-3xl p-8 text-center text-xs font-semibold text-zinc-500">
        アーカイブ集計データを読み込み中...
      </div>
    );
  }

  if (!data || data.stats.totalMeasuredStreams === 0) {
    return (
      <div className="editorial-card rounded-3xl p-8 text-center text-xs font-semibold text-zinc-500">
        集計済みのアーカイブデータがまだありません。
      </div>
    );
  }

  const metricTabs: Array<{ key: MetricRankKey; label: string; icon: typeof Coins }> = [
    { key: "superchat", label: "スパチャ額", icon: Coins },
    { key: "gifts", label: "メンバーシップギフト", icon: Gift },
    { key: "views", label: "再生数", icon: Eye },
    { key: "likes", label: "高評価数", icon: ThumbsUp },
    { key: "chat", label: "チャット数", icon: MessageSquare },
  ];

  const stats = data.stats;

  return (
    <section className="min-w-0 space-y-5">
      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[
          {
            label: "累計スパチャ（参考円）",
            value: formatYen(stats.totalSuperChatJpy),
            sub: `SC ${stats.totalSuperChatCount.toLocaleString()}件 / ステッカー ${stats.totalSuperStickerCount.toLocaleString()}件`,
            icon: Coins,
            iconClass: "bg-amber-50 text-amber-600",
          },
          {
            label: "累計メンバーシップギフト",
            value: `${stats.totalMembershipGifts.toLocaleString()}個`,
            sub: `新規加入ログ ${stats.totalMembershipJoins.toLocaleString()}件`,
            icon: Gift,
            iconClass: "bg-emerald-50 text-emerald-600",
          },
          {
            label: "累計再生数",
            value: stats.totalViews.toLocaleString(),
            sub: `高評価 ${stats.totalLikes.toLocaleString()} / チャット ${stats.totalChatMessages.toLocaleString()}件`,
            icon: Eye,
            iconClass: "bg-sky-50 text-sky-600",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="editorial-card min-w-0 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-bold text-slate-500">
                  {kpi.label}
                </span>
                <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${kpi.iconClass}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2 truncate text-xl font-extrabold tabular-nums tracking-tight text-slate-900 sm:text-2xl">
                {kpi.value}
              </div>
              <div className="mt-0.5 truncate text-[10px] font-medium text-slate-400">
                {kpi.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* Rankings panel */}
      <div className="editorial-card min-w-0 space-y-4 rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-zinc-950">
            <Trophy className="h-5 w-5 shrink-0 text-amber-500" />
            アーカイブ集計ランキング
          </h2>

          <div className="flex items-center gap-1 rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.05] p-1 text-xs font-semibold">
            {(
              [
                ["streams", "配信・動画別"],
                ["livers", "ライバー別"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScope(key)}
                className={`whitespace-nowrap rounded-full px-3 py-1 transition ${
                  scope === key
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Metric selector pills */}
        <div className="flex flex-wrap gap-1.5">
          {metricTabs.map((tab) => {
            const Icon = tab.icon;
            const active = metricTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setMetricTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Ranking rows */}
        {scope === "streams" ? (
          rankedStreams.length > 0 ? (
            <div className="space-y-2">
              {rankedStreams.map((item, idx) => {
                const rank = idx + 1;
                const host = liverMap.get(item.hostLiverId);
                const statusMeta = replayStatusLabel(item.chatReplayStatus);
                const primaryValue =
                  metricTab === "superchat"
                    ? formatYen(item.superChatAmountJpy)
                    : metricTab === "gifts"
                      ? `${item.membershipGiftCount.toLocaleString()}個`
                      : metricTab === "views"
                        ? `${item.viewCount.toLocaleString()}回`
                        : metricTab === "likes"
                          ? `${(item.likeCount ?? 0).toLocaleString()}`
                          : `${item.chatMessageCount.toLocaleString()}件`;
                const currencyEntries = Object.entries(item.currencyBreakdown)
                  .sort(([, a], [, b]) => b - a)
                  .slice(0, 4);

                return (
                  <button
                    key={item.youtubeVideoId}
                    type="button"
                    onClick={() => onNavigate(`/streams/${encodeURIComponent(item.streamId)}`)}
                    className="flex w-full min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3 text-left transition hover:border-zinc-900/20 hover:bg-white sm:flex-nowrap"
                  >
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${rankBadgeClass(rank)}`}
                    >
                      {rank}
                    </span>

                    {host && (
                      <LiverAvatar
                        name={host.nameJa}
                        avatarUrl={host.avatarUrl}
                        colorHex={host.colorHex}
                        oshiMark={host.oshiMark}
                        size="sm"
                        graduated={host.status === "graduated"}
                      />
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="truncate text-sm font-bold text-zinc-950">
                        {item.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">
                        {host && <span className="font-semibold text-zinc-700">{host.nameJa}</span>}
                        <span className="tabular-nums">{formatShortDate(item.publishedAt)}</span>
                        {(metricTab === "superchat" ||
                          metricTab === "gifts" ||
                          metricTab === "chat") && (
                          <span
                            className={`rounded-full border px-1.5 py-0.5 font-bold ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>
                        )}
                        {metricTab === "superchat" &&
                          currencyEntries.map(([code, amt]) => (
                            <span
                              key={code}
                              className="rounded-full bg-white px-1.5 py-0.5 font-mono font-semibold text-zinc-600 ring-1 ring-zinc-200"
                            >
                              {`${code} ${amt.toLocaleString()}`}
                            </span>
                          ))}
                      </div>
                    </div>

                    <div className="ml-auto shrink-0 text-right">
                      <div className="text-base font-extrabold tabular-nums text-zinc-950">
                        {primaryValue}
                      </div>
                      <div className="text-[10px] font-medium tabular-nums text-zinc-400">
                        {metricTab === "superchat"
                          ? `SC ${item.superChatCount} / ステッカー ${item.superStickerCount}`
                          : metricTab === "gifts"
                            ? `加入ログ ${item.membershipJoinCount}`
                            : `再生 ${item.viewCount.toLocaleString()}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 p-6 text-center text-xs font-semibold text-zinc-500">
              この指標に該当する集計済みデータはまだありません。
            </div>
          )
        ) : rankedLivers.length > 0 ? (
          <div className="space-y-2">
            {rankedLivers.map((row, idx) => {
              const rank = idx + 1;
              const liver = liverMap.get(row.liverId);
              if (!liver) return null;
              const primaryValue =
                metricTab === "superchat"
                  ? formatYen(row.totalSuperChatJpy)
                  : metricTab === "gifts"
                    ? `${row.totalMembershipGifts.toLocaleString()}個`
                    : metricTab === "views"
                      ? `${row.totalViews.toLocaleString()}回`
                      : metricTab === "likes"
                        ? `${row.totalLikes.toLocaleString()}`
                        : `${row.totalChatMessages.toLocaleString()}件`;
              return (
                <button
                  key={row.liverId}
                  type="button"
                  onClick={() => onNavigate(`/livers/${liver.slug}`)}
                  className="flex w-full min-w-0 items-center gap-3 rounded-2xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3 text-left transition hover:border-zinc-900/20 hover:bg-white"
                >
                  <span
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${rankBadgeClass(rank)}`}
                  >
                    {rank}
                  </span>
                  <LiverAvatar
                    name={liver.nameJa}
                    avatarUrl={liver.avatarUrl}
                    colorHex={liver.colorHex}
                    oshiMark={liver.oshiMark}
                    size="sm"
                    graduated={liver.status === "graduated"}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-zinc-950">{liver.nameJa}</div>
                    <div className="text-[10px] font-medium tabular-nums text-zinc-500">
                      {`集計 ${row.measuredStreams}枠（リプレイ解析 ${row.replayScannedStreams}枠）`}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-base font-extrabold tabular-nums text-zinc-950">
                      {primaryValue}
                    </div>
                    <div className="text-[10px] font-medium tabular-nums text-zinc-400">
                      {metricTab === "superchat"
                        ? `SC ${row.totalSuperChatCount}件`
                        : metricTab === "gifts"
                          ? `加入 ${row.totalMembershipJoins}件`
                          : `再生 ${row.totalViews.toLocaleString()}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 p-6 text-center text-xs font-semibold text-zinc-500">
            この指標に該当するライバー集計データはまだありません。
          </div>
        )}

        <p className="rounded-2xl border border-zinc-900/[0.06] bg-zinc-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-500">
          ※集計対象: 公開アーカイブ {stats.totalMeasuredStreams}枠（チャットリプレイ全件解析 {stats.replayCompleteStreams}枠 / 一部解析 {stats.replayPartialStreams}枠 / リプレイなし {stats.replayUnavailableStreams}枠）。
          Super Thanks（アーカイブ後の投げ銭）およびリプレイ無効枠は取得できないため含まれません。円換算額は参考固定レート（USD={data.fxRatesBaseJpy.USD}円 等）による概算です。
        </p>
      </div>
    </section>
  );
}
