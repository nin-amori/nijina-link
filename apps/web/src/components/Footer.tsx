import { Rss } from "lucide-react";
import type { GraphSnapshot } from "@nijina/schema";
import { BrandIcon } from "./BrandLogo";

interface FooterProps {
  snapshot: GraphSnapshot;
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const exploreLinks = [
    { path: "/live", label: "配信中のライブ" },
    { path: "/graph", label: "相関グラフ" },
    { path: "/stats", label: "統計・ランキング" },
    { path: "/livers", label: "ライバー一覧" },
    { path: "/schedule", label: "配信・予定" },
    { path: "/units", label: "ユニット・同期" },
    { path: "/events", label: "大型企画" },
  ];

  const infoLinks = [
    { path: "/changelog", label: "更新履歴・データログ" },
    { path: "/terms", label: "利用規約" },
    { path: "/privacy", label: "プライバシーポリシー" },
  ];

  return (
    <footer className="mt-16 border-t border-zinc-900/[0.08] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-6">
            <div className="flex items-center gap-2">
              <BrandIcon className="h-6 w-6 shrink-0" />
              <p className="text-sm font-bold text-zinc-900">
                にじナ！（nijina.link）
              </p>
            </div>
            <p className="max-w-2xl text-xs leading-relaxed text-zinc-500">
              当サイトは個人が運営する<strong>非公式ファンサイト</strong>であり、ANYCOLOR株式会社およびにじさんじ公式、
              ならびに公式TCG『NIJISANJI 7 Colors Card Game（通称：にじなな）』とは一切関係ありません。
              メンバーシップ限定・FC限定情報は一切取り扱いません。
            </p>
            <p className="max-w-2xl text-[11px] leading-relaxed text-zinc-400">
              <strong>出典・権利帰属：</strong>
              当サイトに掲載している動画サムネイル・チャンネルアイコン・配信メタデータ等の著作権・肖像権は、
              ANYCOLOR株式会社および各権利者に帰属します。各画像・動画は YouTube 等の公式配信元からの引用・公式埋め込み参照であり、
              権利侵害を目的としたものではありません。権利者様からの削除・修正のご要請には速やかに対応いたします。
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 text-xs lg:col-span-6 lg:justify-items-end">
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold tracking-wide text-zinc-400">探索</h3>
              <ul className="space-y-1.5">
                {exploreLinks.map((link) => (
                  <li key={link.path}>
                    <a
                      href={link.path}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(link.path);
                      }}
                      className="inline-block font-semibold text-zinc-600 underline-offset-4 transition-all duration-200 hover:translate-x-0.5 hover:text-zinc-950 hover:underline"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold tracking-wide text-zinc-400">サイト情報</h3>
              <ul className="space-y-1.5">
                {infoLinks.map((link) => (
                  <li key={link.path}>
                    <a
                      href={link.path}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(link.path);
                      }}
                      className="inline-block font-semibold text-zinc-600 underline-offset-4 transition-all duration-200 hover:translate-x-0.5 hover:text-zinc-950 hover:underline"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="/feed.xml"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1 font-semibold text-zinc-600 underline-offset-4 transition-all duration-200 hover:translate-x-0.5 hover:text-zinc-950 hover:underline"
                  >
                    <Rss className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:-rotate-12" />
                    RSS / Atom
                  </a>
                </li>
                <li>
                  <a
                    href="https://x.com/nin_amori"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block font-semibold text-zinc-600 underline-offset-4 transition-all duration-200 hover:translate-x-0.5 hover:text-zinc-950 hover:underline"
                  >
                    運営: Amori (@nin_amori)
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end border-t border-zinc-100 pt-4 text-[11px] text-zinc-400">
          <p>© 2026 Amori · nijina.link</p>
        </div>
      </div>
    </footer>
  );
}
