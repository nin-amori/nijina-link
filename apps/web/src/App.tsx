import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import type { GraphSnapshot } from "@nijina/schema";
import { buildPageSeoMeta } from "@nijina/graph-engine/seo";
import { fetchSnapshot, type Lang } from "./lib/api";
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
const TermsPage = lazy(() => import("./pages/TermsPage").then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() =>
  import("./pages/PrivacyPage").then((m) => ({ default: m.PrivacyPage }))
);

export function App() {
  const [snapshot, setSnapshot] = useState<GraphSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState<string>(() => window.location.pathname || "/");
  const lang: Lang = "ja";
  const [oshiIds, setOshiIds] = useState<string[]>(() => loadOshiIds());
  const [oshiModalOpen, setOshiModalOpen] = useState(false);
  const [sharedOshiIds, setSharedOshiIds] = useState<string[] | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitTargetIds, setSubmitTargetIds] = useState<string[]>([]);
  const [submitInitialTab, setSubmitInitialTab] = useState<"submit" | "history">("submit");
  const oshiIdsRef = useRef(oshiIds);
  const handledOshiSearchRef = useRef(false);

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
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <p className="mt-3 text-sm font-bold text-slate-600">にじナ！を読み込み中...</p>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    if (path === "/graph") {
      return (
        <GraphPage
          snapshot={snapshot}
          lang={lang}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    if (path === "/schedule") {
      return (
        <SchedulePage
          snapshot={snapshot}
          lang={lang}
          oshiIds={oshiIds}
          onNavigate={navigate}
        />
      );
    }
    if (path === "/units") {
      return <UnitsPage snapshot={snapshot} lang={lang} onNavigate={navigate} />;
    }
    const unitMatch = path.match(/^\/units\/([^/]+)$/);
    if (unitMatch) {
      return (
        <UnitDetailPage
          snapshot={snapshot}
          slug={decodeURIComponent(unitMatch[1])}
          lang={lang}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    if (path === "/events") {
      return <EventsPage snapshot={snapshot} lang={lang} onNavigate={navigate} />;
    }
    const eventMatch = path.match(/^\/events\/([^/]+)$/);
    if (eventMatch) {
      return (
        <EventDetailPage
          snapshot={snapshot}
          slug={decodeURIComponent(eventMatch[1])}
          lang={lang}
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
          lang={lang}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    if (path === "/stats") {
      return <StatsPage snapshot={snapshot} lang={lang} onNavigate={navigate} />;
    }
    if (path === "/terms") {
      return <TermsPage lang={lang} onNavigate={navigate} />;
    }
    if (path === "/privacy") {
      return <PrivacyPage lang={lang} onNavigate={navigate} />;
    }
    if (path === "/livers") {
      return (
        <LiversPage
          snapshot={snapshot}
          lang={lang}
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
          lang={lang}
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
          lang={lang}
          onNavigate={navigate}
          onOpenSubmit={openSubmit}
        />
      );
    }
    return (
      <HomePage
        snapshot={snapshot}
        lang={lang}
        oshiIds={oshiIds}
        onNavigate={navigate}
        onOpenSubmit={openSubmit}
      />
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        currentPath={path}
        onNavigate={navigate}
        lang={lang}
        oshiCount={oshiIds.length}
        onOpenOshi={() => setOshiModalOpen(true)}
        onOpenSubmit={() => openSubmit()}
        onOpenSubmissionHistory={() => openSubmit([], "history")}
        livers={snapshot.livers}
        groups={snapshot.groups}
        events={snapshot.events}
        streams={snapshot.streams}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {sharedOshiIds && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pink-200 bg-pink-50 px-4 py-3 text-sm text-pink-900 shadow-sm">
            <div className="flex items-center gap-2 font-bold">
              <Heart className="h-4 w-4 shrink-0 fill-pink-500 text-pink-500" />
              <span>
                {lang === "ja"
                  ? `共有されたマイ推しリスト（${sharedOshiIds.length}名）を受け取りました`
                  : `Received a shared oshi list (${sharedOshiIds.length})`}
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
                className="rounded-lg bg-pink-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-pink-700"
              >
                {lang === "ja" ? "上書き取り込み" : "Replace"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAndSaveOshiIds([...oshiIds, ...sharedOshiIds]);
                  setSharedOshiIds(null);
                  cleanOshiSearchParam();
                }}
                className="rounded-lg border border-pink-300 bg-white px-3 py-1.5 text-xs font-bold text-pink-700 transition hover:bg-pink-100"
              >
                {lang === "ja" ? "今の推しに追加" : "Merge"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSharedOshiIds(null);
                  cleanOshiSearchParam();
                }}
                className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-pink-700 transition hover:bg-pink-100"
              >
                {lang === "ja" ? "閉じる" : "Dismiss"}
              </button>
            </div>
          </div>
        )}

        <Suspense
          fallback={
            <div className="flex min-h-[40vh] items-center justify-center">
              <div className="text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
                <p className="mt-2 text-xs font-bold text-slate-500">
                  {lang === "ja" ? "読み込み中..." : "Loading..."}
                </p>
              </div>
            </div>
          }
        >
          {renderPage()}
        </Suspense>
      </main>

      <Footer snapshot={snapshot} onNavigate={navigate} lang={lang} />

      {oshiModalOpen && (
        <Suspense fallback={null}>
          <OshiManagerModal
            isOpen={oshiModalOpen}
            onClose={() => setOshiModalOpen(false)}
            livers={snapshot.livers}
            oshiIds={oshiIds}
            onUpdateOshiIds={setAndSaveOshiIds}
            onNavigate={navigate}
            lang={lang}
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
            lang={lang}
            onNavigate={navigate}
            initialTab={submitInitialTab}
          />
        </Suspense>
      )}
    </div>
  );
}
