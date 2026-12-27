import { useEffect, useState } from "react";
import { Rss } from "lucide-react";
import type { GraphSnapshot } from "@nijina/schema";
import type { Lang } from "../lib/api";
import { BrandIcon } from "./BrandLogo";

interface FooterProps {
  snapshot: GraphSnapshot;
  onNavigate: (path: string) => void;
  lang?: Lang;
}

interface LiveTelemetry {
  d1Streams: number;
  submissionsApproved: number;
  submissionsRejected: number;
  submissionsHold: number;
}

export function Footer({ snapshot, onNavigate, lang = "ja" }: FooterProps) {
  const [telemetry, setTelemetry] = useState<LiveTelemetry | null>(null);
  const [triageMode, setTriageMode] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((raw: unknown) => {
        const data = raw as { liveTelemetry?: LiveTelemetry; triageMode?: string } | null;
        if (data?.liveTelemetry) setTelemetry(data.liveTelemetry);
        if (data?.triageMode) setTriageMode(data.triageMode);
      })
      .catch(() => {
        // Silent fallback when /api/health is unreachable
      });
  }, []);

  const totalTriaged = telemetry
    ? telemetry.submissionsApproved + telemetry.submissionsRejected + telemetry.submissionsHold
    : 0;

  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <BrandIcon className="h-6 w-6 shrink-0" />
              <p className="text-sm font-bold text-slate-800">
                にじナ！（nijina.link）— にじさんじ非公式ナレッジグラフ＆活動データベース
              </p>
            </div>
            <p className="max-w-3xl text-xs leading-relaxed text-slate-500">
              当サイトは個人が運営する<strong>非公式ファンサイト</strong>であり、ANYCOLOR株式会社およびにじさんじ公式、
              ならびに公式TCG『NIJISANJI 7 Colors Card Game（通称：にじなな）』とは一切関係ありません。
              メンバーシップ限定・FC限定情報は一切取り扱いません。
            </p>
            <p className="max-w-3xl text-[11px] leading-relaxed text-slate-400">
              <strong>出典・権利帰属：</strong>
              当サイトに掲載している動画サムネイル・チャンネルアイコン・配信メタデータ等の著作権・肖像権は、
              ANYCOLOR株式会社および各権利者に帰属します。各画像・動画は YouTube 等の公式配信元からの引用・公式埋め込み参照であり、
              権利侵害を目的としたものではありません。権利者様からの削除・修正のご要請には速やかに対応いたします。
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2 text-[11px] font-medium text-slate-600 lg:justify-end">
            <span className="rounded-full bg-slate-100 px-3 py-1">
              Snapshot: {snapshot.version}
            </span>
            {telemetry && (
              <span className="rounded-full bg-sky-50 px-3 py-1 text-sky-700">
                D1 Streams: {telemetry.d1Streams}
              </span>
            )}
            {telemetry && totalTriaged > 0 && (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                Loop C 審査済み: {totalTriaged}件
              </span>
            )}
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700">
              {triageMode === "gemini_decisions_api"
                ? "Live Decisions API"
                : "Cloudflare Workers + Decisions API"}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <a
              href="/livers"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/livers");
              }}
              className="font-semibold text-slate-600 transition hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "ライバー一覧" : "All Livers"}
            </a>
            <a
              href="/units"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/units");
              }}
              className="font-semibold text-slate-600 transition hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "ユニット一覧" : "Units"}
            </a>
            <a
              href="/events"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/events");
              }}
              className="font-semibold text-slate-600 transition hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "大型企画" : "Events"}
            </a>
            <a
              href="/schedule"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/schedule");
              }}
              className="font-semibold text-slate-600 transition hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "予定・アーカイブ" : "Schedule"}
            </a>
            <a
              href="/stats"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/stats");
              }}
              className="font-semibold text-slate-600 transition hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "統計・ランキング" : "Stats & Rankings"}
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/terms");
              }}
              className="font-semibold text-slate-600 transition hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "利用規約" : "Terms of Service"}
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/privacy");
              }}
              className="font-semibold text-slate-600 transition hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "プライバシーポリシー" : "Privacy Policy"}
            </a>
            <a
              href="/feed.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-slate-500 transition hover:text-amber-600 hover:underline"
            >
              <Rss className="h-3.5 w-3.5 shrink-0" />
              RSS / Atom
            </a>
            <a
              href="https://x.com/nin_amori"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-600 transition hover:text-indigo-600 hover:underline"
            >
              {lang === "ja" ? "運営: Amori (@nin_amori)" : "Operator: Amori (@nin_amori)"}
            </a>
          </div>
          <p className="text-[11px] text-slate-400">© 2026 Amori · nijina.link</p>
        </div>
      </div>
    </footer>
  );
}
