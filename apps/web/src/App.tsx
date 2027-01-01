import { useCallback, lazy, Suspense, useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import type { GraphSnapshot, LiveStreamsResponse } from "@nijina/schema";
import { buildPageSeoMeta } from "@nijina/graph-engine/seo";
import { fetchLiveStreams, fetchSnapshot } from "./lib/api";
import { loadOshiIds, parseOshiIdsFromSearch, saveOshiIds } from "./lib/oshi";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomePage } from "./pages/HomePage";

const OshiManagerModal = lazy(() =>
  import("./components/OshiManagerModal").then((m) => ({ default: m.OshiManagerModal }))
);
const SubmissionModal = lazy(() =>
  import("./components/SubmissionModal").then((m) => ({ default: m.SubmissionModal }))
);
const GraphPage = lazy(() => import("./pages/GraphPage").then((m) => ({ default: m.GraphPage })));
const LiversPage = lazy(() =>
  import("./pages/LiversPage").then((m) => ({ default: m.LiversPage }))
);
const LiverDetailPage = lazy(() =>
  import("./pages/LiverDetailPage").then((m) => ({ default: m.LiverDetailPage }))
);
const PairDetailPage = lazy(() =>
  import("./pages/PairDetailPage").then((m) => ({ default: m.PairDetailPage }))
);
const SchedulePage = lazy(() =>
  import("./pages/SchedulePage").then((m) => ({ default: m.SchedulePage }))
);
const LivePage = lazy(() =>
  import("./pages/LivePage").then((m) => ({ default: m.LivePage }))
);
const UnitsPage = lazy(() => import("./pages/UnitsPage").then((m) => ({ default: m.UnitsPage })));
const UnitDetailPage = lazy(() =>
  import("./pages/UnitDetailPage").then((m) => ({ default: m.UnitDetailPage }))
);
const EventsPage = lazy(() =>
  import("./pages/EventsPage").then((m) => ({ default: m.EventsPage }))
);
const EventDetailPage = lazy(() =>
  import("./pages/EventDetailPage").then((m) => ({ default: m.EventDetailPage }))
);
const StreamDetailPage = lazy(() =>
  import("./pages/StreamDetailPage").then((m) => ({ default: m.StreamDetailPage }))
);
const StatsPage = lazy(() =>
  import("./pages/StatsPage").then((m) => ({ default: m.StatsPage }))
);
const ChangelogPage = lazy(() =>
  import("./pages/ChangelogPage").then((m) => ({ default: m.ChangelogPage }))
);
const TermsPage = lazy(() => import("./pages/TermsPage").then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() =>
  import("./pages/PrivacyPage").then((m) => ({ default: m.PrivacyPage }))
);

