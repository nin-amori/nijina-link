import { lazy, Suspense, useEffect, useState } from "react";
import type { GraphSnapshot } from "@nijina/schema";
import { buildPageSeoMeta } from "@nijina/graph-engine/seo";
import { fetchSnapshot, type Lang } from "./lib/api";
import { loadOshiIds, saveOshiIds } from "./lib/oshi";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomePage } from "./pages/HomePage";

const SubmissionModal = lazy(() =>
  import("./components/SubmissionModal").then((m) => ({ default: m.SubmissionModal }))
);
const GraphPage = lazy(() => import("./pages/GraphPage").then((m) => ({ default: m.GraphPage })));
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
  const [lang, setLang] = useState<Lang>("ja");
  const [oshiIds, setOshiIds] = useState<string[]>(() => loadOshiIds());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitTargetIds, setSubmitTargetIds] = useState<string[]>([]);

  useEffect(() => {
    fetchSnapshot()
      .then(setSnapshot)
      .catch((err) => setError((err as Error).message));
  }, []);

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

  const toggleOshi = (id: string) => {
    setOshiIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveOshiIds(next);
      return next;
    });
  };

  const openSubmit = (targetIds: string[] = []) => {
    setSubmitTargetIds(targetIds);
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
        onToggleLang={() => setLang((l) => (l === "ja" ? "en" : "ja"))}
        oshiCount={oshiIds.length}
        onOpenSubmit={() => openSubmit()}
        livers={snapshot.livers}
        groups={snapshot.groups}
        events={snapshot.events}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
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

      {submitModalOpen && (
        <Suspense fallback={null}>
          <SubmissionModal
            isOpen={submitModalOpen}
            onClose={() => setSubmitModalOpen(false)}
            livers={snapshot.livers}
            defaultTargetLiverIds={submitTargetIds}
            lang={lang}
            onNavigate={navigate}
          />
        </Suspense>
      )}
    </div>
  );
}
