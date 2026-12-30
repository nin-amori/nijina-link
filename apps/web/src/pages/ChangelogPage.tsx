import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Database,
  GitCommitHorizontal,
  History,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type {
  ChangelogCategory,
  ChangelogScope,
  DataChangeTarget,
  DataChangeType,
  GraphSnapshot,
  Liver,
} from "@nijina/schema";
import {
  fetchChangelog,
  formatDateTimeJst,
  type ChangelogApiResponse,
} from "../lib/api";
import { Breadcrumb } from "../components/Breadcrumb";
import { ShareButtons } from "../components/ShareButtons";

interface ChangelogPageProps {
  snapshot: GraphSnapshot;
  onNavigate: (path: string) => void;
}

type ChangelogTab = "site" | "data" | "auto";
const PAGE_SIZE = 20;

const CATEGORY_META: Record<ChangelogCategory, { label: string; className: string }> = {
  feature: { label: "機能追加", className: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  ui: { label: "UI・UX", className: "bg-violet-50 text-violet-700 border-violet-200" },
  accuracy: { label: "抽出精度", className: "bg-cyan-50 text-cyan-800 border-cyan-200" },
  data: { label: "データ拡充", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  infra: { label: "運用・インフラ", className: "bg-slate-100 text-slate-700 border-slate-200" },
  fix: { label: "不具合修正", className: "bg-amber-50 text-amber-800 border-amber-200" },
};

const SCOPE_META: Record<ChangelogScope, { label: string; className: string }> = {
  site: { label: "サイト更新", className: "bg-zinc-900 text-white" },
  data: { label: "データ更新", className: "bg-emerald-600 text-white" },
  both: { label: "サイト＋データ", className: "bg-indigo-600 text-white" },
};

const TARGET_LABEL: Record<DataChangeTarget, string> = {
  livers: "ライバー",
  groups: "ユニット・同期",
  events: "大型企画",
  relations: "関係性修飾",
  streams: "配信・動画",
  official_channels: "公式ch",
  clips: "非公式切り抜き",
};

const CHANGE_TYPE_META: Record<DataChangeType, { label: string; className: string }> = {
  add: { label: "追加", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  update: { label: "更新", className: "bg-sky-50 text-sky-700 border-sky-200" },
  fix: { label: "修正", className: "bg-amber-50 text-amber-800 border-amber-200" },
  sync: { label: "自動同期", className: "bg-violet-50 text-violet-700 border-violet-200" },
};

export function ChangelogPage({ snapshot, onNavigate }: ChangelogPageProps) {
  const [data, setData] = useState<ChangelogApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ChangelogTab>("site");

  // Site updates filters
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | ChangelogCategory>("ALL");
  const [siteQuery, setSiteQuery] = useState("");
  const [visibleSiteCount, setVisibleSiteCount] = useState(PAGE_SIZE);

  // Data changes filters
  const [targetFilter, setTargetFilter] = useState<"ALL" | DataChangeTarget>("ALL");
  const [dataQuery, setDataQuery] = useState("");
  const [visibleDataCount, setVisibleDataCount] = useState(PAGE_SIZE);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchChangelog().then((res) => {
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
    () => new Map<string, Liver>(snapshot.livers.map((l) => [l.id, l])),
    [snapshot.livers]
  );

  const filteredSiteUpdates = useMemo(() => {
    const list = data?.siteUpdates ?? [];
    const q = siteQuery.trim().toLowerCase();
    return list.filter((entry) => {
      if (categoryFilter !== "ALL" && entry.category !== categoryFilter) return false;
      if (q) {
        const hitTitle = entry.title.toLowerCase().includes(q);
        const hitTags = entry.tags.some((t) => t.toLowerCase().includes(q));
        const hitBody = entry.highlights.some((h) => h.toLowerCase().includes(q));
        if (!hitTitle && !hitTags && !hitBody) return false;
      }
      return true;
    });
  }, [data?.siteUpdates, categoryFilter, siteQuery]);

  const filteredDataChanges = useMemo(() => {
    const list = data?.dataChanges ?? [];
    const q = dataQuery.trim().toLowerCase();
    return list.filter((entry) => {
      if (targetFilter !== "ALL" && !entry.targets.includes(targetFilter)) return false;
      if (q) {
        const hitTitle = entry.title.toLowerCase().includes(q);
        const hitSummary = entry.summary.toLowerCase().includes(q);
        const hitEntities = entry.addedEntities.some((e) => e.toLowerCase().includes(q));
        const hitFiles = entry.files.some((f) => f.path.toLowerCase().includes(q));
        if (!hitTitle && !hitSummary && !hitEntities && !hitFiles) return false;
      }
      return true;
    });
  }, [data?.dataChanges, targetFilter, dataQuery]);

  const maxDailyTotal = useMemo(() => {
    const rows = data?.dailyAutoIngestion ?? [];
    return rows.reduce(
      (max, r) =>
        Math.max(
          max,
          r.officialStreams +
            r.officialVideos +
            r.officialShorts +
            r.unofficialVideoClips +
            r.unofficialShortClips
        ),
      1
    );
  }, [data?.dailyAutoIngestion]);

  const inventory = data?.inventory ?? {
    totalLivers: snapshot.stats.totalLivers,
    activeLivers: snapshot.stats.activeLivers,
    graduatedLivers: snapshot.stats.graduatedLivers,
    totalGroups: snapshot.groups.length,
    totalEvents: snapshot.events.length,
    totalRelations: 0,
    totalStreams: snapshot.stats.totalStreams,
    totalOfficialChannels: 0,
    totalClips: 0,
    totalEdges: snapshot.stats.totalEdges,
  };

  const tabs: Array<{
    id: ChangelogTab;
    label: string;
    count: number;
    icon: typeof History;
  }> = [
    {
      id: "site",
      label: "サイト更新履歴",
      count: data?.stats.totalSiteUpdates ?? 0,
      icon: Sparkles,
    },
    {
      id: "data",
      label: "データ追加・変更履歴",
      count: data?.stats.totalDataChanges ?? 0,
      icon: Database,
    },
    {
      id: "auto",
      label: "自動収集・コミュニティ反映",
      count: (data?.dailyAutoIngestion.length ?? 0) + (data?.communityReflections.length ?? 0),
      icon: RefreshCw,
    },
  ];

  const shareUrl = "https://nijina.link/changelog";
  const shareText = `にじナ！（nijina.link）更新履歴・データ変更ログ：ライバー${inventory.totalLivers}名・公開配信${inventory.totalStreams}件・非公式切り抜き${inventory.totalClips}件`;

  return (
    <div className="space-y-6 overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb
          onNavigate={onNavigate}
          items={[
            { label: "ホーム", path: "/" },
            { label: "更新履歴・データ変更ログ" },
          ]}
        />
        <ShareButtons url={shareUrl} text={shareText} />
      </div>

      {/* Hero Header */}
      <section className="editorial-card overflow-hidden rounded-3xl">
        <div className="rainbow-border h-1 w-full" />
        <div className="space-y-5 p-5 sm:p-8">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-3 py-1 text-[11px] font-semibold text-white">
              <History className="h-3.5 w-3.5" />
              Changelog &amp; Data Ledger
            </div>
            <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-zinc-950 sm:text-3xl">
              更新履歴・データ変更ログ
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-zinc-600">
              「にじナ！」の機能改善・UI更新・抽出精度改善と、ライバー・ユニット・企画・関係性修飾・公式配信・非公式切り抜きの追加および変更履歴を公開しています。
              {data?.generatedAt && (
                <span className="ml-2 inline-block text-xs font-semibold tabular-nums text-zinc-500">
                  最終スナップショット: {formatDateTimeJst(data.generatedAt)}
                </span>
              )}
            </p>
          </div>

          {/* Inventory KPI strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "ライバー", value: `${inventory.totalLivers}名`, sub: `現役${inventory.activeLivers}/卒業${inventory.graduatedLivers}` },
              { label: "公開配信・動画", value: `${inventory.totalStreams.toLocaleString()}件`, sub: data?.liveFeed?.d1Streams ? `D1 ${data.liveFeed.d1Streams.toLocaleString()}件` : "非メン限" },
              { label: "非公式切り抜き", value: `${inventory.totalClips.toLocaleString()}件`, sub: `公式ch ${inventory.totalOfficialChannels}ch照合` },
              { label: "関係性エッジ", value: `${inventory.totalEdges.toLocaleString()}本`, sub: `修飾 ${inventory.totalRelations}件` },
              { label: "サイト更新記録", value: `${data?.stats.totalSiteUpdates ?? 0}件`, sub: data?.stats.latestLoopNumber ? `最新 Loop ${data.stats.latestLoopNumber}` : "記録済み" },
              { label: "データ変更コミット", value: `${data?.stats.totalDataChanges ?? 0}件`, sub: data?.stats.latestUpdateDate ?? "-" },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="min-w-0 rounded-2xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3"
              >
                <div className="text-[11px] font-semibold text-zinc-500">{kpi.label}</div>
                <div className="mt-0.5 text-lg font-extrabold tabular-nums text-zinc-950">
                  {kpi.value}
                </div>
                <div className="truncate text-[10px] font-medium text-zinc-400">{kpi.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3-Tab Switcher */}
      <div
        role="tablist"
        aria-label="履歴表示タブ"
        className="flex max-w-full flex-wrap items-center gap-1 rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.05] p-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition sm:flex-none sm:px-4 ${
                active
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:bg-white/70 hover:text-zinc-950"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-white" : "text-zinc-400"}`} />
              <span>{tab.label}</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  active ? "bg-white/20 text-white" : "bg-zinc-900/[0.07] text-zinc-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="editorial-card rounded-3xl p-10 text-center text-xs font-semibold text-zinc-500">
          更新履歴・データ変更ログを読み込み中...
        </div>
      ) : !data ? (
        <div className="editorial-card rounded-3xl p-10 text-center text-xs font-semibold text-zinc-500">
          更新履歴データを読み込めませんでした。
        </div>
      ) : activeTab === "site" ? (
        <section
          key="site"
          role="tabpanel"
          className="tab-panel-enter editorial-card space-y-4 rounded-3xl p-4 sm:p-6"
        >
          <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 sm:p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={siteQuery}
                onChange={(e) => {
                  setSiteQuery(e.target.value);
                  setVisibleSiteCount(PAGE_SIZE);
                }}
                placeholder="更新タイトル・タグ・内容で検索..."
                aria-label="サイト更新履歴を検索"
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              {siteQuery && (
                <button
                  type="button"
                  onClick={() => setSiteQuery("")}
                  aria-label="検索語をクリア"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["ALL", "すべて"],
                  ["feature", "機能追加"],
                  ["ui", "UI・UX"],
                  ["accuracy", "抽出精度"],
                  ["data", "データ拡充"],
                  ["fix", "不具合修正"],
                  ["infra", "運用・インフラ"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(key);
                    setVisibleSiteCount(PAGE_SIZE);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    categoryFilter === key
                      ? "bg-zinc-950 text-white"
                      : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-950"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredSiteUpdates.slice(0, visibleSiteCount).map((entry) => {
              const cat = CATEGORY_META[entry.category];
              const scope = SCOPE_META[entry.scope];
              return (
                <article
                  key={entry.id}
                  className="min-w-0 rounded-2xl border border-zinc-900/[0.07] bg-white p-4 transition hover:border-zinc-900/15"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="tabular-nums text-[11px] font-semibold text-zinc-500">
                      {entry.date}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${scope.className}`}>
                      {scope.label}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${cat.className}`}
                    >
                      {cat.label}
                    </span>
                    {entry.source === "release" ? (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        リリース
                      </span>
                    ) : entry.loopNumber !== undefined ? (
                      <span className="tabular-nums rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-700">
                        {`Loop ${entry.loopNumber}`}
                      </span>
                    ) : null}
                  </div>

                  <h2 className="mt-2 text-sm font-extrabold leading-snug text-zinc-950 sm:text-[15px]">
                    {entry.title}
                  </h2>

                  {entry.highlights.length > 0 && (
                    <ul className="mt-2 space-y-1 pl-4 text-xs leading-relaxed text-zinc-600 list-disc">
                      {entry.highlights.map((h, i) => (
                        <li key={i} className="break-words">
                          {h}
                        </li>
                      ))}
                    </ul>
                  )}

                  {entry.tags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {entry.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600"
                        >
                          {`#${tag}`}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {filteredSiteUpdates.length === 0 && (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-8 text-center text-xs font-semibold text-zinc-500">
              条件に一致する更新履歴が見つかりませんでした。
            </div>
          )}

          {filteredSiteUpdates.length > visibleSiteCount && (
            <div className="flex flex-col items-center gap-1.5 pt-2">
              <button
                type="button"
                onClick={() => setVisibleSiteCount((c) => c + PAGE_SIZE)}
                className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
              >
                <ChevronDown className="h-4 w-4" />
                {`さらに${Math.min(PAGE_SIZE, filteredSiteUpdates.length - visibleSiteCount)}件表示`}
              </button>
              <p className="text-[11px] text-zinc-500">
                {`${visibleSiteCount} / ${filteredSiteUpdates.length} 件を表示中`}
              </p>
            </div>
          )}
        </section>
      ) : activeTab === "data" ? (
        <section
          key="data"
          role="tabpanel"
          className="tab-panel-enter editorial-card space-y-4 rounded-3xl p-4 sm:p-6"
        >
          <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 sm:p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={dataQuery}
                onChange={(e) => {
                  setDataQuery(e.target.value);
                  setVisibleDataCount(PAGE_SIZE);
                }}
                placeholder="コミット内容・追加ライバー名・ファイルパスで検索..."
                aria-label="データ変更履歴を検索"
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              {dataQuery && (
                <button
                  type="button"
                  onClick={() => setDataQuery("")}
                  aria-label="検索語をクリア"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setTargetFilter("ALL");
                  setVisibleDataCount(PAGE_SIZE);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  targetFilter === "ALL"
                    ? "bg-zinc-950 text-white"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-950"
                }`}
              >
                すべて
              </button>
              {(Object.keys(TARGET_LABEL) as DataChangeTarget[]).map((target) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => {
                    setTargetFilter(target);
                    setVisibleDataCount(PAGE_SIZE);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    targetFilter === target
                      ? "bg-zinc-950 text-white"
                      : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-950"
                  }`}
                >
                  {TARGET_LABEL[target]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredDataChanges.slice(0, visibleDataCount).map((entry) => {
              const typeMeta = CHANGE_TYPE_META[entry.changeType];
              return (
                <article
                  key={entry.id}
                  className="min-w-0 rounded-2xl border border-zinc-900/[0.07] bg-white p-4 transition hover:border-zinc-900/15"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="tabular-nums text-[11px] font-semibold text-zinc-500">
                        {formatDateTimeJst(entry.date)}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${typeMeta.className}`}
                      >
                        {typeMeta.label}
                      </span>
                      {entry.targets.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700"
                        >
                          {TARGET_LABEL[t]}
                        </span>
                      ))}
                    </div>

                    {entry.commitHash && entry.commitUrl && (
                      <a
                        href={entry.commitUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 transition hover:border-zinc-400 hover:bg-white"
                      >
                        <GitCommitHorizontal className="h-3 w-3" />
                        {entry.commitHash.slice(0, 7)}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <h2 className="mt-2 break-words text-sm font-extrabold leading-snug text-zinc-950">
                    {entry.title}
                  </h2>
                  {entry.summary && (
                    <p className="mt-1 text-xs font-medium text-zinc-500">{entry.summary}</p>
                  )}

                  {entry.files.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {entry.files.map((f) => (
                        <span
                          key={f.path}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] text-zinc-700"
                        >
                          <span className="truncate">{f.path}</span>
                          <span className="shrink-0 font-bold text-emerald-700">{`+${f.additions}`}</span>
                          <span className="shrink-0 font-bold text-rose-600">{`-${f.deletions}`}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {entry.addedEntities.length > 0 && (
                    <div className="mt-2.5 space-y-1">
                      <div className="text-[10px] font-bold text-zinc-400">主な追加・更新項目:</div>
                      <div className="flex flex-wrap gap-1">
                        {entry.addedEntities.map((item) => (
                          <span
                            key={item}
                            className="max-w-full truncate rounded-full border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-800"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {filteredDataChanges.length === 0 && (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-8 text-center text-xs font-semibold text-zinc-500">
              条件に一致するデータ変更履歴が見つかりませんでした。
            </div>
          )}

          {filteredDataChanges.length > visibleDataCount && (
            <div className="flex flex-col items-center gap-1.5 pt-2">
              <button
                type="button"
                onClick={() => setVisibleDataCount((c) => c + PAGE_SIZE)}
                className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
              >
                <ChevronDown className="h-4 w-4" />
                {`さらに${Math.min(PAGE_SIZE, filteredDataChanges.length - visibleDataCount)}件表示`}
              </button>
              <p className="text-[11px] text-zinc-500">
                {`${visibleDataCount} / ${filteredDataChanges.length} 件を表示中`}
              </p>
            </div>
          )}
        </section>
      ) : (
        <section
          key="auto"
          role="tabpanel"
          className="tab-panel-enter space-y-5"
        >
          {/* Daily Auto-Ingestion Summary */}
          <div className="editorial-card space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950">
                日別の自動収集件数（直近21日）
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 text-sky-700">
                  <span className="h-2 w-2 rounded-full bg-sky-500" />
                  公式配信
                </span>
                <span className="inline-flex items-center gap-1 text-violet-700">
                  <span className="h-2 w-2 rounded-full bg-violet-500" />
                  公式動画
                </span>
                <span className="inline-flex items-center gap-1 text-rose-700">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  公式ショート
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  非公式切り抜き
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {data.dailyAutoIngestion.map((row) => {
                const clipTotal = row.unofficialVideoClips + row.unofficialShortClips;
                const total =
                  row.officialStreams + row.officialVideos + row.officialShorts + clipTotal;
                const pct = (n: number) => `${Math.max(0, (n / maxDailyTotal) * 100)}%`;
                return (
                  <div
                    key={row.date}
                    className="grid grid-cols-1 gap-1.5 rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 px-3 py-2 sm:grid-cols-[96px_1fr_auto] sm:items-center sm:gap-3"
                  >
                    <span className="font-mono text-xs font-bold tabular-nums text-zinc-700">
                      {row.date}
                    </span>
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-200/70">
                      {row.officialStreams > 0 && (
                        <div className="bg-sky-500" style={{ width: pct(row.officialStreams) }} />
                      )}
                      {row.officialVideos > 0 && (
                        <div className="bg-violet-500" style={{ width: pct(row.officialVideos) }} />
                      )}
                      {row.officialShorts > 0 && (
                        <div className="bg-rose-500" style={{ width: pct(row.officialShorts) }} />
                      )}
                      {clipTotal > 0 && (
                        <div className="bg-amber-500" style={{ width: pct(clipTotal) }} />
                      )}
                    </div>
                    <span className="text-[11px] font-semibold tabular-nums text-zinc-600">
                      {`計${total}（配信${row.officialStreams}・動画${row.officialVideos}・S${row.officialShorts}・切抜${clipTotal}）`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live D1 Feed when available */}
          {data.liveFeed && (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="editorial-card space-y-3 rounded-3xl p-4 sm:p-5">
                <h3 className="text-sm font-bold text-zinc-950">
                  直近D1同期の公式配信・動画（最新8件）
                </h3>
                <div className="space-y-2">
                  {data.liveFeed.recentStreams.map((s) => {
                    const host = liverMap.get(s.hostLiverId);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onNavigate(`/streams/${encodeURIComponent(s.id)}`)}
                        className="block w-full rounded-xl border border-zinc-900/[0.06] bg-zinc-50/60 px-3 py-2 text-left transition hover:border-zinc-900/20 hover:bg-white"
                      >
                        <div className="truncate text-xs font-bold text-zinc-900">{s.title}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
                          {host && <span>{host.nameJa}</span>}
                          <span className="tabular-nums">{`同期: ${formatDateTimeJst(s.updatedAt)}`}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="editorial-card space-y-3 rounded-3xl p-4 sm:p-5">
                <h3 className="text-sm font-bold text-zinc-950">
                  直近D1同期の非公式切り抜き（最新8件）
                </h3>
                {data.liveFeed.recentClips.length > 0 ? (
                  <div className="space-y-2">
                    {data.liveFeed.recentClips.map((c) => {
                      const url =
                        c.mediaFormat === "short"
                          ? `https://www.youtube.com/shorts/${c.youtubeVideoId}`
                          : `https://www.youtube.com/watch?v=${c.youtubeVideoId}`;
                      return (
                        <a
                          key={c.id}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-xl border border-zinc-900/[0.06] bg-zinc-50/60 px-3 py-2 transition hover:border-zinc-900/20 hover:bg-white"
                        >
                          <div className="truncate text-xs font-bold text-zinc-900">{c.title}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
                            <span>{c.clipChannelName}</span>
                            <span className="tabular-nums">{`同期: ${formatDateTimeJst(c.updatedAt)}`}</span>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 p-4 text-center text-xs text-zinc-500">
                    まだD1から同期された非公式切り抜きはありません。
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Community Loop C Reflections */}
          <div className="editorial-card space-y-3 rounded-3xl p-4 sm:p-6">
            <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950">
              コミュニティ情報提供（Loop C）反映履歴
            </h2>
            {data.communityReflections.length > 0 ? (
              <div className="space-y-2">
                {data.communityReflections.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/40 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="tabular-nums text-[10px] font-semibold text-zinc-500">
                          {formatDateTimeJst(item.date)}
                        </span>
                        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          反映済み
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-600 ring-1 ring-zinc-200">
                          {item.category}
                        </span>
                      </div>
                      <p className="break-words font-bold text-zinc-900">{item.title}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.streamId && (
                        <button
                          type="button"
                          onClick={() => onNavigate(`/streams/${encodeURIComponent(item.streamId!)}`)}
                          className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-800 hover:bg-zinc-50"
                        >
                          配信詳細 →
                        </button>
                      )}
                      {item.prUrl && (
                        <a
                          href={item.prUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50"
                        >
                          PR
                          <ArrowUpRight className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-6 text-center text-xs font-semibold text-zinc-500">
                公開中のコミュニティ反映記録はまだありません。情報提供フォームからの投稿は AI 審査・裏取り調査を経て反映されます。
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
