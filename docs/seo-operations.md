# SEO & Sitemap 運用ガイド（にじナ！）

本ドキュメントは、`https://nijina.link` の検索エンジン最適化（SEO）、動的 `sitemap.xml` / `robots.txt`、正規化、および日次ループでの品質チェック手順を定義します。

---

## 1. アーキテクチャ概要

- **共有 SEO / Sitemap エンジン**: `packages/graph-engine/src/seo.ts`（純 TypeScript、Node / Cloudflare Workers 両対応）
- **静的フォールバック生成**: `pnpm run data:build`（`scripts/build-graph-snapshot.ts`）が `apps/web/public/sitemap.xml` と `apps/web/public/robots.txt` を出力
- **エッジ動的配信**: `apps/web/worker/index.ts` が R2/KV の最新スナップショットを参照し、以下をリアルタイム生成・注入
  - `GET /sitemap.xml`（`Content-Type: application/xml; charset=utf-8`, `Cache-Control: public, max-age=600`）
  - `GET /robots.txt`（`Content-Type: text/plain; charset=utf-8`, `Cache-Control: public, max-age=3600`）
  - `www.nijina.link` → `https://nijina.link` の **301 リダイレクト**
  - HTML ルート（`/`, `/graph`, `/schedule`, `/units`, `/livers/*`, `/pairs/*`）への動的 `<title>` / `<meta name="description">` / `<meta name="robots">` / `<link rel="canonical">` / OGP / Twitter Card / JSON-LD 注入
- **クライアント遷移同期**: `apps/web/src/App.tsx` が SPA ナビゲーション時に `document.title`・`description`・`canonical`・`robots` を更新
- **Worker ルーティング**: `apps/web/wrangler.jsonc` の `assets.run_worker_first` で HTML・sitemap・robots・API のみ Worker を経由させ、静的アセット（`/assets/*`, `/data/*`）は CDN エッジから高速配信

---

## 2. `sitemap.xml` の仕様と `lastmod`

| URL パターン | `lastmod` 算出元 | `changefreq` | `priority` |
| --- | --- | --- | --- |
| `/` | `snapshot.generatedAt` | `hourly` | `1.0` |
| `/graph` | `snapshot.generatedAt` | `daily` | `0.9` |
| `/schedule` | `snapshot.generatedAt` | `hourly` | `0.9` |
| `/units` | `snapshot.generatedAt` | `weekly` | `0.7` |
| `/livers/:slug` | 当該ライバー参加配信の最新 `publishedAt`（なければ `snapshot.generatedAt`） | active: `daily` / graduated: `monthly` | `0.8` |
| `/pairs/:slugA/:slugB` | エッジの `lastCollabAt`（なければ関連配信の最新 `publishedAt` / `snapshot.generatedAt`） | `weekly` | `0.6` |

- `/pairs/:slugA/:slugB` は常に `slugA < slugB` の辞書順に正規化し、重複 URL を排除
- Loop A（日次データ同期）が R2/KV の `active_snapshot_key` を切り替えると、エッジ `/sitemap.xml` の内容と `lastmod` は**再デプロイ不要で自動更新**される

---

## 3. Soft 404 防止 & 正規化ルール

1. **ホスト正規化**: `https://www.nijina.link/*` はすべて `301 Moved Permanently` で `https://nijina.link/*` へ転送
2. **ペア URL 正規化**: `/pairs/mito-tsukino/kenmochi-toya` と `/pairs/kenmochi-toya/mito-tsukino` はどちらも同一の正規 `<link rel="canonical" href="https://nijina.link/pairs/kenmochi-toya/mito-tsukino" />` を出力
3. **実 HTTP 404 + `noindex`**: 存在しない `/livers/*` や `/pairs/*`、未定義パスは HTTP `404` かつ `<meta name="robots" content="noindex, nofollow" />` および `X-Robots-Tag: noindex, nofollow` を返却し、Soft 404 を防ぐ
4. **JSON-LD 構造化データ**:
   - `/`: `WebSite` + `SearchAction`
   - `/livers/:slug`: `Person` + `BreadcrumbList`
   - `/graph`, `/schedule`, `/units`, `/pairs/*`: `CollectionPage` + `BreadcrumbList`

---

## 4. Google Search Console セットアップ & 運用手順

1. [Google Search Console](https://search.google.com/search-console) にログインし、プロパティ **`nijina.link`（ドメインプロパティ推奨）** を追加
2. Cloudflare DNS（`nijina.link` ゾーン）に指定の TXT レコードを追加して所有権を確認
3. 左メニュー「**サイトマップ**」から以下を送信:
   - `https://nijina.link/sitemap.xml`
4. 「**URL 検査**」で代表 URL（`/`, `/graph`, `/livers/hayato-kagami`）をテストし、`<title>`・`canonical`・リッチリザルト（構造化データ）が認識されていることを確認
5. 週次・月次で以下を点検:
   - **ページ → インデックス登録**: 「クロール済み - インデックス未登録」「ソフト 404」「重複しています」の増加がないか
   - **サイトマップ**: 検出されたページ数がライバー数＋ペア数とおおむね一致しているか
   - **パフォーマンス**: 指名検索（ライバー名・ユニット名・ペア名）の CTR 改善余地

---

## 5. 自動品質ゲート（Loop B）

`scripts/smoke-test.ts` が本番カナリアリリース（10% → 100%）前に以下を自動検証し、失敗時は自動ロールバックされます。

- `GET /robots.txt` → 200 & `Sitemap: https://nijina.link/sitemap.xml`
- `GET /sitemap.xml` → 200 & `<urlset>` & `<lastmod>` & ライバー/ペア URL
- `GET /livers/hayato-kagami` → 200 & 動的 `<title>`（`加賀美ハヤト`） & `canonical` & `application/ld+json`
- `GET /livers/non-existent-seo-check` → **HTTP 404** & `noindex`
