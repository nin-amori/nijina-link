import { ArrowLeft, ExternalLink, FileText, ShieldCheck } from "lucide-react";
import type { Lang } from "../lib/api";

interface PrivacyPageProps {
  lang: Lang;
  onNavigate: (path: string) => void;
}

export function PrivacyPage({ lang, onNavigate }: PrivacyPageProps) {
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
          onClick={() => onNavigate("/terms")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
        >
          <FileText className="h-3.5 w-3.5" />
          {lang === "ja" ? "利用規約を見る" : "View Terms of Service"}
        </button>
      </div>

      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="rainbow-border h-1.5 w-full" />
        <div className="space-y-8 p-6 sm:p-10">
          <header className="space-y-3 border-b border-slate-100 pb-6">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy Policy
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              プライバシーポリシー
            </h1>
            <p className="text-xs font-medium text-slate-500">
              制定日・最終改定日: 2026年12月27日 ／ 運営者: Amori
            </p>
            {lang === "en" && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                Note: The authoritative version of this Privacy Policy is written in Japanese.
                nijina.link is operated by Amori (
                <a
                  href="https://x.com/nin_amori"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline"
                >
                  @nin_amori
                </a>
                ).
              </div>
            )}
          </header>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">1. 基本方針</h2>
            <p className="text-sm leading-relaxed text-slate-700">
              Amori（以下「運営者」）は、非公式ファンサイト「にじナ！」（
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">nijina.link</code>
              、以下「当サイト」）における利用者のプライバシーを尊重し、取り扱う情報を最小限に抑える設計・運用を行います。
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              2. ブラウザ保存データ（localStorage）
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              当サイトでは、以下の2種類のキーをお使いのブラウザの{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">localStorage</code>{" "}
              に保存します。いずれもブラウザの設定またはサイトデータ削除によりいつでも消去できます。
            </p>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  nijina_my_oshi_v1
                </code>
                （マイ推し登録）: 「マイ推し」機能で選択したライバーIDを保存します。このデータは
                <strong>ご利用の端末内のみ</strong>
                に保存され、運営者のサーバーへ自動送信されることはありません。
              </li>
              <li>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  nijina_client_id_v1
                </code>
                （匿名ブラウザ識別子）: 情報提供の二重投稿防止と、「自分の投稿履歴」の照会を実現するために自動生成されるランダムな識別子（
                <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">brw_...</code>
                ）です。情報提供の送信時および投稿履歴の照会時のみ、リクエストヘッダー（
                <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
                  X-Nijina-Client-Id
                </code>
                ）で送信されます。サーバー側では元の識別子を保存せず、
                <strong>SHA-256 ハッシュ値のみ</strong>
                を二重投稿防止・ご自身の投稿履歴照会の目的に限定して保持します。サイトデータを消去すると履歴との紐付けはリセットされます。
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              3. 情報提供フォーム（Loop C）で受け付ける情報
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              利用者が任意で情報提供フォームを送信した場合、入力されたテキスト・参考URL（任意）・対象ライバーIDを以下のとおり取り扱います。
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
              <li>
                <strong>利用目的:</strong> 公開情報の真偽確認、ナレッジグラフ・活動データベースの品質向上および更新のため。
              </li>
              <li>
                <strong>AI 自動審査:</strong> 送信内容は Google Gemini API（Decisions API 等）へ送信され、規約適合性・スパム性・関連性・情報価値の自動判定に使用されます。
              </li>
              <li>
                <strong>即時破棄ルール:</strong> 規約違反・スパム・不適格と判定された投稿は、原文テキストおよび参考URLを<strong>保存せず即時破棄</strong>し、判定区分・スコア・日時などの匿名メタデータのみを監査ログとして Cloudflare D1 に記録します。
              </li>
              <li>
                <strong>通過した投稿:</strong> 一次審査を通過した投稿のみ裏取り調査およびナレッジグラフ反映作業のために保持します。
                <strong>氏名・メールアドレス・電話番号等の個人情報は入力しないでください。</strong>
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              4. アクセスログ・インフラストラクチャ
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              当サイトは Cloudflare Workers 上で稼働しており、セキュリティ保護・不正アクセス防止・障害解析・応答性能改善のため、
              Cloudflare の仕組み（Workers Observability / Traces 等）を通じてリクエストのメタデータ（アクセス日時、URLパス、HTTPステータス、IPアドレス等）が一時的に処理・記録される場合があります。
              これらの情報は個人を特定する目的には使用しません。
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              5. 外部サービス・埋め込みコンテンツ
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              当サイトは以下の外部サービスを利用・参照しています。各サービスの情報取り扱いは、それぞれのプライバシーポリシーに従います。
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
              <li>
                <strong>YouTube（Google LLC）:</strong> 動画サムネイル・公式チャンネルアイコンの参照、およびクリック時再生のプライバシー強化埋め込みプレイヤー（
                <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">youtube-nocookie.com</code>
                ）を利用しています。
              </li>
              <li>
                <strong>Google Fonts:</strong> 視認性向上のためウェブフォントを読み込みます。
              </li>
              <li>
                <strong>Cloudflare, Inc.:</strong> ホスティング、配信最適化、セキュリティ保護、データベース（D1/R2/KV）。
              </li>
              <li>
                <strong>Google Gemini API:</strong> 情報提供フォーム（Loop C）の自動審査および公開情報の裏取り補助。
              </li>
              <li>
                <strong>外部リンク先:</strong> YouTube・X 等の外部サイトへ移動した後は、移動先サービスのポリシーが適用されます。
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">
              6. Cookie・広告・ログイン機能
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              現在、当サイトにはアカウント登録・ログイン機能、広告配信、およびサードパーティ広告 Cookie を用いたトラッキングは導入していません。
              将来、アクセス解析や広告等を導入する場合は、本ポリシーを事前に改定・告知いたします。
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-extrabold text-slate-900">7. 本ポリシーの変更</h2>
            <p className="text-sm leading-relaxed text-slate-700">
              運営者は、法令改正や機能追加に応じて本ポリシーを改定することがあります。変更後の内容は当サイトに掲載された時点より適用されます。
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="text-base font-extrabold text-slate-900">
              8. 運営者情報・お問い合わせ・削除要請窓口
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
                  ※プライバシーに関するご質問、掲載情報や送信データの確認・削除要請は上記アカウントまでご連絡ください。
                </p>
              </dd>
            </dl>
          </section>
        </div>
      </article>
    </div>
  );
}
