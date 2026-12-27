import { ArrowLeft, ExternalLink, FileText, ShieldCheck } from "lucide-react";
import type { Lang } from "../lib/api";

interface TermsPageProps {
  lang: Lang;
  onNavigate: (path: string) => void;
}

export function TermsPage({ lang, onNavigate }: TermsPageProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => onNavigate("/")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {lang === "ja" ? "ホームに戻る" : "Back to Home"}
        </button>
        <button
          onClick={() => onNavigate("/privacy")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {lang === "ja" ? "プライバシーポリシーを見る" : "View Privacy Policy"}
        </button>
      </div>

      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="rainbow-border h-1.5 w-full" />
        <div className="space-y-8 p-6 sm:p-10">
          <header className="space-y-3 border-b border-slate-100 pb-6">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700">
              <FileText className="h-3.5 w-3.5" />
              Terms of Service
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              利用規約
            </h1>
            <p className="text-xs font-medium text-slate-500">
              制定日・最終改定日: 2026年12月27日 ／ 運営者: Amori
            </p>
            {lang === "en" && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                Note: The authoritative version of these Terms of Service is written in Japanese.
                nijina.link is an unofficial fan site operated by Amori (
                <a
                  href="https://x.com/nin_amori"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline"
                >
                  @nin_amori
                </a>
                ), unrelated to ANYCOLOR Inc. / NIJISANJI.
              </div>
            )}
          </header>

          <p className="text-sm leading-relaxed text-slate-700">
            本規約は、Amori（以下「運営者」）が運営する非公式ファンサイト「にじナ！」（ドメイン:
            <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">nijina.link</code>
            、以下「当サイト」）の提供条件および利用者の皆様との権利義務関係を定めるものです。
            当サイトをご利用いただいた場合、本規約に同意いただいたものとみなします。
          </p>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              第1条（適用範囲・非公式ファンサイトの位置づけ）
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              当サイトは、にじさんじ（NIJISANJI）所属・卒業ライバーの公開活動情報や関係性ナレッジグラフを整理・可視化する
              <strong>個人運営の非公式ファンサイト</strong>です。
              ANYCOLOR株式会社およびにじさんじ公式、ならびに公式TCG『NIJISANJI 7 Colors Card Game（通称：にじなな）』とは一切関係ありません。
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              第2条（著作権・出典明記・削除要請対応）
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
              <li>
                当サイトに掲載している動画サムネイル・チャンネルアイコン・配信メタデータ等の著作権・肖像権・その他一切の権利は、ANYCOLOR株式会社および各権利者に帰属します。
              </li>
              <li>
                動画サムネイル・アイコン・プレイヤーは YouTube 公式 CDN およびプライバシー強化埋め込み（
                <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">youtube-nocookie.com</code>
                ）からの引用・参照であり、画像バイナリの再配布は行っていません。
              </li>
              <li>
                当サイト独自のロゴ・UIデザイン・プログラム・構成テキストの権利は運営者に帰属します。
              </li>
              <li>
                権利者様・ご本人様からの掲載内容の修正・削除要請には、確認次第速やかに対応いたします。第7条の窓口よりご連絡ください。
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              第3条（情報提供機能・AI自動審査）
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              利用者は、当サイトの情報提供フォーム（Loop C）を通じて、公開配信やユニット関係性に関する情報提供を行うことができます。
              投稿にあたり、利用者は以下に同意するものとします。
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
              <li>
                投稿内容はそのまま公開されず、Google Gemini API 等を用いた自動一次審査および公開一次ソースの裏取り調査の対象となること。
              </li>
              <li>
                規約違反・スパム・不適格と判定された場合、原文テキストが即時破棄されること。
              </li>
              <li>
                採用された公開情報（配信URL、関係性メタデータ等）が、当サイトのナレッジグラフおよびデータベースに反映されること。
              </li>
              <li>
                投稿内容の採否について、運営者は個別の理由説明義務や反映義務を負わないこと。
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">第4条（禁止事項）</h2>
            <p className="text-sm leading-relaxed text-slate-700">
              利用者は、当サイトの利用にあたり以下の行為を行ってはなりません。
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
              <li>メンバーシップ限定・ファンクラブ限定・有料公開コンテンツの内容やURLを投稿・共有する行為</li>
              <li>ライバーの前世・中の人・住所・本名等のプライバシー情報・特定情報（ドクシング）を投稿・拡散する行為</li>
              <li>ライバー、ファン、第三者への誹謗中傷、なりすまし、ハラスメント、悪意ある虚偽情報の投稿</li>
              <li>スパム送信、自動ボットによる大量投稿、不正アクセス、サーバー・インフラへ過度な負荷をかける行為</li>
              <li>過度なスクレイピングや当サイトAPIの不正利用</li>
              <li>法令または公序良俗に反する行為、その他運営者が不適切と判断する行為</li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              第5条（免責事項・サービスの変更および停止）
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
              <li>
                当サイトは公開RSS・自動収集・コミュニティ情報提供をもとに運営しており、情報の正確性・完全性・最新性を保証しません。重要な情報は必ず公式発表・公式チャンネルをご確認ください。
              </li>
              <li>
                当サイトの利用、または利用できなかったことにより生じたいかなる損害についても、運営者は故意または重過失がある場合を除き責任を負いません。
              </li>
              <li>
                運営者は、事前通知なく当サイトの内容を変更、一時停止、または終了することができます。
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              第6条（規約の変更・準拠法）
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              運営者は、必要に応じて本規約を変更できるものとします。変更後の規約は当サイト上に掲載された時点から効力を生じるものとします。
              本規約は日本法を準拠法とし、日本国内の法令に従って解釈されます。
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="text-base font-extrabold text-slate-900">
              第7条（運営者情報・お問い合わせ窓口）
            </h2>
            <dl className="mt-3 grid grid-cols-1 gap-2 text-sm text-slate-700 sm:grid-cols-[140px_1fr]">
              <dt className="font-bold text-slate-500">サイト名</dt>
              <dd className="font-semibold">にじナ！（nijina.link）</dd>
              <dt className="font-bold text-slate-500">運営者</dt>
              <dd className="font-semibold">Amori</dd>
              <dt className="font-bold text-slate-500">お問い合わせ</dt>
              <dd>
                <a
                  href="https://x.com/nin_amori"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-indigo-600 underline hover:text-indigo-800"
                >
                  X（旧Twitter）: https://x.com/nin_amori
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <p className="mt-1 text-xs text-slate-500">
                  ※掲載内容の修正・削除要請、権利者様からのご連絡は上記アカウントまでお願いします。
                </p>
              </dd>
            </dl>
          </section>
        </div>
      </article>
    </div>
  );
}
