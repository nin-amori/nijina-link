import type { GraphSnapshot } from "@nijina/schema";

interface FooterProps {
  snapshot: GraphSnapshot;
}

export function Footer({ snapshot }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <p className="text-sm font-bold text-slate-800">
              にじナ！（nijina.link）— にじさんじ非公式ナレッジグラフ＆活動データベース
            </p>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-500">
              当サイトは個人が運営する<strong>非公式ファンサイト</strong>であり、ANYCOLOR株式会社およびにじさんじ公式、
              ならびに公式TCG『NIJISANJI 7 Colors Card Game（通称：にじなな）』とは一切関係ありません。
              メンバーシップ限定・FC限定情報は一切取り扱いません。
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] font-medium text-slate-600">
            <span className="rounded-full bg-slate-100 px-3 py-1">
              Snapshot: {snapshot.version}
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
              Loop A/B/C Ready
            </span>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700">
              Cloudflare Workers + Decisions API
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