export function App() {
  const [snapshot, setSnapshot] = useState<GraphSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState<string>(() => window.location.pathname || "/");
  const [oshiIds, setOshiIds] = useState<string[]>(() => loadOshiIds());
  const [oshiModalOpen, setOshiModalOpen] = useState(false);
  const [sharedOshiIds, setSharedOshiIds] = useState<string[] | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitTargetIds, setSubmitTargetIds] = useState<string[]>([]);
  const [submitInitialTab, setSubmitInitialTab] = useState<"submit" | "history">("submit");
  const [liveData, setLiveData] = useState<LiveStreamsResponse | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const oshiIdsRef = useRef(oshiIds);
  const handledOshiSearchRef = useRef(false);

  const loadLive = useCallback(async (refresh = false) => {
    setLiveLoading(true);
    try {
      const data = await fetchLiveStreams(refresh ? { refresh: true } : undefined);
      if (data) setLiveData(data);
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLive(false);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadLive(false);
      }
    }, 90_000);
    return () => window.clearInterval(intervalId);
  }, [loadLive]);

  useEffect(() => {
    oshiIdsRef.current = oshiIds;
  }, [oshiIds]);

  const cleanOshiSearchParam = () => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("oshi")) return;
    url.searchParams.delete("oshi");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  };

  useEffect(() => {
    fetchSnapshot()
      .then(setSnapshot)
      .catch((err) => setError((err as Error).message));
  }, []);

  useEffect(() => {
    if (!snapshot || handledOshiSearchRef.current) return;
    handledOshiSearchRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (!params.has("oshi")) return;
    const validLiverIds = new Set(snapshot.livers.map((l) => l.id));
    const incoming = parseOshiIdsFromSearch(window.location.search, validLiverIds);
    if (incoming.length === 0) {
      cleanOshiSearchParam();
      return;
    }
    const currentSet = new Set(oshiIdsRef.current);
    const differs =
      incoming.length !== currentSet.size || incoming.some((id) => !currentSet.has(id));
    if (differs) {
      setSharedOshiIds(incoming);
    } else {
      cleanOshiSearchParam();
    }
  }, [snapshot]);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || "/");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    const meta = buildPageSeoMeta(snapshot, path);
    document.title = meta.title;

    const upsertMeta = (name: string, content: string, attr: "name" | "property" = "name") => {
      let el = document.querySelector(`meta[${attr}="${name}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };

    upsertMeta("description", meta.description);
    upsertMeta("robots", meta.robots);
    upsertMeta("og:title", meta.title, "property");
    upsertMeta("og:description", meta.description, "property");
    upsertMeta("og:url", meta.canonicalUrl, "property");
    upsertMeta("og:type", meta.ogType, "property");

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", meta.canonicalUrl);
  }, [snapshot, path]);

  const navigate = (nextPath: string) => {
    if (nextPath !== path) {
      window.history.pushState({}, "", nextPath);
      setPath(nextPath);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const setAndSaveOshiIds = (next: string[]) => {
    const unique = Array.from(new Set(next));
    saveOshiIds(unique);
    setOshiIds(unique);
  };

  const toggleOshi = (id: string) => {
    setOshiIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveOshiIds(next);
      return next;
    });
  };

  const openSubmit = (targetIds: string[] = [], tab: "submit" | "history" = "submit") => {
    setSubmitTargetIds(targetIds);
    setSubmitInitialTab(tab);
    setSubmitModalOpen(true);
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          データの読み込みに失敗しました: {error}
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F5]">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
          <p className="mt-3 text-xs font-semibold tracking-wide text-zinc-500">にじナ！を読み込み中...</p>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    if (path === "/graph") {
      return (
        <GraphPage
          snapshot={snapshot}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    if (path === "/live") {
      return (
        <LivePage
          snapshot={snapshot}
          oshiIds={oshiIds}
          liveData={liveData}
          liveLoading={liveLoading}
          onRefreshLive={() => void loadLive(true)}
          onOpenOshi={() => setOshiModalOpen(true)}
          onNavigate={navigate}
        />
      );
    }
    if (path === "/schedule") {
      return (
        <SchedulePage
          snapshot={snapshot}
          oshiIds={oshiIds}
          liveData={liveData}
          onNavigate={navigate}
        />
      );
    }
    if (path === "/units") {
      return <UnitsPage snapshot={snapshot} onNavigate={navigate} />;
    }
    const unitMatch = path.match(/^\/units\/([^/]+)$/);
    if (unitMatch) {
      return (
        <UnitDetailPage
          snapshot={snapshot}
          slug={decodeURIComponent(unitMatch[1])}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    if (path === "/events") {
      return <EventsPage snapshot={snapshot} onNavigate={navigate} />;
    }
    const eventMatch = path.match(/^\/events\/([^/]+)$/);
    if (eventMatch) {
      return (
        <EventDetailPage
          snapshot={snapshot}
          slug={decodeURIComponent(eventMatch[1])}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    const streamMatch = path.match(/^\/streams\/([^/]+)$/);
    if (streamMatch) {
      return (
        <StreamDetailPage
          snapshot={snapshot}
          streamId={decodeURIComponent(streamMatch[1])}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    if (path === "/stats") {
      return <StatsPage snapshot={snapshot} onNavigate={navigate} />;
    }
    if (path === "/changelog") {
      return <ChangelogPage snapshot={snapshot} onNavigate={navigate} />;
    }
    if (path === "/terms") {
      return <TermsPage onNavigate={navigate} />;
    }
    if (path === "/privacy") {
      return <PrivacyPage onNavigate={navigate} />;
    }
    if (path === "/livers") {
      return (
        <LiversPage
          snapshot={snapshot}
          oshiIds={oshiIds}
          onToggleOshi={toggleOshi}
          onNavigate={navigate}
        />
      );
    }
    const liverMatch = path.match(/^\/livers\/([^/]+)$/);
    if (liverMatch) {
      return (
        <LiverDetailPage
          snapshot={snapshot}
          slug={decodeURIComponent(liverMatch[1])}
          oshiIds={oshiIds}
          onToggleOshi={toggleOshi}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    const pairMatch = path.match(/^\/pairs\/([^/]+)\/([^/]+)$/);
    if (pairMatch) {
      return (
        <PairDetailPage
          snapshot={snapshot}
          slugA={decodeURIComponent(pairMatch[1])}
          slugB={decodeURIComponent(pairMatch[2])}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    return (
      <HomePage
        snapshot={snapshot}
        oshiIds={oshiIds}
        liveData={liveData}
        onNavigate={navigate}
        onOpenSubmit={openSubmit}
        onOpenOshi={() => setOshiModalOpen(true)}
        onToggleOshi={toggleOshi}
      />
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F7F5] pb-20 text-zinc-900 lg:pb-0">
      <Header
        currentPath={path}
        onNavigate={navigate}
        oshiCount={oshiIds.length}
        liveCount={liveData?.counts.live}
        onOpenOshi={() => setOshiModalOpen(true)}
        onOpenSubmit={() => openSubmit()}
        livers={snapshot.livers}
        groups={snapshot.groups}
        events={snapshot.events}
        streams={snapshot.streams}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {sharedOshiIds && (
          <div className="popover-enter mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/90 px-4 py-3 text-sm text-rose-900 shadow-sm backdrop-blur-sm">
            <div className="flex items-center gap-2 font-bold">
              <Heart className="heart-pop h-4 w-4 shrink-0 fill-rose-500 text-rose-500" />
              <span>
                共有されたマイ推しリスト（{sharedOshiIds.length}名）を受け取りました
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAndSaveOshiIds(sharedOshiIds);
                  setSharedOshiIds(null);
                  cleanOshiSearchParam();
                }}
                className="pressable rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                上書き取り込み
              </button>
              <button
                type="button"
                onClick={() => {
                  setAndSaveOshiIds([...oshiIds, ...sharedOshiIds]);
                  setSharedOshiIds(null);
                  cleanOshiSearchParam();
                }}
                className="pressable rounded-full border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                今の推しに追加
              </button>
              <button
                type="button"
                onClick={() => {
                  setSharedOshiIds(null);
                  cleanOshiSearchParam();
                }}
                className="pressable rounded-full px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                閉じる
              </button>
            </div>
          </div>
        )}

        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="route-loader-bar h-[2px] w-full rounded-full" />
              <div className="flex min-h-[38vh] items-center justify-center">
                <div className="editorial-card flex items-center gap-3 rounded-full px-5 py-2.5">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-950" />
                  <p className="text-xs font-semibold tracking-wide text-zinc-600">読み込み中...</p>
                </div>
              </div>
            </div>
          }
        >
          <div key={path} className="page-enter">
            {renderPage()}
          </div>
        </Suspense>
      </main>

      <Footer snapshot={snapshot} onNavigate={navigate} />

      {oshiModalOpen && (
        <Suspense fallback={null}>
          <OshiManagerModal
            isOpen={oshiModalOpen}
            onClose={() => setOshiModalOpen(false)}
            livers={snapshot.livers}
            oshiIds={oshiIds}
            onUpdateOshiIds={setAndSaveOshiIds}
            onNavigate={navigate}
          />
        </Suspense>
      )}

      {submitModalOpen && (
        <Suspense fallback={null}>
          <SubmissionModal
            isOpen={submitModalOpen}
            onClose={() => setSubmitModalOpen(false)}
            livers={snapshot.livers}
            defaultTargetLiverIds={submitTargetIds}
            onNavigate={navigate}
            initialTab={submitInitialTab}
          />
        </Suspense>
      )}
    </div>
  );
}
