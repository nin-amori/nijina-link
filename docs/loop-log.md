# にじナ！（nijina.link）ループエンジニアリングログ

本ファイルは、自律改善サイクル（Observe → Build → Gate → Release → Re-observe）の実行履歴と次回改善候補を蓄積するレジャーです。

---

## 完了済みサイクル

### Loop 0（2026-12-27）— 基盤構築 & MVP 開通
- 企画書・アーキテクチャ設計・ループ設計ドキュメント整備
- `pnpm` モノレポ（`@nijina/schema`, `@nijina/graph-engine`, `@nijina/web`, `@nijina/poller`）
- 24ライバー / 24配信 / 96エッジ / 14インサイト / Golden Set 18テスト PASS

### Loop 1（2026-12-27）— 本番 Cloudflare & GitHub 連携
- D1 (`nijina-db`), R2 (`nijina-snapshots`), KV (`FLAGS`), Web Worker (`nijina-link-web`), 15分Cron Poller (`nijina-link-poller`) 作成・公開
- GitHub リポジトリ `nin-amori/nijina-link` 作成＆CI Green

### Loop 2（2026-12-27）— 40ライバー拡充 & 実機ブラウザ検証
- SMC組・VΔLZ・VOLTACTION・さくゆい・EN勢を含む **40ライバー** へ拡充
- 117件の実公開配信を YouTube RSS から同期（メン限 8件自動除外）
- 実機ブラウザ検証（コンソールエラー 0件）＆ 1015px幅ヘッダー折り返し修正
- `GEMINI_API_KEY`（実 `gemini-decision-2` + `gemini-helium`）および `CLOUDFLARE_API_TOKEN` 本番接続

### Loop 3（2026-12-27）— 累積マージ & Shrink Guard
- `petra-gurin`, `hana-macchia`, `rena-yorumi`, `kei-nagao`, `seraph-dazzlegarden` の公式チャンネルID修正
- `sync-youtube-rss.ts` を累積差分マージ方式に変更（117 → 136件、メン限19件除外）
- Loop A に減件防止ゲート（Shrink Guard: 本番配信数の90%未満で公開ブロック）を追加

### Loop 4（2026-12-27）— D1 還流ループ & UI/UX 改善
- 新規 `scripts/sync-from-d1.ts` で **Poller → D1 → Loop A → R2/KV** 還流ループを接続（**160 → 204配信 / 237エッジ / 28インサイト**）
- `shu-yamino` のチャンネルID修正（`UCG0rzBZV_QMP4MtWg6IjhEA`）
- グラフ斥力レイアウト拡大 & 優先度順ラベル衝突回避（重なりゼロ確認）
- 期間フィルタ（`全期間` / `直近1年` / `直近30日`）、ヘッダー愛称対応クイック検索、フッターライブテレメトリ（`D1 Streams: 204`, `Loop C 審査済み: 21件`）実装

### Loop 5（2026-12-27）— 自動化テストラン（D1成長還流 & UI小改善）
- **観測**: 15分 Cron Poller が D1 配信を `204 → 534件` に自動蓄積。Loop A/B 直近5 run すべて Green、未解決 Issue 0件。
- **同期**: `data:sync-d1` で `+230件` を還流マージ（公開スナップショット **`204 → 434配信` / `237 → 239エッジ` / `28 → 29インサイト` / コラボ `24 → 42件`**）。
- **UI改善**: ヘッダー検索プレースホルダー短縮（「検索...」）および `LiverDetailPage` アクションボタンの `whitespace-nowrap` 適用。

### Loop 6（2026-12-27）— 公式 YouTube アイコン・サムネイル・埋め込み・出典明記
- スキーマ（`LiverSchema` / `GraphNodeSchema`）に `avatarUrl` を追加し、新規 `scripts/sync-channel-avatars.ts` で **40/40 全ライバーの公式 YouTube チャンネルアイコン URL を取得**（画像バイナリは再保存せず公式 CDN 直参照）
- `KnowledgeGraphCanvas` のノードを公式アイコン丸抜き表示＋カラーリング（卒業は破線リング）に刷新
- `StreamCard` に **16:9 YouTube 公式サムネイル直参照**＋クリックでその場再生する **公式埋め込みプレイヤー (`youtube-nocookie.com`)**＋`出典: YouTube` 表記を追加
- `Header` / `HomePage` / `GraphPage` / `LiverDetailPage` / `PairDetailPage` に `LiverAvatar` を適用し、プロフィールに出典リンク・`Footer` に権利帰属および削除要請対応の明記を補強

### Loop 7（2026-12-27）— Loop C 完全無人接続（D1キュー→裏取り→PR自動起票）＆小バグ掃除
- `POST /api/submissions` に `X-Nijina-Dry-Run: 1` を実装し、`scripts/smoke-test.ts` からのテスト投稿が D1 キューを汚染しないよう改善
- 新規 `scripts/process-loop-c-queue.ts` で D1 `pending` キュー読み込み → 重複自動排除 → 実 `gemini-helium` 裏取り → **`gh pr create` 自動 PR 起票** → D1 `pr_created_tier2` 更新を接続
- `loop-community-intake.yml` を実 D1 キュー処理＋PR 自動起票フローへ刷新
- `sync-channel-avatars.ts` にパス長検証を追加し、`himawari-honma` の壊れたプレースホルダー URL（`/a`）を掃除
- `KnowledgeGraphCanvas` の wheel イベントを `{ passive: false }` リスナーへ変更しコンソール警告を解消

### Loop 8（2026-12-27）— 動的 `sitemap.xml`・`robots.txt`・エッジ SEO 注入
- 共有 SEO/Sitemap エンジン `packages/graph-engine/src/seo.ts`（`generateSitemapXml` / `generateRobotsTxt` / `buildPageSeoMeta` / `injectSeoIntoHtml`）を新設し、単体テスト `packages/graph-engine/test/seo.test.ts` を追加
- `scripts/build-graph-snapshot.ts` に静的フォールバック `apps/web/public/sitemap.xml`・`robots.txt` 生成を追加
- `apps/web/wrangler.jsonc` に `assets.run_worker_first` を設定し、HTML / `sitemap.xml` / `robots.txt` / `/api/*` をエッジ Worker で処理（静的アセットは CDN 直配信）
- `apps/web/worker/index.ts` に `www.` → apex 301 リダイレクト、動的 `/sitemap.xml`（R2/KV 連動 `lastmod`）、`/robots.txt`、ルート別 `<title>`/`description`/`canonical`/OGP/Twitter Card/JSON-LD 注入、および未存在パスの実 HTTP `404` + `noindex` を実装
- `apps/web/src/App.tsx` で SPA 遷移時の `document.title`・`description`・`canonical`・`robots` を同期
- `scripts/smoke-test.ts` に SEO 検証ゲート（`robots.txt`, `sitemap.xml`, 動的メタ, 404+`noindex`）を追加し、`docs/seo-operations.md` を整備

### Loop 9（2026-12-27）— サービスロゴ・アイコン一式・Web Manifest・OGP 画像
- オリジナル「Rainbow Constellation N」アイコン・ロゴ（`favicon.svg` / `logo-icon.svg` / `logo.svg`）および `site.webmanifest` を作成
- ヘッドレス Chrome でラスター画像（`icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, `og-image.png`）を生成し目視確認
- 再利用コンポーネント `apps/web/src/components/BrandLogo.tsx` を新設し、`Header.tsx`・`Footer.tsx`・`index.html`（favicon / apple-touch-icon / manifest / theme-color）へ統合
- `packages/graph-engine/src/seo.ts` の全ページにデフォルト OGP 画像（`https://nijina.link/og-image.png`）を設定し、単体テスト・スモークテストを拡充

### Loop 10（2026-12-27）— 利用規約（`/terms`）・プライバシーポリシー（`/privacy`）整備
- 運営者 **Amori**（`https://x.com/nin_amori`）を明記した利用規約（`TermsPage.tsx`）とプライバシーポリシー（`PrivacyPage.tsx`）を新設
- `Footer.tsx` に `/terms`・`/privacy`・運営者 X リンクを追加し、`SubmissionModal.tsx` に送信前の同意案内リンクを追加
- `wrangler.jsonc` の `run_worker_first`・`seo.ts`（`sitemap.xml` / `WebPage` JSON-LD / OGP）・単体テスト・スモークテストへ `/terms`・`/privacy` を追加

### Loop 11（2026-12-27）— ライバー大幅拡充（40 → 60名）・+7ユニット・Poller ラウンドロビン化
- JP +17名（ドーラ・三枝明那・伏見ガク・エデン組・Oriens・Dytica・3SKM）、EN +3名（Noctyx: アルバーン・サニー・浮奇）を公式チャンネル ID 実検証済みで追加（計 **60ライバー** / 現役55・卒業5）
- 既存ユニット補完（`dokuzuhonsha`・`meshers`・`kenmochi-toya`・`lauren-iroas`）＋ **7ユニット新設**（`togabito`, `eden-gumi`, `oriens`, `dytica`, `mechatu-a`, `3skm`, `noctyx`、計 **21グループ**）
- `pomu-rainpuff` の壊れたプレースホルダー `avatarUrl`（`/a`）を掃除し、全60名中 **58/60** の公式 YouTube アイコン URL を取得
- `sync-youtube-rss.ts` / `sync-from-d1.ts` の保持上限を `500 → 800` へ引き上げ、`workers/poller` を 15分 Cron ごとに最大35ch のラウンドロビン方式へ拡張
- 同期結果: **配信 `434 → 596件`（コラボ `42 → 116件`、メン限39件除外）・エッジ `239 → 361本`（JP×EN横断 `84 → 100本`）・インサイト `29 → 37件`・`sitemap.xml` `285 → 427 URL`**
- （メモ）既知の `himawari-honma` チャンネルIDのみ RSS 404 → 次回修正候補

### Loop 12（2026-12-27）— サービスアイコンのブラッシュアップ
- 「Rainbow Constellation N」アイコンをスタジオ品質へ再調整（`favicon.svg`, `logo-icon.svg`, `logo.svg`, `BrandLogo.tsx`）
- 背景に深いオブシディアンインディゴ＋デュアルオーロラ光＋上部ガラスリフレクションを採用
- N 字を3セグメント連続調和グラデーション（Cyan→Indigo / Indigo→Orchid→Rose / Rose→Amber→Emerald）化し、斜めブリッジに立体ドロップシャドウを付与
- ノードの太い黒枠を廃し、ラジアルグラデーション＆微細ハイライトの発光オーブへ刷新（16px〜512px、ライト/ダーク両背景のコンタクトシートで視認性確認済み）
- `icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, `og-image.png` を再生成し、ユーザー要望により星装飾を削除（`f776964`）

### Loop 13（2026-12-27）— ユニット詳細（`/units/:slug`）・企画一覧/詳細（`/events`, `/events/:slug`）新設
- `data/events/events.yaml` を拡充（既存3企画へ新規ライバー反映＋「にじさんじマリカ杯2026」「にじさんじ麻雀杯2026」追加で計 **5企画**）
- `UnitDetailPage.tsx`・`EventsPage.tsx`・`EventDetailPage.tsx` を新設し、相関サブグラフ・メンバー/参加者一覧・ペアショートカット・配信タブ切替を実装
- `UnitsPage.tsx`（種別/支部フィルタ＋詳細カード導線）・`LiverDetailPage.tsx`（ユニット/企画バッジのクリック遷移）・`Header.tsx`（5項目化: ホーム/グラフ/予定/ユニット/企画）を更新
- `worker/index.ts`（`/api/units`, `/api/units/:slug`, `/api/events`, `/api/events/:slug`）・`wrangler.jsonc`・`seo.ts`（`Organization`/`Event` JSON-LD & `sitemap.xml` 登録 & Soft 404 防止）・単体/スモークテストを拡充
- `release-prod.yml` の 100% 切替後待機を `5s → 20s` へ改善し、エッジ伝播待ちでの誤ロールバックを解消

### Loop 14（2026-12-27）— 配信・動画詳細ページ（`/streams/:id`）新設
- `StreamDetailPage.tsx` を新設し、公式プライバシー強化埋め込みプレイヤー（`youtube-nocookie.com`）・概要文・出演者/枠主カード・ペア年表ショートカット・関連ユニット/企画リンク・Xシェア/URLコピー・関連配信を実装
- `StreamCard.tsx` のタイトルおよび「詳細」リンクを `/streams/:id` へ接続（全6ページ対応）
- `worker/index.ts`（`GET /api/streams`, `GET /api/streams/:id`）・`wrangler.jsonc`（`run_worker_first` に `/streams/*` 追加）
- `seo.ts` に `VideoObject` JSON-LD・`og:type="video.other"`・YouTube サムネイル `og:image`・`sitemap.xml` 全配信登録・Soft 404 防止を追加

### Loop 15（2026-12-27）— 関係性修飾システム（大小・双方向/片方向）実装
- スキーマ（`RelationQualifierKindSchema` 13種 / `RelationScaleSchema` 大・中・小 / `RelationQualifierSchema`）および `GraphEdge.qualifiers` を新設
- `packages/graph-engine/src/qualifiers.ts` と `loader.ts`（`data/relations/*.yaml` 検証読み込み）を追加
- `graph-builder.ts` でキュレーション修飾（`data/relations/qualifiers.yaml` 37件: 尊敬・番組一緒・大会チーム・ゲームチーム・同じ趣味・先輩後輩・びーぴーえむ等）と構造からの自動抽出（`same_unit` / `same_wave` / `combo_nickname` / `same_event` / `music_partner` / `language_bridge`）を統合
- `RelationQualifierBadge.tsx`（バッジ＋詳細カード）を新設し、`PairDetailPage`（大/中/小フィルタ＋リンク付き共有ユニット/企画）・`GraphPage`（修飾タグフィルタ＋エッジインスペクター）・`LiverDetailPage`（上位2タグ表示）・`SubmissionModal`（関係性タグ提案デモ）へ統合
- `/api/graph?qualifierKind=...`・ペア詳細 SEO description 反映・単体/スモークテスト拡充

### Loop 16（2026-12-27）— 本間ひまわり RSS 復旧（55/55）・ダミー PR 整理・推し発見＆Xシェア展開
- `himawari-honma` のチャンネル ID 大文字小文字（`HK` → `hk`、`UC0g1AE0DOjBYnLhkgoRWN1w`）を修正し、リモート D1 更新＋公式アイコン＆RSS 同期（現役 **55/55 全チャンネル正常**・公式アイコン **59/60**）
- Loop 7 テスト時のダミー PR #2 / #3 をクローズ整理
- 再利用コンポーネント `ShareButtons.tsx`（URLコピー / Xでシェア）を新設し、ライバー詳細・ペア詳細・ユニット詳細・企画詳細・配信詳細の全5種詳細ページへ統合
- `HomePage.tsx` に「マイ推しからのおすすめ発見」（修飾タグ付き上位6名）と「最新の公開配信・動画アーカイブ」（最新6件）を追加

### Loop 17（2026-12-27）— 並列実行: 80ライバー拡充・コード分割・グラフ深化・Loop 16 UI監査修正
- **Track A（データ拡充 60 → 80 名）**: YouTube チャンネル/RSS HTTP 200 実測検証済みの新規 **20 名**（JP +14: Idios 7名・エクス/アルス/サンゴ/緑仙/チャイカ/でびる/フレン、EN +6: Krisis 3名・Ethyria 3名 ※遠藤霊夢は `graduated: 2025-08-17`）・新規 **3 ユニット**（`idios`, `krisis`, `ethyria` → 計 24）・キュレーション関係性修飾 **15 件**（計 52）を追加。RSS/D1 配信上限を `800 → 1000` に拡張（現役 **74/74 RSS 成功・0 失敗**、公式アイコン **79/80**、エッジ **844**、越境 **213**）、リモート D1 同期（795 クエリ）
- **Track B（コード分割）**: `App.tsx` で `HomePage` 以外（全11ページ＋`SubmissionModal`）を `React.lazy` + `<Suspense>` 化し、メインクライアントバンドルを `502.27 kB → 406.15 kB`（-19.1%、gzip `117.16 kB`）に削減・Vite 500kB 警告を解消
- **Track C（グラフ深化）**: `GraphPage.tsx` にユニット／企画フォーカス選択（`groupOrEventFocus`）と最短経路ファインダーの `<ShareButtons />` シェアカード・未接続フォールバックを追加
- **Loop 16 本番 UI 監査修正**: `index.css` に `@source "../../../packages/graph-engine/src/qualifiers.ts";` を追加し `中` 規模バッジ（`bg-slate-600`）の可視性を修正、`HomePage.tsx` / `KnowledgeGraphCanvas.tsx` でモバイル（390px）ヒーロー右端クリップと凡例ラベル重なりを修正、`Footer.tsx` のタブレット幅折り返しを `lg:` に改善

### Loop 18（2026-12-27）— 運用フロー改善 #1: Loop A/B 完全連動・排他制御・スナップショット原子的ロールバック
- 共通シュリンクガードスクリプト `scripts/shrink-guard.ts`（`pnpm run data:shrink-guard`）を新設し、配信数（90%未満）・ライバー数（95%未満）の急減を Loop A / Loop B 双方で自動ブロック
- Loop A（`loop-data-sync.yml`）と Loop B（`release-prod.yml`）に共通の `concurrency: nijina-production-deploy` を設定し、R2/KV/デプロイ競合を防止
- R2 スナップショットキーに `run_id` を付与（`snapshots/snapshot-<sha>-<run_id>.json`）し、日次同期・再実行で過去世代が上書きされないよう改善
- Loop B（`release-prod.yml`）単体で「D1新着配信マージ → ビルド → シュリンクガード → マスタ変更時のみ D1 シード（`data/livers/` または `data/groups/` 差分検知）→ R2 先行アップロード → Worker カナリア/100% 切替 → KV ポインタ切替 → 本番スモーク」まで一貫実行し、失敗時は Worker と KV ポインタを同時ロールバック

### Loop 19（2026-12-27）— 運用フロー改善 #2（日次オートメーション権限整備）＆ #3（Preview URL 事前スモーク）
- **#2 日次オートメーション整備**: `nijina-daily-loop-engineering` の `--reuse-conversation` を廃止して毎回クリーンな会話で開始するよう改善し、`git pull` / `gh pr list` / `gh pr view` / `gh workflow run` の最小権限と Loop C 自動 PR 棚卸し手順を追加
- **#3 Preview URL 事前スモーク**: `apps/web/wrangler.jsonc` で `preview_urls: true` を有効化し、`apps/web/worker/index.ts` で `*.workers.dev` 応答に `X-Robots-Tag: noindex, nofollow` を自動付与（本番ドメインには付与せず）
- Loop B（`release-prod.yml`）で本番トラフィック切替前に **Preview URL（`rel-<run_id>`）へ 100% 新版スモーク（`SMOKE_STAGE=full`）＋ `X-Robots-Tag: noindex` 検証**を実施し、`TRAFFIC_MODIFIED=1` ガードにより Preview 失敗時は正常な本番版を誤ロールバックしない設計へ強化

### Loop 20（2026-12-27）— 運用フロー改善 #4: Poller 差分 D1 書き込み最適化＆自動デプロイ化
- `workers/poller/src/rss.ts`（純粋ロジック分離）と `index.ts` に XML エンティティデコード（`decodeXmlEntities`）と `computeDiffEntries` を実装し、80件チャンクの `SELECT` 後に **新規・タイトル変更分のみ** を 50件チャンクの `env.DB.batch()` で書き込む差分方式へ刷新（定常時の D1 書込を大幅削減）
- 単体テスト `packages/graph-engine/test/poller.test.ts`（3ケース: XML デコード/メン限除外、差分抽出/重複排除、変更なし時の0件書込）を追加
- Loop B（`release-prod.yml`）に `workers/poller/` 差分検知による `nijina-link-poller` 自動デプロイを追加

### Loop 21（2026-12-27）— 運用フロー改善 #5（週次アバター自動更新）＆ #6（UI 回帰自動スモーク・Node 24 対応）
- **#5 週次アバター自動更新**: Loop A（`loop-data-sync.yml`）に毎週日曜（および手動 `sync_avatars: true`）の `pnpm run data:sync-avatars` を組み込み
- **#6a ヘッドレス Chrome UI 回帰スモーク**: `playwright-core` ベースの `scripts/ui-smoke.ts`（`pnpm run smoke:ui`）を新設し、デスクトップ（1280×800）・モバイル（390×844）× 主要5ルート（計10件）の横はみ出しゼロ・モバイルヒーロー見切れゼロ・`規模: 中` バッジ背景色・コンソール/ページエラーゼロを自動検証。Loop B の Preview URL 事前スモークに組み込み（本番切替前に実行）
- **#6b Node 24 対応**: 全4ワークフローの GitHub Actions を Node 24 ネイティブ版（`actions/checkout@v7` / `actions/setup-node@v7` / `pnpm/action-setup@v6` / `actions/github-script@v9`）へ更新し、Node 20 非推奨警告を解消

### Loop 22（2026-12-27）— 並列実行: 100ライバー到達・アーカイブ検索ハブ・横断オムニ検索
- **Track A（データ拡充 80 → 100 名到達）**: YouTube チャンネル/RSS HTTP 200 実測検証済みの新規 **20 名**（JP +14: あやかき5名・天宮こころ/魔使マオ/ラトナ・プティ・ジョー・力一/舞元啓介/夢追翔/町田ちま/ニュイ・ソシエール/ベルモンド・バンデラス、EN +6: ILUNA 4名・XSOLEIL 2名）・新規 **5 ユニット**（`ayakaki`, `posanke`, `nornis`, `iluna`, `xsoleil` → 計 29 ※`toko-inui` にも `nornis` を追記）・キュレーション関係性修飾 **15 件**（計 67）を追加。現役 **94/94 RSS 成功・0 失敗**、公式アイコン **99/100**、配信上限を `1000 → 1200` に拡張
- **Track B（公開配信アーカイブ検索ハブ）**: `SchedulePage.tsx` にテキスト検索・種別・ゲームタグ・年別・JP×EN越境・`条件をリセット`・24件ページング・誕生日月別フィルタを追加
- **Track C（グローバル横断検索）**: `Header.tsx` / `App.tsx` でライバー・ユニット・企画の横断検索（`Enter` 先頭遷移 / `Escape` 閉じ）とモバイル検索ドロワー（`sm:hidden`）を実装
- **品質ゲート拡充**: `scripts/ui-smoke.ts` に `/schedule` を追加（デスクトップ/モバイル計 **12/12** 自動検証）

### Loop 23（2026-12-27）— 並列実行: 120ライバー到達・統計/ランキング `/stats` 新設・Loop C 強化
- **Track A（データ拡充 100 → 120 名到達）**: YouTube チャンネル/RSS HTTP 200 実測検証済みの新規 **20 名**（JP +14: エリー・コニファー/えま★おうがすと/ルイス・キャミー/健屋花那/白雪巴/Speciale 5名/える/シスター・クレア/竜胆尊/夕陽リリ、EN +6: ヴェール ヴァーミリオン/クララ チャームウッド/凉舞 バレンウォート/クロード クローマーク/ジール・ギンジョウカ/セイブル）・新規 **6 ユニット**（`aka-no-soshiki`, `crossick`, `speciale`, `trigger`, `denauth`, `by-the-beat` → 計 35）・既存補完（`jp-1st += eru`, `posanke += eli-conifer`, `xsoleil += ver-vermillion`, `mao-matsukai`, `kenmochi-toya`, `gaku-fushimi`）・キュレーション修飾 **16 件**（計 83）を追加。現役 **114/114 RSS 成功・0 失敗**、公式アイコン **119/120**、配信上限を `1200 → 1400` に拡張
- **Track B（統計・ランキング `/stats` 新設）**: `StatsPage.tsx`（6 KPI・つながり数TOP15支部フィルタ付・JP×EN越境ハブTOP10・注目ペアTOP15・関係性修飾13カテゴリ分布・デビュー年別積上棒グラフ・Xシェア）を新設し、`App.tsx`（lazy）・`Footer.tsx`・`HomePage.tsx`・`seo.ts`（`CollectionPage` JSON-LD & `sitemap.xml`）・`wrangler.jsonc`・`ui-smoke.ts`（計 **14/14**）に統合
- **Track C（Loop C ゴールデンセット強化）**: `data/golden-set/submission-triage.json` を 6 → **14 ケース** に拡充し、`decisions.ts` のローカルフォールバック判定（日本語プロンプトインジェクション、小文字 `fc限定`、英語 `membership exclusive` / `real name` / `home address`、曖昧短文の `hold` 上限）を補強（`vitest` **37/37 PASS**）

### Loop 24（2026-12-27）— 並列実行: 140ライバー到達（ex-ID/ex-KR含む）・マイ推しURL共有＆バックアップ・サマリーコピー強化
- **Track A（データ拡充 120 → 140 名到達）**: 公式 `nijisanji.jp` ＆ YouTube `/about` ＆ RSS HTTP 200 実測検証済みの新規 **20 名**（JP +15: Ranunculus 3名・みたらし団 3名・フミ/山神カルタ・西園チグサ/北小路ヒスイ/東堂コハク・鷹宮リオン/シェリン・バーガンディ/ましろ爻/神田笑一、EN +2: フリオドール/ケイリクス・デボネア、ex-ID +1: エトナ クリムソン、ex-KR +2: ミン・スゥーハ/セフィナ）・新規 **5 ユニット**（`ranunculus`, `mitarashidan`, `orihimeboshi`, `selejo`, `nanajigen-seitokai` → 計 40）・`by-the-beat` 4/4 完成・既存所属更新（七次元生徒会6名等）・キュレーション修飾 **15 件**（計 98）を追加。現役 **134/134 RSS 成功・0 失敗**、公式アイコン **139/140**、配信上限を `1400 → 1600` に拡張
- **Track B（マイ推し URL 共有＆バックアップ）**: `apps/web/src/lib/oshi.ts` に `?oshi=` 共有URL生成/解析・JSONエクスポート/インポートを追加し、lazy 読み込みの `OshiManagerModal.tsx` を新設。`Header.tsx`（PCピル押下＋モバイルハートボタン）および `App.tsx`（`?oshi=` 受取バナー：上書き/追加/閉じる）へ統合
- **Track C（1クリックサマリーコピー＆SEO）**: `LiverDetailPage.tsx`（関係性サマリーコピー）と `PairDetailPage.tsx`（ペア年表サマリーコピー・`<h1>` セマンティック化・「グラフで見る」ボタン）を強化
- **障害予防修正**: 配信数 1,335 件超で `scripts/sync-from-d1.ts` の `execSync` が `ENOBUFS`（既定 1MB 超過）を起こし Shrink Guard が正常ブロックしたため、`maxBuffer: 20MB` へ拡張して解消

### Loop 25（2026-12-27）— 並列実行: 160ライバー到達・`/livers` 一覧ページ新設・D1ドリフト自動検知
- **Track A（データ拡充 140 → 160 名到達）**: 公式 `nijisanji.jp` ＆ YouTube `/about` ＆ RSS HTTP 200 実測検証済みの新規 **20 名**（JP +15: 魔界ノりりむ/赤羽葉子/卯月コウ/森中花咲/家長むぎ/早瀬走/奈羅花※`graduated: 2025-11-06`/来栖夏芽/レヴィ・エリファ/桜凛月/葉山舞鈴/宇志海いちご/雪城眞尋/愛園愛美/文野環、ex-ID +3: ナギサ・アルシニア/デレム・カド/ライラ・アルストロエメリア、ex-KR +2: ハ・ユン/ナ・セラ）・新規 **4 ユニット**（`zushiri`, `jp-2nd`, `tulip-gumi`, `mananatsu` → 計 44）・既存更新（`kuzuha`, `yuika-shiina`, `kana-sukoya`, `shellin-burgundy`, `mashiro-meme`）・キュレーション修飾 **15 件**（計 113）を追加。現役 **153/153 RSS 成功・0 失敗**、公式アイコン **159/160**、配信上限を `1600 → 1800` に拡張
- **Track B（`/livers` ライバー一覧ページ新設）**: `LiversPage.tsx`（検索・支部/現役・卒業/デビュー年フィルタ・5種ソート・1クリック推し登録）を新設し、`App.tsx`（lazy）・`HomePage.tsx`・`Footer.tsx`・`seo.ts`（`CollectionPage` JSON-LD & `sitemap.xml`）・`wrangler.jsonc`・`ui-smoke.ts`（計 **16/16**）へ統合
- **Track C（D1 マスタドリフト自動検知）**: `scripts/check-d1-master-drift.ts`（`pnpm run d1:check-drift`）を新設し、`release-prod.yml` がローカル/リモート D1 の `livers`・`groups` 件数差を検知して自動シードするよう強化

### Loop 26（2026-12-27）— 並列実行: 180ライバー到達・大型企画10件拡充・グラフ共有＆ペア比較
- **Track A（データ拡充 160 → 180 名到達 / 現役EN全28名コンプリート確認）**: 公式 `nijisanji.jp/talents` ＆ YouTube `/about` ＆ RSS HTTP 200 実測検証済みの現役新規 **20 名**（JP +15: すぷれあ4名・今宵、××と夢を見る。4名・えりぶり2名・渋谷ハジメ・モイラ・鈴原るる※2025-12-23復帰・鈴木勝・黒井しば、ex-KR +4: ヤン・ナリ/オ・ジユ/リュ・ハリ/イ・ロハ、ex-ID +1: ライ・ガリレイ）・新規 **4 ユニット**（`splare`, `yoiyume`, `eriburi`, `kr-4th` → 計 48）・`jp-1st` 現役6名完成・キュレーション修飾 **15 件**（計 128）を追加。現役 **173/173 RSS 成功・0 失敗**、公式アイコン **179/180**、配信上限を `1800 → 2000` に拡張
- **Track B（大型企画 5 → 10 件＆一覧検索）**: `data/events/events.yaml` に5大企画（にじフェス2025・Extreme Match VALORANT・スプラ祭り・にじ鯖夏祭り・年越しカウントダウン）を追加し既存5企画の参加者を拡充（参照切れ・重複0件）。`UnitsPage.tsx` / `EventsPage.tsx` にキーワード検索＆相互ナビリンクを追加
- **Track C（グラフディープリンク＆ペア比較）**: `GraphPage.tsx`（URLクエリ共有・`sessionStorage` プリセット・「この表示を共有」）・`PairDetailPage.tsx`（2人の最短経路をグラフ表示）・`StatsPage.tsx`（2人の関係性クイック比較カード）を実装

### Loop 27（2026-12-27）— 並列実行: 200ライバー到達マイルストーン・Worker 84%軽量化・高密度グラフ最適化
- **Track A（データ拡充 180 → 200 名到達）**: 公式 `nijisanji.jp/talents` ＆ YouTube `/about` ＆ RSS `<author>` 一致＆HTTP 200 実測検証済みの現役新規 **20 名**（JP +18: 2026年デビュー組 `rhyzygy` 2名/`poppun-parlor` 2名/`y4t4` 8名/`umyammy` 2名・春崎エアル・轟京子・矢車りね・空星きらめ、ex-KR +2: ガオン・アキラ・レイ）・新規 **6 ユニット**（`rhyzygy`, `poppun-parlor`, `y4t4`, `umyammy`, `kr-1st`, `kr-3rd` → 計 54）・既存更新（`suha-min`, `lee-roha`）・キュレーション修飾 **15 件**（計 143）を追加。現役 **193/193 RSS 成功・0 失敗**、公式アイコン **199/200**、配信上限を `2000 → 2200` に拡張
- **Track B（Worker バンドル 84% 軽量化）**: `apps/web/worker/index.ts` から静的 `snapshot.json` import を除去し、KVポインタ連動インメモリキャッシュ＋R2＋`ASSETS`（30秒TTL）フォールバックへ刷新。Worker SSR バンドルが `9,089.00 kB → 1,462.36 kB`（**-83.9%**）／gzip `882.51 kB → 206.30 kB`（**-76.6%**）へ大幅削減
- **Track C（高密度グラフ最適化）**: `GraphPage.tsx`（「大型企画のみの線を省略」トグル・省略件数表示）および `KnowledgeGraphCanvas.tsx`（画面外バウンディングボックスカリング・1,200本超の受動純イベント線抑制・ヒットテスト高速化）を実装し、5,205エッジ環境での滑らかな操作性を確保

### Loop 28（2026-12-27）— 並列実行: ライブ `/api/snapshot` R2配信・220ライバー到達・直近30日誕生日＆グラフ直行導線
- **Track A（ライブ `/api/snapshot` R2 配信＋ETag/304）**: `apps/web/worker/index.ts` に `GET /api/snapshot`（`loadSnapshot` 連動・弱 `ETag` `W/"${version}-${generatedAt}-${totalStreams}"`・`Cache-Control: public, max-age=120, stale-while-revalidate=300`・RFC 9110 弱比較による `If-None-Match` → `304 Not Modified`）を追加。`apps/web/src/lib/api.ts` の `fetchSnapshot()` を `/api/snapshot` 優先＋`/data/snapshot.json` フォールバックへ更新。`scripts/smoke-test.ts` に `/api/snapshot` 200/ETag/304 検証を追加
- **Track B（データ拡充 200 → 220 名到達 / 現役非双子全件網羅＋卒業アーカイブ20名）**: `nijisanji.jp/talents` ＆ YouTube `/about` ＆ RSS `<author>` 一致＆HTTP 200 実測検証済みの新規 **20 名**（残りの現役非双子全 **7 名**: 夢月ロア・物述有栖・雨森小夜・ギルザレンⅢ世・語部紡・飛鳥ひな・ソ・ナギ ＋ 卒業アーカイブ **13 名**: 鈴谷アキ・鈴鹿詩子・相羽ういは・グウェル・オス・ガール・安土桃・出雲霞・朝日南アカネ・シン・ユヤ・ミスタ・リアス・狐坂ニナ・ファルガー・オーヴィド・金子鏡・虎姫コトカ）を追加し **現役 200 名＋卒業 20 名＝計 220 名** を達成。新規 **4 グループ**（`seeds-1st`, `seeds-2nd`, `blues`, `yoru-okoku` → 計 **58**）、既存 10 グループ更新、キュレーション修飾 **15 件**（計 **158**）。現役 **200/200 RSS 成功・0 失敗**、公式アイコン **219/220**、配信上限を `2200 → 2400` に拡張
- **Track C（直近30日誕生日カレンダー＆詳細→グラフ直行）**: `HomePage.tsx`（Hero 無変更）の LIVE 予定直下に「直近30日の誕生日カレンダー（現役ライバー）」（`snapshot.referenceDate` 基準・年跨ぎ/閏年安全処理・最大8枚・`/schedule` 導線）を追加。`UnitDetailPage.tsx` / `EventDetailPage.tsx` に `<ShareButtons />` 横の「相関グラフで開く」ボタン（`nijina_graph_preset` 経由）を追加
- **ローカル検証**: `vitest` **6/6 files 37/37 PASS**、全パッケージ・スクリプト `typecheck` PASS、Worker SSR `1,463.55 kB`・クライアントエントリ `423.02 kB`（gzip `121.43 kB`・500kB超警告 0件）

### Loop 29（2026-12-27）— 並列実行: Poller 並列化・240ライバー＆15大型企画・検索⌘K＆クイック移動
- **Track A（Poller 並列取得＆誕生日インサイト堅牢化）**: `workers/poller/src/rss.ts` に純粋ヘルパー `selectBatchSlot` を抽出し、`workers/poller/src/index.ts` を `BATCH_SIZE = 40`（現役200名を5スロット＝75分周回）・`CONCURRENCY = 5`・チャンネル別 `6000ms` タイムアウト・`failedChannels`/`timedOutChannels` 計測へ刷新。`packages/graph-engine/src/insights.ts` の `nextOccurrenceDays` を `YYYY-MM-DD`/`MM-DD` 厳密検証＋非閏年 `02-29 → 02-28` クランプ＋当日 `本日お誕生日！` 表記へ強化。`poller.test.ts` / `graph.test.ts` にテスト 4 件追加（`vitest` **41/41 PASS**）
- **Track B（卒業アーカイブ拡充 220 → 240 名・大型企画 10 → 15 件）**: YouTube RSS HTTP 200＋`<author>` 一致＋公開誕生日実測確認済みの卒業アーカイブ **20 名**（JP 8・ex-ID 7・ex-KR 2・EN 3 → **現役 200 名＋卒業 40 名＝計 240 名**）、新規 **9 グループ**（`mayfu`, `rain-drops`, `harumiyatsumu`, `ttt`, `3setbbq`, `clovermcover`, `lan-nee3s`, `53renade`, `kr-5th` → 計 **67**）、既存 4 グループ更新、大型企画 **5 件**（にじさんじ歌謡祭2024・遊戯王MD祭2024・VSにじARK・NIJISANJI EN AR LIVE "COLORS"・KZHCUP SF6 2026 → 計 **15**）、キュレーション修飾 **15 件**（計 **173**）を追加。公式アイコン **239/240**、現役 RSS **200/200 成功・失敗 0**
- **Track C（オムニ検索キーボード UX・ライバー詳細→グラフ直行・UIスモーク拡張）**: `Header.tsx` に `⌘K`/`Ctrl+K`/`/` ショートカット、デスクトップ `/` キーキャップヒント、空クエリ時の「クイック移動」5ルート、`ArrowUp`/`ArrowDown`/`Enter`/`Escape` 操作を実装。`LiverDetailPage.tsx` に「相関グラフで開く」ボタン（`{ focus: liver.id }`）を追加。`scripts/ui-smoke.ts` に `/events/nijisanji-koshien-2026` を追加し **18 チェック（9ルート × 2ビューポート）** へ拡張
- **ローカル検証**: 全パッケージ・スクリプト `typecheck` PASS、`vitest` **6/6 files 41/41 PASS**、Worker SSR `1,463.55 kB`・クライアントエントリ `426.60 kB`（gzip `122.24 kB`・500kB超警告 0件）

### Loop 30（2026-12-27）— 並列実行: 「越境」UI・ラベル・自動修飾の全面撤去（後方互換維持）
- **Track A（エンジン・SEO・データ）**: `graph-builder.ts` の `auto-cross-*` 自動生成を撤去（JSON/Zod の互換フィールドは維持）、`qualifiers.ts` の `language_bridge` 表示を「多言語交流」/ `Multilingual` へ改称、`insights.ts` / `seo.ts` / `qualifiers.yaml` / `jp.yaml` から「越境」表記を除去（該当 **0 件**）
- **Track B（フロントエンド 12 ファイル）**: `HomePage`（4枠目を公開配信へ）・`KnowledgeGraphCanvas`（オレンジ破線・凡例 `JP×EN` 撤去）・`GraphPage`（`language_bridge` フィルタ・`越境` 指標/バッジ撤去）・`StatsPage`（4枠目 KPI を「ユニット・企画数」へ、TOP 10 ランキングを「コラボ回数ランキング TOP 10」へ刷新）・`LiversPage`（`越境数順` ソート＆カウンター撤去）・`LiverDetailPage`（`公開配信` へ、シェア/サマリーコピーから除去）・`PairDetailPage`・`UnitDetailPage`（`メンバー間リンク` へ）・`EventDetailPage`（3列カードへ）・`SchedulePage`（`JP×EN越境のみ` トグル撤去）・`StreamDetailPage`・`StreamCard` を整理
- **ローカル検証**: `typecheck` 全パス、`vitest` **6/6 files 41/41 PASS**、Worker SSR `1,463.54 kB`・クライアントエントリ `425.94 kB`（gzip `122.07 kB`・500kB超警告 0件）

### Loop 31（2026-12-28）— 5並列実行: ゲームタグ共通化・JPxEN/英訳廃止・グラフ200修飾・情報提供重複防止＆自分用結果照会
- **Track A（配信上限拡張＆ゲームタグ共通化）**: `packages/graph-engine/src/extractor.ts` に `inferStreamType` / `inferGameTag`（20 タイトル対応）を共通化し、`sync-from-d1.ts` / `sync-youtube-rss.ts` から再利用＆上限を `2400 → 3000`（`LIMIT 2950`）に拡張（`extractor.test.ts` **21/21 PASS**）
- **Track B（`JP×EN` 完全除去＆グラフ拡充）**: `en.yaml` / `groups.yaml` / `events.yaml` / `sample-streams.yaml` の残存 `JP×EN` / `cross-branch` / `クロスブランチ` 24 箇所を中立表現へ統一（ユーザー向け **0 件**）。定番コンビ **6 組**（`oshirii`, `maimoto-joe`, `rize-lulu`, `debiruru`, `benizuwai`, `thronez` → 計 **73**）、大型企画 **5 件**（にじさんじユニット歌謡祭2022・秋のポケモン祭り2023・イカ祭り2024・にじエペ祭2026・にじARKロストコロニー2026 → 計 **20**）、キュレーション修飾 **27 件**（計 **200**）を追加
- **Track C（英訳トグル廃止＆グラフ/導線改善）**: `App.tsx` / `Header.tsx` から `EN`/`JA` 切替を廃止し日本語固定化。`GraphPage.tsx` を 5 支部（`ALL / JP / EN / ex-ID / ex-KR`）フィルタ＋1 クリックリセット＋URL クエリ同期へ強化。`StreamDetailPage.tsx` に「相関グラフで開く」ボタン、`Footer.tsx` にユニット/企画/予定ナビリンクを追加
- **Track D1/D2（情報提供 二重投稿防止＆ブラウザ識別子による自分専用結果照会）**:
  - D1 マイグレーション `0002_submission_dedup_history.sql`（`client_id_hash`, `content_hash`, `url_hash`, `reason_ja`, `research_summary`＋3 インデックス）を本番へ先行適用（`1.87ms`）
  - `submission-utils.ts`（NFKC 正規化・YouTube URL 正規化・Web Crypto SHA-256 ハッシュ化・テスト 10 件）を追加
  - `POST /api/submissions` にプライバシー安全な 409 重複検知（他者の原文/ID/理由は非露出）、`GET /api/submissions/mine` に `X-Nijina-Client-Id` ヘッダ限定照会＆`Cache-Control: no-store, private` を実装。`process-loop-c-queue.ts` で `research_summary` も保存
  - `api.ts`（`localStorage` の匿名 `nijina_client_id_v1`）・`SubmissionModal.tsx`（2 タブ「情報を提供」/「自分の投稿履歴」・重複アラート・PR 確認リンク）・`PrivacyPage.tsx` を更新
- **ローカル検証**: `vitest` **7/7 files 66/66 PASS**、全 `typecheck` パス、Worker SSR `1,472.10 kB`・クライアントエントリ `426.95 kB`（gzip `122.35 kB`・500kB超警告 0件）

### Loop 32（2026-12-28）— 3並列実行: Loop C PR自動同期・Atomフィード `/feed.xml`・一覧フィルタ強化
- **Track A（Loop C PR ステータス自動同期）**: `submission-utils.ts` に `extractGitHubPrNumber` / `resolveResearchStatusFromPrState` を追加し、`process-loop-c-queue.ts` の先頭で `pr_created_tier2` を `gh pr view` で照会→マージで `verified_tier1`・クローズで `discarded` へ D1 自動反映（「自分の投稿履歴」へ自動連動）。単体テスト 5 件追加（`submission-utils.test.ts` **15/15 PASS**）
- **Track B（ライブ Atom フィード `/feed.xml`）**: `seo.ts` に `generateAtomFeedXml`（XML エスケープ・非メン限最新 40 件・`application/atom+xml`）を追加し、`worker/index.ts`（`GET /feed.xml`）・`wrangler.jsonc`（`run_worker_first` に `"/feed.xml"` のみ追加）・`index.html`（`<link rel="alternate">`）・`build-graph-snapshot.ts`（静的フォールバック）・`smoke-test.ts`・`seo.test.ts` へ統合
- **Track C（一覧＆アーカイブフィルタ UX 強化）**: `UnitsPage.tsx` を 5 支部（`ALL / JP / EN / ex-ID / ex-KR`）フィルタへ拡張、`EventsPage.tsx` に年別ピルを追加、`SchedulePage.tsx` に人気ゲームタグ TOP 8 クイックチップを追加、`Footer.tsx` に `RSS / Atom` リンクを追加
- **ローカル検証**: `typecheck` 全パス、`vitest` **7/7 files 72/72 PASS**、Worker SSR `1,475.09 kB`・クライアントエントリ `427.55 kB`（gzip `122.46 kB`・500kB超警告 0件）

### Loop 33（2026-12-28）— 3並列実行: セキュリティヘッダー＆ETagキャッシュ・配信オムニ検索＆履歴直行・おまかせ発見＆UIスモーク22件
- **Track A（エッジキャッシュ＆セキュリティヘッダー）**: `apps/web/worker/index.ts` の全非 3xx 応答に `X-Content-Type-Options: nosniff` / `Referrer-Policy: strict-origin-when-cross-origin` / `Permissions-Policy` / `X-Frame-Options: DENY` を付与。`/api/snapshot`（`JSON.stringify` 再利用＋304 時シリアライズ省略）・`/sitemap.xml`・`/feed.xml` に isolate メモ化と弱 `ETag` / `304 Not Modified` を実装。`smoke-test.ts` にセキュリティヘッダーおよび `/feed.xml` 304 検証を追加
- **Track B（配信オムニ検索＆投稿履歴ショートカット）**: `Header.tsx` の `⌘K` / `/` 検索対象に公開配信・動画（最新順最大 3 件、矢印キー移動統合）を追加し、`情報を提供` 横に「自分の投稿履歴」1 クリックボタン（`SubmissionModal` の `initialTab="history"` 連動）を配置
- **Track C（おまかせ発見＆UIスモーク拡張）**: `HomePage.tsx`（Hero 無変更）に「おまかせ発見＆ゲーム別アーカイブ」（ランダムライバー/注目ペア/ユニット＋人気ゲームタグ TOP 6 ジャンプ）を追加、`SchedulePage.tsx` に `nijina_schedule_game_preset` 連携を追加、`ui-smoke.ts` に `/units`・`/events` を追加（11 ルート × 2 ビューポート＝**22 チェック**）
- **ローカル検証**: `typecheck` 全パス、`vitest` **7/7 files 72/72 PASS**、Worker SSR `1,477.08 kB`・クライアントエントリ `433.73 kB`（gzip `123.76 kB`・500kB超警告 0件）

### Loop 34（2026-12-28）— 日次自律ループ: コラボ抽出精度改善（誤検出ノイズ除去）
- **観測**: `/api/health` 正常（`240` ライバー / `2,854` D1配信 / `9,150` エッジ / Loop C審査 `29` 件: 承認12・却下12・保留5）、オープン PR 0件・未解決 Issue 0件・直近 Loop A/B 正常。`rss-streams.yaml` の抽出理由分析で、`ライ`/`イブ`/`える`/`レン`/`レイ`/`Ver`/`Ex`/`魔王`/`かいせい` 等の短カナ・一般語・URL・他ライバー共有エイリアスによる大量誤検出（ローカル 1,323 マッチ中 863 件、`伊波ライ` コラボ数 645 肥大化等）を発見
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`）**:
  - 名前・エイリアス照合前に `https?://\S+` を除去（`youtubeChannelId` / `@xHandle` 照合は元テキストで維持）
  - 複数ライバー共有エイリアス（`ライ`, `Rai`, `セラ`）および一般語エイリアス（`魔王`, `探偵`, `王子`, `女神`, `教授`, `イブ`, `ver`, `ex`, `air`, `ray`, `petit`, `pog`）を自動コラボ抽出から除外
  - 3文字以下の ASCII は大文字小文字区別境界、3文字以下のカタカナはカタカナ境界（`(?<![\u30A0-\u30FFー])`）、4文字以下の純ひらがなはひらがな/漢字境界（敬称後続のみ許可）を適用
  - `data/golden-set/collab-extraction.json` に回帰ケース 3 件・`extractor.test.ts` に単体テスト 2 件を追加（`vitest` **7/7 files 77/77 PASS**）
  - `data/streams/rss-streams.yaml`（1,226件）を再抽出し、425件の誤検出参加者を除去・306件の誤分類 `collab` を修正（メン限 0件、ローカルエッジ `8,991 → 8,522`）
- **次回候補**:
  - `HomePage.tsx` の「収録ライバー」見出しに `ex-KR` を明記（現状 `JP / EN / ex-ID / 卒業アーカイブ` 表記）
  - `packages/graph-engine/src/insights.ts` の `ins-topic-...` ID 生成で日本語ゲームタグ（例: `雀魂`, `パワプロ`）が `ins-topic---` に衝突しないようエンコード改善
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` に未分類タイトル頻出ゲーム（`DELTARUNE`, `バイオハザード`, `あつまれどうぶつの森`, `逆転裁判` 等）を追加

### Loop 35（2026-12-28）— 日次自律ループ: トレンドトピックインサイト ID 衝突修正
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `2,963` 件・公開配信 `2,854` 件 / `8,585` エッジ / Loop C審査 `29` 件: 承認12・却下12・保留5）、オープン PR 0件・未解決 Issue 0件・直近 Loop B（`52132108384`）含む直近5 run すべて Green。`snapshot.json` 上で `ポケモン` の `trending_topic` ID が `ins-topic-----` となり、`パワプロ`・`スマブラ` 等の同文字数日本語ゲームタグと衝突する不具合を確認
- **不具合修正（`packages/graph-engine/src/insights.ts`）**:
  - `toTopicInsightId` を新設し、ASCII のみのトピックは従来形式（例: `ins-topic-mario-kart`）を維持しつつ、非 ASCII 文字や記号を含むトピックは FNV-1a 32bit ハッシュを用いて衝突しない一意な ASCII ID（例: `ポケモン` → `ins-topic-d0bf40f8`）を生成するよう改善
  - `packages/graph-engine/test/graph.test.ts` に単体テスト（`toTopicInsightId` および `generateInsights` の非衝突検証）を追加（`vitest` **7/7 files 78/78 PASS**、`pnpm run typecheck` / `pnpm run build` 全パス）
- **次回候補**:
  - `HomePage.tsx` の「収録ライバー」見出しに `ex-KR` を明記（現状 `JP / EN / ex-ID / 卒業アーカイブ` 表記）
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` に未分類タイトル頻出ゲーム（`DELTARUNE`, `バイオハザード`, `あつまれどうぶつの森`, `逆転裁判` 等）を追加

### Loop 36（2026-12-28）— ダミーデータ・デモ UI 全面撤去 & 実在イベント修正 & 本番 D1 クリーンアップ
- **ダミー配信の削除**: `data/streams/sample-streams.yaml`（Loop 0 の架空配信 24 件）を削除し、本番 D1 `nijina-db` からも該当 24 件（`youtube_video_id LIKE 'sample-%' OR id LIKE 'st-%'`）を削除（`2,963 → 2,939` 件、残存 `sample_*`: **0 件**）
- **本番 D1 投稿履歴のクリーンアップ**: 事前自動スモークテスト投稿 27 件（`created_at < '2026-12-27T09:00:00Z'`）を削除し、実ユーザーの指摘 2 件（「にじさんじGTA 2026という企画は存在しません」）を `research_status = 'verified_tier1'` へ更新（対応理由 `reason_ja` 記載）
- **実在イベント修正（`data/events/events.yaml`、20 → 19 企画）**:
  - 架空の `nijisanji-music-fest-2026`（にじナ音楽祭・歌枠リレー）を削除
  - `niji-gta-2026` を実在の `niji-gta-2024`（`2024-06-15`〜`2024-06-25`、主催: 叶・星川サラ、「にじサントス」100名超）へ修正し、開始後デビューの `lunlun` / `freodore` / `seible` を参加者から除外
  - `nijisanji-koshien-2026` の `id`/`slug`/`nameJa` を維持しつつ実日程（`2026-08-08`〜`2026-08-11`、ドラフト `2026-07-04`、優勝: 宇佐美リト／麒麟高校）へ修正
  - `nijisanji-mario-kart-2026`（`第8回マリオカートにじさんじ杯`、`2026-04-04`〜`2026-04-05`、主催: シェリン・バーガンディ）、`nijisanji-mahjong-2026`（`新春！にじさんじ麻雀杯2026`、`2026-01-10`〜`2026-01-12`）を修正
- **デモ UI・テスト・スクリプト整理**:
  - `SubmissionModal.tsx`: 「審査デモ:」プリセット 3 ボタン・`fillPreset` を削除し、プレースホルダーを一般化
  - `StreamDetailPage.tsx`: 「サンプル枠のため…」を「この動画は公式埋め込みプレビューに対応していません。」へ変更
  - `HomePage.tsx`: `allLiveAndUpcoming.length > 0` の時のみ LIVE・予定セクションを表示（Hero 無変更）
  - `SchedulePage.tsx`: `allUpcomingCount === 0` の時は推しサークルではなく公開アーカイブ検索を案内する中立文言を表示
  - `packages/graph-engine/test/graph.test.ts`: `sample-streams.yaml` 依存を除去し、インライン `MasterDataset` フィクスチャで `first_collab` / `long_time_reunion`（≥180日）/ `sharedStreams` を検証
  - `scripts/triage-and-research.ts`: `example123` ダミーフォールバックを撤去し、引数未指定時は stderr 案内＋`exit(1)`
- **検証**: 禁止語 grep 監査 **0 件**、`typecheck` 全ワークスペース/スクリプト PASS、`vitest` **7/7 files 79/79 PASS**、Worker SSR `1,477.08 kB`・クライアントエントリ `433.79 kB`（gzip `123.76 kB`・500kB 超警告 0 件）

### Loop 37（2026-12-28）— 日次自律ループ: `inferGameTag` ゲームタグ抽出ルール拡充（20 → 47ルール）
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,013` 件・公開配信 `2,939` 件 / `8,430` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、オープン PR `0` 件・未解決 Issue `0` 件・直近 Loop B 5 run および Loop A 3 run すべて Green（Loop C は直近 3 run 中 2 成功・1 失敗）。本番 `/api/snapshot`（`2,939` 件）のゲームタグ付与率が `337 / 2,939` 件（11.5%）にとどまり、`VCR STORY`（287 件）・`PUKEY GODDESS SHOT TRICK`（62 件）・`ゼルダの伝説`（54 件）・`恐応研式 恐怖診断`（37 件）・`Potato Please`（31 件）等の頻出タイトルが未分類であった
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`）**:
  - `GAME_TAG_RULES` を 20 → **47 ルール**へ拡充（`GTA V` へ `vcr story` / `#vcrstory`、`Splatoon` へ `イカ祭り` を統合し、`PUKEY GODDESS SHOT TRICK`, `ゼルダの伝説`, `恐応研式 恐怖診断`, `Potato Please`, `Deadlock`, `R.E.P.O.`, `魔法少女ノ魔女裁判`, `あつまれ どうぶつの森`, `ペルソナ`, `ドラゴンクエスト`, `バイオハザード`, `マリオパーティ`, `Escape from Tarkov`, `Phasmophobia`, `原神`, `FINAL FANTASY`, `DELTARUNE`, `逆転裁判`, `崩壊：スターレイル`, `星のカービィ`, `ゼンレスゾーンゼロ`, `Hollow Knight`, `都市伝説解体センター`, `8番出口`, `学園アイドルマスター`, `Shadowverse`, `ブルーアーカイブ` を追加）
  - 本番スナップショット `2,939` 件に対するシミュレーションでタグ付与が `337 → 970` 件へ増加を確認
  - `packages/graph-engine/test/extractor.test.ts` に新規タグ抽出・誤検出防止（`github repository check` 等）のテストを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 81/81 PASS**、`pnpm run build` PASS（Worker SSR `1,477.08 kB`・クライアントエントリ `433.79 kB`・gzip `123.76 kB`）
- **次回候補**:
  - `HomePage.tsx` の「収録ライバー」見出しに `ex-KR` を明記（現状 `JP / EN / ex-ID / 卒業アーカイブ` 表記）
  - `scripts/sync-from-d1.ts` の `LIMIT 2950` 上限見直しおよび既存 `rss-streams.yaml` 読み込み時の `inferGameTag` 再適用
  - D1 の Loop C 審査保留（`submissionsHold: 2`）および Loop C 失敗 run の原因確認

### Loop 38（2026-12-28）— 日次自律ループ: D1 同期のページネーション化＆上限拡張（2,950 → 4,500）
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,028` 件・公開配信 `2,978` 件 / `8,430` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、オープン PR `0` 件・未解決 Issue `0` 件・直近 Loop B 5 run および Loop A 3 run すべて Green（Loop C は直近 3 run 中 2 成功・1 失敗。失敗 run `52081077998` は当時の `createPullRequest` 権限不足によるもの）。D1 配信数（`3,028` 件）が `scripts/sync-from-d1.ts` の `LIMIT 2950` および保持上限 `3000` を超過しており、古い D1 配信の同期漏れが発生していた
- **同期パイプライン改善（`scripts/sync-from-d1.ts`, `scripts/sync-youtube-rss.ts`）**:
  - `scripts/sync-from-d1.ts` に `D1_PAGE_SIZE = 1500`・`MAX_RSS_STREAMS = 4500` を導入し、`ORDER BY published_at DESC, id ASC` のページネーション取得と `execFileSync` 呼び出しへ変更（`LIMIT 2950` による取りこぼしを解消）
  - `scripts/sync-from-d1.ts` および `scripts/sync-youtube-rss.ts` で既存 `data/streams/rss-streams.yaml` を読み込む際にも `inferGameTag` / `inferStreamType` を再適用するよう改善し、保持上限を `4500` に統一
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 81/81 PASS**、`pnpm run build` PASS（Worker SSR `1,477.08 kB`・クライアントエントリ `433.79 kB`・gzip `123.76 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `HomePage.tsx` の「収録ライバー」見出しに `ex-KR` を明記（現状 `JP / EN / ex-ID / 卒業アーカイブ` 表記）
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の簡素化
  - D1 の Loop C 審査保留（`submissionsHold: 2`）の内容確認

### Loop 39（2026-12-28）— 日次自律ループ: `ex-KR` 支部表記統一＆D1 保留キュー確認
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,031` 件・公開配信 `3,028` 件 / `8,431` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。リモート D1 確認によりメン限混入 `0` 件、Loop C 保留 `2` 件は Loop 36 で既対応（`research_status = 'verified_tier1'`）かつ `pendingLoaded: 0` であることを確認
- **UI・SEO 表記改善（`HomePage.tsx`, `seo.ts`, `index.html`, `seo.test.ts`）**:
  - `apps/web/src/pages/HomePage.tsx` のヒーローピルおよび「収録ライバー」見出しへ `ex-KR` を明記（`JP / EN / ex-ID / ex-KR / 卒業アーカイブ`）
  - `packages/graph-engine/src/seo.ts`（`/`, `/graph`, `/stats` の `description`）および `apps/web/index.html` の対応支部表記を `JP・EN・ex-ID・ex-KR・卒業ライバー` へ統一し、`packages/graph-engine/test/seo.test.ts` に検証アサーションを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 81/81 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `433.87 kB`・gzip `123.77 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐（353 箇所）の段階的簡素化
  - `KnowledgeGraphCanvas.tsx` の `ex-ID` / `ex-KR` ノード支部バッジ色分け（現状同一色 `#fb7185`）または凡例整理
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類頻出タイトル追加（D1 同期後スナップショットから再集計）

### Loop 40（2026-12-28）— 日次自律ループ: グラフ支部バッジ色分け（`ex-ID`/`ex-KR`）＆凡例拡充
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,033` 件・公開配信 `3,032` 件 / `8,433` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot` 監査でメン限混入 `0` 件・公式アイコン `240/240` を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。`KnowledgeGraphCanvas.tsx` で `ex-ID` と `ex-KR` が同一色 `#fb7185` となり、凡例に支部バッジの説明が未表示だった
- **UI 改善（`apps/web/src/components/KnowledgeGraphCanvas.tsx`）**:
  - `BRANCH_BADGE_COLORS` を導入し、`EN`（`#f59e0b`）・`ex-ID`（`#fb7185`）・`ex-KR`（`#10b981`）のノード支部バッジを明確に色分け
  - 表示中ノードに含まれる非 `JP` 支部のみを抽出する `visibleBranchBadges` を追加し、凡例に支部バッジ色見本を表示（`max-w-[calc(100%-5.5rem)]` によりモバイル幅でもズーム操作ボタンとの重なりを防止）
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 81/81 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.34 kB`・gzip `123.90 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐（353 箇所）の段階的簡素化
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類頻出タイトル追加（`プチプラネット`, `OUTLIER`, `Path of Exile 2`, `パラノマサイト`, `メタファー` 等）
  - `KnowledgeGraphCanvas` や一覧ページの細部 UX 調整（例：支部バッジ色と各ページバッジ色の統一・モバイル操作性改善）

### Loop 41（2026-12-28）— 日次自律ループ: `inferGameTag` ゲームタグ抽出ルール拡充（47 → 60ルール）
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,034` 件・公開配信 `3,033` 件 / `8,433` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。本番 `/api/snapshot`（`3,033` 件）監査でメン限混入 `0` 件を確認する一方、ゲームタグ付与は `1,018 / 3,033` 件にとどまり、`プチプラネット`・`Path of Exile 2`・`Drunken Goddess Reflux`・`OUTLIER`・`スーパーマリオ` 等の頻出配信タイトルが未分類だった
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `GAME_TAG_RULES` を 47 → **60 ルール**へ拡充（`プチプラネット`, `Path of Exile 2`, `Drunken Goddess Reflux`, `OUTLIER`, `スーパーマリオ` ※`マリオパーティ`/`Mario Kart` 非干渉ガード付き, `パラノマサイト`, `メタファー：リファンタジオ`, `鳴潮`, `Slay the Spire`, `逆転検事`, `SILENT HILL`, `PEAK` ※大文字完全一致境界, `龍が如く` を追加）
  - 本番スナップショット `3,033` 件に対する事前照合で `+141` 件の追加タグ付与（`1,018 → 1,159` 件、誤検出 0 件）を確認
  - `extractor.test.ts` に新規 13 ルールおよび誤検出防止テスト（`これは表現のメタファーです`, `peak performance chat`, `スーパーマリオパーティジャンボリー`）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 81/81 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.34 kB`・gzip `123.90 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `KnowledgeGraphCanvas` の支部バッジ色（`EN`/`ex-ID`/`ex-KR`）と各一覧・詳細ページバッジ色の統一
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（`ウマ娘`, `モンスターストライク`, `トモダチコレクション`, `ELDEN RING NIGHTREIGN` 等）

### Loop 42（2026-12-28）— 日次自律ループ: 支部バッジカラー統一＆共通 `BranchBadge` 化
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,036` 件・公開配信 `3,035` 件 / `8,433` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,035` 件）監査でメン限混入 `0` 件・ゲームタグ付与 `1,159` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。`KnowledgeGraphCanvas.tsx` の支部バッジ色（`EN: #f59e0b` / `ex-ID: #fb7185` / `ex-KR: #10b981`）に対し、`LiversPage.tsx`（`EN` がインディゴ、`ex-ID` がアンバー）や他ページ（グレー単色や `amber` 一律）で支部色が不一致となっていた
- **UI 改善（`apps/web/src/lib/branches.ts`, `apps/web/src/components/BranchBadge.tsx`, 他 11 ファイル）**:
  - `apps/web/src/lib/branches.ts` に `BRANCH_BADGE_COLORS`（グラフキャンバス用）と `branchBadgeClass`（`JP: sky` / `EN: amber` / `ex-ID: rose` / `ex-KR: emerald` / `CROSS: indigo`）を集約
  - 再利用コンポーネント `BranchBadge.tsx`（`size: xs | sm | md`）を新設し、`KnowledgeGraphCanvas` と同じ支部カラーパレットを `LiversPage`・`HomePage`・`StatsPage`・`LiverDetailPage`・`UnitDetailPage`・`UnitsPage`・`EventDetailPage`・`PairDetailPage`・`GraphPage`・`StreamDetailPage` へ統一適用
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 81/81 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.76 kB`・gzip `124.03 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（`ウマ娘`, `モンスターストライク`, `トモダチコレクション`, `ELDEN RING NIGHTREIGN` 等）
  - `Header.tsx` / `OshiManagerModal.tsx` の現役ライバー支部ピルへの `BranchBadge` 適用検討

### Loop 43（2026-12-28）— 日次自律ループ: `Header` / `OshiManagerModal` 現役支部ピルへの `BranchBadge` 統一
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,039` 件・公開配信 `2,896` 件 / `8,434` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`2,896` 件）監査でメン限混入 `0` 件（タイトル・概要欄とも `0` 件）・ゲームタグ付与 `1,109` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 6 run（Loop A `52177513785` / Loop C `52176939301` / Loop B `52176361800` 等）すべて Green。Loop A 同期ログにて、`sync-youtube-rss.ts` がチャンネル概要欄テンプレート内のメンバーシップ特典案内（「メンバー限定の配信を視聴できます」等）を `isMembersOnlyText` で誤除外し、通常公開配信 `142` 件が Loop A（`2,896`）と Loop B（`3,036`）間で増減する現象および `Grand Theft Auto V`（16 件）等の未タグタイトルを確認
- **UI 改善（`apps/web/src/components/Header.tsx`, `apps/web/src/components/OshiManagerModal.tsx`）**:
  - ヘッダーの全体検索ドロップダウン（`Header.tsx`）およびマイ推し管理モーダル（`OshiManagerModal.tsx`）の現役ライバー支部ピルをグレー単色バッジから共通 `BranchBadge`（`size="xs"` / `size="sm"`）へ統一し、サイト全画面の支部カラー統一を完了（卒業バッジは従来のグレー表示を維持）
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 81/81 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.81 kB`・gzip `124.10 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `sync-youtube-rss.ts` / `extractor.ts` で概要欄の汎用メンバーシップ特典案内（`特典`・`視聴できます`・`加入` 等）による公開配信の誤除外（約 `142` 件）を防ぐ安全な判定改善（メン限混入ゼロ維持）
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類頻出タイトル追加（`Grand Theft Auto` / `ドラゴンボール` / `Bloodborne` / `SEKIRO` / `UNDERTALE` / `ウマ娘` / `トモダチコレクション` 等）
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化

### Loop 44（2026-12-28）— 日次自律ループ: メンバーシップ特典案内による公開配信誤除外の解消（`isMembersOnlyStream` 導入）
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,039` 件・公開配信 `3,039` 件 / `8,433` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。現役 200 チャンネルの実 RSS 走査により、`isMembersOnlyText` に一致する `143` 件中 `141` 件超がチャンネル概要欄テンプレートの「メンバーシップ特典案内（スタンプ・絵文字・不定期メンバー限定配信等）」による通常公開配信の誤除外であることを実測確認
- **抽出・除外精度改善（`packages/graph-engine/src/extractor.ts`, `loader.ts`, `scripts/sync-youtube-rss.ts`, `scripts/sync-from-d1.ts`）**:
  - `isMembersOnlyStream` を新設（`isMembersOnly` フラグ・`title` のメン限キーワードは従来通り無条件除外し、`description` は狭く明確な特典案内フレーズのみを前処理で除去した上でメン限判定を継続し、メン限混入ゼロを維持）
  - `extractCollaborators`・`loader.ts`・`sync-youtube-rss.ts`・`sync-from-d1.ts` を `isMembersOnlyStream` へ統一（`workers/poller/src/rss.ts` は `title` 専用のため `isMembersOnlyText` 維持）
  - 現役 200 チャンネル実 RSS 照合で誤除外ヒットが `143 → 2` 件（タイトル `[メン限]` 1 件＋概要欄 `メン限出張占いです` 1 件のみ）へ改善を確認
  - `packages/graph-engine/test/extractor.test.ts` に特典案内テンプレート非除外＆特典案内併記時の本物メン限除外テスト 2 件を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 83/83 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.81 kB`・gzip `124.10 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類頻出タイトル追加（`Grand Theft Auto` / `ドラゴンボール` / `Bloodborne` / `SEKIRO` / `UNDERTALE` / `ウマ娘` / `トモダチコレクション` 等）
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `apps/web/public/feed.xml` や `/api/health` 等の定期観測に基づく微細な UI/UX 改善

### Loop 45（2026-12-28）— 日次自律ループ: `inferGameTag` 表記ゆれ補完＆頻出タイトル拡充（60 → 79ルール）
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,040` 件・公開配信 `3,039` 件 / `8,433` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。本番 `/api/snapshot`（`3,039` 件）監査でメン限タイトル一致 `0` 件を確認する一方、ゲームタグ付与は `1,161 / 3,039` 件にとどまり、`Grand Theft Auto`（16 件）・`ポケットモンスター`（7 件）・`マリオカート`（6 件）・`ストリートファイター`（4 件）等の表記ゆれや、`白銀の城`（19 件）・`デュエプレ`（11 件）・`Valheim`（9 件）・`ドラゴンボール`（7 件）等の頻出タイトルが未分類だった
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `GAME_TAG_RULES` に既設タグの表記ゆれ補完（`Grand Theft Auto` / `ポケットモンスター` / `マリオカート` / `ストリートファイター`）、`GTA VI` 分離、および頻出ゲーム **18 ルール**（`白銀の城`, `デュエプレ`, `Valheim`, `ドラゴンボール`, `デジモンストーリー`, `DayZ`, `スイカゲーム`, `Goose Goose Duck`, `Gartic Phone`, `Lobotomy Corporation`, `Bloodborne`, `アークナイツ：エンドフィールド`, `Seven Nights Ghost`, `SEKIRO`, `UNDERTALE`, `ウマ娘`, `トモダチコレクション`, `Skyrim`）を追加（`60 → 79` ルール）
  - 本番スナップショット `3,039` 件に対する事前タイトル照合で `+121` 件の追加タグ付与（`1,161 → 1,282` 件）を確認
  - `extractor.test.ts` に新規・補完ルール検証テスト（24 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 84/84 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.81 kB`・gzip `124.10 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（`Warhammer 40K: Darktide` / `Parking Together!` / `テトリス` 等）
  - `apps/web/public/feed.xml` や `/api/health` 等の定期観測に基づく微細な UI/UX 改善

### Loop 46（2026-12-28）— 日次自律ループ: `inferStreamType` 分類精度・音楽種別抽出改善＆`auto_sync` 再評価統一
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,040` 件・公開配信 `3,040` 件 / `8,433` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。本番 `/api/snapshot`（`3,040` 件）監査でメン限タイトル一致 `0` 件を確認する一方、`inferStreamType` が部分文字列で誤分類（`ANIMAL CROSSING` の `sing` による `music` 誤分類 2 件、`3Dio` バイノーラルマイク配信の `3d` による `anniversary` 誤分類 6 件、`乾杯`/`一杯` の `杯` による `event` 誤分類 6 件）を起こし、`踊ってみた`/`歌リレー`/`オリジナル曲`/`アカペラ` 等が `music` から漏れていること（137 件）を確認
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`, `scripts/sync-from-d1.ts`, `scripts/sync-youtube-rss.ts`）**:
  - `inferStreamType` の `music` 判定に `踊ってみた` / `歌リレー` / `歌コラボ` / `オリジナル曲` / `オリジナルソング` / `オリ曲` / `アカペラ` / `original song` を追加し、`mv`（`3DMV` 許容・英単語内除外）・`cover(ed|s|song)`・`music`・`sing(ing)`・`karaoke` へ語境界を適用（`CROSSING` / `discover` 誤検出を解消）
  - `anniversary` の `3d` を `\b3d\b` へ厳密化して `3Dio` 誤分類を解消し、`event` の `杯` を `(?<![一乾っ])杯`・`fest` を `\bfest(?:ival)?\b` へ厳密化して `乾杯`/`一杯` 誤分類を解消
  - `sync-from-d1.ts` / `sync-youtube-rss.ts` で `addedVia === "auto_sync"` の既存レコードを読み込む際は stale な `fallback` を渡さず最新ルールで再評価するよう統一
  - 本番 `3,040` 件に対するドライランで計 `151` 件の分類適正化（`live -> music` 110、`collab -> music` 27、`music -> live` 2、`anniversary -> live` 6、`event -> live` 5、`event -> collab` 1）を確認し、`extractor.test.ts` に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 85/85 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.81 kB`・gzip `124.10 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（`Warhammer 40K: Darktide` / `Parking Together!` / `テトリス` / `ほの暮しの庭` / `YAPYAP` 等）
  - `apps/web/public/feed.xml` や `/api/health` 等の定期観測に基づく微細な UI/UX 改善

### Loop 47（2026-12-28）— 日次自律ループ: `inferGameTag` ゲームタグ抽出ルール拡充（79 → 91ルール）
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,043` 件・公開配信 `3,040` 件 / `8,433` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。本番 `/api/snapshot`（`3,040` 件）および `/feed.xml`（40件 HTTP 200）・`/sitemap.xml`（11,814 URL HTTP 200）を監査し、メン限タイトル混入 `0` 件を確認する一方、`gameTag` 未分類配信の中に `BOMBANANA!`（10件）・`にじクラ`/`にじ鯖`（9件）・`グランブルーファンタジー`（7件）・`YAPYAP`（6件）・`ほの暮しの庭`（5件）・`夜の植物店`（5件）等の頻出タイトルが未付与のまま残存していた
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - 既存ルールへ `にじ鯖|にじクラ`（`Minecraft`）、カタカナ境界付き `(?<![ァ-ヴー])エペ(?![ァ-ヴー])`（`APEX Legends`）、`マリオパティー`（`マリオパーティ`）を補完
  - `GAME_TAG_RULES` に **12 ルール**（`BOMBANANA!`, `グランブルーファンタジー`, `YAPYAP`, `ほの暮しの庭`, `夜の植物店`, `深夜焼肉`, `クロノ・トリガー`, `PUBG`, `Warhammer 40K: Darktide`, `Parking Together!`, `テトリス`, `プロジェクトセカイ`）を追加（79 → **91 ルール**）
  - 本番 `3,040` 件に対する事前照合で `+63` 件の追加タグ付与（`1,287 → 1,350` 件）を確認し、`extractor.test.ts` に新規 12 ルール・補完表記・誤検出防止（`オペラ歌枠`）の 13 アサーションを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 85/85 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.81 kB`・gzip `124.10 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `StatsPage.tsx` のランキング支部フィルタ（現状 `ALL / JP / EN`）への `ex-ID` / `ex-KR` 追加や UI 微調整
  - `apps/web/public/feed.xml` や `/api/health` 等の定期観測に基づく未タグゲーム・新規配信の継続点検

### Loop 48（2026-12-28）— 日次自律ループ: `StatsPage` ランキング支部フィルタへ `ex-ID` / `ex-KR` を追加＆KPI内訳補完
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,043` 件・公開配信 `3,043` 件 / `8,436` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,043` 件）および `/feed.xml`（HTTP 200）・`/sitemap.xml`（HTTP 200）監査でメン限混入 `0` 件・ゲームタグ付与 `1,352 / 3,043` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 8 run すべて Green。`StatsPage.tsx` の「つながり数ランキング TOP 15」支部フィルタが `ALL / JP / EN` のみで `ex-ID`（13名）・`ex-KR`（14名）を選択できず、KPI「総ライバー数」のサブ表記も `JP / EN` のみの記載となっていた
- **UI 改善（`apps/web/src/pages/StatsPage.tsx`）**:
  - `つながり数ランキング TOP 15` の支部フィルタを `ALL / JP / EN / ex-ID / ex-KR` の全5区分へ拡張し、`flex-wrap` 適用でモバイル幅での折り返し・横はみ出しゼロと 0 件時フォールバック文言を追加
  - `総ライバー数` KPI カードのサブ表記へ `ex-ID` / `ex-KR` の人数（`JP 172 / EN 41 / ID 13 / KR 14`）および `title` 属性を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 85/85 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `434.81 kB`・`StatsPage` チャンク `24.17 kB`・gzip `124.10 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新規 D1 配信タイトルの点検）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 49（2026-12-28）— 日次自律ループ: 配信カード＆配信詳細のゲームタグクリックで `/schedule` ゲーム別アーカイブへ直行
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,045` 件・公開配信 `3,043` 件 / `8,436` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,043` 件）・`/feed.xml`（HTTP 200）・`/sitemap.xml`（HTTP 200）監査でメン限混入 `0` 件・ゲームタグ付与 `1,352 / 3,043` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions（Loop C `52226229220`・Loop B `52219317009`・Loop A `52177513785` 等）すべて Green。配信カード（`StreamCard.tsx`）および配信詳細ページ（`StreamDetailPage.tsx`）上の `gameTag` バッジが静的 `<span>` でクリック遷移できず、同一ゲームのアーカイブ一覧へ直接ジャンプできなかった
- **UI 改善（`apps/web/src/lib/api.ts`, `StreamCard.tsx`, `SchedulePage.tsx`, `StreamDetailPage.tsx`, `HomePage.tsx`, `LiverDetailPage.tsx`, `PairDetailPage.tsx`, `UnitDetailPage.tsx`, `EventDetailPage.tsx`）**:
  - `apps/web/src/lib/api.ts` に共通ヘルパー `SCHEDULE_GAME_PRESET_KEY` と `navigateToScheduleGame` を抽出し、`HomePage` のゲームタグ遷移処理と統合
  - `StreamCard.tsx`（全 7 ページの 9 箇所）と `StreamDetailPage.tsx` の `gameTag` バッジをボタン化し、他ページからは `/schedule` の該当ゲーム絞り込みへ直行、`/schedule` 上ではその場でフィルタ切替＋`#archive-search` へスムーズスクロールするよう改善
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 85/85 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `435.20 kB`・gzip `124.17 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類頻出タイトル追加（例: `雨のちハレ女`, `MOTHER`, `ツイステッドワンダーランド`, `NowLoadingが終わらない`, `Fields of Mistria`, `Tricky Madness` 等）
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 50（2026-12-28）— 日次自律ループ: `inferGameTag` ゲームタグ抽出ルール拡充（91 → 118ルール）＆表記ゆれ補完
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,048` 件・公開配信 `3,045` 件 / `8,436` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,045` 件）・`/feed.xml`（HTTP 200）・`/sitemap.xml`（HTTP 200）監査でメン限混入 `0` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `52226810284`・Loop C `52226229220` 等）すべて Green。Loop 49 で `gameTag` バッジの `/schedule` 遷移対応が完了した一方、本番配信 `3,045` 件中のゲームタグ付与は `1,353` 件（44.4%）にとどまり、`#DistrictV2`（Project Zomboid）・`雨のちハレ女`・`MOTHER`・`気のせいすぎるRPG`・`絶対遵守`・`Trees Hate You`・`NowLoadingが終わらない`・`ツイステッドワンダーランド`・`Fate/Grand Order`（`FGO`/`페그오`）等の頻出タイトルが未分類だった
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - 既存ルールへ表記ゆれを補完（`雀魂` ← `Mahjong Soul`、`恐応研式 恐怖診断` ← `恐怖診断`、`DayZ` ← `にじONELIFE`、`VALORANT` ← `VALO部門`）
  - `GAME_TAG_RULES` に **27 ルール**（`雨のちハレ女`, `MOTHER`, `気のせいすぎるRPG`, `絶対遵守`, `Project Zomboid`, `Trees Hate You`, `NowLoadingが終わらない`, `ツイステッドワンダーランド`, `Fate/Grand Order`, `呪ショッピング`, `Trash Day`, `Reshine`, `リズム天国`, `Everything is Crab`, `デジモンアリシオン`, `Fields of Mistria`, `Tricky Madness`, `最後のエレベーター`, `マビノギモバイル`, `Japanese Ramen Simulator`, `リ・ストーリー: 思い出修理屋-ReStory-`, `ウィズジェネレーション`, `KuloNiku: Bowl Up!`, `Super Battle Golf`, `たまごっち`, `Armored Core`, `Leaf it Alone`）を追加（91 → **118 ルール**）
  - 本番 `3,045` 件に対する照合で `+149` 件の追加タグ付与（`1,353 → 1,502` 件、音楽/記念配信での誤検出 0 件）を確認し、`extractor.test.ts` に 32 アサーション（`Mother's Day`・`マザーボード`・`restore` 誤検出防止含む）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 86/86 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `435.20 kB`・gzip `124.17 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新規 D1 配信タイトルの点検）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 51（2026-12-28）— 日次自律ループ: スナップショット `referenceDate` の JST 日次自動追従修正
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,048` 件・公開配信 `3,048` 件 / `8,436` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,048` 件）・`/feed.xml`（HTTP 200）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,504 / 3,048` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run（Loop B `52234309558`・Loop C `52226229220` 等）すべて Green。一方、`scripts/build-graph-snapshot.ts` に `referenceDate: "2026-12-27"` が固定されていたため、`2026-12-28` 時点の本番 `version`（`v0.1.0-20261227`）・`referenceDate`・誕生日カレンダー・期間フィルタ（`30d` / `1y`）・インサイト基準日が前日のまま据え置きになっていた
- **不具合修正（`packages/graph-engine/src/graph-builder.ts`, `scripts/build-graph-snapshot.ts`, `packages/graph-engine/test/graph.test.ts`）**:
  - `formatJstDate`（UTC+9 / Asia/Tokyo 基準の `YYYY-MM-DD` 整形）および `resolveSnapshotReferenceDate`（`NIJINA_REFERENCE_DATE` オーバーライドの `YYYY-MM-DD` カレンダー妥当性検証＋JST 当日フォールバック）を新設
  - `scripts/build-graph-snapshot.ts` の固定値 `"2026-12-27"` を `resolveSnapshotReferenceDate(process.env.NIJINA_REFERENCE_DATE, now)` へ置き換え、ビルド時に `version: v0.1.0-20261228`・`referenceDate: 2026-12-28` へ日次自動追従するよう修正
  - `packages/graph-engine/test/graph.test.ts` に JST 日跨ぎ境界およびオーバーライド検証の単体テストを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 87/87 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `435.20 kB`・gzip `124.17 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 日本語固定化後に各ページへ残っている未使用 `lang === "ja"` 分岐の段階的簡素化
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新規 D1 配信タイトルの点検）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 52（2026-12-28）— 日次自律ループ: `App.tsx` および共通コンポーネント群の未使用 `lang === "ja"` 分岐簡素化
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,049` 件・公開配信 `3,048` 件 / `8,436` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,048` 件）・`/feed.xml`（HTTP 200）・`/sitemap.xml`（HTTP 200）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,504 / 3,048` 件（49.3%）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `522423...`・Loop C `522262...` 等）すべて Green。日本語固定化後の `apps/web/src/` 内に未使用の `lang === "ja"` 分岐が `354` 箇所残存していた
- **コード簡素化（`apps/web/src/App.tsx`, `apps/web/src/components/` 計 10 ファイル）**:
  - `App.tsx`（5 箇所）および `components/` 8 ファイル（`BrandLogo.tsx`, `Footer.tsx`, `Header.tsx`, `KnowledgeGraphCanvas.tsx`, `OshiManagerModal.tsx`, `RelationQualifierBadge.tsx`, `ShareButtons.tsx`, `StreamCard.tsx` の計 75 箇所）に残っていた `lang === "ja"` 三項分岐・`labelJa`/`labelEn` 二重定義・冗長な `displayName(..., lang)` を日本語表記へ直接一本化
  - `pages/` 側との段階移行のため `components/` 9 ファイル（`SubmissionModal.tsx` 含む）の props 型は `lang?: Lang` として後方互換を維持
- **検証**: `App.tsx`・`components/` の `lang === "ja"` 残存 `0` 件、`pnpm run typecheck` PASS、`vitest` **7/7 files 87/87 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `433.94 kB`・gzip `123.80 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `apps/web/src/pages/`（14 ページ、計 `273` 箇所）に残っている未使用 `lang === "ja"` 分岐の段階的簡素化と `App.tsx` の `lang` 定数・`displayName` の整理
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新着 D1 配信タイトルの点検）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health`・孤立ノード（`so-nagi`, `hyona-elatiora`）のデータ拡充検討

### Loop 53（2026-12-28）— 日次自律ループ: 詳細・法務ページ群（7ファイル）の未使用 `lang === "ja"` 分岐簡素化
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,060` 件・公開配信 `3,052` 件 / `8,438` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,052` 件・`version: v0.1.0-20261228`）・`/feed.xml`（HTTP 200）・`/sitemap.xml`（HTTP 200）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,506 / 3,052` 件（49.3%）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `522511...`・Loop C `522262...` 等）すべて Green。Loop 52 で `App.tsx` / `components/` を整理した後の残件として、`apps/web/src/pages/`（14 ページ、計 `273` 箇所）に未使用の `lang === "ja"` 分岐が残存していた
- **コード簡素化（`apps/web/src/pages/` 詳細・法務 7 ファイル）**:
  - `TermsPage.tsx`・`PrivacyPage.tsx`・`LiverDetailPage.tsx`・`PairDetailPage.tsx`・`UnitDetailPage.tsx`・`EventDetailPage.tsx`・`StreamDetailPage.tsx` に残っていた `lang === "ja"` 三項分岐（60 箇所）・`{lang === "en" && ...}` ブロック・冗長な `displayName(..., lang)` 呼び出しおよび子コンポーネントへの `lang={lang}` 受け渡しを日本語表記へ直接一本化
  - `App.tsx` および残り一覧・メインページ側との段階移行のため、上記 7 ページの props 型は `lang?: Lang` として後方互換を維持
- **検証**: 対象 7 ページの `lang ===` / `displayName` 残存 `0` 件、`pnpm run typecheck` PASS、`vitest` **7/7 files 87/87 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `433.94 kB`・gzip `123.80 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `apps/web/src/pages/` 残りの一覧・メイン 7 ページ（`EventsPage`, `GraphPage`, `UnitsPage`, `LiversPage`, `SchedulePage`, `HomePage`, `StatsPage` 計 `213` 箇所）の未使用 `lang === "ja"` 分岐簡素化と `App.tsx` / `api.ts` の `lang`・`displayName` 整理
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新着 D1 配信タイトルの点検）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health`・孤立ノード（`so-nagi`, `hyona-elatiora`）のデータ拡充検討

### Loop 54（2026-12-28）— 日次自律ループ: 残り一覧・メイン7ページおよび `App.tsx` / `api.ts` の `lang` 整理完了
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,084` 件・公開配信 `3,068` 件 / `8,441` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,068` 件・`version: v0.1.0-20261228`）・`/feed.xml`（HTTP 200）・`/sitemap.xml`（HTTP 200）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,516 / 3,068` 件（49.4%）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 12 run（Loop B `52259815282`・Loop C `52226229220` 等）すべて Green。Loop 53 残件の残り 7 ページおよび `App.tsx` / `api.ts` / 全コンポーネントの未使用 `lang`・`displayName` 整理を実施
- **コード簡素化（`apps/web/src/` 一覧・メイン 7 ページ + `App.tsx` / `api.ts` + 既存 props 整理）**:
  - `EventsPage.tsx`・`UnitsPage.tsx`・`LiversPage.tsx`・`SchedulePage.tsx`・`GraphPage.tsx`・`HomePage.tsx`・`StatsPage.tsx` の未使用 `lang === "ja"` 三項分岐および `displayName(..., lang)` 呼び出しを日本語表記へ直接一本化
  - `apps/web/src/App.tsx`（`const lang: Lang = "ja"` と全 `lang={lang}` 受け渡し）、`apps/web/src/lib/api.ts`（未使用の `Lang` 型と `displayName`）、および全コンポーネント（9ファイル）・詳細/法務ページ（7ファイル）の不要な `lang?: Lang` props を撤去し、`apps/web/src/` 内の `lang` / `Lang` / `displayName` 残存 `0` 件を達成
- **検証**: `apps/web/src/` の `lang`/`Lang`/`displayName` grep `0` 件、`pnpm run typecheck` PASS、`vitest` **7/7 files 87/87 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新着 D1 配信タイトルの点検）
  - 孤立ノード（`so-nagi`, `hyona-elatiora`）の同期/ユニット・関係性データ拡充検討
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 55（2026-12-28）— 日次自律ループ: `inferStreamType` 競馬/記念日誤分類修正＆`inferGameTag` ルール拡充（118 → 138ルール）
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,118` 件・公開配信 `3,089` 件 / `8,443` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、本番 `/api/snapshot`（`3,089` 件・`version: v0.1.0-20261228`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,521 / 3,089` 件（49.2%）・孤立ノード `2` 件（`so-nagi`, `hyona-elatiora`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 15 run すべて Green。一方、本番配信の種別・タグ分析にて、競馬同時視聴（`有馬記念` 5件 ※うち `コラボ` 指定枠含む、`朝日杯FS` 1件）および `記念日`（1件）が `anniversary` / `event` に誤分類され、新着 D1 配信に未タグゲームタイトルが蓄積していることを確認
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `inferStreamType` の `記念` を `(?<!有馬)記念(?!日|館|撮影)`、`杯` を `(?<![一乾っ])(?<!朝日)杯` へ厳密化し、`15万人記念` / `生誕記念` / `にじさんじ麻雀杯` 等を維持したまま `有馬記念`・`記念日`・`朝日杯FS` の誤分類（計 7 件）を解消
  - `GAME_TAG_RULES` に実測確認済みの **20 ルール**（`LOST JUDGMENT`, `レイトン教授と蒸気の新世界`, `Woodo`, `DinoBones`, `アズールプロミリア`, `NTE` ※大文字完全一致境界, `空の軌跡`, `ドキドキ文芸部`, `風燕伝：Where Winds Meet`, `Fears to Fathom`, `Plants vs. Zombies`, `The Cabin Factory`, `The Classrooms`, `地獄銭湯`, `Jump King`, `Wish Impossible`, `アビスの宝石職人`, `The Midnight Walk`, `Endacopia`, `Stardew Valley`）を追加（118 → **138 ルール**、本番 `3,089` 件照合で `+34` 件の追加タグ付与を確認）
  - `extractor.test.ts` に新規 20 ルール＋誤検出防止（`enchanter commentary`）＋競馬/記念日回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 88/88 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 孤立ノード（`so-nagi`, `hyona-elatiora`）の同期/ユニット・関係性データ拡充検討（`hyona-elatiora` の YouTube RSS HTTP 200 確認済み）
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新着 D1 配信タイトルの点検）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 56（2026-12-28）— 日次自律ループ: 孤立ノード解消（`so-nagi`, `hyona-elatiora`）＆全ライバー連結回帰テスト追加
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,129` 件・公開配信 `3,121` 件 / `8,443` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,575 / 3,121` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。一方、全 240 ライバー中で `so-nagi`（`ex-KR`）と `hyona-elatiora`（`ex-ID`）の 2 名がエッジ 0 の孤立ノードとなっており、さらにローカルマスター単独ビルド時は `roa-yuzuki` もユニット・関係性未登録のため孤立していた
- **データ・テスト改善（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube oEmbed / チャンネル RSS / 動画概要欄で実在・公開確認済みの公式コラボ楽曲 3 本（`H4QruBg0cJ0`「Snow halation- μ's / cover」ソ・ナギ/バン・ハダ/エリーラ・ペンドラ/レザ・アヴァンルナ/叶、`xQQFWytLz2M`「KICKBACK」タカ・ラジマン/ヒョナ・エラティオラ/リクサ・ディレンドラ、`giQBn5xVyqE`「into reality (Japanese Ver.)」NIJISANJI ex-ID 13 名）を `data/streams/curated-streams.yaml`（`addedVia: master`, `isMembersOnly: false`）へ追加
  - `data/relations/qualifiers.yaml` に上記 3 楽曲の `sourceUrl` 付き関係性修飾 7 件および `roa-yuzuki` ⇄ `himawari-honma`（`combo_nickname`: `ろあひま`）の計 8 件（`200 → 208` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` に全マスターライバー連結検証（`isolated === []`、`so-nagi` 4 接続以上、`hyona-elatiora` 12 接続以上）を追加し、ローカルスナップショット上で孤立ノード `3 → 0` 件（`1,226 → 1,229` 配信 / `8,365 → 8,434` エッジ）を解消
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 89/89 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新着 D1 配信タイトルの点検）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測
  - 疎結合ノード（`chitose-kudou`, `nara-haramaung` 等の接続数 1〜2 ライバー）の公認ユニット・コラボ履歴の補完検討

### Loop 57（2026-12-28）— 日次自律ループ: `inferGameTag` NFKC 正規化＆新着ゲームルール拡充（138 → 163ルール）
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,141` 件・公開配信 `3,133` 件 / `8,511` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,579 / 3,133` 件・孤立ノード `0` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。一方、装飾 Unicode（`𝔽𝔽𝟙𝟜`）や空白なし表記（`AmongUs`）・日本語フル表記（`マインクラフト`/`にじサバ`/`モンスターハンター`）・GTA スト鯖（`#VSTCity`）・新着タイトル（`Phantom Blade Zero` / `めっちゃカメレオン` / `BALL PICKER` 等）が未分類のまま蓄積していた
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `inferGameTag` へ `text.normalize("NFKC")` を導入し、`𝔽𝔽𝟙𝟜`（→ `FINAL FANTASY`）等の装飾・全角文字を正規化照合するよう改善（NFKC で全角コロン `：` が `:` へ変換される `アークナイツ：エンドフィールド` も `[:：]?` で両対応化）
  - 既設ルールの表記ゆれ補完（`Minecraft` ← `マインクラフト`/`にじサバ`、`GTA V` ← `#?vstcity`、`Monster Hunter` ← `モンスターハンター`、`Among Us` ← `among\s*us`、`ゼルダの伝説` ← `\btloz\b`/`Ocarina of Time` 等）を実施
  - `GAME_TAG_RULES` に新着・頻出 **25 ルール**（`Phantom Blade Zero`, `めっちゃカメレオン`, `ゴースト トリック`, `アマガミ`, `ルーンファクトリー`, `AION2`, `Moldwasher`, `Little Goody Two Shoes`, `Astrophobia`, `Folded Fables`, `BILLS MUST BE PAID`, `Incursion Red River`, `Backrooms`, `宇宙恐竜-ゼットン-に恋して`, `Don't Drop The Cake`, `Warhammer Survivors`, `Dice Hoarder`, `StrangePool`, `Fall Guys`, `PLAYROOMS`, `Santa Claus in Trouble`, `LIMINOID`, `BALL PICKER`, `POOL LOOP`, `Double Whammy`, `Brick by Brick`）を追加（138 → **163 ルール**）
  - 本番 `3,133` 件タイトル照合で `+57` 件の追加タグ付与（`1,579 → 1,636` 件）を確認し、`extractor.test.ts` に NFKC・表記ゆれ・新規ルール検証テスト（33 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 90/90 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 疎結合ノード（`chitose-kudou` 等接続数 1〜2 ライバー）の公認コラボ履歴・ユニット補完検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への継続点検
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 58（2026-12-28）— 日次自律ループ: 疎結合ノード（`chitose-kudou`, `miyako-seto`）公認歌コラボ・関係性補完
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,151` 件・公開配信 `3,146` 件 / `8,511` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,647 / 3,146` 件・孤立ノード `0` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。一方、全 240 ライバー中で `chitose-kudou`（久遠千歳）が唯一 `degree = 1`（`meiji-warabeda` のみ接続）の疎結合ノードとなっていた
- **データ・テスト改善（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページおよび oEmbed / チャンネル RSS で実在・公開確認済みの公式コラボ歌動画 5 本（`5DfRzFrmHzQ`「絶望レストラン」月ノ美兎・久遠千歳・雨森小夜・樋口楓、`sMmMbYo8p1s`「ヤンキーボーイ・ヤンキーガール -《楓刀京明千葛》Cover」、`T71vkqZeniU`「ホワイトリリー covered by 雨森小夜 × 久遠千歳」、`yvUvamhYPHw`「ニルギリ / 久遠千歳 Cover」※動画・コーラス: 雨森小夜、`mXWunKlQpP4`「めろチョコ」愛園愛美・瀬戸美夜子）を `data/streams/curated-streams.yaml`（`addedVia: master`, `isMembersOnly: false`）へ追加
  - `data/relations/qualifiers.yaml` に「雨森久遠（`combo_nickname`）」および上記歌コラボの `sourceUrl` 付き `music_partner` 関係性修飾 9 件（`208 → 217` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` に `chitose-kudou`（`degree >= 8`）・`miyako-seto`（`degree >= 3`）の連結検証を追加（ローカルビルド: `1,229 → 1,234` 配信 / `8,434 → 8,445` エッジ）
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 90/90 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - その他 `degree = 2` の疎結合ノード（`tsumugu-kataribe`, `shin-yuya`, `song-mia`, `kunai-nakasato`, `victoria-brightshield` 等）の実在コラボ補完検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への継続点検
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 59（2026-12-28）— 日次自律ループ: コラボ抽出の定型宣伝文・短尺エイリアス誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,159` 件・公開配信 `3,160` 件 / `8,522` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,650 / 3,160` 件・孤立ノード `0` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions（Loop B `5230835...` 等）すべて Green。一方、`rss-streams.yaml`（`1,226` 件）の `extractCollaborators` 抽出理由を精査した結果、概要欄の定型宣伝・リンク欄（`【オ ジユ リュ ハリ オリジナルグッズ販売開始！】`・`▼同期のチャンネル @Kaisei_nijisanji`・`夜見れな×でびでび・でびる 個人グッズ販売`）や一般語・作品内語との衝突（`クレア編`/`クレア視点`・`少女レイ`/`夕霧レイ`・`鏡音レン`・`白雪レイド`・`ねむいンゴね`・`まめねこパチスロ部`・`テンポまる様`・`山田`）による誤検出コラボ `23` 件を発見
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` を新設し、概要欄の同期チャンネル案内・グッズ販売定型文・`鏡音レン` 表記をコラボ判定前に安全除去（単一行概要欄を過剰消費しない長さ制限付き正規表現を採用）
  - `GENERIC_COLLAB_ALIAS_SKIP` に `レイ`・`ンゴ`・`まめねこ`・`山田` を追加
  - 3文字以下カタカナの後続境界に `(?!...|編|視点|ルート)`、4文字以下純ひらがなの先行・後続境界にカタカナ文字種（`ALL_JA_CHAR_CLASS`）、2文字漢字に `(?!カタカナ)` 境界、`xHandle` 照合に英数字・`_` 境界を適用
  - `rss-streams.yaml` 全 `1,226` 件照合で真陽性を 1 件も失わずに誤検出 `23` 件の除去を確認し、ゴールデンセット 1 ケース（計 10 ケース）と単体テスト 1 件（2 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 92/92 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 疎結合ノード（`tsumugu-kataribe`, `roa-yuzuki`, `ryoma-barrenwort`, `shin-yuya`, `song-mia` 等 `degree = 2` ライバー）の実在コラボ補完検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への追加ルール検討（新着 D1 配信タイトルの点検）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 60（2026-12-29）— 日次自律ループ: 疎結合ノード（`degree = 2` ライバー11名）実在コラボ・関係性補完
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,163` 件・公開配信 `3,167` 件 / `8,510` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,655 / 3,167` 件・孤立ノード `0` 件を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions（Loop C `52326967535`・Loop B `52319366604` 等）すべて Green。一方、本番スナップショット上で `degree = 2` の疎結合ノードが `12` 名（`pomu-rainpuff`, `selen-tatsuki`, `ryoma-barrenwort`, `kunai-nakasato`, `victoria-brightshield`, `oh-jiyu`, `ryu-hari`, `akira-ray`, `roa-yuzuki`, `tsumugu-kataribe`, `shin-yuya`, `song-mia`）残存していた
- **データ・テスト改善（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページで実在・公開（HTTP 200）を実測検証済みのコラボ配信・歌動画 11 本（`trcaJLPbYdA` 1-2-DEVIL / `kTC5srJYYsQ` あくまのなつやすみ / `XhqJY6vCIxk` 子育てクイズ / `24QNMoISbM8` 限界バトル / `X2UuU_F9VOQ` てねてね / `iapaRPR4dRs` 88☆彡 / `5zDArzL-rMc` 劣等上等 / `9_py8OkjHio` Helldivers 2 / `QgRsBciZ4nE` 日本語先生 / `NB_lCy1usUA` Mrs.Pumpkinの滑稽な夢 / `kHCpeT1dUfA` 12 DAYS OF CHRISTMAS Cover ※EN 26名）を `data/streams/curated-streams.yaml`（`addedVia: master`, `isMembersOnly: false`）へ追加
  - `data/relations/qualifiers.yaml` に「でびロア（`combo_nickname`）」および上記コラボ・`HZb5Q-9QFdA`（ソ・ナギ イラスト担当）の `sourceUrl` 付き関係性修飾 19 件を追加
  - `packages/graph-engine/test/graph.test.ts` に上記 10 名の最小次数回帰アサーションを追加（ローカルスナップショット: `1,245` 配信 / `8,658` エッジ / メン限 `0` 件）
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 92/92 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `439.31 kB`・gzip `124.99 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類頻出タイトル追加（`進撃の巨人3`, `ピクミン4`, `Sloppy Forgeries`, `No Visitors Allowed`, `Just Weeding`, `vholume` 等）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測
  - ワークスペース上のローカルUI改善（パンくず・ライバーコンボボックス等）の整理・検証

### Loop 61（2026-12-29）— 日次自律ループ: `inferGameTag` ゲームタグ抽出ルール拡充（163 → 186ルール）＆大会/多言語表記補完
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,167` 件・公開配信 `3,182` 件 / `8,721` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,657 / 3,182` 件・`degree <= 2` 疎結合ノード `2` 件（`tsumugu-kataribe`, `song-mia`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run（Loop B `52330199481`・Loop C `52326967535` 等）すべて Green。なお、`#にじクアドラ` は VALORANT 部門と LoL 部門の双方が混在するため単一タイトル強制を回避し、`#Peace祭`（全件 APEX）・韓国語タイトル `고요한 시골 정원 이야기`（`ほの暮しの庭`）・`ビックラン/サーモンラン`（`Splatoon`）および新着ゲーム群を厳選抽出した
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - 既存ルールへ大会・支部表記ゆれを補完（`APEX Legends` ← `peace祭`、`Splatoon` ← `ビックラン|ビッグラン|サーモンラン`、`ほの暮しの庭` ← `고요한 시골 정원 이야기`）
  - `GAME_TAG_RULES` に **23 ルール**（`浮気判定シート`, `Dressmaker`, `Big Walk`, `vholume`, `青鬼`, `妹に運転を教える`, `TANUKI: Pon’s Summer`, `ピクミン`, `Sloppy Forgeries`, `No Visitors Allowed`, `Just Weeding`, `CODE VEIN`, `Roll for Order`, `DEAD LETTER DEPT.`, `Portal` ※`PS Portal` 除外ガード付き, `UNO` ※大文字境界付き, `リングフィット アドベンチャー`, `Helldivers 2`, `Rocket League`, `子育てクイズ もっとマイエンジェル`, `鯖サバイバー`, `ラーメンオーケストラ`, `ONE PIECEカードゲーム`）を追加（163 → **186 ルール**）
  - 本番 `3,182` 件に対する実モジュール照合で `+48` 件の追加タグ付与（`1,657 → 1,705` 件、音楽配信誤検出 `0` 件）を確認し、`extractor.test.ts` に新規 23 ルール・補完表記・誤検出防止（`PS Portal`, `unofficial fan stream`）の 28 アサーションを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 93/93 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等のスタッシュ済み変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への継続点検（`ポケチャン`・`ぽこ あ ポケモン`・`#にじクアドラ` 内部門別シグナル等）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health`・疎結合ノード（`tsumugu-kataribe`, `song-mia`）の定期観測

### Loop 62（2026-12-29）— 日次自律ループ: `inferGameTag` 拡充（186 → 221ルール）・`curated` 自動タグ補完・音楽表現改善
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,170` 件・公開配信 `3,188` 件 / `8,721` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,706 / 3,188` 件・`degree <= 2` 疎結合ノード `2` 件（`tsumugu-kataribe`, `song-mia`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。一方、`loadMasterDataset` が `curated-streams.yaml` の欠損 `gameTag` を `inferGameTag` で補完しておらず（`Helldivers 2` / `子育てクイズ` 等の取りこぼし）、`#にじクアドラ` 内部門別シグナル（`TEAM LAUREN`/`おーめん` vs `ヤスオ`/`BOTレーン`）・`ぽこあ`/`ポケチャン`・`浮気判定チェックシート`・`踊ってみました`/`歌ってみました`・`RATSHAKER™`（NFKC `TM` 変換）等の未分類/誤分類が残存していた
- **抽出精度・ローダー改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/src/loader.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `inferStreamType` に `歌ってみ(?:た|ました)|踊ってみ(?:た|ました)` を追加し、`踊ってみました` 投稿を `music` に正しく分類
  - `inferGameTag` 既設ルールへ `#にじクアドラ` 部門確定シグナル（`VALORANT`: `TEAM LAUREN`/`TEAM ROLEN`/`麻倉シノ`/`おーめん`、`League of Legends`: `ヤスオ`/`BOTレーン`＋`しゃるる杯`）、`ポケモン`（`ぽこあ`/`ポケチャン`）、`浮気判定シート`（`浮気判定チェックシート`）を補完
  - `GAME_TAG_RULES` に **35 ルール**（`ハイシン`, `進撃の巨人`, `ロックマン`, `ドンキーコング`, `Nintendo Switch Sports`, `地獄アパート`, `RATSHAKER` ※NFKC `TM` 対応, `REC:REWIND`, `13Z-十三座戦記-`, `ORBITALS`, `A Place for Hue`, `The Library`, `The Pale`, `SHRED A BILLION`, `The Dandelion Endures.`, `サンリオ パーティランド`, `イナズマイレブン`, `ファイアーエムブレム`, `18TRIP`, `グランツーリスモ7`, `オブラ・ディン号の帰還`, `ネタバレが激しすぎるRPG`, `I AM YOUR BEAST`, `Naraka: Bladepoint`, `RWBY: Grimm Eclipse`, `Totally Reliable Delivery Service`, `SUPERNORMAL`, `PHOTOMALY`, `GATEHOLT`, `Find the needle`, `BOO & BONES`, `DESKTOP EXPLORER`, `地獄怨恨`, `Stockroom Syndrome`, `VILLAGE IN THE SHADE`）を追加（186 → **221 ルール**）
  - `packages/graph-engine/src/loader.ts` の `loadMasterDataset` で `gameTag` 未設定レコードへ `inferGameTag(stream.title, stream.gameTag)` を自動補完（明示設定済みタグは維持）
  - 本番 `3,188` 件照合で `+59` 件の追加タグ付与（`1,706 → 1,765` 件）・`+1` 件の音楽分類修正を確認し、`extractor.test.ts` に新規テスト（47 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 94/94 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等のスタッシュ済み変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信への継続点検（`tsumugu-kataribe` の `jp.yaml` `waveId: harumiyatsumu` 補完含む）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health` 定期観測

### Loop 63（2026-12-29）— 日次自律ループ: `jp.yaml` 所属 `waveId` / `unitIds` 双方向整合性補完＆回帰テスト追加
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,174` 件・公開配信 `3,189` 件 / `8,721` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,766 / 3,189` 件（`55.4%`）・`degree <= 2` 疎結合ノード `2` 件（`tsumugu-kataribe`, `song-mia`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。一方、マスタデータの双方向整合性監査にて、`tsumugu-kataribe` の `waveId: harumiyatsumu` / `unitIds` 欠落に加え、`minato-fuwa`（`waveId: 夜王国`）・`akina-saegusa`（`waveId: benizuwaigani`）の ID 不一致、および `ars-almal`・`tomoe-shirayuki`・`ibrahim`・`hana-macchia`・`rai-galilei`・`layla-alstroemeria`・`nagisa-arcinia`・`derem-kado`・`seffyna` の `waveId` / `unitIds` 欠落、`rain-drops` 5 名（`eru`・`masaru-suzuki`・`ryushen`・`rikiichi-joe`・`akina-saegusa`）の `unitIds` 欠落を検出
- **データ・テスト改善（`data/livers/jp.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - `data/livers/jp.yaml` の `waveId` 欠落・ID 不一致（12 名：`tsumugu-kataribe` → `harumiyatsumu`、`minato-fuwa` → `yoru-okoku`、`akina-saegusa` → `benizuwai` 等）および `unitIds` 欠落（12 名：`rain-drops` 5 名、`harumiyatsumu`、`3setbbq`、`clovermcover`、`lan-nee3s`、`53renade` 2 名、`kr-5th`）を `data/groups/groups.yaml` と双方向一致するよう補完・統一
  - `packages/graph-engine/test/graph.test.ts` に全 `wave` / `official_unit` 所属ライバーの `waveId`・`unitIds` 双方向整合性を検証する単体回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 95/95 PASS**、`pnpm run build` PASS（ローカル `1,245` 配信 / `8,658` エッジ / Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等のスタッシュ済み変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類配信点検（`Umamusume`, `Bloodstained`, `地獄怨根` 表記ゆれ等）
  - D1 の Loop C 保留 2 件を含む新規投稿キューの監視および `/api/health`・疎結合ノード（`tsumugu-kataribe`, `song-mia`）の定期観測

### Loop 64（2026-12-29）— 日次自律ループ: `inferGameTag` 表記ゆれ補完＆ゲームタグ抽出ルール拡充（+20ルール）
- **観測**: `/api/health` 正常（`240` ライバー / 公開配信 `3,193` 件・D1配信 `3,193` 件 / `8,721` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分、`Loop C` 直近 run `52326967535` 成功・`pendingLoaded: 0`）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,769 / 3,193` 件（`55.4%`）・`degree <= 2` 疎結合ノード `2` 件（`tsumugu-kataribe`, `song-mia`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。一方、本番未分類タイトルの中に `Umamusume`・`地獄怨根`・`【OW】`・`Bloodstained`・`トリッカル`・`マダミス`・`Ratopia`・`MapleStory`・`RATATAN`・`Dave the Diver` 等のゲーム配信が残存していた
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - 既設ルールへ表記ゆれ・大文字境界ルールを補完（`ウマ娘` ← `umamusume`、`地獄怨恨` ← `地獄怨[恨根]`、`Overwatch` ← 大文字境界付き `(?<![A-Za-z0-9])OW(?![A-Za-z0-9])`）
  - `GAME_TAG_RULES` に実測確認済みの **19 ゲームタイトル**（`Bloodstained`, `トリッカル`, `マーダーミステリー`, `Ratopia`, `MapleStory`, `Leviathan: Rhino`, `Megastore: Tidy Up Together`, `RATATAN`, `Dave the Diver`, `Coral Island`, `UNDERWARD`, `夜間警備`, `Chants of Sennaar`, `Cold Shelter`, `カニノケンカ`, `漢字でGO!`, `妖怪ウォッチ`, `Aotenjo`, `ポケコロツイン`）を追加（上記 `OW` ルール含む計 `+20` ルール追加）
  - 本番 `3,193` 件に対する実モジュール照合で `+24` 件の追加タグ付与（`1,769 → 1,793` 件、誤検出 `0` 件）を確認し、`extractor.test.ts` に新規テスト（`how now brown cow`・`漢字テスト配信` 誤検出防止含む 24 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 96/96 PASS**、`pnpm run build` PASS（ローカル `1,245` 配信 / `8,658` エッジ / Worker SSR `1,477.13 kB`・クライアントエントリ `448.54 kB`・gzip `126.44 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferStreamType`（`ミニライブ` / `演奏動画` 等の音楽分類）および `inferGameTag` 未分類新着配信の継続点検
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml`・疎結合ノード（`tsumugu-kataribe`, `song-mia`）の定期観測

### Loop 65（2026-12-29）— 日次自律ループ: `inferStreamType` 音楽分類強化＆`inferGameTag` 拡充（+20ルール）
- **観測**: `/api/health` 正常（`240` ライバー / 公開配信 `3,193` 件・D1配信 `3,194` 件 / `8,721` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限混入 `0` 件・ゲームタグ付与 `1,793 / 3,193` 件（`56.2%`）・`degree <= 2` 疎結合ノード `2` 件（`tsumugu-kataribe`, `song-mia`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。一方、本番配信の中に `【演奏動画】`・`【ミニライブ】`・`ピアノ初見耳コピ`・`Solo Ver.`/`Ado ver.`/`EN全体曲` 等の音楽動画が `live`/`collab` 分類となっており、`Baldur's Gate 3`・`STEP THEATER`・`時オカ` 等が未タグ状態だった
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `inferStreamType` の音楽判定に `演奏動画`, `演奏してみた`, `弾いてみた`, `ミニライブ`, `アコースティック(?:バンド)?演奏`, `ピアノ初見耳コピ`, `全体曲`, `(?:#|【\s*)(?:歌みた|踊みた)`, `\bsolo\s*(?:short\s*)?ver(?:sion)?\b`, およびハードウェア/版数除外付き `ver.` ルールを追加（`雑談 ... 歌みたに`・`Steam ver.`・`Demo Ver. 1.2` の誤検出ガード付き）
  - `GAME_TAG_RULES` の既設ルールへ表記ゆれ補完（`ゼルダの伝説` ← `時のオカリナ|時オカ`、`呪ショッピング` ← `呪ショッ?ピング`）を行い、実測確認済みの **20 ルール**（`Baldur's Gate 3`, `STEP THEATER`, `Capsule Hotel`, `SANDCASTLE`, `Am I Nima`, `凝視男`, `Rest in Order`, `Round and Round Inc.`, `Capcom Fighting Collection`, `Piece and Quiet`, `Cursed Companions`, `Acts of Blood`, `That's Not My Neighbor`, `インボキア`, `Escape from Playtime`, `HER TREES: THE PUZZLE HOUSE`, `How To Fish`, `ピグパーティ`, `文字矯正クイズ`, `ゆるゆる生配信する推しは100万回死ぬ`）を追加
  - 本番 `3,193` 件に対する実モジュール照合で音楽分類 `+20` 件（誤解除 `0` 件）およびゲームタグ `+26` 件（`1,793 → 1,819` 件）の追加付与を確認し、`extractor.test.ts` に新規テストを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 97/97 PASS**、`pnpm run build` PASS（ローカル `1,245` 配信 / `8,658` エッジ / Worker SSR `1,477.13 kB`・クライアントエントリ `448.54 kB`・gzip `126.44 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類新着配信の継続点検および疎結合ノード（`tsumugu-kataribe`, `song-mia`）の実在コラボ補完検討
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 66（2026-12-29）— 日次自律ループ: YouTube `@handle` メンションからのコラボ抽出対応＆不参加注記ガード
- **観測**: `/api/health` 正常（`240` ライバー / 公開配信 `3,194` 件・D1配信 `3,195` 件 / `8,721` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,819 / 3,194` 件（`57.0%`）・`degree <= 2` 疎結合ノード `2` 件（`tsumugu-kataribe`, `song-mia`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。一方、タイトル・概要欄で `@MariaMarionette`・`@petragurin`・`@MononobeAlice`・`@Kaisei_nijisanji`・`@KokonamiIruka_Y4T4`・`@YuQ.Wilson` 等の YouTube `@handle` 形式で言及された共演者が未抽出（`60` 配信・`179` 名分の共演リンク漏れ、`37` 配信が単独扱い）となっていることを発見
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `buildUniqueCollapsedHandleMap`（`nameEn` の `FirstLast` / 2語 `LastFirst` を記号除去小文字化・5文字以上・全240名中衝突ゼロの一意キーのみ登録）および `extractMentionedHandleLiverIds`（メール誤爆防止境界 `(?<![a-z0-9_])@([a-z0-9_.-]{5,})(?![a-z0-9_])`＋`_(?:nijisanji|2434|y4t4|en|jp|id|kr)$` サフィックス除去）を新設し、`extractCollaborators` で `youtube_handle` 照合を追加
  - `stripCollabPromoBoilerplate` に `@handle (今回不参加)` / `(お休み)` / `(欠席)` 等の明示的不参加注記を除外するガードを追加
  - 本番 `3,194` 件の `rss-*` 配信に対する実モジュール照合で `60` 配信・`+179` 名分の共演リンク追加（`removed: 0`、単独→複数人 `37` 件、`live → collab` `24` 件）を確認し、ゴールデンセット 1 ケース（計 11 ケース）と単体テスト 1 件を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 99/99 PASS**、`pnpm run build` PASS（ローカル `1,245` 配信 / `8,658` エッジ / Worker SSR `1,477.13 kB`・クライアントエントリ `448.54 kB`・gzip `126.44 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類新着配信の継続点検および疎結合ノード（`tsumugu-kataribe`, `song-mia`）の実在コラボ補完検討
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 67（2026-12-29）— 日次自律ループ: コラボ抽出の概要欄宣伝・クレジット・フッター定型文誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,198` 件・公開配信 `3,195` 件 / `8,776` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限混入 `0` 件・ゲームタグ付与 `1,820 / 3,195` 件（`57.0%`）・`degree <= 2` 疎結合ノード `2` 件（`tsumugu-kataribe`, `song-mia`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。一方、本番 `3,195` 件のコラボ抽出結果を監査したところ、概要欄のユニット・ライブ・ボイス・新曲宣伝・ラジオリレー前後枠リンク・サムネイル制作者クレジット・フェス公演ラインナップ（`【KRISIS】 ★ Vezalius Bandage`、`のオリジナル新曲 『アジンガマサラ...』が公開`、`【ギャングスターボイス】 ... ボイスドラマ`、`舞元力一グッズ・ギャングスター ...`、`▼公演概要 ... 1st LIVE ... ゲスト：`、`前の枠/後の枠→...`、`サムネ：...@handle`、`にじさんじ Girls Idol Festival ... Iris Stage`）により `15` 件のソロ／別配信で `42` 名分の誤検出コラボが発生していた
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` を新設し、タイトルには一切触れず `stream.description` のみに上記8種の宣伝・クレジット・リレー案内定型ブロック除去を適用（`【KRISIS】Collab` 等の実タイトルは維持）
  - 本番 `3,195` 件の `rss-*` 配信に対する実モジュール照合で `15` 配信・`42` 名分の誤検出リンク除去（単独化 `11` 件、真陽性除去 `0` 件）を確認し、ゴールデンセット 1 ケース（計 12 ケース）と単体テスト 1 件（4 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 101/101 PASS**、`pnpm run build` PASS（ローカル `1,245` 配信 / `8,658` エッジ / Worker SSR `1,477.13 kB`・クライアントエントリ `448.54 kB`・gzip `126.44 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類新着配信の継続点検および疎結合ノード（`tsumugu-kataribe`, `song-mia`）の実在コラボ補完検討
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 68（2026-12-29）— 日次自律ループ: コラボ抽出の汎用「社長」エイリアス・借用名簿・ラジオ主催・外部スタッフ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,201` 件・公開配信 `3,199` 件 / `8,748` エッジ / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限混入 `0` 件・ゲームタグ付与 `1,822 / 3,199` 件（`57.0%`）・`degree <= 2` 疎結合ノード `2` 件（`tsumugu-kataribe`, `song-mia`）を確認。オープン PR `0` 件・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）すべて Green。一方、本番 `3,199` 件のコラボ抽出結果を精査した結果、①汎用名詞 `社長` エイリアスによる「社長のおごり」誤検出、②`Lobotomy Corporation` 最終回の借用職員名簿（`※許可を得たライバーのみお名前をお借りしています`）による 17 名分の誤リンク、③`#にじ24ラジオ` 主催クレジット（`@ItsukiSakyo`）による 5 枠の誤リンク、④外部 MV スタッフ `Hibari（NEFTED）様`、⑤電子ピアノ借用謝辞による誤リンク（計 9 配信・26 リンク）を発見
- **抽出精度・マスタ改善（`packages/graph-engine/src/extractor.ts`, `data/livers/jp.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `GENERIC_COLLAB_ALIAS_SKIP` に `"社長"` を追加し、`data/livers/jp.yaml` の `hayato-kagami` エイリアスに `"加賀美社長"` を追加（`社長のおごり` を除外しつつ `加賀美社長と...` 3 件を維持）
  - `stripCollabDescriptionBoilerplate` に借用職員名簿（`※許可を得たライバーのみお名前をお借りしています`〜）、`#にじ24ラジオ` 主催クレジット、`（NEFTED）様` 外部スタッフ表記、電子ピアノ贈呈謝辞の除去ルールを追加
  - 本番 `3,199` 件に対する実モジュール照合で `9` 配信・`26` 名分の誤検出リンク除去（単独化 `4` 件、真陽性除去 `0` 件）を確認し、ゴールデンセット 1 ケース（計 13 ケース）と単体テスト 1 件（9 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 103/103 PASS**、`pnpm run build` PASS（ローカル `1,245` 配信 / `8,658` エッジ / Worker SSR `1,477.13 kB`・クライアントエントリ `448.54 kB`・gzip `126.44 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類新着配信の継続点検および疎結合ノード（`tsumugu-kataribe`, `song-mia`）の実在コラボ補完検討
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 69（2026-12-29）— 日次自律ループ: 疎結合ノード（`song-mia`, `tsumugu-kataribe`）実在コラボ・大会・関係性補完
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,202` 件・公開配信 `3,201` 件 / `8,672` エッジ / `71` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `12,214` URL）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,823 / 3,201` 件（`57.0%`）・孤立ノード `0` 件を確認。オープン PR `0` 件（Loop C 自動 PR 0 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）すべて Green。一方、全 240 ライバー中で `degree <= 2` の疎結合ノードが `song-mia`（`2`）と `tsumugu-kataribe`（`2`）の 2 名のみ残存していた
- **データ・テスト改善（`data/streams/curated-streams.yaml`, `data/events/events.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページおよび公式チャンネルで実在・公開（HTTP 200）を検証済みの `song-mia` 共演動画 5 本（`YfUEUdXYgqU`「Diamond City Lights (KR ver.)」バン・ハダ／セフィナ／ソン・ミア、`_zGaLubJhwE`「5초 안에 대답해!」ガオン／オ・ジユ／ソン・ミア、`wiJGzalyq3c`「[The Forest] 숲 생존기 w/ Mia」、`8N0-wL3WCLU`「[A Way Out] part 2... #ハリミア」リュ・ハリ／ソン・ミア、`ePT1ABZnSb0`「NIJISANJI KR カスタム内戦」8 名）を `data/streams/curated-streams.yaml`（`addedVia: master`, `isMembersOnly: false`）へ追加
  - `data/events/events.yaml` の「にじさんじ甲子園2026（`nijisanji-koshien-2026`）」へ星川サラ監督「流星ミルキーウェイ学園」ドラフト指名の `tsumugu-kataribe`（語部紡）を追加
  - `data/relations/qualifiers.yaml` に `sourceUrl` 付きの「ハリミア (HariMia)（`combo_nickname`）」「Diamond City Lights (KR ver.)（`music_partner` ×2）」「NIJISANJI KR 公式企画（`same_show` ×2）」「にじさんじ甲子園2026・流星ミルキーウェイ学園（`tournament_team`）」計 6 件（`236 → 242` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` に `song-mia`（`degree >= 8`）と `tsumugu-kataribe`（`degree >= 30`）の最小次数回帰アサーションを追加（ローカルスナップショット: `1,245 → 1,250` 配信 / `8,658 → 8,713` エッジ、`song-mia` `degree: 2 → 8`、`tsumugu-kataribe` `degree: 2 → 37`）
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 103/103 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - `packages/graph-engine/src/extractor.ts` の `inferGameTag` 未分類新着配信の継続点検および `degree = 3` ライバー（`nina-kosaka`, `reo-sumeragi`, `melissa-kinrenka` 等）のデータ拡充検討
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 70（2026-12-29）— 日次自律ループ: コラボ抽出の楽曲アーティスト・制作クレジット・FA・歌枠セトリ・同期欄誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,206` 件・公開配信 `3,211` 件 / `8,793` エッジ / `72` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `12,345` URL）監査でメン限タイトル混入 `0` 件・ゲームタグ付与 `1,844 / 3,211` 件（`57.4%`）・孤立ノード `0` 件・`degree <= 3` ライバー `5` 名（`nina-kosaka`, `reo-sumeragi`, `shin-yuya`, `miyako-seto`, `melissa-kinrenka`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）すべて Green。一方、本番 `3,211` 件のコラボ抽出監査にて、①楽曲名/原曲者 `Ayumu Imazu` による `千凛あゆむ` 誤検出（6 件）、②制作スタッフ表記 `Movie : 有栖 永真 様` / `MIX RION様` による `物述有栖` / `鷹宮リオン` 誤検出（2 件）、③ファンアート表記 `FA：uren_mito` による `月ノ美兎` 誤検出（1 件）、④歌枠セトリ `お借りした音源／セットリスト ・メリッサ` による `メリッサ・キンレンカ` 誤検出（1 件）、⑤北小路ヒスイ単独配信の概要欄末尾 `同期 東堂コハク ...` チャンネルリンク欄による同期 4 名誤検出（5 件・計 18 リンク）を発見
- **抽出精度改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に原曲アーティスト表記 `Ayumu\s*Imazu`・`@ayumuimazu0512` の除外を追加（`千凛あゆむ` 誤検出を防止しつつ実際の共演者抽出を維持）
  - `stripCollabDescriptionBoilerplate` に `FA[：:]\s*[A-Za-z0-9_.-]+`、2 件以上の `同期 <名前> https://www.youtube.com/...` フッター、歌枠 `お借りした音源[／/]セットリスト` ブロック、および外部スタッフ敬称クレジット（`Movie` / `MIX` / `Illust` / `MV` 等 `... 様`）の安全除去を追加
  - 変更前 `HEAD` 比較で本番 `rss-*` 配信の `15` 件・`28` リンクの誤検出を真陽性除去 `0` 件で除去（本番スナップショット全体比較では `22` 件・`60` リンク除去、`16` 件単独化）を確認し、ゴールデンセット 1 ケース（計 `14` ケース）と単体テスト 1 件（6 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 105/105 PASS**、`pnpm run build` PASS（ローカル `1,250` 配信 / `8,713` エッジ / Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - `degree <= 3` ライバー（`melissa-kinrenka`, `nina-kosaka`, `reo-sumeragi`, `shin-yuya`, `miyako-seto`）の実在コラボ・関係性データ拡充および `inferGameTag` 未分類新着配信の継続点検
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 71（2026-12-29）— 日次自律ループ: 疎結合ノード（`degree <= 3` ライバー5名）実在コラボ・イベント・関係性補完
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,207` 件・公開配信 `3,211` 件 / `8,716` エッジ / `67` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `12,268` URL）監査でメン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `1,830 / 3,211` 件（`57.0%`）・孤立ノード `0` 件を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）すべて Green。一方、本番スナップショット上で `degree <= 3` の疎結合ノードが `5` 名（`melissa-kinrenka` `2`、`nina-kosaka` `3`、`reo-sumeragi` `3`、`shin-yuya` `3`、`miyako-seto` `3`）残存していた
- **データ・テスト改善（`data/streams/curated-streams.yaml`, `data/events/events.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページおよび oEmbed で実在・公開（HTTP 200・非メン限）を検証済みの公式コラボ配信・カバー動画 12 本（`Gy716TzCKW4` 廃墟の国のアリス / `C2by2G_H29Q` Virtual to LIVE #メイフ / `4vmuNoy0pCo` 故にユーエンミー / `Vp7lRuEZ-k8` GOD SEES ALL feat. Ike Eveland / `s1uD6Cs4Ts0` ultimate fairy rose chicken fox / `IHlfc2-ge68` HOPECON OW2 / `azHm9iSfjV8` ETHYRIA 4EVER / `dPr9kyhKyA0` にじイカ祭り2026 すめらぎぐんかん / `fIb9RK4GpvU` Apex Legends ゴジラコラボ / `e_jKFQlHmSY` Pratfall 協力コラボ / `9rlUWZM7vUs` Global Among Us / `RFFEnn_LVfQ` にじフェス2025 右左どっち？）を `data/streams/curated-streams.yaml`（`24 → 36` 件）へ追加
  - `data/events/events.yaml` の「にじさんじフェス2025（`nijisanji-fes-2025`）」へ公式企画出演確認済みの `miyako-seto` / `manami-aizono` / `kohaku-todo` / `ponto-nei`（`46 → 50` 名）を追加
  - `data/relations/qualifiers.yaml` に上記コラボ・カバー・大会チーム・`VΔLZ × すぷれあ`（`k_KrYizvmoc`）の `sourceUrl` 付き関係性修飾 23 件（`242 → 265` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` に上記 5 名の最小次数回帰アサーション（`melissa-kinrenka >= 7`, `nina-kosaka >= 7`, `reo-sumeragi >= 10`, `shin-yuya >= 7`, `miyako-seto >= 30`）を追加・強化
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 110/110 PASS**、`pnpm run build` PASS（500kB 超クライアントチャンク警告 0 件、ローカル重複 ID `0`・孤立ノード `0`）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - 最後の `degree = 3` ライバー（`roa-yuzuki`）および `inferGameTag` 未分類新着配信の点検・拡充
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 72（2026-12-29）— 日次自律ループ: マスタ YAML の非クォート `#` タイトル切断障害修正＆AST回帰テスト追加
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,209` 件・公開配信 `3,224` 件 / `8,848` エッジ / `67` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `12,413` URL）監査でメン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `1,834 / 3,224` 件（`56.9%`）・孤立ノード `0` 件を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）すべて Green。一方、本番 `/api/snapshot` 上で `cur-RFFEnn_LVfQ` の `title` が `"【"` へ切断されている障害を発見し、`data/` 全 YAML の `parseDocument` AST 監査で非クォート文字列内の ` #` が YAML コメントとして切り捨てられている 6 箇所を特定
- **障害修正・テスト追加（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - `data/streams/curated-streams.yaml` の 5 件（`cur-RFFEnn_LVfQ`、`cur-dPr9kyhKyA0`、`cur-C2by2G_H29Q`、`cur-YfUEUdXYgqU`、`cur-5zDArzL-rMc`）の `title`、および `data/relations/qualifiers.yaml` の 1 件（`rel-combo-roahima-roa-himawari` の `detailEn`）をダブルクォートで囲み、ハッシュタグ以降が欠落しないよう修正
  - `packages/graph-engine/test/graph.test.ts` に全 `data/**/*.yaml` を `parseDocument` で走査し YAML パースエラーおよびスカラー値への意図しないインラインコメント混入（`isScalar(node) && node.comment`）が 0 件であることを検証する回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 106/106 PASS**、`pnpm run build` PASS（Worker SSR `1,477.13 kB`・クライアントエントリ `432.08 kB`・gzip `123.19 kB`・500kB 超警告 0 件）
- **次回候補**:
  - ワークスペース上のローカルUI改善（`Breadcrumb`, `LiverCombobox`, `SectionSubNav` 等の未コミット変更）の整理・検証・PR 化検討
  - `degree = 4` 帯ライバー（`roa-yuzuki`, `zeal-ginjoka`, `kaelix-debonair`, `axia-krone` 等）の実在コラボ拡充および `inferGameTag` 未分類新着配信の点検
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 73（2026-12-29）— 日次自律ループ: 3フィード取り込み後のコラボ誤検出ガード強化＆既存 `auto_sync` 再抽出統合
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,212` 件・公開配信 `4,790` 件 / `10,117` エッジ / `53` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `stream 1,753`・`video 1,516`・`short 1,485`・`master 36`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `15,248` URL）・`/api/livers/kanae/media`（`200`）・`smoke:ui`（**22/22 PASS**）を確認。メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `1,564 / 4,790` 件・孤立ノード `0` 件（`degree <= 4`: `roa-yuzuki` 3, `mysta-rias`/`mayuzumi-kai`/`axia-krone` 4）。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 10 run（`fbc10bd` の UI/IA 刷新＆3フィード YouTube 取り込み含む）すべて Green。一方、3フィード拡充後の `rss-streams.yaml`（`4,754` 件）および `extractor.ts` を監査した結果、① `sync-from-d1.ts` / `sync-youtube-rss.ts` が既存 `auto_sync` レコード読み込み時に `extractCollaborators` を再評価しておらず `94` 件・`379` 名分の過去誤検出リンク（`#にじきみ` ソロ Shorts `16` 人誤リンクや北小路ヒスイ `同期` 欄等）が残存していた点、② 新規動画・Shorts の概要欄において `Toru Hidaka`（`小清水透` 誤検出）、敬称なし `有栖 永真`（`物述有栖` 誤検出）、`編集：mugi.様`（`家長むぎ` 誤検出）、600文字切り詰めで末尾 `/` を欠く `同期` URL 欄（`周央サンゴ` 誤検出）、`✦✧✦ 【KRISIS】` ユニット紹介フッター、`■Heroes of the West ... 【キャスト】` グッズ宣伝、`릴레이 공개` カバーリレー予定表、および `#にじきみ 振り返り雑談` の公式案内キャスト欄による誤検出が発生していた点を特定
- **抽出精度・同期パイプライン改善（`packages/graph-engine/src/extractor.ts`, `scripts/sync-from-d1.ts`, `scripts/sync-youtube-rss.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `Toru\s*Hidaka`・`有栖\s*永真` を追加し、`stripCollabDescriptionBoilerplate` に `編集` 等スタッフ `様` 拡張・末尾 `/` なし `同期` URL 許容・`✦✧✦ 【KRISIS】` フッター・`■Heroes of the West ... 【キャスト】`・`릴레이 공개` カバーリレー表・`#にじきみ 振り返り雑談` 及び公式同時視聴告知欄のガードを追加（実コラボ `rss-56iCdHFc4gc` の `8/8` 維持を確認）
  - `sync-from-d1.ts` と `sync-youtube-rss.ts` の既存 `rss-streams.yaml` 読み込みループで `addedVia === "auto_sync"` に対し `extractCollaborators` を再評価し、`streamType` も最新参加者数で再算出するよう統一
  - ローカル全 `4,754` 件の `auto_sync` 配信照合で `119` 配信・`420` 名分の誤検出リンク除去（単独化 `92` 件）を確認し、ゴールデンセット 1 ケース（計 `15` ケース）と単体テスト（`extractor.test.ts` 8 ケース）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 113/113 PASS**、`pnpm run build` PASS（Worker SSR `1,505.43 kB`・クライアントエントリ `440.39 kB`・gzip `125.56 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 3フィード拡充後の新着未分類動画・Shorts タイトルに対する `inferGameTag` / `inferStreamType` 点検（現在 `1,564 / 4,790` 件付与）
  - 疎結合ノード（`roa-yuzuki` `degree = 3`, `mysta-rias`/`mayuzumi-kai`/`axia-krone` `degree = 4`）の実在コラボ補完検討
  - D1 の Loop C キューおよび `/api/health`・`/feed.xml` の定期観測

### Loop 74（2026-12-29）— 日次自律ループ: `mediaFormat` 統合優先度修正＆`#shorts` 救済共通化
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,524` 件・公開配信 `5,641` 件 / `9,770` エッジ / `49` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `stream 3,246`・`video 1,380`・`short 979`・`master未設定 36`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `15,752` URL）・`/api/livers/kanae/media`（`200`）・`smoke:ui`（**22/22 PASS**）を確認。メン限フラグ混入 `0` 件（公開「MEMBERSHIPS NOW OPEN」告知除く）・ゲームタグ付与 `2,134 / 5,641` 件・孤立ノード `0` 件（`degree <= 4` は `mysta-rias` / `mayuzumi-kai` / `roa-yuzuki` / `axia-krone` の `4` 件）。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 10 run すべて Green。一方、本番 `5,641` 件の `mediaFormat` を監査した結果、D1 マイグレーション `0003` の `DEFAULT 'stream'` により、① `sync-from-d1.ts`・`worker/index.ts`（`/api/livers/:slug/media`）・`LiverDetailPage.tsx` が既存の `short` / `video` 判定を D1 の既定値 `'stream'` で上書きしうる点、② `#shorts` 付き配信 `273` 件（例: 叶 `rss-lHOnhaJqcf0`）が `'stream'` として扱われている点を特定
- **分類統合・共通化・障害予防改善（`packages/graph-engine/src/extractor.ts`, `loader.ts`, `decisions.ts`, `researcher.ts`, `scripts/sync-from-d1.ts`, `scripts/sync-youtube-rss.ts`, `apps/web/worker/index.ts`, `apps/web/src/pages/LiverDetailPage.tsx`, `workers/poller/src/rss.ts`）**:
  - `extractor.ts` に `MEDIA_FORMAT_PRIORITY`（`short > video > stream`）と共通ヘルパー `resolveMergedMediaFormat` を新設し、`mergeStreamsBalanced` も利用するよう統一（`inferMediaFormat` の既存契約は維持）
  - `loader.ts`・`sync-from-d1.ts`・`sync-youtube-rss.ts`・`worker/index.ts`・`LiverDetailPage.tsx`・`workers/poller/src/rss.ts` の `mediaFormat` 統合処理を `resolveMergedMediaFormat` へ統一し、D1 既定値 `'stream'` による降格防止と `#shorts` タイトル救済、および Poller での D1 更新検知を実現
  - 初回 Loop B（`52459557620`）の Preview スモークにて `POST /api/submissions` が Gemini Decisions API 例外により HTTP 500 となる障害（本番にも存在）を検知し、`decisions.ts` / `researcher.ts` に `local_fallback` / `local_verifier` への安全フォールバックを追加。続く Loop B（`52460052231`）では Preview スモーク全通過後、90/10 カナリア段階（90%が未修正旧版）の `POST /api/submissions` 検証で旧版 500 によりロールバック循環するデッドロックを検知し、`smoke-test.ts` の `canary` 段階はコア読み取り検証に限定（Preview および 100% 切替後の `full` 段階で `POST /api/submissions` を全検証）するよう修正（自動起票インシデント Issue `#7`/`#8` は解消後にクローズ）
  - 本番 `/api/snapshot` 全 `5,641` 件に対する実モジュール検証で `315` 件の分類改善（`toShort: 279`, `toVideo: 12`, `master未設定解消: 36`）を確認し、`extractor.test.ts`（6 アサーション）・`poller.test.ts`（1 ケース）・`decisions.test.ts`（フォールバック検証 1 ケース）を追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 116/116 PASS**、`pnpm run build` PASS（ローカル `4,790` 配信 / `10,117` エッジ / Worker SSR `1,507.47 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 3フィード拡充後の新着未分類動画・配信タイトルに対する `inferGameTag` 点検（`【LTK】`→`League of Legends`・`【ダクソ】`・`The Sims 4` 等、現在 `2,134 / 5,641` 件付与）
  - 疎結合ノード（`roa-yuzuki`, `mysta-rias`, `mayuzumi-kai`, `axia-krone` `degree = 4`）の実在コラボ補完検討
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 75（2026-12-29）— 日次自律ループ: `inferGameTag` タイトル優先・音楽抑止・境界厳密化＆新着ゲームタグ拡充
- **観測**: `/api/health` 正常（`240` ライバー / D1配信 `3,672` 件・公開配信 `5,806` 件 / `9,793` エッジ / `49` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `stream 2,637`・`video 1,579`・`short 1,590`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `15,940` URL）監査でメン限タイトル/フラグ混入 `0` 件・孤立ノード `0` 件（`degree <= 4`: `mysta-rias`, `mayuzumi-kai`, `roa-yuzuki`, `axia-krone` の `4` 件）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）すべて Green。一方、本番 `5,806` 件の `gameTag` 監査で、① `sync-youtube-rss.ts` / `worker/index.ts` が `${title} ${description}` を結合して `inferGameTag` へ渡していたため概要欄テンプレート・過去配信リンク・URL がタイトル明記ゲームを上書き／雑談へ誤付与（例: `葉加瀬冬雪` の `遊戯王マスターデュエル`/`Slay the Spire` が `ポケモン` 化、`【WARHAMMER SURVIVORS】` が `Path of Exile 2` 化、`【Grand Theft Auto VI】` が `GTA V` 化、`@megaman_recruit` が `ロックマン` 化）、② `coc`（`TRPG`）・`gta`（`GTA V`）・`\blol\b`（`League of Legends`）・`PEAK` の境界不足による誤検出（`vlog`/`歌ってみた`/`CHRISTMAS LOL`/`Editor: me lol.`/`DARKTIDE'S SKITARII ARE PEAK SILLY` 等）、③ `auto_sync` 既存レコードの再評価時 `existing` 優先による誤タグ残留、④ `【MV】DEADLOCK` や `テトリス / 柊マグネタイト` 等の音楽動画への誤タグ、⑤ `LTK`（LoL）・`MiSide：ミサイド`・`ダクソ`・`The Sims 4` 等の未分類を特定
- **抽出精度・一貫性改善（`packages/graph-engine/src/extractor.ts`, `loader.ts`, `scripts/sync-from-d1.ts`, `scripts/sync-youtube-rss.ts`, `apps/web/worker/index.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `inferGameTag` に第3引数 `streamType` を追加して `streamType === "music"` 時の自動推測を抑止（明示的 `existing` は維持）し、全4呼び出し元（`loader.ts`, `sync-from-d1.ts`, `sync-youtube-rss.ts`, `worker/index.ts`）をタイトルのみ参照かつ `addedVia === "auto_sync"` 時は最新ルールで再評価（誤タグ解除時は `gameTag` 削除）するよう統一
  - `TRPG`（`\bcoc\b`）・`GTA V`（`(?<![a-z0-9])gta(?:\s*(?:5|v))?(?![a-z0-9])|にじgta`）・`League of Legends`（英文 `lol` / `CHRISTMAS LOL` 誤爆防止＋`LTK` / `【 LOL 】` / `クリスマスLOL` / `LoL` 対応）・`PEAK`（`【PEAK】`/`#peak` 限定で英文形容詞 `PEAK SILLY` 誤爆防止）の境界を厳密化
  - 実測確認済みの **17 ルール**（`MiSide：ミサイド`, `DARK SOULS`, `The Sims 4`, `世界のアソビ大全51`, `Lethal Company`, `Poppy Playtime`, `Overcooked`, `Chained Together`, `Party Animals`, `Fallout`, `Outlast`, `Assetto Corsa`, `マインスイーパー`, `Parasocial | パラソーシャル`, `DON'T SCREAM`, `キャサリン・フルボディ`, `Divinity: Original Sin`）を追加
  - 本番 `/api/snapshot` 全 `5,806` 件に対する実モジュール検証で `88` 件の誤検出除去・`14` 件の誤上書き訂正・`41` 件の新規付与（`2,149 → 2,102` 件）を確認し、`extractor.test.ts` に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`vitest` **7/7 files 117/117 PASS**、`pnpm run build` PASS（ローカル `4,790` 配信 / `10,117` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 疎結合ノード（`roa-yuzuki`, `mysta-rias`, `mayuzumi-kai`, `axia-krone` `degree = 4`）の実在コラボ・イベント補完検討
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信）のチーム別タグ補完検討
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 76（2026-12-29）— 日次自律ループ: 音楽/カバークレジット・複合 `@handle`・MECHATU-A 宣伝・短縮 `同期` フッターのコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `3,704` 件・公開配信 `5,911` 件 / `9,811` エッジ / `47` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `stream 2,658`・`video 1,621`・`short 1,632`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）監査でメン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,115 / 5,911` 件（`35.8%`）・孤立ノード `0` 件（`degree <= 4`: `mysta-rias`, `mayuzumi-kai`, `roa-yuzuki`, `axia-krone` の `4` 件）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）最新 Green（Loop 74 中の 2 run は既修正済み）。一方、本番 `5,911` 件の音楽・Shorts コラボ抽出を監査した結果、① `Our Way` Solo Ver. 15 件の制作者 `Ayato Shinozaki` / `Lauren Kaori` 及び `Aia Amare Solo Ver.` の参加ライバー別絵師一覧（`18` 名誤検出）、② `MECHATU-A` ミニアルバム「On-Deck!」宣伝枠（6 件で最大 6 名の非参加者誤リンク）、③ 原曲・ボカロクレジット `椎名林檎` / `椎名もた`（`yuika-shiina` 5 件）と `初音ミク` / `Hatsune Miku`（`miku-nekoyashiki` 3 件）、④ 外部スタッフ表記（`Mixing：RION 様`、`MV: Aki`、`【illustration】霜月四葉`）および複合 `@handle` 部分一致（`@shino_bu15`、`@alice_eishin`、`@mizuki_nana`、`@Haruka-Ryo`）、⑤ 曲名・歌詞誤字（`Hana no Uta`、`ハルカ Haruka`、`「アリア」➝「マリア」です！`）及び 600 文字切り詰め末尾の単発 `同期 東堂コハク https://...` フッター（3 件）による誤検出コラボを特定
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `椎名林檎` / `椎名もた`・`Hatsune Miku` / `初音ミク`・`Ayato Shinozaki`・`Lauren Kaori`・`Hana no Uta`・`ハルカ Haruka` の除外を追加
  - `stripCollabDescriptionBoilerplate` に `Mixing` スタッフ敬称、`MV: Aki`（外部 X URL 付）・`霜月四葉`・`「アリア」➝「マリア」です！`・`Our Way` Solo Ver. 絵師一覧ブロック・`MECHATU-A`「On-Deck!」宣伝ブロック・末尾切り詰め単発 `同期 ... https://...` フッターの安全除去を追加
  - `extractCollaborators` の `rawNoUrl` 生成時に、事前 `xHandle` / `extractMentionedHandleLiverIds` 照合後のテキストから `_`・`-`・数字を含む複合 `@handle` のみを除去するよう改善（`@Dola` / `@Elu` / `@Gaon` 等の単独ハンドル一致は維持しつつ `@shino_bu15` / `@alice_eishin` / `@mizuki_nana` / `@Haruka-Ryo` 等の誤爆を防止）
  - 本番 `5,911` 件に対する実モジュール検証で **`43` 配信・`101` リンクの誤検出除去（単独化 `27` 件、真陽性除去 `0` 件）** を確認し、ゴールデンセット 1 ケース（計 `16` ケース）と回帰単体テスト 1 件（4 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 119/119 PASS**）、`pnpm run build` PASS（ローカル `4,790` 配信 / `10,117` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 疎結合ノード（`mysta-rias`, `mayuzumi-kai`, `roa-yuzuki`, `axia-krone` `degree = 4`）の実在コラボ・イベント補完検討
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信）のチーム別タグ補完検討
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 77（2026-12-29）— 日次自律ループ: 疎結合ノード 5 名（`mysta-rias`, `mayuzumi-kai`, `axia-krone`, `natsume-kurusu`, `roa-yuzuki`）実在コラボ・イベント・関係性補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `4,871` 件・公開配信 `5,929` 件 / `9,729` エッジ / 越境 `1,973` / `47` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `15,999` URL）監査でメン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,117 / 5,929` 件・孤立ノード `0` 件を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）最新 Green。一方、本番スナップショット上で `degree <= 4` の疎結合ノードが `5` 名（`mysta-rias`, `mayuzumi-kai`, `natsume-kurusu`, `roa-yuzuki`, `axia-krone` 各 `4`）残存していた
- **データ・テスト改善（`data/streams/curated-streams.yaml`, `data/events/events.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページおよび oEmbed で実在・公開（HTTP 200・非メン限・チャンネル ID 一致）を検証済みの公式コラボ配信・カバー動画 **17 本**（メッシャーズ `#あさめしゃ` `d-iiIpwmRPA`、黛×加賀美『PowerWash Simulator』`RcB8Ze2cVBU`、ぶるーず初コラボ `5HrS5W7e-sY`、放課後サボタージュ 1限目 `jP09gbIhWjM`、にじさんじクイズ王決定戦副音声 `XJDEQEpPIAk`、エデン組 Among Us `fBzxvP5Q_bE`、スローンズ長時間コラボ `pjanH4PJUwM`、北小路ヒスイ枠スプラ2突発プラべ `2MFDL43w5EM`、Foxy Bakas オフコラボ `USemhy51Svg`、Mysta TGOL2 `gzk9cXVsSRc`、`#MENNADVICE` `6hPliHa64To`、Elira 主催 First Class Trouble `TGDve0-xXj8`、やまなつ『サマーチョコレート』カバー `3_JhwcL0iQw`、女王と会長 We Were Here Too `LPslZiykuQ8`、`#ふるとな3D運動会` `wJHtLk8HY5Q`、ろあるまりん海底神殿 `LcZ9o0pK8lg`、夢見月アソビ大全 `ahRHGTcBuhg`）を `data/streams/curated-streams.yaml`（`addedVia: master`, `isMembersOnly: false`）へ追加
  - `data/events/events.yaml` の「にじさんじユニット歌謡祭2022（`nju-kayousai-2022`）」へ Day3 オープニング出演確認済みの `natsume-kurusu` を追加
  - `data/relations/qualifiers.yaml` に上記共演・ユニット・番組に対応する `sourceUrl` 付き関係性修飾 **18 件**（`265 → 283` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` に上記 5 名の最小次数回帰アサーション（`mysta-rias >= 11`, `mayuzumi-kai >= 7`, `axia-krone >= 10`, `natsume-kurusu >= 20`, `roa-yuzuki >= 6`）を追加（ローカルスナップショット: `4,790 → 4,807` 配信 / `10,117 → 10,217` エッジ、`degree <= 4` ノード `0` 件達成）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 119/119 PASS**）、`pnpm run build` PASS（Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 12 件）のチーム別ゲームタグ補完検討
  - 次の疎結合帯（`degree = 5` 帯）ライバーおよび新着未分類動画に対する `inferGameTag` の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 78（2026-12-29）— 日次自律ループ: バンド名・編曲者・切り抜き師クレジット・ラジオリレー前後枠（コロン区切り）のコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `5,680` 件・公開配信 `6,053` 件 / `9,984` エッジ / 越境 `1,985` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `stream 2,711`・`video 1,583`・`short 1,759`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,378` URL）監査でメン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,193 / 6,053` 件・孤立ノード `0` 件を確認（一方、D1 新着増加に伴い `hex-haywire` の過去コラボ `rss-jh37Mc6XOtI` が 6,000 件枠から押し出され `degree = 4` / 配信 0 件へ低下、`#にじクアドラ` 未タグ枠は `12` 件残存）。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）最新 Green。一方、本番 `6,053` 件のコラボ抽出を監査した結果、① 原曲アーティスト `KANA-BOON` による `健屋花那`（`Kana`）誤検出（`rss-BWpjj4fbIGg`, `rss-1SSBqyedZrs`）、② 編曲クレジット `Shu Kanematsu`（兼松衆）による `闇ノシュウ`（`Shu`）誤検出（`rss-RrIuC_fKBAU`）、③ 鈴原るる切り抜き動画 7 本の概要欄 `↓切り抜き師↓ ✨ルカさま✨` による `ルカ・カネシロ` 誤検出、④ `#にじ24ラジオ` セフィナ単枠概要欄のコロン区切り前後枠案内 `前の配信 : 魁星... 次の配信 : 狂蘭メロコ, 闇ノシュウ...` による 3 名誤検出（`rss-Q8ExpJKu7OQ`）を発見
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `KANA-BOON` および `Shu\s+Kanematsu` の除外を追加
  - `stripCollabDescriptionBoilerplate` にコロン区切り・URL 終端の前後枠案内（`(?:前の枠|後の枠|次の枠|前の配信|後の配信|次の配信)\s*(?:→|⇒|[:：])[^\n]{1,120}?https?:\/\/\S+`）および切り抜き師クレジット（`(?:↓\s*切り抜き師\s*↓|◆\s*切り抜き師|切り抜き師\s*[：:])[^\n]{0,48}?(?:様|さま)✨?(?=\s|$|https?:\/\/)`）の安全除去を追加
  - 本番 `6,053` 件の `rss-*` 配信に対する実モジュール照合で **`11` 配信・`13` リンクの誤検出除去（単独化 `9` 件、真陽性追加/除去 `0` 件）** を確認し、ゴールデンセット 1 ケース（計 `17` ケース）と単体回帰テスト 4 アサーションを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 120/120 PASS**）、`pnpm run build` PASS（ローカル `4,807` 配信 / `10,217` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `hex-haywire`（6,000 件枠押し出しにより `degree = 4` / スナップショット 0 件化）および `degree = 6` 卒業アーカイブ勢（`kyo-kaneko`, `meiji-warabeda`, `roa-yuzuki`）の `curated-streams.yaml` 実在コラボ補完検討
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 12 件）のチーム別ゲームタグ補完検討
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 79（2026-12-29）— 日次自律ループ: スナップショット配信0件勢・疎結合卒業ライバー6名の実在コラボ・関係性補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `7,109` 件・公開配信 `6,053` 件 / `9,930` エッジ / 越境 `1,996` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常・メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,232 / 6,053` 件・孤立ノード `0` 件を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）すべて Green。一方、本番スナップショット上で D1 `6,000` 件上限押し出し等により **配信 0 件化していた 5 名**（`hex-haywire` `degree=4`、`meiji-warabeda` `degree=6`、`kasumi-izumo` `degree=8`、`akane-asahina` `degree=80`、`chihiro-yuki` `degree=81`）および `kyo-kaneko`（`degree=6` / 配信 2 件）を特定
- **データ・テスト改善（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ・oEmbed（HTTP 200・非メン限・チャンネル ID 一致）を実測検証済みの公開コラボ配信・カバー動画・アーカイブ **18 本**（`hex-haywire`: `jh37Mc6XOtI`, `y8Et426eQ1g`, `d-0OpFtoS6U`, `Owed2u0k3jI` / `meiji-warabeda`: `URLqCc3kimY`, `_OjXQxuGMK8`, `3mSENugPk2A` / `kasumi-izumo`: `ws7f55ABWjE`, `KerQT-EzA-c` / `akane-asahina`: `fCYL27xT-Jo`, `UW91gzVBGqo`, `1Rn8EDmql3k` / `chihiro-yuki`: `pC4rYlLlcmk`, `_ncfnbeaKG0`, `kI0Cw3roYAM` / `kyo-kaneko`: `_90U3wn9F44`, `v0zVinoEvX8`, `Lb-Y8eU_zIM`）を `data/streams/curated-streams.yaml`（`addedVia: master`, `isMembersOnly: false`）へ追加
  - `data/relations/qualifiers.yaml` に上記共演・コンビ（「おなえどし」「でろちー」「UnisonChouette」・Stardew Valley・Minecraft・DISCOTHEQUE・DISTANT・Cagayake!GIRLS 等）の `sourceUrl` 付き関係性修飾 **15 件** を追加
  - `packages/graph-engine/test/graph.test.ts` に `hex-haywire >= 11`, `meiji-warabeda >= 10`, `kasumi-izumo >= 9`, `kyo-kaneko >= 6` および **全 240 ライバーのスナップショット配信 0 件ゼロ（`zeroStreamLivers === []`）** 回帰アサーションを追加（ローカル: `4,807 → 4,824` 配信 / `10,217 → 10,228` エッジ、`hex-haywire` `degree: 4 → 12`, `meiji-warabeda` `6 → 11`, `kasumi-izumo` `8 → 9`, 最小次数 `4 → 6`）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 120/120 PASS**）、`pnpm run build` PASS（Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 12 件）のチーム別ゲームタグ補完検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`）の実在コラボ拡充および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 80（2026-12-29）— 日次自律ループ: RP名（`叢雲るい`）・EN期生フッター（`Denauth`/`TTT`）・否定注記・括弧付きラジオリレーのコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,302` 件・公開配信 `6,071` 件 / `9,939` エッジ / 越境 `1,961` / `50` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,351` URL）正常・メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,265 / 6,071` 件・配信 `0` 件ライバー `0` 件・孤立ノード `0` 件（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）最新 Green。一方、本番 `6,071` 件のコラボ抽出を監査した結果、① 静凛のストグラ RP キャラ名 `叢雲るい` による `叢雲カゲツ` 誤検出（`12` 件: `rss-ToMIxu8SHHI` 等）、② クラーラ・チャームウッドのソロ配信末尾 `【Denauth】 ✿ ... Ryoma Barrenwort` による `凉舞 バレンウォート` 誤検出（`2` 件: `rss-aF-hFvxl92A`, `rss-v0EdQcbOTNk`）、③ クロード・クローマーク単独 Lore 動画（`rss-Fu2rhKTXTD4`）の `NOTE: ... IS **NOT** VANTACROW` 注記及び `【TTT】 ・...` 期生フッターによる `3` 名誤検出、④ `#にじ24ラジオ` 特別編（`rss-yyjdiA8rnaY` 闇ノシュウ）の `前（セフィナさん！）⇨https://... 次（十河ののはさん！／蝸堂みかるさん！）⇨https://...` による `3` 名誤検出を発見
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `叢雲\s*るい` の除外を追加（`叢雲カゲツ` 本人・通常コラボは維持）
  - `stripCollabDescriptionBoilerplate` に `【Denauth】\s*✿...`・`【TTT】\s*・...` 期生リンクフッター、`NOTE: THE OTHER CHARACTER IN THIS VIDEO IS **NOT** VANTACROW` 注記、および `前（...）⇨https://...` / `次（...）⇨https://...`（`⇨` 矢印対応含む）の安全除去を追加
  - 本番 `6,071` 件の `rss-*` 配信に対する実モジュール照合で **`16` 配信・`20` リンクの誤検出除去（単独化 `16` 件、真陽性除去/意図しない追加 `0` 件）** を確認し、ゴールデンセット 1 ケース（計 `18` ケース）と単体回帰テスト 4 アサーションを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 122/122 PASS**）、`pnpm run build` PASS（ローカル `4,824` 配信 / `10,228` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 `18` 件、LoL/VALORANT 開催日程・チーム別の安全判定）のゲームタグ補完検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 81（2026-12-29）— 日次自律ループ: 楽曲名・鏡音リン・外部クリエイター/VTuber・LazuLightフッター・`Hari`誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,330` 件・公開配信 `6,071` 件 / `9,939` エッジ / 越境 `1,960` / `52` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,351` URL）正常・メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,260 / 6,071` 件・配信 `0` 件ライバー `0` 件・孤立ノード `0` 件（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。一方、本番 `6,071` 件のコラボ抽出を監査した結果、① 楽曲名/原曲者（`Alice or Guilty`, `Alice in 冷凍庫`, `Baby Sweet Berry Love`, `チューリングラブ feat.Sou`, `Kagamine Rin`, `#yoasobi #haruka #ハルカ`）による `物述有栖`/`早瀬走`/`早乙女ベリー`/`静凛`/`小野町春香` 誤検出（`6` 件）、② 外部制作者・BGM・外部 VTuber クレジット（`Movie 獅冬ろう┆Rou Shitou`, `Reo @ReoMusicCH` 4件, `Alice @AliceShiroi`, `Momo @momojii_e`, `@sudama_chitose`）による誤検出（`8` 件）、③ `elira-pendora` 単独 Shorts（`rss-iMBUpyQVBYM`）末尾の `『LazuLight』 Pomu Rainpuff ... Finana Ryugu` ユニットフッター誤検出（`2` 名）、④ `layla-alstroemeria` 単独 Shorts（`rss-E00QiOcKyGE`）のインドネシア語 `Selamat Hari Kartini` / `Hari ini` による `リュ・ハリ`（`Hari`）誤検出を発見
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` の `鏡音レン` を `(?:kagamine\s*(?:rin|len)|鏡音\s*(?:リン|レン))` へ拡張し、楽曲名 `Alice or Guilty` / `Alice in 冷凍庫` / `Baby Sweet Berry Love` / `チューリングラブ feat.Sou` / `#yoasobi #haruka #ハルカ`、およびインドネシア語 `Selamat Hari ...` / `Hari ini|Kartini|...` を除外
  - `stripCollabDescriptionBoilerplate` に `『LazuLight』 Pomu Rainpuff ...` ユニットフッターおよび上記外部クリエイター 4 種の安全除去を追加
  - `extractCollaborators` で外部 VTuber `@sudama_chitose` 併記時の `Chitose` 一致による `chitose-kudou` 誤リンクを抑止
  - 上記 `rss-SpDXkbT924Q` 誤リンク除去により `momo-azuchi` の D1 同期スナップショット内配信が 0 件化するのを初回 Loop B CI（`52524511599`）が検知したため、YouTube oEmbed / watch ページ（HTTP 200・非メン限・チャンネル一致）検証済みの `momo-azuchi` 公式コラボカバー 3 本（`ekzPftWWOXQ` 愛のシュプリーム！、`PJs21AAWvKA` テレキャスタービーボーイ、`hKZgVphUAWE` いーあるふぁんくらぶ）を `data/streams/curated-streams.yaml` へ追加
  - 本番 `6,000` 件の `auto_sync` 配信に対する実モジュール照合で **`17` 配信・`18` リンクの誤検出除去（単独化 `10` 件、真陽性除去/意図しない追加 `0` 件）** を確認し、ゴールデンセット 1 ケース（計 `19` ケース）と単体回帰テスト 3 アサーションを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 124/124 PASS**）、`pnpm run build` PASS（ローカル `4,827` 配信 / `10,229` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 `18` 件、LoL/VALORANT 開催日程・チーム別の安全判定）のゲームタグ補完検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 82（2026-12-29）— 日次自律ループ: 葉加瀬太郎クレジット・bidi付き同期チャンネル欄・新作歌踊フッター・原曲歌唱メンバー・マイクラリレー次枠リンクのコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,338` 件・公開配信 `6,074` 件 / `9,915` エッジ / 越境 `1,946` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `stream 2,792`・`video 1,556`・`short 1,726`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,330` URL）正常・メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,263 / 6,074` 件・配信 `0` 件ライバー `0` 件（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）、Loop A/C 最新実行すべて Green。未解決 Issue #9（Loop 81 初回コミット `15ef6a9` 時の自動ロールバック記録）は直後の `ebd9c60`（Loop B `52524936549`）で既に本番復旧済みのためクローズ整理。一方、本番 `6,074` 件のコラボ抽出を監査した結果、① 葉加瀬太郎楽曲クレジット（`情熱大陸 / 葉加瀬太郎` / `music : Taro Hakase`）による `葉加瀬冬雪` 誤検出（`rss-dfPEohtOQQw`）、② `\u202a` 等の bidi 制御文字と `名前：` を含む `▼同期のチャンネル` 欄（`魁星：@Kaisei_nijisanji 榊ネス：@SakakiNess`）による `北見遊征` ソロ配信 `3` 件の誤検出、③ 東堂コハクのソロ／大会配信概要欄末尾 `新作歌ってみた` / `新作踊ってみた` フッターによる `周央サンゴ`・`山神カルタ` 誤検出（`8` 件）、④ 矢車りねソロ配信末尾 `▼ファタール / GEMN (covered by 矢車りね × 町田ちま)【歌ってみた】` フッターによる `町田ちま` 誤検出（`4` 件）、⑤ `女子会えぶりでいっ！(cover)` の `~原曲歌唱メンバー~` 及び `楽団V!VO` 男性陣紹介欄による非歌唱 `5` 名誤検出（`rss-rb9Ns6a2gbo`）、⑥ `マイクラリレーの次の動画は、...` 次枠案内リンクによる `3` 件の誤検出を発見
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `Taro Hakase` / `葉加瀬太郎` 除外を追加し、`▼同期のチャンネル` 除去を `名前：` プレフィックスおよび `\u200B-\u200F` / `\u202A-\u202E` / `\u2066-\u2069` 制御文字対応へ拡張
  - `stripCollabDescriptionBoilerplate` に `マイクラリレーの次の動画は、...`、`新作歌ってみた`/`新作踊ってみた` 宣伝リンク、`▼... (covered by ...)【歌ってみた】` 宣伝リンク、`~原曲歌唱メンバー~` ブロック、および `楽団V!VO(ヴィーヴォ)` 宣伝内 `男性陣：@...` ブロックの安全除去を追加
  - 本番 `6,074` 件に対する変更後実モジュール照合で **`19` 配信・`30` リンクの誤検出除去（単独化 `10` 件、真陽性除去/意図しない追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `20` ケース）と単体回帰テスト 5 アサーションを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 126/126 PASS**）、`pnpm run build` PASS（ローカル `4,827` 配信 / `10,229` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 `18` 件、LoL/VALORANT 開催日程・チーム別の安全判定）のゲームタグ補完検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `shin-yuya`, `melissa-kinrenka`, `mayuzumi-kai`）の実在コラボ拡充および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 83（2026-12-29）— 日次自律ループ: 巡音ルカ・篠崎あやと・括弧付き外部スタッフ（`Hajime Taguchi様`/`mugi.様`）・`Sou`・`MORE DOPPIO SONGS` のコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,355` 件・公開配信 `6,074` 件 / `9,888` エッジ / 越境 `1,941` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,303` URL）正常・メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,269 / 6,074` 件・配信 `0` 件ライバー `0` 件（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop C `52541943375`・Loop B `52534613244`）すべて Green。一方、本番 `6,074` 件の音楽・Shorts コラボ抽出を監査した結果、① 原曲・ボカロ表記 `巡音ルカ` / `ルカミクグミIAリン` / `ルカルカ★ナイトフィーバー` による `ルカ・カネシロ` 誤検出（`5` 件: `rss-MyngTzuLljM`, `rss-i5xs8QBVdGo`, `rss-_fOPkSFlINE`, `rss-8xSDxxI3PFs`, `rss-q-yy8a4Q1tE`）、② `Our Way` Petra Solo Ver.（`rss-pH64PBBabwo`）の日本語作詞作曲クレジット `篠崎 あやと` による `一橋綾人` 誤検出、③ 後ろ括弧 `（` 付き外部スタッフ表記 `編曲：Deu様, Hajime Taguchi様（ @Laffine4 ）`（`rss-loN4KYk5dyE` 渋谷ハジメ誤検出）および `動画制作：mugi.様（@muqicha）` / `📹製作者様 mugi様`（`rss-0jV-Qd6JM2E`, `rss-bBI3CYrcMig` 家長むぎ誤検出）、④ 外部ミックス `MIX Sou @niconicoSou` による `早瀬走` 誤検出（`rss-HrWvweZkxNY`）、⑤ `とんとんまーえ！- Sonny + Doppio`（`rss-hh8UPbfbifE`）概要欄の `MORE DOPPIO SONGS` 過去曲紹介欄による `ロゼミ・ラブロック` / `レン ゾット` 誤検出を発見
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `巡音ルカ`（`megurine\s*luka` / `巡音\s*ルカ` / `ルカミクグミIAリン` / `ルカルカ★ナイトフィーバー`）および `篠崎 あやと` の除外を追加
  - `stripCollabDescriptionBoilerplate` の外部スタッフ敬称 `様` 除去に `動画制作` と後ろ括弧 `（` / `(` 先読みを追加し、`📹製作者様 mugi様`・`Sou @niconicoSou`・`MORE DOPPIO SONGS` 過去曲リストブロックの安全除去を追加
  - 本番 `6,074` 件に対する変更後実モジュール照合で **`11` 配信・`12` リンクの誤検出除去（単独化 `8` 件、真陽性除去/意図しない追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `21` ケース）と単体回帰テスト 1 件（4 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 128/128 PASS**）、`pnpm run build` PASS（ローカル `4,827` 配信 / `10,229` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `440.87 kB`・gzip `125.72 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 `18` 件、LoL/VALORANT 開催日程・チーム別の安全判定）のゲームタグ補完検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `shin-yuya`, `melissa-kinrenka`, `mayuzumi-kai`）の実在コラボ拡充および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 84（2026-12-30）— 日次自律ループ: `#にじきみ` ステージ宣伝・切り詰め新曲フッター・ソロ踊ってみた/歌ってみた原曲参照のコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,368` 件・公開配信 `6,074` 件 / `9,877` エッジ / 越境 `1,934` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `stream 2,800`・`video 1,553`・`short 1,721` / `52` インサイト）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,292` URL）正常・メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,270 / 6,074` 件・配信 `0` 件ライバー `0` 件（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `52545317231`・Loop C `52541943375`）すべて Green。一方、本番 `6,074` 件のコラボ抽出を監査した結果、① `山神カルタ` ソロコーレス練習 Shorts（`rss-t0JUG3Gw2jM`）概要欄の `12月19日(土) ⟡ Iris Stage ... 12月20日(日) ⟡ Prism Stage ...` 公演ラインナップ宣伝による `15` 名誤検出、② `レヴィ・エリファ` Shorts（`rss-FviUFbPT9m4`）概要欄末尾の 600 文字切り詰めにより `』が公開` を欠いた `のオリジナル新曲 『アジンガマサラfeat.RRR(竜胆尊、鷹宮リオン、ジョー・力一)` による `3` 名誤検出、③ ソロ歌ってみた/踊ってみた Shorts（`rss-37LkuGoGZUM` 綺沙良「新天体」`✦Original - ルンルン様`・`rss-32B_7i6Cyx8` / `rss-2QH4OACTA9Q` `【MV】テキトーリョク/葛葉`・`rss-LlNiV2cCewo` `本家踊ってみた▼ 【3D】叶と葛葉が #不可Boom`・`rss-VeX0OmPoLn0` `本家▼ 新曲 #OBF ... ジョー・力一`・`rss-oast_Et-47A` `本家👇️ ... #周央サンゴ`・`rss-pDmOVqkdv80` `ネスP ありがとー！ ... とっておきの一撃を！`・`rss-QfrXuIWHJLA` `天宮こころ レイン・パターソン ルイス・キャミー のオリジナルソング！`）の原曲・本家・ユニット曲宣伝参照による `9` 名分の誤検出を発見
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` の `#にじきみ` 公演ステージ除去を `[\s⟡･・]*Iris Stage[\s\S]{0,600}?` へ拡張し、`レヴィ・エリファ` 新曲宣伝除去を `(?:』が公開|$)` で末尾切り詰めに対応
  - ソロ歌ってみた/踊ってみた Shorts の原曲・本家・プロデューサー/ユニット宣伝参照（`✦Original - ルンルン様` リスペクト注記、`本家踊ってみた▼`/`本家▼`/`本家👇️` 参照、`【MV】テキトーリョク/葛葉`、`ネスP ありがとー！`、`天宮こころ レイン・パターソン ルイス・キャミー のオリジナルソング！`）の安全除去を追加（絵文字サロゲート分割を避けるため `(?:▼|👇\uFE0F?)` を使用、実 MV `rss-kz3pp92Ur2E` 等は維持）
  - 本番 `6,074` 件に対する変更後実モジュール照合で **`10` 配信・`27` リンクの誤検出除去（単独化 `8` 件、追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `22` ケース）と単体回帰テスト 1 件（5 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 130/130 PASS**）、`pnpm run build` PASS（ローカル `4,827` 配信 / `10,229` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 `18` 件、LoL: 2026-12-02〜05 / VALORANT: 2026-12-07〜14 の開催日程・チーム別の安全判定）のゲームタグ補完検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `shin-yuya`, `melissa-kinrenka`, `mayuzumi-kai`）の実在コラボ拡充および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 85（2026-12-30）— 日次自律ループ: うみゃみー概要欄リンク・サムネ制作表記・ソロ踊ってみた/歌ってみた原曲参照のコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,374` 件・公開配信 `6,074` 件 / `9,847` エッジ / 越境 `1,934` / `52` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,262` URL）正常・メン限混入 `0` 件（`MEMBERSHIP` 含む公開告知 5 件のみ）・ゲームタグ付与 `2,270 / 6,074` 件・配信 `0` 件ライバー `0` 名・孤立ノード `0` 件（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B / Loop C）すべて Green。一方、本番 `6,074` 件のコラボ抽出を監査した結果、① `うみゃみー`（`ayane-shirasa` / `madoka-minamo`）両名の定型概要欄フッター（`ଳ【まどかちゃん(水面まどか)のXとYouTube】ଳ` / `♡白砂あやね🏖️🫶♡ X : ...`）によるソロ動画・歌みた `5` 件の誤検出（`rss-sJSGskX3qDg`, `rss-ue_pRIvql84`, `rss-tEJwI1unC2A`, `rss-YoAPHCZrpI0`, `rss-irMLPVBi5uc`）、② `サムネ🦊西園チグサ様 @NishizonoChigusa` および `素敵なサムネイル制作：西園チグサ様 @NishizonoChigusa` による非コロン区切り/制作表記のサムネ担当誤検出 `3` 件（`rss-BwQ2zsJDyas`, `rss-P5_v6scGLfA`, `rss-dkd_FaXxvxg`）、③ ソロ踊ってみた/歌ってみた Shorts における原曲ライバー参照（`〜↑↑ -KARAAGE-` の `赤城ウェン` 3 件：`rss-1U88mS90DqI`, `rss-ej2Jlkth41g`, `rss-Wl78kRw32BA`、`Cheeky Wink` / `初恋リプライ` の `星川サラ` 5 件：`rss-UCkzli9bazY`, `rss-XP_j3vMvRmc`, `rss-j4ilKIjtTFU`, `rss-_iE8S6NKSww`, `rss-ZmPgUUjCYh8`、`原本 ：葛葉さんのテキトーリョク` 1 件：`rss-YMHCviYBgBM`）による `9` 件の誤検出を発見
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `〜↑↑ -KARAAGE-`（`赤城ウェン` 原曲表記）および `【Cheeky Wink / #星川サラ】` 等の除去を追加し、`extractCollaborators` でタイトル＋概要欄横断の `Cheeky Wink` / `初恋リプライ` 併記時 `#星川サラ` ハッシュタグを安全除去（実コラボ `rss-XczCN3Twr4E`「星川先輩と踊ってみた」や `rss-uRwyMxqJxTo` は維持）
  - `stripCollabDescriptionBoilerplate` に `うみゃみー` 相方紹介フッター 2 種、絵文字区切り・`サムネイル制作` 対応のサムネクレジット除去、`本家様 @AkagiWen` / `@AkagiWen Kの形には自信があります`、`星川サラそんのオリ曲「Cheeky Wink」`、`原本 ：葛葉さんのテキトーリョク` の安全除去を追加
  - 本番 `6,074` 件に対する変更後実モジュール照合で **`17` 配信・`17` リンクの誤検出除去（単独化 `11` 件、追加 `0` 件）** を確認し、ゴールデンセット 1 ケース（計 `23` ケース）と単体回帰テスト 1 件（6 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 132/132 PASS**）、`pnpm run build` PASS（ローカル `4,827` 配信 / `10,229` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 `18` 件、LoL: 2026-12-02〜05 / VALORANT: 2026-12-07〜14 の開催日程・チーム別の安全判定）のゲームタグ補完検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `shin-yuya`, `melissa-kinrenka`, `mayuzumi-kai`）の実在コラボ拡充および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 86（2026-12-30）— 日次自律ループ: 歌リレー宣伝枠・楽曲名 `lulu.`・にじさんじ原曲ダンス/演奏カバー参照のコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,382` 件・公開配信 `6,074` 件 / `9,842` エッジ / 越境 `1,934` / `51` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常・メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,270 / 6,074` 件・配信 `0` 件ライバー `0` 名・孤立ノード `0` 件（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。一方、本番 `6,074` 件の音楽・Shorts コラボ抽出を監査した結果、① `Speciale2周年歌ってみたリレー`（`rss-1O6z-7lm63w`, `rss-bYL92PcxIBU`, `rss-tVEpgcuwxhI` 各4名誤リンク）および `あやかきミュージック・アワー`（`rss-2KVTVG9kysY` 4名誤リンク）のソロ歌みた内リレー/同期宣伝枠、② Mrs. GREEN APPLE 原曲名 `lulu. / Mrs. GREEN APPLE` による `鈴原るる` 誤検出（`rss--C1wNxlJFhA`）、③ にじさんじオリジナル楽曲のソロ/他メンバーによる踊ってみた・歌ってみた・弾いてみたでの原曲アーティスト参照（`テキトーリョク` 葛葉 10 件、`#OBF` ジョー・力一 4 件、`やってみナイト！` フレン・E・ルスタリオ 2 件、`アイスブレイクブレイカー` 甲斐田晴 2 件、`オネンネ・ネンネ` でびでび・でびる 1 件、`キャリィ (Carrie)` 加賀美ハヤト 1 件）による誤検出コラボを特定
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `lulu. / Mrs. GREEN APPLE`、上記オリジナル楽曲（`やってみナイト！` / `アイスブレイクブレイカー` / `OBF` / `オネンネ・ネンネ` / `キャリィ`）の原曲アーティスト表記除外を追加
  - `stripCollabDescriptionBoilerplate` に `Speciale2周年歌ってみたリレー` ブロック・`あやかきミュージック・アワー` ブロック・`本家様 @FurenELustario` / `@JoeRikiichi` / `OBF：... @JoeRikiichi` の安全除去を追加
  - `extractCollaborators` に `#テキトーリョク`/`#テキトーダンス`（`葛葉と踊/歌` を除く）・`#アイスブレイクブレイカー`（`甲斐田晴と踊/歌` を除く）・`#OBF`/`おけつぶんぶんフェスティバル`（`ジョー・力一と踊/歌/弾` を除く）のハッシュタグ/原曲者参照ガードを追加（実コラボ `rss-jLe2hSSurrs`・`rss-iPBTHR3jZXc`・`rss-gwZMVmvu-rU` 等の実共演者は維持）
  - 本番 `6,074` 件に対する変更後実モジュール照合で **`25` 配信・`37` リンクの誤検出除去（単独化 `20` 件、意図しない追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `24` ケース）と単体回帰テスト 1 件（7 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 134/134 PASS**）、`pnpm run build` PASS（ローカル `4,827` 配信 / `10,229` エッジ / `53` インサイト / Worker SSR `1,509.25 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）
- **次回候補**:
  - `#にじクアドラ` 未タグ枠（タイトルに部門名を含まない配信 `18` 件、LoL: 2026-12-02〜05 / VALORANT: 2026-12-07〜14 の開催日程・チーム別の安全判定）のゲームタグ補完検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 87（2026-12-30）— 日次自律ループ: `#にじクアドラ` 未タグ枠の部門別ゲームタグ補完（LoL / VALORANT 19件）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,386` 件・公開配信 `6,074` 件 / `9,838` エッジ / 越境 `1,934` / `50` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `2,268 / 6,074` ゲームタグ付与）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常・メン限タイトル/フラグ混入 `0` 件・配信 `0` 件ライバー `0` 名・孤立ノード `0` 件（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。一方、本番 `6,074` 件中に `#にじクアドラ`（にじさんじQUADRA BATTLE）関連の未タグ配信・Shorts が **19 件**（LoL 部門の `小清水透`・`星導ショウ`・`獅子堂あかり`・`天宮こころ` 枠、および VALORANT 部門の `渡会雲雀`・`獅子堂あかり`・`叶`・`葛葉` 枠）残存していた
- **抽出精度・同期連携改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/src/loader.ts`, `scripts/sync-from-d1.ts`, `scripts/sync-youtube-rss.ts`, `apps/web/worker/index.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `inferGameTag` にオプショナル引数 `InferGameTagOptions`（`publishedAt`, `hostLiverId`）と `inferNijiQuadraGameTag` を追加し、`#にじクアドラ` 配信について ① 部門固有キーワード（`セラフィーン`・`男虎`・`ウェイレイ`・`ツルギ` 等）、② 部門専任ホスト（LoL 専任 7 名 / VALORANT 専任 8 名 ※`2026-12-10` 投稿の LoL Short も正確に `League of Legends` 判定）、③ 兼任ライバー向け開催日程ウィンドウ（LoL `2026-12-01`〜`08` / VALORANT `2026-12-09`〜`16`）の順で安全判定するよう実装
  - `TEAM LAUREN` が LoL・VALORANT 両部門に存在するため `GAME_TAG_RULES` の `team\s*(?:lauren|rolen)` から `lauren` を除外し誤分類を防止
  - `packages/graph-engine/src/loader.ts`, `scripts/sync-from-d1.ts`, `scripts/sync-youtube-rss.ts`, `apps/web/worker/index.ts` の `inferGameTag` 呼び出しへ `{ publishedAt, hostLiverId }` を連携
  - 本番 `6,074` 件に対する再ビルド後照合で未タグ `#にじクアドラ` **全 `19/19` 件の補完（`2,268 → 2,287` 件、未分類残 `0` 件）** を確認し、`extractor.test.ts` に単体テスト（13 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 135/135 PASS**）、`pnpm run build` PASS（ローカル `4,827` 配信 / `10,229` エッジ / `53` インサイト / `sitemap.xml` `15,397` URL / Worker SSR `1,511.02 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - 新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 88（2026-12-30）— 日次自律ループ: ゲーム名・ポケモン地名/ジム戦・4文字カタカナ曲名・外部VTuber・『とっておきの一撃を！』・By The Beat フッターの誤検出ガード強化＆奈羅花/金子鏡キュレーション補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,389` 件・公開配信 `6,074` 件 / `9,838` エッジ / 越境 `1,934` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `2,287 / 6,074` ゲームタグ付与）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常・メン限タイトル/フラグ混入 `0` 件・配信 `0` 件ライバー `0` 名（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green。一方、本番 `6,074` 件のコラボ抽出を監査した結果、① ゲーム名・楽曲名・地名（`Naraka: Bladepoint` による `奈羅花`、`Nina Bobo` による `狐坂ニナ`、ポケモンアルセウス `ヒスイへ飛ぶ` による `北小路ヒスイ`、ポケモンFR `52:35 vsキョウ` による `金子鏡`）、② 4文字カタカナ名 `ソフィア` の語中部分一致（`恋愛フィロソフィア` による `ソフィア・ヴァレンタイン`）、③ 外部 VTuber `#焔魔るり`（`ルリちゃん`/`Ruri-chan`）による `栞葉るり` 誤検出（`rss-J12JIhwWuTU`）、④ 榊ネス原曲『とっておきの一撃を！』ソロ踊ってみた Shorts `7` 件（`雲母たまこ`・`星川サラ`・`東堂コハク`・`白雪巴`・`山神カルタ`・`天宮こころ`・`倉持めると`）による `榊ネス` 誤検出、⑤ Freodore ソロラップアレンジ（`Molotov Mocktail - Zeal Ginjoka` / `original @ZealGinjoka`）および Seible ソロ歌ってみた（`rss-Lf8oVq82WiE`）末尾の `By The Beat` 同期リンクフッターによる `3` 名誤検出（計 `15` 配信・`17` リンク）を発見。また、`Naraka: Bladepoint` 除去に伴い卒業ライバー `naraka` が 6,000 件枠外で本番スナップショット 0 配信化する点を事前検知
- **抽出精度・データ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/curated-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `Naraka: Bladepoint`、`Nina Bobo`、`恋愛フィロソフィア`、`ヒスイへ飛ぶ`/`ヒスイ地方`、`Molotov Mocktail - Zeal Ginjoka` を追加し、`stripCollabDescriptionBoilerplate` に `By The Beat` 同期フッター、`original @ZealGinjoka`、タイムスタンプ `vsキョウ` を追加
  - `matchesCandidateName` で 4 文字以上の純カタカナ名に対し先頭カタカナ文字境界 `(?<![\u30A1-\u30F6])` を適用し（`ソフィア・ヴァレンタイン` 等の `・` 区切りは維持）、`extractCollaborators` に `焔魔るり` 併記時 `Ruri`/`ルリ` ガードおよび『とっておきの一撃を！』ソロ踊ってみた時の `榊ネス` ガードを追加
  - YouTube 公式 RSS / oEmbed（HTTP 200・非メン限・チャンネル一致）検証済みの卒業ライバー公開配信 `cur-Ev2a3nuUlIY`（卒業配信）・`cur-rgzaLCCKZOo`（すこにゃら雑談）・`cur-u8XdtQ5nYxc`（スト6 伊波50先）を `naraka` 向けに、`cur-fNZeXUPX1f8`（`Taking Random Quizzes w/ Enna`）を `kyo-kaneko` 向けに `data/streams/curated-streams.yaml` へ追加（`vsキョウ` 誤リンク除去後も `kyo-kaneko` 実次数 `6` 維持・ゼロ配信ライバー `0` 名）
  - 本番 `6,074` 件に対する変更後実モジュール照合で **`15` 配信・`17` リンクの誤検出除去（単独化 `15` 件、追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `25` ケース）と単体回帰テスト 1 件（7 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 137/137 PASS**）、`pnpm run build` PASS（ローカル `4,831` 配信 / `10,231` エッジ / `53` インサイト / `sitemap.xml` `15,403` URL / Worker SSR `1,511.02 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）
- **次回候補**:
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - 新着配信・カバー動画に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/feed.xml` の定期観測

### Loop 89（2026-12-30）— 日次自律ループ: `hana-macchia` 公式チャンネルID・アイコン誤紐付け修正＆D1/RSS実配信同期
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,396` 件・公開配信 `6,078` 件 / `9,833` エッジ / 越境 `1,930` / `49` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `stream 2,817`・`video 1,551`・`short 1,710`）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,252` URL）正常・メン限タイトル/フラグ混入 `0` 件・ゲームタグ付与 `2,287 / 6,078` 件・配信 `0` 件ライバー `0` 名を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A/B/C）すべて Green。一方、全 240 ライバーの YouTube RSS チャンネル監査を実施した結果、`hana-macchia`（現役）が個人チャンネルではなく `NIJISANJI ID Official`（`UCbLgcjfsUaCUgJh9SVit8kw`）および同公式アイコンへ誤紐付けされており、① D1 に `NIJISANJI ID Official` 動画 `40` 件（本番スナップショット `24` 件・`rss-streams.yaml` `27` 件）が本人配信として混入、② `layla-alstroemeria` のソロ配信/Shorts 概要欄の『Official NIJISANJI ID』URL 経由で `3` 件の誤コラボリンク（`rss-yV7UV3X-3kA`, `rss-nfiHmdJqOng`, `rss-XA5ZhDVx9pw`）が発生、③ ハナ・マキア実チャンネル（`UCpJtk0myFr5WnyfsmnInP-w`）の配信が未取得となっていた点を特定
- **データ・テスト修正（`data/livers/jp.yaml`, `data/streams/rss-streams.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - 公式タレントページ（`nijisanji.jp/talents/l/hana-macchia`）および YouTube `/@HanaMacchia/about` と RSS 実測で検証した個人チャンネル ID `UCpJtk0myFr5WnyfsmnInP-w`（`Hana Macchia Ch.【NIJISANJI・にじさんじ】`）および同チャンネル公式アイコン URL へ `data/livers/jp.yaml` を修正
  - リモート D1 `streams` から誤混入していた `NIJISANJI ID Official` 由来 `40` 件（`rss-streams.yaml` から `27` 件）を削除し、`UCpJtk0myFr5WnyfsmnInP-w` の 3 フィード（`UULF`/`UUSH`/`UULV`）から非メン限公開配信 `45` 件（`D1`: `8,396 → 8,401` 件）を取得・同期した上で `data:sync-d1` ＆ `data:build` を実行（スナップショット内 `hana-macchia` 主催配信 `17` 件へ刷新・Layla 公式フッター誤リンク解消・`gameTag` `2,287 → 2,303` 件・メン限混入 `0` 件）
  - `packages/graph-engine/test/graph.test.ts` に `hana-macchia` のチャンネル ID 回帰検証および `UCbLgcjfsUaCUgJh9SVit8kw` フッターからの誤リンク防止テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 138/138 PASS**）、`pnpm run build` PASS（Worker SSR `1,511.02 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveStreams: 6078 -> 6078`）
- **次回候補**:
  - `inferGameTag` への『じゃんたま』（ひらがな表記、ハナ・マキア `(じゃんたま)` 配信等）追加および新着配信のタグ付け・コラボ抽出精度の継続点検
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 90（2026-12-30）— 日次自律ループ: `inferGameTag` ゲームタグ拡充（じゃんたま・`#repo`・にじ3D LOL・PowerWash 等 14 件補完）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,460` 件・公開配信 `6,078` 件 / `9,833` エッジ / 越境 `1,930` / `49` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` 付与 `2,303 / 6,078` 件）・`/feed.xml`（`200`, `application/atom+xml`）・`/sitemap.xml`（`200`, `16,252` URL）正常・メン限混入 `0` 件・配信 `0` 件ライバー `0` 名（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（最新 Loop B `52611019736`）。一方、新着及び既存公開配信の中で `(じゃんたま)`、`#repo`、`⧛ にじ3D LOL ⧚`、`【PowerWashSimulator】`、`【Buckshot Roulette】`、`【FIRST CLASS TROUBLE】`、`【PRAGMATA】`、`Touhou 6`、`【WE WERE HERE Too】` 等 `14` 件が未分類のまま残存していた
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `GAME_TAG_RULES` の `雀魂` ルールへ `じゃんたま|ジャンタマ` を、`R.E.P.O.` ルールへ `#[Rr][Ee][Pp][Oo]\b` を、`League of Legends` ルールへ `にじ3D\s*lol\b` を追加（`repo` / 英語スラング `LOL` の誤爆抑止は維持）
  - 実在配信確認済みの `Buckshot Roulette`・`PowerWash Simulator`・`First Class Trouble`・`PRAGMATA`・`東方Project`・`We Were Here`（括弧/副題限定）・`デス桃太郎`・`IGNITED ENTRY`・`Is This Seat Taken?`・`スクジサマ` の 10 ルールを追加
  - 本番 `6,078` 件全件に対する照合で **新規 `14` 件のゲームタグ補完（`2,303 → 2,317` 件、誤検出 `0` 件、メン限混入 `0` 件）** を確認し、`extractor.test.ts` に単体回帰テスト 15 アサーション（陽性 13 件・偽陽性抑止 2 件）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 139/139 PASS**）、`pnpm run build` PASS（ローカル `6,078` 配信 / `9,833` エッジ / `49` インサイト / `sitemap.xml` `16,252` URL / Worker SSR `1,511.85 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6078 -> 6078`）
- **次回候補**:
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - 新着配信・カバー動画に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 91（2026-12-30）— 日次自律ループ: 日本語表記すぺしゃーれ歌リレー・Blu-ray情報・外部スタッフ/グッズのコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,461` 件・公開配信 `6,078` 件 / `9,833` エッジ / 越境 `1,930` / `49` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` 付与 `2,316 / 6,078` 件）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,252` URL）正常・メン限タイトル/フラグ混入 `0` 件・配信 `0` 件ライバー `0` 名（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（最新 Loop B `52621034932`）。一方、本番 `6,078` 件のコラボ抽出を監査した結果、① 日本語表記 `すぺしゃーれ二周年記念 歌ってみたリレー` / `すぺしゃーれ2周年記念歌ってみたリレー`（`rss-TDNICA47KY8`, `rss-J4dwNXUFOeQ` 各4名誤リンク）、② 単独ライブ映像クリップ末尾の `【Blu-ray情報】` 出演者・特典ゲスト欄（`rss-Ax1aEWHesVk` 4名誤リンク、`rss-Bbc670Y_z7o` 2名誤リンク）、③ 外部マスタリングエンジニア `山崎 翼 / Tsubasa Yamazaki`（`rss-eOQpqmra3fI`, `rss--e8Bj9l-G3w` による `花籠つばさ` 誤検出）、④ 外部 Inst 制作者 `◎inst : しの`（`rss-xXgrF82G40M` による `夜牛詩乃` 誤検出）、⑤ グッズ宣伝 `フミ・鈴木勝 オリジナルステッカー`（`rss-TxNZ49Yv6n4` による `鈴木勝` 誤検出）の計 `8` 配信・`18` リンクの誤検出を特定
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `山崎 翼 / Tsubasa Yamazaki` 除外を追加
  - `stripCollabDescriptionBoilerplate` に `すぺしゃーれ(?:二|2)周年記念\s*歌ってみたリレー` ブロック、`【Blu-ray情報】` ブロック、`◎inst : しの` 外部クレジット、`フミ・鈴木勝 オリジナルステッカー` 宣伝文の安全除去を追加
  - 本番 `6,078` 件に対する実モジュール照合で **`8` 配信・`18` リンクの誤検出除去（単独化 `8` 件、真陽性除去/意図しない追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `26` ケース）と単体回帰テスト 1 件（6 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 141/141 PASS**）、`pnpm run build` PASS（ローカル `6,078` 配信 / `9,833` エッジ / `49` インサイト / `sitemap.xml` `16,252` URL / Worker SSR `1,511.85 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6078 -> 6078`）
- **次回候補**:
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - 新着配信・カバー動画に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 92（2026-12-30）— 日次自律ループ: 改行含む YouTube RSS 概要欄での定型フッター除去漏れ根本修正＆ユニット歌みた宣伝リンク誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,467` 件・公開配信 `6,078` 件 / `10,089` エッジ / 越境 `1,934` / `53` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` 付与 `2,315 / 6,078` 件）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,508` URL）正常・メン限混入 `0` 件・配信 `0` 件ライバー `0` 名（最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（Loop A `526347...`・Loop C `526331...`・Loop B `526308...` 等）。一方、本番 `6,078` 件のコラボ抽出を監査した結果、Loop A の `scripts/sync-youtube-rss.ts` が `<media:description>` を改行保持（`\n` 未正規化）のまま `extractCollaborators` へ渡していたため、`extractor.ts` の `[^\n]` ベース定型除去ルール（`【ギャングスターボイス】`、`↓切り抜き師↓ ✨ルカさま✨`、フレン `▼公演概要`、`新作歌ってみた` 等）が改行を跨いでマッチせず、**`47` 配信・`100` リンクの誤検出が毎朝の Loop A で再注入されていた** 根本原因を特定。さらに `矢車りね` ソロ雑談・ゲーム配信概要欄の `▼ココロオドル / nobodyknows+ (covered by じつどう)【歌ってみた/矢車りね/黒井しば/ベルモンド・バンデラス/夢追翔】` 宣伝リンク（`4` 件・`12` リンク）が `【歌ってみた】` 完全一致条件のため除去できていない点も発見
- **抽出精度・同期整合・テスト改善（`packages/graph-engine/src/extractor.ts`, `scripts/sync-youtube-rss.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` 先頭で空白・改行を単一行正規化（`description.replace(/\s+/g, " ").trim()`）し、改行依存の先読み（`LazuLight` フッターの `\s+ft\.`、および `By The Beat` フッターの `\s+(?:ft\.|▽|※|【)`、`前の枠` URL 必須化）を単一行互換へ安全調整
  - `scripts/sync-youtube-rss.ts` の `parseRssFeed` でも `workers/poller/src/rss.ts`・`scripts/sync-from-d1.ts` と同様に `.replace(/\s+/g, " ").trim().slice(0, 600)` へ統一
  - `stripCollabDescriptionBoilerplate` の `▼... (covered by ...)【歌ってみた】` 宣伝リンク除去を `【歌ってみた(?:\/[^】\n]{1,80})?】` へ拡張
  - 本番 `6,078` 件に対する実モジュール照合で **`51` 配信・`112` リンクの誤検出除去（単独化 `39` 件、意図しない追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `27` ケース）と単体回帰テスト 1 件（6 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 143/143 PASS**）、`pnpm run build` PASS（ローカル `6,078` 配信 / `9,833` エッジ / `49` インサイト / `sitemap.xml` `16,252` URL / Worker SSR `1,511.85 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6078 -> 6078`）
- **次回候補**:
  - `Detroit: Become Human`・`ムーミン谷の夏まつり` 等、新着配信における `inferGameTag` 未分類タイトルの継続拡充
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 93（2026-12-30）— 日次自律ループ: `inferGameTag` ゲームタグ拡充（Detroit・ムーミン・黒神話：悟空・SANABI 等 28 タイトル 35 件補完）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,467` 件・公開配信 `6,078` 件 / `9,830` エッジ / 越境 `1,930` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`, `application/atom+xml`）・`/sitemap.xml`（`200`）・`/api/snapshot`（`200`, メン限混入 `0` 件・配信 `0` 件ライバー `0` 名・最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）正常。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（Loop B `526402...`・Loop A `526347...`・Loop C `526331...`）。一方、本番 `6,078` 件の公開配信中に `Detroit: Become Human`・`ムーミン谷の夏まつり`・`黒神話：悟空`・`SANABI`・`One Billion Ducks`・`Pratfall`・`ito`・`Spore`・`シャインポスト Be Your アイドル！`・`迷宮校舎` 等のゲーム配信 `35` 件が `gameTag` 未付与のまま残存していた
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `GAME_TAG_RULES` の既存ルール `Among Us` に `あもあす`、`バイオハザード` に単語境界付き `リッカー`（`クッキークリッカー` 誤爆防止）を追加
  - 実在配信確認済みの `Detroit: Become Human`・`ムーミン谷の夏まつり`・`黒神話：悟空`・`Pratfall`（括弧限定）・`One Billion Ducks`・`sobosuba`・`カサネメ様`・`HORSEY GAME`・`迷宮校舎`・`What the Buck?!`・`デスバーガー`・`タンポポは耐える。`・`ぼくのなつやすみ`・`ito`（括弧限定）・`Spore`（限定表記）・`シャインポスト Be Your アイドル！`・`THE HOUSE OF THE DEAD`・`Nuclear Nightmare`・`A Dance of Fire and Ice`・`SANABI`・`IN STARS AND TIME`・`Survival Quiz CITY`・`Riders Republic`・`ICARUS`（括弧限定）・`DARQ`・`Thief Simulator`・`はぁって言うゲーム`・`The Game of Life 2` の 28 ルールを末尾へ追加（既存ルールとの優先順位衝突なし）
  - 本番 `6,078` 件に対する実モジュール照合で **新規 `35` 件のゲームタグ補完（`2,318 → 2,353` 件、既存タグ変更 `0` 件、誤検出 `0` 件）** を確認し、`extractor.test.ts` に単体回帰テスト 34 アサーション（陽性 31 件・偽陽性抑止 3 件）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 144/144 PASS**）、`pnpm run build` PASS（ローカル `6,078` 配信 / `9,833` エッジ / `49` インサイト / `gameTag` `2,351` 件 / `sitemap.xml` `16,252` URL / Worker SSR `1,513.75 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6078 -> 6078`）
- **次回候補**:
  - 踊ってみた Shorts における原曲アーティスト参照（`#マティーニダンス #綺沙良`、`#ボクラノヨル` 等）のコラボ誤検出ガード検討
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 94（2026-12-30）— 日次自律ループ: 踊ってみた原曲タグ（`#マティーニダンス #綺沙良`）・外部音楽クレジット（`MARiA様`/`Soma Genda`）・`闇ノ社`・ナユタンメドレー個別リンクのコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,470` 件・公開配信 `6,078` 件 / `9,830` エッジ / 越境 `1,930` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/feed.xml`（`200`）・`/sitemap.xml`（`200`）・`/api/snapshot`（`200`, メン限混入 `0` 件・配信 `0` 件ライバー `0` 名・最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）正常。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（Loop B `526493...` / `526402...`・Loop A `526347...`・Loop C `526331...`）。一方、本番 `6,078` 件の音楽・踊ってみた Shorts・ボイスドラマのコラボ抽出を監査した結果、① 踊ってみた Shorts の原曲アーティストタグ `#マティーニダンス #綺沙良`（`rss-7luZaOLUwdk`, `uki-violeta` → `kisara` 誤検出、一方 `らぶスノ` の `#ボクラノヨル` 実コラボ `rss-LXwoY1aWBaM` は維持対象）、② 3Dダンスライブ/カバー概要欄の外部音楽クレジット `MARiA様`（`rss-R50YIQPAaRo` `極楽浄土` → `maria-marionette` 誤検出）および `Soma Genda`（`rss-qQsuzQjNZ5A`, `rss-tl9HpZmzV08` → `soma-sakayori` 誤検出）、③ ボイスドラマ概要欄の架空会社名 `闇ノ社`（`rss-CkeEB4lUcGU` → `shu-yamino` 誤検出）、④ `#あの8人でナユタンメドレー` ソロ枠概要欄（`rss-XoH959EkFPY`, `muyu-amagase`）の他メンバー個別カバー動画宣伝リンク一覧による `6` 名誤検出（8人合唱版 `rss-a4kIyl0R0Is` は維持対象）の計 `6` 配信・`11` リンクの誤検出を特定
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `\bMARiA\s*様`（大文字小文字区別）・`\bSoma\s+Genda\b`・`闇ノ社` の安全除外を追加
  - `stripCollabDescriptionBoilerplate` に `#あの8人でナユタンメドレー` 個別リンク一覧ブロックの安全除去を追加（合唱版 `rss-a4kIyl0R0Is` の出演者一覧は維持）
  - `extractCollaborators` に `#マティーニダンス` 関連 Shorts で `hostLiverId !== "kisara"` かつ共演表現がない場合の `#綺沙良` 原曲タグ除外を追加（`綺沙良とマティーニダンス踊ってみた` 等の実共演は維持）
  - 本番 `6,078` 件に対する変更後実モジュール照合で **`6` 配信・`11` リンクの誤検出除去（単独化 `5` 件、真陽性除去・意図しない追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `28` ケース）と単体回帰テスト 1 件（6 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 146/146 PASS**）、`pnpm run build` PASS（ローカル `6,078` 配信 / `9,833` エッジ / `49` インサイト / `sitemap.xml` `16,252` URL / Worker SSR `1,513.75 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6078 -> 6078`）
- **次回候補**:
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - 新着配信・カバー動画に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 95（2026-12-30）— 日次自律ループ: 外部MV制作者（`Nara Aprillia`）・ChroNoiR原曲クレジット・`#にじきみ`振り返り一覧・他バージョン宣伝リンクのコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,472` 件・公開配信 `6,078` 件 / `9,825` エッジ / 越境 `1,927` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`）・`/sitemap.xml`（`200`）・`/api/snapshot`（`200`, `gameTag` `2,354 / 6,078` 件・`49` インサイト・メン限混入 `0` 件・配信 `0` 件ライバー `0` 名・最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）正常。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（Loop B `52657667441` / `52649316825` / `52640256112`・Loop A `52634725536`・Loop C `52633117552`）。一方、本番 `6,078` 件の音楽カバー・Shorts・イベント振り返り配信を監査した結果、① デレム・カド＆ライ・ガリレイ『うまぴょい伝説』カバー（`rss-JYxiMn08aEs`）概要欄の外部 MV 制作者 `MV: Nara Aprillia` による `ナラ・ハラマウン` 誤検出（`1` リンク）、② 渡会雲雀＆風楽奏斗『ブラッディ・グルービー / ChroNoiR 歌ってみた』（`rss-xrfTUfWrKwA`）概要欄の `神過ぎる本家様 ... ChroNoiR 様 ◇葛葉 様 @Kuzuha ◇叶 様 @Kanae` 原曲クレジットによる `葛葉`・`叶` 誤検出（`2` リンク）、③ 山神カルタ単独振り返り配信（`rss-xY2_IGvLrAI`）概要欄の `大好きなIris Stage メンバー` 出演者一覧による `7` 名誤検出、④ 町田ちま単独 Shorts（`rss-el-YKMq34d4`）概要欄の `▼矢車のさつまいもタイムバージョンも見てね！ @YagurumaRine` 宣伝リンクによる `矢車りね` 誤検出（`1` リンク）の計 `4` 配信・`11` リンクの誤検出を特定
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `\bNara\s+Aprillia\b` の安全除外を追加
  - `stripCollabDescriptionBoilerplate` に `大好きなIris Stage メンバー` 振り返りブロック、`ChroNoiR` 原曲クレジットブロック（`(?:神過ぎる)?本家様 ... ChroNoiR 様 ... @Kanae`）、および `▼...バージョンも見てね！ @...` 宣伝リンクの安全除去を追加
  - 本番 `6,078` 件に対する変更後実モジュール照合で **`4` 配信・`11` リンクの誤検出除去（単独化 `2` 件、真陽性除去・意図しない追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `29` ケース）と単体回帰テスト 1 件（4 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 148/148 PASS**）、`pnpm run build` PASS（Worker SSR `1,513.75 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6078 -> 6078`）
- **次回候補**:
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - 新着配信・カバー動画に対する `inferGameTag`（`Wii Sports`, `Night Plane` 等）およびコラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 96（2026-12-30）— 日次自律ループ: `inferGameTag` ゲームタグ拡充（Night Plane・深夜ドライブイン・MECCHA CHAMELEON 等 17 ルール / 25 件補完）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,473` 件・公開配信 `6,078` 件 / `9,813` エッジ / 越境 `1,927` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`）・`/sitemap.xml`（`200`）・`/api/snapshot`（`200`, `gameTag` `2,355 / 6,078` 件・メン限タイトル/フラグ混入 `0` 件・配信 `0` 件ライバー `0` 名・最小次数 `6`: `kyo-kaneko`, `roa-yuzuki`）正常。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（Loop B `526660...` / `526576...` / `526493...` / `526402...`・Loop A `526347...`）。一方、新着配信および既存アーカイブ内に `Night Plane`・`違う冬のぼくら (BOKURA)`・`Midnight Rest Stop | 深夜ドライブイン`・`MECCHA CHAMELEON`（EN 表記）・`みんなでティア表!`・`夜勤清掃`・`MIMESIS`・`DanceDanceRevolution`・`Five Nights at Freddy's` 等 `25` 件のゲーム配信が `gameTag` 未付与のまま残存していた
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - 既存ルール `めっちゃカメレオン` に `meccha\s*chameleon` を、`妹に運転を教える` に `妹に運転(?:を)?教(?:える|わる)` を追加し英語表記・切り抜き表記を統一
  - `GAME_TAG_RULES` 末尾に `Wii Sports`・`Night Plane`・`違う冬のぼくら`（括弧付き `BOKURA` 含む）・`DanceDanceRevolution`（括弧付き `DDR` 限定で `DDR5` 等を誤爆抑止）・`Five Nights at Freddy's`・`みんなでティア表!`・`Midnight Rest Stop | 深夜ドライブイン`・`夜勤清掃`・`MIMESIS`・`司書のお仕事`・`言い訳キング`・`One Million Coins`・`ワンワンバトル`・`ジャンプスケア・スケアジャンプ`・`ケロロ軍曹 ぽちっとケロロ` の 15 ルールを追加
  - 本番 `6,078` 件に対する実モジュール照合で **新規 `25` 件のゲームタグ補完（`2,355 → 2,380` 件、既存タグ変更 `0` 件、メン限混入 `0` 件）** を確認し、`extractor.test.ts` に単体回帰テスト 18 アサーション（陽性 17 件・偽陽性抑止 1 件）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 149/149 PASS**）、`pnpm run build` PASS（ローカル `6,078` 配信 / `9,833` エッジ / `49` インサイト / `sitemap.xml` `16,252` URL / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6078 -> 6078`）
- **次回候補**:
  - 疎結合帯（`degree = 6〜7` 帯: `kyo-kaneko`, `roa-yuzuki`, `mayuzumi-kai`, `shin-yuya`, `melissa-kinrenka`）の実在コラボ拡充
  - 新着配信・歌枠/Shorts に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 97（2026-12-30）— 日次自律ループ: 疎結合帯（`degree = 6〜7`）5名の実在コラボ・関係性修飾補完（最小次数 `6 → 8`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,474` 件・公開配信 `6,078` 件 / `9,813` エッジ / 越境 `1,927` / `50` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`, `gameTag` `2,380 / 6,078` 件）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,232` URL）正常・メン限混入 `0` 件・配信 `0` 件ライバー `0` 名を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（最新 Loop B `52674033346`）。一方、グラフ全体の最小次数 `6〜7` の疎結合帯（`kyo-kaneko` `6`、`roa-yuzuki` `6`、`mayuzumi-kai` `7`、`melissa-kinrenka` `7`、`shin-yuya` `7`）に公式チャンネル公開済みの実在コラボ・音楽カバーが未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・非メン限）および oEmbed（HTTP 200・公式ライバーチャンネル一致）を実測検証した公開コラボ配信・歌ってみたカバー **17 本** を `data/streams/curated-streams.yaml` へ追加（`kyo-kaneko`: `VnuCn9obB9w`, `3rKM9ubo93M`, `UbcSu7pT-oo` / `roa-yuzuki`: `dAiYuOBmtRY`, `7guWYOt61_M`, `nItvmnY7YGA`, `lXoJFfHIq2Q` / `mayuzumi-kai`: `utXWdobfbwQ`, `fOi-IVo8sfQ`, `IGQTh9U6xv4`, `oDpow7Cb7HY` / `melissa-kinrenka`: `mveAxJ2DloM`, `BZv18yiPaNA`, `jU2SkMLSFeM` / `shin-yuya`: `-rgWDmKCegY`, `33z3zFqoX3M`, `D7WHo5QGQig`）
  - `data/relations/qualifiers.yaml` に上記実共演・ユニット・ゲームコラボ・大会チームの `sourceUrl` 付き関係性修飾 **10 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`kyo-kaneko: 6→9`, `roa-yuzuki: 6→11`, `mayuzumi-kai: 7→16`, `melissa-kinrenka: 7→15`, `shin-yuya: 7→8`、グラフ全体最小次数 **`6 → 8`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 149/149 PASS**）、`pnpm run build` PASS（`6,078 → 6,095` 配信 / `9,813 → 9,862` エッジ / 越境 `1,927 → 1,930` / `sitemap.xml` `16,298` URL / メン限混入 `0` 件 / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6078 -> 6095`）
- **次回候補**:
  - 次期疎結合帯（`degree = 8` 帯: `zeal-ginjoka`, `kaelix-debonair`, `mone-kozue`, `chitose-kudou`, `song-mia`, `shin-yuya`）の実在コラボ拡充
  - 新着配信・歌枠/Shorts に対する `inferGameTag` / コラボ抽出精度の継続点検（例: `Drawing ... from memory` 等ソロShortsの誤リンク抑止検討）
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 98（2026-12-30）— 日次自律ループ: ソロShorts（`Drawing ... from memory` / `#フェイント返し`）・『これって浮気？判定シート』テンプレート引用のコラボ誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,474` 件・公開配信 `6,095` 件 / `9,842` エッジ / 越境 `1,927` / `50` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`, `gameTag` `2,384 / 6,095` 件）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常・メン限タイトル/フラグ混入 `0` 件・配信 `0` 件ライバー `0` 名を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（最新 Loop C `52682344627`・Loop B `52682096264`）。一方、本番 `6,095` 件の Shorts・切り抜きコラボ抽出を監査した結果、① `Millie Parfait` ソロ描き企画 Shorts `3` 件（`rss-uF7RRe1c0Bo`, `rss-gCrN5-dPkTw`, `rss-QRKQl8aghNE`: `Drawing Kaelix / Zeal / Freo from memory in 1 minute`）による `kaelix-debonair`・`zeal-ginjoka`・`freodore` 誤検出、② `千凛あゆむ`・`城瀬いすみ` ソロ雑談切り抜き/Shorts `2` 件（`rss-U_SbzWA1KOk`, `rss-OfqlED9TPLA`）概要欄の `健屋(花那)?先輩の「?これって浮気？判定シート」?` テンプレート引用による `kana-sukoya` 誤検出、③ `加賀美ハヤト` ソロ Shorts（`rss-XP_j3vMvRmc`: `#榊ネス さんと踊ると見せかけました！#フェイント返し`）による `nes-sakaki` 誤検出（計 `6` 配信・`6` リンク）を特定
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabPromoBoilerplate` に `Drawing <Name> from memory` の被写体名マスクを追加（`Drawing from memory` へ正規化し、共演表記がある場合は維持）
  - `stripCollabDescriptionBoilerplate` に `健屋(?:花那)?(?:先輩|さん)?の「?これって浮気[？?]?判定シート」?`（URL・bidi 制御文字・`@SukoyaKana` 併記含む）のテンプレート引用除去を追加（実コラボ枠 `rss-WzPs2nNaRo8`, `rss--AQ3L7duZiQ`, `rss-ZzePyqHcGQA` は維持）
  - `extractCollaborators` に `踊ると見せかけ` / `#?フェイント返し` 併記かつ実共演表記がない場合の `#?榊ネス` 誤リンク抑止ガードを追加
  - 本番 `6,095` 件に対する変更後実モジュール照合で **`6` 配信・`6` リンクの誤検出除去（単独化 `6` 件、意図しない追加 `0` 件、ゼロ配信ライバー `0` 名）** を確認し、ゴールデンセット 1 ケース（計 `30` ケース）と単体回帰テスト 1 件（6 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 151/151 PASS**）、`pnpm run build` PASS（ローカル `6,095` 配信 / `9,862` エッジ / `49` インサイト / `sitemap.xml` `16,298` URL / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6095 -> 6095`）
- **次回候補**:
  - 疎結合帯（`degree = 7〜8` 帯: `zeal-ginjoka`, `kaelix-debonair`, `mone-kozue`, `chitose-kudou`, `song-mia`, `shin-yuya` ※今回 `Drawing from memory` 誤リンク除去により `zeal-ginjoka` / `kaelix-debonair` は実次数 `7` へ適正化）の実在コラボ拡充
  - 新着配信・歌枠/Shorts に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 99（2026-12-30）— 日次自律ループ: 疎結合帯（`degree = 7〜8`）6名の実在コラボ・公式アーカイブ・関係性修飾拡充（最小次数 `7 → 8`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,475` 件・公開配信 `6,095` 件 / `9,839` エッジ / 越境 `1,927` / `50` インサイト / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: メン限除外ゼロ維持、title 上 `MEMBERSHIP` 5件はメンバーシップ解禁告知の公開枠 `isMembersOnly: false`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常・ゼロ配信ライバー `0` 名を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run すべて Green（最新 Loop B `52689669870`）。一方、グラフ全体の最小次数 `7〜8` 帯（`zeal-ginjoka` `7`, `kaelix-debonair` `7`, `mone-kozue` `8`, `chitose-kudou` `8`, `shin-yuya` `8`, `song-mia` `8` ※`song-mia` は本人チャンネル `ownStreams: 0`）に YouTube 公式チャンネル公開済みの実在コラボ・歌枠・アーカイブが未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・非メン限）および oEmbed（HTTP 200・公式チャンネル一致）を実測検証した公開コラボ配信・公式アーカイブ **15 本** を `data/streams/curated-streams.yaml` へ追加（`zeal-ginjoka`: `jIMxcZqRmNc`, `iUet9xvZk2M`, `Dqz9CYZ4rUQ`, `GtmUJr1KLYE` / `kaelix-debonair`: `9XyvnMKcIPs`, `TODDcGD3vuw` / `mone-kozue`: `vlMkMljooHk`, `tiS0U5l6JGo` / `chitose-kudou`: `1Ar9pPeQeaQ` / `shin-yuya`: `HrK9NoOUKL0`, `fXnL410zcbw` / `song-mia`: `zrhtAF6jVeY`, `ubqSlq6C4CQ`, `ZnDIca4caQU`, `Y5IdVxTYTck`）
  - `data/relations/qualifiers.yaml` に上記実共演・歌枠・公式番組・同期/大会コラボの `sourceUrl` 付き関係性修飾 **12 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`zeal-ginjoka: 7→14`, `kaelix-debonair: 7→10`, `mone-kozue: 8→16`, `chitose-kudou: 8→11`, `shin-yuya: 8→10`, `song-mia: 8` 維持かつ本人公開アーカイブ `ownStreams: 0→4` 補完、グラフ全体最小次数 **`7 → 8`**・現役最小次数 `9`）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 151/151 PASS**）、`pnpm run build` PASS（`6,095 → 6,110` 配信 / `9,839 → 9,896` エッジ / 越境 `1,927 → 1,932` / `49` インサイト / `sitemap.xml` `16,347` URL / メン限混入 `0` 件 / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6095 -> 6110`）
- **次回候補**:
  - 次期疎結合帯（`degree = 8〜10` 帯: `song-mia`, `kyo-kaneko`, `momo-azuchi`, `ayane-shirasa`, `shin-yuya`, `axia-krone`）の実在コラボ拡充
  - 新着配信・歌枠/Shorts に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 100（2026-12-30）— 日次自律ループ: 疎結合帯（`degree = 8〜10`）6名の実在コラボ・関係性修飾拡充（最小次数 `8 → 10`・エッジ 10,000 超到達）＆自動ロールバック Issue #10 クローズ
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,475` 件・公開配信 `6,110` 件 / `9,873` エッジ / 越境 `1,929` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`）・`/sitemap.xml`（`200`）・`/api/snapshot`（`200`: メン限混入 `0` 件・ゲームタグ付与 `2,397 / 6,110` 件・ゼロ配信ライバー `0` 名）正常。オープン PR `0` 件（Loop C 自動 PR `0` 件）。未解決 Issue `1` 件（`#10`: `916e17b` の自動ロールバック起票分 — 直後の `ce1965a` / Loop B `52698602427` で復旧済みのため、履歴確認の上クローズ整理）。一方、グラフ全体の最小次数 `8〜10` の疎結合帯（`song-mia` `8`, `kyo-kaneko` `9`, `momo-azuchi` `9`, `ayane-shirasa` `10`, `shin-yuya` `10`, `axia-krone` `10` ※うち `momo-azuchi` 3配信・`axia-krone` 0配信）に、公式チャンネル公開済みの実在コラボ配信・歌ってみたカバー・大会本戦枠が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・非メン限）および oEmbed（HTTP 200・公式チャンネル一致）を実測検証した公開コラボ配信・記念凸待ち・合唱カバー **14 本** を `data/streams/curated-streams.yaml` へ追加（`song-mia`: `JjHEm7enz70` / `kyo-kaneko`: `LTRWgZjRViw` / `momo-azuchi`: `zCHcd36Z0RY`, `bay4TC0iQZ0` / `ayane-shirasa`: `ZzSJd5gbiE0`, `hrWRstk7V0Y` / `axia-krone`: `FzdgYt1xurw`, `xg3v4vJVODg`, `JEL-bYdCaKk` / `shin-yuya`: `8q58Rk1WTC8`, `nBx2EkONgzs`, `g5f5O5SN5Xs`, `Si3UcTsU7-4`, `KlH_HMTIHTI`）
  - `data/relations/qualifiers.yaml` に上記実共演・大会チーム・歌みた・誕生日凸待ちの `sourceUrl` 付き関係性修飾 **14 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`song-mia: 8→20`, `kyo-kaneko: 9→25`, `momo-azuchi: 12`, `ayane-shirasa: 12`, `shin-yuya: 10→15`, `axia-krone: 10→14`, `kasumi-izumo: 9→12`、グラフ全体最小次数 **`8 → 10`** ※D1 側の `kaelix-debonair: 10` と整合）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 151/151 PASS**）、`pnpm run build` PASS（ローカル `6,110 → 6,124` 配信 / `10,066` エッジ / 越境 `2,027` / `49` インサイト / `sitemap.xml` `16,531` URL / メン限混入 `0` 件 / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6110 -> 6124`）
- **次回候補**:
  - 次期疎結合帯（`degree = 10〜11` 帯: `kaelix-debonair`, `mysta-rias`, `roa-yuzuki`, `meiji-warabeda`, `chitose-kudou`）の実在コラボ拡充
  - 新着配信・歌枠/Shorts に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 101（2026-12-30）— 日次自律ループ: 疎結合帯（`degree = 10〜11`）5名の実在コラボ・関係性修飾拡充（最小次数 `10 → 12`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,477` 件・公開配信 `6,124` 件 / `10,043` エッジ / 越境 `2,024` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`）・`/sitemap.xml`（`200`）・`/api/snapshot`（`200`: メン限混入 `0` 件・ゲームタグ付与 `2,405 / 6,124` 件・ゼロ配信ライバー `0` 名）正常。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `52707068646`・Loop C `52682344627`）Green。一方、グラフ全体の最小次数 `10〜11` の疎結合帯（`kaelix-debonair` `10`, `mysta-rias` `11`, `roa-yuzuki` `11`, `meiji-warabeda` `11`, `chitose-kudou` `11`）に公式チャンネル公開済みの実在コラボ配信が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・非メン限）および oEmbed（HTTP 200・公式チャンネル一致）を実測検証した公開コラボ配信 **18 本** を `data/streams/curated-streams.yaml` へ追加（`kaelix-debonair`: `EbwMe_YPc7U`, `nAomk0Lqni0`, `oTUIxjx9u3w`, `9TjiJTShJ8o` / `mysta-rias`: `uyUFJoB54jE`, `eCIj_zX3HXI`, `nQyYholkW8E` / `roa-yuzuki`: `0mabAM92ie8`, `jel3iRwSMBI`, `SC9hc7FigJs`, `ej7dKB_w3xg` / `meiji-warabeda`: `VtXVhTiNqZY`, `Lt4RWQraWhM`, `0R7seB4gbYY`, `3qi017tfJ2U` / `chitose-kudou`: `Ud2cpmCvFLE`, `anIIB9o8U6E`, `j-Qs9bfee3I`）
  - `data/relations/qualifiers.yaml` に上記実共演・ゲームコラボ・大会チーム・大型企画・コラボ愛称（「ありめいじす」「くずもちとろあ」等）の `sourceUrl` 付き関係性修飾 **18 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`kaelix-debonair: 10→15`〔実値 `17`〕, `mysta-rias: 11→14`〔実値 `15`〕, `roa-yuzuki: 10→20`〔実値 `25`〕, `meiji-warabeda: 10→14`〔実値 `15`〕, `chitose-kudou: 11→16`〔実値 `18`〕, `kasumi-izumo: 12→13`、グラフ全体最小次数 **`10 → 12`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 151/151 PASS**）、`pnpm run build` PASS（ローカル `6,124 → 6,142` 配信 / `10,105` エッジ / 越境 `2,036` / `49` インサイト / `sitemap.xml` `16,588` URL / メン限混入 `0` 件 / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6124 -> 6142`）
- **次回候補**:
  - 次期疎結合帯（`degree = 12` 帯: `hex-haywire`, `ayane-shirasa`, `momo-azuchi`, `taka-radjiman`, `hyona-elatiora` ※`hyona-elatiora` 本人チャンネル公開枠の補完含む）の実在コラボ拡充
  - 新着配信・歌枠/Shorts に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 102（2026-12-30）— 日次自律ループ: 疎結合帯（`degree = 12`）5名の実在コラボ・公式アーカイブ・関係性修飾拡充（最小次数 `12 → 13`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,491` 件・公開配信 `6,142` 件 / `10,082` エッジ / 越境 `2,033` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/feed.xml`（`200`）・`/sitemap.xml`（`200`）・`/api/snapshot`（`200`: メン限混入 `0` 件・ゲームタグ確認正常）正常。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `52715502862` / `52707068646`、Loop A `526347...`、Loop C `526823...`）Green（`52698302644` 失敗は直後の `ce1965a` で修正済み）。一方、グラフ全体の最小次数 `12` 帯の疎結合ノード `5` 名（`hex-haywire` `12`, `ayane-shirasa` `12`, `momo-azuchi` `12`, `taka-radjiman` `12`, `hyona-elatiora` `12` ※`hyona-elatiora` はスナップショット本人主催配信 `ownStreams = 0`）に公式チャンネル公開済みの実在コラボ・デュエットカバー・卒業配信が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・非メン限）および oEmbed（HTTP 200・公式ライバーチャンネル一致）を実測検証した公開コラボ配信・音楽カバー・卒業配信 **20 本** を `data/streams/curated-streams.yaml` へ追加（`hex-haywire`: `NWDsRu186Co`, `FpTlliLe3HE`, `Tildm3yPjoQ`, `AVkuhPlcNnY` / `ayane-shirasa`: `52FchvSwVjY`, `E2DKmRYksMs`, `hD4cppmTgRE`, `V7OCDAhpjmg` / `momo-azuchi`: `Sy6fqbmrL9A`, `T2MIgMx7tbk`, `bXjJw4wQGPQ`, `Jdrt8AE6mac` / `taka-radjiman`: `KMPXMXFaVnA`, `7SxR2F6-8L8`, `OQ_cf-7ZAT4`, `DDanWrU3K4A` / `hyona-elatiora`: `sOjK0sZ1GkA`, `fejm-SnhMEo`, `lL1t8lqeqU4`, `Pk-S0QGsdiE` ※なおチェック時に `UNPLAYABLE` だった `afaxggDhmEA` は除外）
  - `data/relations/qualifiers.yaml` に上記実共演・オフコラボ・音楽カバー・ゲームコラボ・国際 PICO PARK コラボの `sourceUrl` 付き関係性修飾 **20 件**（`352 → 372` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`hex-haywire: 11→14`〔実値 `15`〕, `ayane-shirasa: 12→14`〔実値 `15`〕, `momo-azuchi: 12→14`〔実値 `15`〕, `taka-radjiman: >=17`〔実値 `18`〕, `hyona-elatiora: 12→14`〔実値 `14`, `ownStreams: 0→3`〕、グラフ全体最小次数 **`12 → 13`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 151/151 PASS**）、`pnpm run build` PASS（ローカル `6,142 → 6,162` 配信 / `10,124` エッジ / 越境 `2,045` / `49` インサイト / `sitemap.xml` `16,627` URL / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6142 -> 6162`）
- **次回候補**:
  - 次期疎結合帯（`degree = 13〜14` 帯: `kasumi-izumo`, `rai-galilei`, `axia-krone`, `hyona-elatiora`）の実在コラボ・公式アーカイブ拡充
  - 新着配信・歌枠/Shorts に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 103（2026-12-30）— 日次自律ループ: 疎結合帯（`degree = 13〜14`）4名の実在コラボ・公式アーカイブ・関係性修飾拡充（最小次数 `13 → 15`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,511` 件・公開配信 `6,162` 件 / `10,100` エッジ / 越境 `2,042` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` `2,430 / 6,162` 件・`50` インサイト・メン限混入 `0` 件）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,603` URL）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `52724970091`・`52715502862`・`52707068646`・`52698602427`）Green（`52698302644` 失敗は直後の `ce1965a` で修正済み）。一方、グラフ全体の最小次数 `13〜14` 帯の疎結合ノード `4` 名（`kasumi-izumo` `13`, `rai-galilei` `14`, `axia-krone` `14`, `hyona-elatiora` `14`）に、YouTube 公式チャンネルおよび共演者チャンネルに公開されている実在コラボ配信・公式番組・歌ってみたカバーが未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・非メン限）および oEmbed（HTTP 200・公式チャンネル一致）を実測検証した公開コラボ配信・公式番組・音楽カバー **11 本** を `data/streams/curated-streams.yaml` へ追加し、既存 `cur-sOjK0sZ1GkA`（国際 PICO PARK コラボ）の概要欄記載メンバー `pomu-rainpuff`・`selen-tatsuki` を補完（`kasumi-izumo`: `CTdOOwb-nvw`, `ubAC1Cjs1lk`, `zmdHlr3Z9cY` / `rai-galilei`: `kBAniVBD9-U`, `h5E7kUZk9QQ`, `gXFB2f5kjN4`, `YXnwD5YY4yg` / `axia-krone`: `ou9R8ahZ3kY`, `hTq9dLvMorw`, `Am3FrTdDsGA` / `hyona-elatiora`: `vb2VDgl-k9E` ＆ `cur-sOjK0sZ1GkA` 補完）
  - `data/relations/qualifiers.yaml` に上記実共演（にじワイテ人狼RPG・にじさんじ最強雀士決定戦 Eリーグ・もぐも組・Devour・LoL カスタム・寒色組・にじヌ→ン・にじクイ 8月号・国際 PICO PARK）の `sourceUrl` 付き関係性修飾 **22 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`hyona-elatiora: 14→16`, `axia-krone: 14→20`〔実値 `22`〕, `kasumi-izumo: 13→20`〔実値 `23`〕, `rai-galilei: >=18`〔実値 `19`〕、グラフ全体最小次数 **`13 → 15`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 151/151 PASS**）、`pnpm run build` PASS（ローカル `6,162 → 6,173` 配信 / `10,124 → 10,161` エッジ / 越境 `2,045 → 2,059` / `49` インサイト / `sitemap.xml` `16,675` URL / メン限混入 `0` 件 / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6162 -> 6173`）
- **次回候補**:
  - 次期疎結合帯（`degree = 15` 帯: `mysta-rias`, `hex-haywire`, `lulu-suzuhara`, `ayane-shirasa`, `utako-suzuka`, `momo-azuchi`, `shin-yuya`, `meiji-warabeda`, `melissa-kinrenka`, `zea-cornelia`）の実在コラボ・公式アーカイブ拡充
  - 新着配信（`rss-kbX1j7yWIqY`「ソフィろこ」等）に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 104（2026-12-30）— 日次自律ループ: 疎結合帯（`degree = 15`）全10名の実在コラボ・公式アーカイブ・関係性修飾拡充（最小次数 `15 → 16`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,537` 件・公開配信 `6,173` 件 / `10,136` エッジ / 越境 `2,056` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` `2,443 / 6,173` 件・`50` インサイト・メン限混入 `0` 件）・`/feed.xml`（`200`, `40` エントリ）・`/sitemap.xml`（`200`, `16,650` URL）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新5 run（Loop B `5273533...` 含む）すべて Green。一方、グラフ全体の最小次数 `15` 帯の疎結合ノード `10` 名（`mysta-rias`, `hex-haywire`, `lulu-suzuhara`, `ayane-shirasa`, `utako-suzuka`, `momo-azuchi`, `shin-yuya`, `meiji-warabeda`, `melissa-kinrenka`, `zea-cornelia`）に、YouTube 公式チャンネル公開済みの実在コラボ・記念凸待ち・公式番組・国際歌リレーが未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`, `scripts/build-graph-snapshot.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・非メン限）および oEmbed（HTTP 200・公式チャンネル一致）を実測検証した公開コラボ配信・記念凸待ち・3Dライブ・国際歌リレー **18 本** を `data/streams/curated-streams.yaml` へ追加（`utako-suzuka`: `8AgA5ypfPPU`, `GEwveUXzwsk` / `melissa-kinrenka`: `QECw31cPjX8` / `zea-cornelia`: `AMGEfoFiA9Q`, `GBRMkB2dLkU`, `2MwF6ou6TT8` / `meiji-warabeda`: `IIhsHNQ0qQc`, `dIEF9CtpATI` / `shin-yuya`: `GvQvxC19j4s`, `FQ2eP87QlVc` / `mysta-rias`: `p4MkZV2lhIM`, `czZf5B2lNCo` / `hex-haywire`: `B58lm6bFAqk`, `6b1RooNqonw` / `lulu-suzuhara`: `Ud2-UZYj6eU` / `ayane-shirasa`: `kAybcUotQUA` / `momo-azuchi`: `_kqB5jH4H1o`, `b8EVONZ_Qkc`）
  - `data/relations/qualifiers.yaml` に上記実共演・雀魂コラボ・3Dライブ・NIJISANJI KRクリスマス音楽会・LOCK ON FLEEK・マリカにじさんじ杯 Team11・Wonder NeverLand 等の `sourceUrl` 付き関係性修飾 **26 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`mysta-rias: 14→17`, `hex-haywire: 14→18`, `lulu-suzuhara: >=18`, `ayane-shirasa: 14→19`, `utako-suzuka: >=28`〔実値 `30`, `ownStreams: 0→2`〕, `momo-azuchi: 14→17`, `shin-yuya: 15→18`, `meiji-warabeda: 14→17`, `melissa-kinrenka: 14→18`, `zea-cornelia: >=45`〔実値 `51`〕、グラフ全体最小次数 **`15 → 16`**）
  - 初回 Loop B（`52744841266`）にて D1 同期後の `dist/client/data/snapshot.json` が Workers Static Assets 上限 25 MiB を超過（`25.3 MiB`、`Asset too large`）してデプロイ失敗・自動ロールバック（Issue `#11`）したため、`scripts/build-graph-snapshot.ts` の `snapshot.json` 出力を整形ありからミニファイ出力（`JSON.stringify(validated)`、ローカル `21.55 MiB → 16.15 MiB`）へ修正して根本解消
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **7/7 files 151/151 PASS**）、`pnpm run build` PASS（ローカル `6,173 → 6,191` 配信 / `10,136 → 10,709` エッジ / 越境 `2,056 → 2,523` / `48` インサイト / `sitemap.xml` `17,241` URL / メン限混入 `0` 件 / Worker SSR `1,514.81 kB`・クライアントエントリ `447.26 kB`・gzip `127.77 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6173 -> 6191`）
- **次回候補**:
  - 新着配信（`rss-kbX1j7yWIqY`「ろってぃと / ソフィろこ」等）に対する `roco-kaburaki` エイリアス（`ろってぃ`）および `inferGameTag` / コラボ抽出精度の継続点検
  - 次期疎結合帯（`degree = 16〜17` 帯: `mone-kozue`, `hyona-elatiora`, `kaelix-debonair`, `hina-asuka`, `mysta-rias`, `momo-azuchi`, `meiji-warabeda`）の実在コラボ補完検討
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 105（2026-12-30）— 日次自律ループ: `roco-kaburaki` エイリアス（`ろってぃ`）・4文字ひらがな助詞「と」抽出改善・`ソフィろこ` コンビ検出＆英語 `Thumbnail (TY ...)` 誤検出ガード
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,558` 件・公開配信 `6,191` 件 / `10,684` エッジ / 越境 `2,520` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` `2,449 / 6,191` 件・`49` インサイト・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・最小次数 `16`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `52745267946` / `52735337356` / `52724970091` / `52715502862`）Green（`52744841266` の 25 MiB 超過失敗は `4a25c60` で解消済み）。一方、新着及び既存公開配信に対するコラボ抽出監査の結果、① `ソフィア・ヴァレンタイン` の Shorts `2` 件（`rss-kbX1j7yWIqY`「ろってぃと🏃🏻‍♀️🏃🏻‍♀️『 NOT CUTE ANYMORE 』」・`rss-9jR4PgQMxLI`「今週もおつかれ～！ソフィろこで『 otukare 』🐰🎡✨」）で `roco-kaburaki` が未抽出（`ろってぃ` エイリアス不足＋4文字ひらがな後続助詞 `と` 未許可＋`ソフィろこ` 未対応）、② `フレン・E・ルスタリオ` の Shorts（`rss-0_WJuJS1Bj8`「💗えるえると #やってみナイト #shorts」）で `eru` が未抽出（4文字ひらがな `えるえる` ＋助詞 `と`）、③ `フィナーナ・竜宮` のソロ案件配信（`rss-vohFET0yJwI`）概要欄の `☆ Thumbnail - N/A (TY PETRA!)` による `petra-gurin` 誤検出を発見
- **抽出精度・マスタ・テスト改善（`data/livers/jp.yaml`, `packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `data/livers/jp.yaml` の `roco-kaburaki` `aliases` に `ろってぃ` を追加
  - `packages/graph-engine/src/extractor.ts` の `matchesCandidateName` で 4 文字純ひらがなエイリアスに対し後続助詞 `と(?![\u3040-\u309F])` を許可し、`extractCollaborators` に当事者ホスト時限定の `ソフィろこ` / `そふぃろこ` 検出（第三者ホスト時は `ソフィ` 部分一致抑止）および `stripCollabDescriptionBoilerplate` へ英語サムネ謝辞 `Thumbnail - N/A (TY ...)` 除去を追加
  - 本番 `6,191` 件全件に対する実モジュール照合で **`4` 配信のピンポイント改善（真陽性追加 `3` 件：`rss-kbX1j7yWIqY`, `rss-9jR4PgQMxLI`, `rss-0_WJuJS1Bj8`、誤検出除去 `1` 件：`rss-vohFET0yJwI`、意図しない増減 `0` 件）** を確認し、ゴールデンセット 2 ケース（計 `32` ケース）と単体回帰テスト 1 件（6 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **9/9 files 169/169 PASS**）、`pnpm run build` PASS（ローカル `6,191` 配信 / `10,709` エッジ / `48` インサイト / `sitemap.xml` `17,242` URL / Worker SSR `1,535.56 kB`・クライアントエントリ `450.98 kB`・gzip `128.71 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6191 -> 6191`）
- **次回候補**:
  - 次期疎結合帯（`degree = 16〜17` 帯: `mone-kozue`, `hyona-elatiora`, `kaelix-debonair`, `hina-asuka`, `mysta-rias`, `momo-azuchi`, `meiji-warabeda`）の実在コラボ補完検討
  - 新着配信（D1 最新取り込み分含む）に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更・非公式切り抜き機能 WIP）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 106（2026-12-30）— 日次自律ループ: 疎結合帯（`degree = 16〜17`）全8名の実在コラボ・公式番組・関係性修飾拡充（最小次数 `16 → 18`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,680` 件・公開配信 `6,191` 件 / `10,681` エッジ / 越境 `2,520` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` `2,448 / 6,191` 件・`50` インサイト・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop C `52761658301`・Loop B `52753648556` / `52745267946`）Green。一方、グラフ全体の最小次数 `16〜17` 帯の疎結合ノード `8` 名（`kaelix-debonair` `16`, `mone-kozue` `16`, `hyona-elatiora` `16`, `zeal-ginjoka` `17`, `mysta-rias` `17`, `hina-asuka` `17`, `momo-azuchi` `17`, `meiji-warabeda` `17`）に、YouTube 公式チャンネルおよび公式番組で公開されている実在コラボ配信・大会卓・大型企画が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・非メン限）および oEmbed（HTTP 200・公式チャンネル一致）を実測検証した公開コラボ配信・公式番組・大会卓 **14 本** を `data/streams/curated-streams.yaml` へ追加（`mone-kozue`: `_XSy8tpUxJY`, `rqBpiMnEpj0`, `MXWKQDzb0IY` / `kaelix-debonair`・`zeal-ginjoka`: `4CD11HAsCAc`, `jB5QxSi1RNQ`, `lvVSZhfOd3I` / `hyona-elatiora`: `lRiK_6tTZ48` / `mysta-rias`: `VDhUmCHKxvI`, `5GTsKkjBXLI` / `hina-asuka`: `cbKsliTYv0M`, `DOFQAs2K1pI` / `momo-azuchi`: `LmNYET1g54A` / `meiji-warabeda`: `yxHCMsF1RUo`, `1Gq2OjXzUpk`）
  - `data/relations/qualifiers.yaml` に上記実共演（LOCK ON FLEEK PICO PARK 2・にじさんじ麻雀杯2022/2024/2025/2026・PEAK・R.E.P.O.・BY THE BEAT & Krisis Sonic PICO PARK・国際 Goose Goose Duck・NIJISANJI EN 大型 Among Us・The Escapists 2・リゼ10万人記念凸待ち等）の `sourceUrl` 付き関係性修飾 **22 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`kaelix-debonair: 15→22`〔実値 `23`〕, `mone-kozue: 16→24`〔実値 `25`〕, `hyona-elatiora: 16→22`〔実値 `23`〕, `zeal-ginjoka: 14→22`〔実値 `24`〕, `mysta-rias: 17→20`〔実値 `21`〕, `hina-asuka: >=20`〔実値 `21`〕, `momo-azuchi: 17→19`〔実値 `20`〕, `meiji-warabeda: 17→30`〔実値 `32`〕、グラフ全体最小次数 **`16 → 18`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **9/9 files 169/169 PASS**）、`pnpm run build` PASS（ローカル `6,191 → 6,205` 配信 / `10,681 → 10,825` エッジ / 越境 `2,520 → 2,573` / `sitemap.xml` `17,372` URL / メン限混入 `0` 件 / Worker SSR `1,535.56 kB`・クライアントエントリ `450.98 kB`・gzip `128.71 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6191 -> 6205`）
- **次回候補**:
  - 次期疎結合帯（`degree = 18〜19` 帯: `hex-haywire`, `lulu-suzuhara`, `shin-yuya`, `melissa-kinrenka`, `chitose-kudou`, `taiga-kaminaga`, `rayon`, `ayane-shirasa`）の実在コラボ補完検討
  - 新着配信（`Age of Empires II: DE` 等）に対する `inferGameTag` / コラボ抽出精度の継続点検
  - ワークスペース上のローカル UI 改善（`apps/web/src/` 未コミット変更・非公式切り抜き機能 WIP）の整理・検証・PR 化検討および Loop C キュー定期観測

### Loop 107（2026-12-30）— 日次自律ループ: 切り抜き許諾フッター・`まる`誤検出ガード、D1切り抜き再抽出統一＆ゲームタグ8タイトル拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,703` 件・D1切り抜き `82` 件・公開配信 `6,205` 件 / `10,794` エッジ / 越境 `2,570` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/clips`（`200`: 全 `154` 件・メン限混入 `0` 件）・`/changelog`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）・`/api/nonexistent-check`（`404`）正常。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・最新 Loop B（`52769521391`, `8e2fb47`）・Loop C（`52761658301`）Green（直前の失敗 2 件 `52768524010` / `52767766888` は `8e2fb47` で修正済み）。一方、新設された非公式切り抜きおよび最新配信を監査した結果、① VCR STORY 切り抜き（`clip-3ByMN-5K964`, `clip-Utaqd9fxRP8`）で外部配信者 `日向まる` / `まるくん` が `ars-almal` の 2 文字ひらがなエイリアス `まる` に誤一致していた点、② 切り抜きチャンネルの定型フッター `勇気ちひろさん切り抜き許諾済み`（`clip-RarzEbOZt18`, `clip-RZda72mOSiU`）により `chihiro-yuki` が誤リンクされていた点、③ `scripts/sync-from-d1.ts` が配信（`streams`）と異なり D1 切り抜き（`clips`）同期時に `extractCollaborators` / `inferGameTag` を再評価していなかった点、④ `Age of Empires II: DE` ほか 8 ゲームタイトルが `gameTag` 未付与だった点を特定
- **抽出精度・同期パイプライン・テスト改善（`packages/graph-engine/src/extractor.ts`, `clips.ts`, `scripts/sync-from-d1.ts`, `sync-unofficial-clips.ts`, `data/clips/unofficial-clips.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`, `clips.test.ts`）**:
  - `extractor.ts` の `GENERIC_COLLAB_ALIAS_SKIP` に `まる` を追加（検索エイリアスは維持しつつ `rss-streams` 全件での真陽性喪失 0 件を確認）し、`stripCollabDescriptionBoilerplate` に `(?:[^\s、。・\n/／|｜:：【】]{1,24}(?:さん|ちゃん|くん|様)?\s*)?切り抜き許諾(?:申請)?済み` の安全除去を追加
  - `GAME_TAG_RULES` 末尾に `Age of Empires II`・`Moving Out`・`Project Winter`・`The Forest`・`The Escapists 2`・`Devour`・`Bird Roll 64`・`PlateUp!` の 8 ルールを追加
  - `clips.ts` に共通ヘルパー `extractClipMetadata` と `refreshAutoSyncedClipMetadata` を新設し、`sync-from-d1.ts` と `sync-unofficial-clips.ts` の双方で `auto_sync` / `poller` 切り抜きを再評価（メン限チェック含む）するよう統一。`data/clips/unofficial-clips.yaml` の既知 2 件（`clip-3ByMN-5K964`, `clip-RarzEbOZt18`）を更新
  - ゴールデンセット 1 ケース（計 `33` ケース）・`extractor.test.ts`（96 テスト）・`clips.test.ts`（11 テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **9/9 files 173/173 PASS**）、`pnpm run build` PASS（ローカル `6,205` 配信 / `10,825` エッジ / 越境 `2,573` / `52` 切り抜き / `sitemap.xml` `17,372` URL / Worker SSR `1,536.12 kB`・クライアントエントリ `450.98 kB`・gzip `128.71 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6205 -> 6205`）
- **次回候補**:
  - 次期疎結合帯（`degree = 18〜19` 帯: `hex-haywire`, `lulu-suzuhara`, `shin-yuya`, `melissa-kinrenka`, `chitose-kudou`, `taiga-kaminaga`, `rayon`, `ayane-shirasa`）の実在コラボ補完検討
  - 新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/changelog`・`/feed.xml` の定期観測

### Loop 108（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 18〜19`）全8名の実在コラボ・公式企画・関係性修飾拡充（最小次数 `18 → 20`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,708` 件・D1切り抜き `226` 件・公開配信 `6,205` 件 / `10,794` エッジ / 越境 `2,570` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: メン限混入 `0` 件・ゲームタグ `2,473 / 6,205` 件・ゼロ配信ライバー `0` 名）・`/api/clips`（`200`: 全 `244` 件・メン限混入 `0` 件）・`/api/metrics`（`200`: 集計 `49` 枠）・`/stats`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `52776502478` / `52774220234` / `52769521391`・Loop A `52634725536`・Loop C `52761658301`）Green（`52768524010` / `52767766888` の `/api/clips` カナリア失敗は `8e2fb47` で解消済み）。一方、グラフ全体の最小次数 `18〜19` 帯の疎結合ノード全 `8` 名（`hex-haywire` `18`, `lulu-suzuhara` `18`, `shin-yuya` `18`, `melissa-kinrenka` `18`, `chitose-kudou` `18`, `taiga-kaminaga` `19`, `rayon` `19`, `ayane-shirasa` `19`）に、YouTube 公式チャンネルおよび共演者チャンネルに公開されている実在コラボ配信・大型企画・公式番組が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・非メン限）および oEmbed（HTTP 200・公式チャンネル一致）を実測検証した公開コラボ配信・大型企画・公式番組 **18 本** を `data/streams/curated-streams.yaml` へ追加（`hex-haywire`: `haDoKt03OTg`, `GXPjCZG5TbI` / `lulu-suzuhara`: `1Z9XLaZrQU8`, `SNoGiQDpI7Y` / `shin-yuya`: `3u7X_SQTzj8`, `lXDgxXt7DGQ`, `dS80iRiGO24` / `melissa-kinrenka`: `fv-edjg8UGs`, `_m2QABH50EI` / `chitose-kudou`: `ZnPnlAoSHNI` / `taiga-kaminaga`: `cYZjMOwHTAg`, `WGTgFznniqg`, `RvZu4n9CML0` / `rayon`: `gx4NSkw3N6A`, `U91KvFSDOMM` / `ayane-shirasa`: `Suedf82jnEM`, `u3IJ1Ixpo_E`, `VAUQ2q6W4x0`）
  - `data/relations/qualifiers.yaml` に上記実共演（NIJISANJI EN Among Us・KR/EN Phasmophobia・ちーむまて/にじピュリナワン・KR×ID L4D2/Overcooked2・にじ鯖Minecraft・VSトリガー・歌詞図解クイズ・#にじさんじバトルロワイヤル・にじさんじ麻雀杯 Lリーグ イエロートパーズ・EXゲマズ×Y4T4 Among Us・しらす牛勝丼・#あらなみマイクラ コロシアム大会）の `sourceUrl` 付き関係性修飾 **24 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`hex-haywire: 18→22`〔実値 `23`〕, `lulu-suzuhara: 18→21`〔実値 `21`〕, `shin-yuya: 18→20`〔実値 `20`〕, `melissa-kinrenka: 18→22`〔実値 `23`〕, `chitose-kudou: 16→34`〔実値 `36`〕, `taiga-kaminaga: 21`, `rayon: 21`, `ayane-shirasa: 19→21`〔実値 `21`〕、全 240 ライバー最小次数 **`18 → 20`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 178/178 PASS**）、`pnpm run build` PASS（ローカル `6,205 → 6,223` 配信 / `10,794 → 10,942` エッジ / 越境 `2,570 → 2,576` / `45` インサイト / `sitemap.xml` `17,507` URL / `snapshot.json` `20M` / Worker SSR `1,548.90 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6205 -> 6223`）
- **次回候補**:
  - 次期疎結合帯（`degree = 20` 帯: `mayuzumi-kai`, `reo-sumeragi`, `madoka-minamo`, `rine-yaguruma`, `momo-azuchi`, `song-mia`, `shin-yuya`）の実在コラボ補完検討
  - 新着配信・非公式切り抜き・アーカイブ集計に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 109（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 20`）全7名の実在コラボ・公式大会・関係性修飾拡充（最小次数 `20 → 21`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,719` 件・D1切り抜き `335` 件・公開配信 `6,223` 件 / `10,911` エッジ / 越境 `2,573` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: メン限混入 `0` 件）、`/api/metrics`（`200`: 集計 `49` 枠）、`/feed.xml`（`200`）、`/sitemap.xml`（`200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新4 run（Loop B `52786106893`, `52776502478`, `52774220234`, `52769521391`）Green（`52768524010` の `/api/clips` カナリア失敗は `8e2fb47` で解消済み）。一方、グラフ全体の最小次数 `20` 帯の疎結合ノード全 `7` 名（`mayuzumi-kai` `20`, `reo-sumeragi` `20`, `madoka-minamo` `20`, `rine-yaguruma` `20`, `momo-azuchi` `20`, `shin-yuya` `20`, `song-mia` `20`）に、YouTube 公式チャンネルおよび共演者チャンネル公開済みの実在コラボ配信・公式大会枠が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・`isMembersOnlyStream === false`）および oEmbed（HTTP 200）を実測検証した公開コラボ配信・公式大会 **21 本** を `data/streams/curated-streams.yaml` へ追加（`mayuzumi-kai`: `RB3rwgtc-Pk`, `ivcPFLvdrA8`, `qkPlROsVvMI`, `blBOHjQse3w` / `reo-sumeragi`: `_oBzXLgoPBM`, `-LeJ6VWTA9s`, `ionllMZk4qk` / `madoka-minamo`: `UgIYGOicjEc`, `wtQnBPOtsXs` / `rine-yaguruma`: `-skAqA9OTCk`, `7P2_1XnSYP4`, `wKsX-JKHCEE` / `momo-azuchi`: `Dg2ZVqGgBWY`, `OWQZHMs4lx8`, `ZTs7tJITQxg` / `shin-yuya`: `4uFVywaJDw8`, `qXxD3WXOKDs` / `song-mia`: `zrUBmj7Ivh4`, `uQXl-69KPUY`, `WIXO5CaRU1U`, `DbZWn-9bXrM`）
  - `data/relations/qualifiers.yaml` に上記実共演（ゲリラ/送別Among Us・リーダー精神/How to Fish・第1回目隠しスト6選手権・秋のコラボ歌枠・凶寓オフコラボ・にじフェスチーム国際PlateUp!・昼活雑談・にじさんじ麻雀杯2025 C卓・MTGコーチング・すごろく大会・KR×ID Fall Guys/Biped/Phasmophobia・にじさんじ甲子園2021夏 VR関西圏立高校）の `sourceUrl` 付き関係性修飾 **23 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`mayuzumi-kai: 14→30`〔実値 `31`〕, `reo-sumeragi: 10→24`〔実値 `24`〕, `madoka-minamo: 23`〔実値 `23`〕, `rine-yaguruma: 40`〔実値 `45`〕, `momo-azuchi: 19→28`〔実値 `29`〕, `shin-yuya: 20→22`〔実値 `22`〕, `song-mia: 20→38`〔実値 `41`〕、全 240 ライバー最小次数 **`20 → 21`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 178/178 PASS**）、`pnpm run build` PASS（ローカル `6,223 → 6,244` 配信 / `10,942 → 11,094` エッジ / 越境 `2,576 → 2,664` / `45` インサイト / `sitemap.xml` `17,680` URL / `snapshot.json` `20M` / Worker SSR `1,548.90 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6223 -> 6244`）
- **次回候補**:
  - 次期疎結合帯（`degree = 21` 帯: `mysta-rias`, `lulu-suzuhara`, `taiga-kaminaga`, `rayon`, `ayane-shirasa`, `hina-asuka`）の実在コラボ補完検討
  - 新着配信・非公式切り抜き・アーカイブ集計に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 110（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 21`）全6名の実在コラボ・公式番組・大会本戦・関係性修飾拡充（最小次数 `21 → 22`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,721` 件・D1切り抜き `457` 件・公開配信 `6,244` 件 / `11,063` エッジ / 越境 `2,661` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `47` インサイト・`gameTag` `2,499 / 6,244` 件・メン限混入 `0` 件）、`/api/clips`（`200`: `489` 件・メン限混入 `0` 件）、`/api/metrics`（`200`: `49` 枠）、`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）・`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `52796354581` / `52786106893` / `52776502478` / `52774220234` / `52769521391`）すべて Green。一方、グラフ全体の最小次数 `21` 帯の疎結合ノード全 `6` 名（`mysta-rias`, `lulu-suzuhara`, `taiga-kaminaga`, `rayon`, `ayane-shirasa`, `hina-asuka`）に、YouTube 公式チャンネルおよび公式番組で公開されている実在コラボ・公式大会枠が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube watch ページ（HTTP 200・`playabilityStatus: OK`・非メン限）および oEmbed（HTTP 200・公式チャンネル一致）を実測検証した公開コラボ配信・公式番組・大会本戦 **12 本** を `data/streams/curated-streams.yaml` へ追加（`mysta-rias`: `GGUHpPZfYQ4` / `lulu-suzuhara`: `fRsGz6AyJZU`, `7vMpzsUnqQw` / `taiga-kaminaga`: `7LXUcW_pEdM`, `kW1XMA0Asxc` / `rayon`: `27O41emwaV8`, `OdbJ-3cQ4wg`, `finWjLaKbmw` / `ayane-shirasa`: `4NUZumErdqA`, `m6bEW1Rpp74` / `hina-asuka`: `_ZJ5-FdNPMo`, `4LHf3_6ivno`）
  - `data/relations/qualifiers.yaml` に上記実共演（EN Dead by Daylightコラボ・双龍会紅白ゲーム対決・クレアに教えて・リジジー特番・にじさんじ麻雀杯 Lリーグ2026 本戦・にじトイ #103・にじクイ #64 Y4T4回・にじイカ祭り2026 緑一色・しらさくが・アイドルソングコラボ歌枠・にじスプラ大会 花の女子会・にじさんじMIX UP!! #15）の `sourceUrl` 付き関係性修飾 **16 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`mysta-rias: 20→25`, `ayane-shirasa: 21→23`, `lulu-suzuhara: 21→30`, `hina-asuka: 20→26`, `taiga-kaminaga: 21→31`〔実値 `32`〕, `rayon: 21→30`、全 240 ライバー最小次数 **`21 → 22`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 178/178 PASS**）、`pnpm run build` PASS（ローカル `6,244 → 6,256` 配信 / `11,063 → 11,179` エッジ / 越境 `2,661 → 2,666` / `45` インサイト / `sitemap.xml` `17,777` URL / `snapshot.json` `20M` / Worker SSR `1,548.90 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6244 -> 6256`）
- **次回候補**:
  - 次期疎結合帯（`degree = 22〜23` 帯: `shin-yuya` `22`, `kaelix-debonair` `23`, `ryu-hari` `23`, `madoka-minamo` `23`, `ayane-shirasa` `23`, `melissa-kinrenka` `23`, `hyona-elatiora` `23`）の実在コラボ補完検討
  - 新着配信・非公式切り抜き・アーカイブ集計に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 111（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 22〜23`）7名の実在コラボ・大会・歌枠・凸待ち・関係性修飾拡充（最小次数 `22 → 23`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,728` 件・D1切り抜き `519` 件・公開配信 `6,256` 件 / `11,149` エッジ / 越境 `2,663` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `47` インサイト・`gameTag` `2,503 / 6,256` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `519` 件・メン限混入 `0` 件）、`/api/metrics`（`200`: `49` 枠）、`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）・`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `52807328194` / `52796354581` / `52786106893` / `52776502478` / `52774220234`）すべて Green。一方、グラフ全体の最小次数 `22〜23` 帯の疎結合ノード（`kaelix-debonair` `22`, `shin-yuya` `22`, `zeal-ginjoka` `23`, `ryu-hari` `23`, `madoka-minamo` `23`, `ayane-shirasa` `23`, `melissa-kinrenka` `23`, `hyona-elatiora` `23`）のうち 7 名に、YouTube 公式チャンネルおよび共演者チャンネル公開済みの実在コラボ配信・大会・歌枠・凸待ちが未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（HTTP 200）および `player` API（公開設定・非メン限・公式チャンネル一致）を実測検証した公開コラボ配信・大会・歌枠・誕生日凸待ち **10 本** を `data/streams/curated-streams.yaml` へ追加（`kaelix-debonair`: `V004X5Ub-sk`, `mKKkGBRUXaI` / `zeal-ginjoka`: `hMBaIftWWEo` / `ryu-hari`: `FVhcHCyD_dg`, `Ekrin3c_rk8` / `madoka-minamo`: `eOvcWXRNCXE` / `ayane-shirasa`: `B7FNiriBGKk`, `lxdCVeyuxY0` / `melissa-kinrenka`: `jgvIwMmh-AA` / `shin-yuya`: `nvc9kRcZCGs`）
  - `data/relations/qualifiers.yaml` に上記実共演（NIJISANJI EN 大型Among Us・Waterpark Simulator・R.E.P.O.・EN×KR Apex・国際Among Us・DAMコラボ歌枠・にじさんじ三麻大会2026 Gブロック・#あらなみマイクラ・星川サラ誕生日凸待ち2021・#2434キルリレー開会式）の `sourceUrl` 付き関係性修飾 **14 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`kaelix-debonair: 22→25`〔ローカル実値 `26`〕, `shin-yuya: 22→24`, `zeal-ginjoka: 22→25`〔ローカル実値 `26`〕, `ryu-hari: 3→28`〔実値 `29`〕, `madoka-minamo: 23→26`, `ayane-shirasa: 23→27`, `melissa-kinrenka: 22→32`〔実値 `33`〕, `hyona-elatiora: 22→23`、全 240 ライバー最小次数 **`22 → 23`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 178/178 PASS**）、`pnpm run build` PASS（ローカル `6,256 → 6,266` 配信 / `11,149 → 11,245` エッジ / 越境 `2,663 → 2,684` / `45` インサイト / `sitemap.xml` `17,853` URL / `snapshot.json` `20M` / 500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6256 -> 6266`）
- **次回候補**:
  - 次期疎結合帯（`degree = 23〜24` 帯: `hyona-elatiora` `23`, `hex-haywire` `24`, `reo-sumeragi` `24`, `shin-yuya` `24`）の実在コラボ補完検討
  - 新着配信・非公式切り抜き・アーカイブ集計に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 112（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 23〜24`）全4名の実在コラボ・TRPG・国際企画・関係性修飾拡充（最小次数 `23 → 25`）＆ Issue #14 クローズ整理
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,731` 件・D1切り抜き `529` 件・公開配信 `6,266` 件 / `11,216` エッジ / 越境 `2,681` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/clips`（`200`: `48` 件・メン限混入 `0` 件）、`/api/metrics`（`200`）・`/changelog`・`/stats`・`/livers`・`/feed.xml`・`/sitemap.xml`（すべて `200`）・メン限配信混入 `0` 件・ゼロ配信ライバー `0` 名を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）。未解決 Issue `1` 件（`#14`: `e5311a1` の自動ロールバック起票分 — 直後の `89a0198` / Loop B `52820068582` で復旧済みのため、履歴確認の上クローズ整理）、直近 Loop A / Loop C すべて Green。一方、グラフ全体の最小次数 `23〜24` 帯の疎結合ノード全 `4` 名（`hyona-elatiora` `23`, `hex-haywire` `24`, `reo-sumeragi` `24`, `shin-yuya` `24`）に、YouTube 公式チャンネルおよび共演者チャンネル公開済みの実在コラボ配信・企画が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（HTTP 200）および `watch` ページ（`playabilityStatus: OK`・非メン限・公式チャンネル一致）を実測検証した公開コラボ配信・TRPG・国際企画 **9 本** を `data/streams/curated-streams.yaml` へ追加（`hyona-elatiora`: `2YzTzdoKBwA`, `vv4w5fpDMaM` / `hex-haywire`: `SY7hYXpNV6I`, `Xhd-Uybv1t4` / `reo-sumeragi`: `3W78iQsI_OA`, `PGTqsmueHdk`, `ubwcGOV7Fo0` / `shin-yuya`: `pBfBGPjKxCg`, `I_OEczvi0XQ`）
  - `data/relations/qualifiers.yaml` に上記実共演（NIJI&D M.I.A. TRPG・`#WeAreNIJISANJI` 自己紹介リレー・PANICORE 5人コラボ・生川家コラボ最終回・Apex Legends トリオコラボ 3本・ID×KR Left 4 Dead 2・国際 Among Us）の `sourceUrl` 付き関係性修飾 **11 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`hyona-elatiora: 23→25`, `hex-haywire: 22→27`〔実値 `28`〕, `reo-sumeragi: 24→26`〔実値 `27`〕, `shin-yuya: 24→25`〔実値 `26`〕、全 240 ライバー最小次数 **`23 → 25`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 178/178 PASS**）、`pnpm run build` PASS（ローカル `6,266 → 6,275` 配信 / エッジ `11,262` / 越境 `2,696` / `45` インサイト / `sitemap.xml` `17,879` URL / Worker SSR `1,548.90 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6266 -> 6275`）
- **次回候補**:
  - 次期疎結合帯（`degree = 25` 帯: `mysta-rias`, `kyo-kaneko`, `kunai-nakasato`, `victoria-brightshield`, `mone-kozue`, `roa-yuzuki`, `naru-naruse`, `hyona-elatiora`）の実在コラボ補完検討
  - 新着配信・非公式切り抜き・アーカイブ集計に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 113（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 25`）全9名の実在コラボ・公式企画・音楽動画・関係性修飾拡充（最小次数 `25 → 26`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,739` 件・D1切り抜き `550` 件・公開配信 `6,275` 件 / `11,233` エッジ / 越境 `2,693` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `47` インサイト・`gameTag` `2,509 / 6,275` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `48` 件・メン限混入 `0` 件）、`/api/metrics`（`200`）、`/changelog`・`/stats`・`/livers`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop B `5282823...`, `5282006...` / Loop A `52634725536` / Loop C `52761658301`）Green。一方、グラフ全体の最小次数 `25` 帯の疎結合ノード（`kaelix-debonair`〔本番 `25` / ローカル `26`〕, `mysta-rias`, `kyo-kaneko`, `kunai-nakasato`, `victoria-brightshield`, `mone-kozue`, `roa-yuzuki`, `naru-naruse`, `hyona-elatiora`）に、YouTube 公式チャンネルおよび公式企画で公開されている実在コラボ・大会・音楽動画が未登録のまま残存していた（特に `kunai-nakasato`, `victoria-brightshield`, `naru-naruse` はスナップショット内主催配信 `own = 0` 件）
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限）を実測検証した公開コラボ配信・公式大会・音楽動画 **18 本** を `data/streams/curated-streams.yaml` へ追加（`kunai-nakasato`: `Ab6IAQkk_Os`, `OnboVCv3HNY`, `qU8_DbO7nqQ` / `victoria-brightshield`: `0inrFenSXl4`, `UQFykLXBuWo`, `_yzNik-iPFA` / `mysta-rias`: `tBEIlaS-05o`, `mMmfWyraLjE`, `fpX2CVwmvzE` / `kyo-kaneko`: `mZ9dyz4yMKA` / `kaelix-debonair`: `Jf_H4cKzvhQ` / `naru-naruse`: `tCF2aLfq21Y`, `LTfLs3YH8BY`, `g_BFqCEvwPc` / `mone-kozue`: `H8DXsIHmNwg` / `roa-yuzuki`: `Fp6tO6TTtKE`, `kSL7j16lENc` / `hyona-elatiora`: `CUI6_upHkAc`）。これにより `kunai-nakasato`（`0→3`）・`victoria-brightshield`（`0→2`）・`naru-naruse`（`0→1`）の主催配信ゼロも解消
  - `data/relations/qualifiers.yaml` に上記実共演（A Way Out 協力・TTT×Krisis Pummel Party・Lethal Company コラボ・NIJISANJI EN マリカ特別戦・Unravel Two・日英言語交換 Among Us・Fortnite コラボ・NIJISANJI EN『Our Way』・元SEEDs2期生第3弾組合唱・にじエペ祭2024・アソビ大全リバーシ指南・メイプルストーリー2・爆弾解除コラボ・にじさんじ甲子園2022 チョモランマ高校）の `sourceUrl` 付き関係性修飾 **22 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`hyona-elatiora: 25→40`〔実値 `46`〕, `roa-yuzuki: 20→26`〔実値 `27`〕, `kunai-nakasato: 25→28`〔実値 `29`〕, `victoria-brightshield: 25→27`〔実値 `28`〕, `mysta-rias: 25→29`〔実値 `30`〕, `kyo-kaneko: 25→45`〔実値 `52`〕, `kaelix-debonair: 25→30`〔実値 `32`〕, `mone-kozue: 24→26`〔実値 `26`〕, `naru-naruse: >=80`〔実値 `89`〕、D1 同期整合で `rayon: 30→28`、全 240 ライバー最小次数 **`25 → 26`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 178/178 PASS**、D1 同期後データセットでも全通過確認）、`pnpm run build` PASS（ローカル `6,275 → 6,293` 配信 / エッジ `11,262 → 11,895`〔本番比 `11,233 → 11,895`〕 / 越境 `2,696 → 3,029` / `42` インサイト / `sitemap.xml` `18,530` URL / `snapshot.json` `21M` / Worker SSR `1,548.90 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6275 -> 6293`）
- **次回候補**:
  - 次期疎結合帯（`degree = 26` 帯: `nana-tamanoi`, `mone-kozue`, `rai-galilei`, `madoka-minamo`, `hina-asuka`, `shin-yuya`）の実在コラボ補完検討
  - 非公式切り抜き抽出精度（例: `clip-J4vQVlnpPcc`「葛葉りりむ」など区切りなし連結表記の検出）および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 114（2026-12-31）— 日次自律ループ: 連結ひらがな愛称（`りりむ`/`ほんひま`）・区切り/助詞境界 `叶`・Unicode NFC 正規化のコラボ/切り抜き抽出改善
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,742` 件・D1切り抜き `551` 件・公開配信 `6,293` 件 / `11,868` エッジ / 越境 `3,026` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,518 / 6,293` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・最小次数 `26`）、`/api/clips`（`200`: `551` 件・メン限混入 `0` 件）、`/api/metrics`（`200`）、`/changelog`・`/stats`・`/livers`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）、オープン Issue `1` 件（`#15`: `b40455a` の自動ロールバック起票分 — 直後の `6ec2a41` / Loop B `52838898556` で復旧済み）、直近 Loop B（`52838898556`）・Loop A（`52634725536`）・Loop C（`52761658301`）すべて Green。一方、前回候補の切り抜き・配信抽出を監査した結果、① `clip-J4vQVlnpPcc`（`葛葉りりむ`）や `clip-nbD-X9Clujg`（`りりむが`）・`clip-Pvl-4U9tEiw`（`かるびとりりむの`）・`rss-fQqVByJHysM`（`ほんひまの`）など固有ひらがな愛称の連結・助詞隣接表記、② 1文字名 `叶`（`【叶/椎名唯華】`・`【叶と】`・`w/叶さん`・`#叶` 等）、③ NFD 分解された濁点・半濁点タイトル（`花籠つばさ` 等）が抽出対象外となっていた
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `isMembersOnlyStream` と `extractCollaborators` の入力テキスト（`title` / `description`）に Unicode NFC 正規化（`normalize("NFC")`）を適用
  - `matchesCandidateName` に `DISTINCTIVE_HIRAGANA_SUBSTRINGS`（`りりむ`, `ほんひま`, `ふわっち`, `あまみゃ`, `ぷてち`, `はかちぇ`, `しいしい`, `しずりん`, `げんづき`, `こんるる`, `くどちと`, `せとみや`, `あづもも`, `しがりこ`, `たまのい`, `まひまひ`）を追加し、一般語を含まない固有ひらがな愛称の連結・助詞隣接一致を有効化
  - `matchesCandidateName` に区切り文字・敬称（`さん`/`くん`/`先輩`/`ちゃん`）・助詞（`[とのがをはも]`）境界付きの `叶`（`kanae`）判定を追加し、動詞「叶う/叶える」誤爆を防止しつつ共同配信・歌みた・切り抜きの抽出漏れを解消
  - 本番 `6,293` 配信および `551` 切り抜き全件に対する変更後実モジュール照合で、**`21` 配信・`+21` リンクおよび `8` 切り抜き（`clip-J4vQVlnpPcc`, `clip-nbD-X9Clujg`, `clip-Pvl-4U9tEiw`, `clip-sHfpWVTDlYo`, `clip-poeu_fEXmjk`, `clip-T2446LV86NI`, `clip-qBW0StfwCcQ`, `clip-uYmuX15BsoM`）・`+8` リンクの真陽性補完（誤検出・意図しない削除 `0` 件）** を確認。`data/golden-set/collab-extraction.json` に 2 ケース（計 `35` ケース）、`extractor.test.ts` に単体回帰テスト 1 件（7 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 181/181 PASS**）、`pnpm run build` PASS（ローカル `6,293` 配信 / `11,895` エッジ / 越境 `3,029` / `42` インサイト / `sitemap.xml` `18,530` URL / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6293 -> 6293`）
- **次回候補**:
  - 次期疎結合帯（`degree = 26` 帯: `nana-tamanoi`, `mone-kozue`, `rai-galilei`, `madoka-minamo`, `hina-asuka`, `shin-yuya`）の実在コラボ補完検討
  - Open Issue `#15`（`b40455a` 自動ロールバック起票分、`6ec2a41` で復旧済み）のクローズ整理確認および新着配信・切り抜きへの `inferGameTag` / コラボ抽出精度点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 115（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 26`）全6名の実在コラボ・歌枠・公式企画・関係性修飾拡充（最小次数 `26 → 27`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,743` 件・D1切り抜き `554` 件・公開配信 `6,293` 件 / `11,868` エッジ / 越境 `3,026` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,518 / 6,293` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・最小次数 `26`）、`/api/clips`（`200`: `551` 件・メン限混入 `0` 件）、`/api/metrics`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）、オープン Issue `1` 件（`#15`: `b40455a` の自動ロールバック起票分 — 直後の `6ec2a41` および `9046cb1` で復旧済み）、直近 Loop B（`52847420003`）・Loop A（`52634725536`）・Loop C（`52761658301`）すべて Green。一方、グラフ全体の最小次数 `26` 帯の疎結合ノード全 `6` 名（`nana-tamanoi`, `mone-kozue`, `rai-galilei`, `madoka-minamo`, `hina-asuka`, `shin-yuya`）に、YouTube 公式チャンネル上で公開されている実在コラボ配信・歌枠・公式企画が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・非メン限・公式チャンネル一致、`gNjqLHGEGPU` は `oEmbed` + 公式記録照合）を実測検証した公開コラボ配信・3D歌枠・カバー・公式企画 **10 本** を `data/streams/curated-streams.yaml` へ追加（`nana-tamanoi`: `1PYfpWdCcdY`, `CBlltFAZlNA` / `mone-kozue`: `9OB97v3D3I8`, `WthhQUtuS4c` / `rai-galilei`: `nePEztui5M0` / `madoka-minamo`: `w5YR3jQo6xM`, `o5s79crPzwo`, `Oz1XS2BmfXk` / `hina-asuka`: `3N7hy8oCYtA` / `shin-yuya`: `gNjqLHGEGPU`）
  - `data/relations/qualifiers.yaml` に上記実共演（`#幻想四重奏` 3Dコラボ歌枠・ぽとなる『ジャックポットサッドガール』・遊戯王 禊決闘・`#ミリしらガンダムクイズ`・NIJISANJI×VirtuaReal VALORANT 国際コラボ・`#まどちゃバースデー2026`・DAM協力コラボ歌枠・第二回にじメンズプロデュース企画・DJMAX KR×IDコラボ）の `sourceUrl` 付き関係性修飾 **20 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`nana-tamanoi >= 29`〔ローカル `32`〕, `mone-kozue >= 28`〔`28`〕, `rai-galilei >= 30`〔`31`〕, `madoka-minamo >= 30`〔`30`〕, `hina-asuka >= 34`〔`35`〕, `shin-yuya >= 27`〔`27`〕、全 240 ライバー最小次数 **`26 → 27`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 181/181 PASS**）、`pnpm run build` PASS（ローカル `6,293 → 6,303` 配信 / ローカルエッジ `11,895 → 11,961`〔本番比 `11,868 → 11,961`〕 / 越境 `3,029 → 3,039` / `42` インサイト / `sitemap.xml` `18,606` URL / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6293 -> 6303`）
- **次回候補**:
  - 次期疎結合帯（`degree = 27` 帯: `nina-kosaka`, `reo-sumeragi`, `roa-yuzuki`, `shin-yuya`）の実在コラボ補完検討
  - Open Issue `#15`（`b40455a` 自動ロールバック起票分、`6ec2a41` / `9046cb1` で復旧済み）のクローズ整理確認、および `うみゃみー` 定型フッター（`🏖️🫶うみゃみーとは🪟🫶`）等のコラボ抽出精度点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 116（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 27`）全4名の実在コラボ・公式番組・卒業企画・関係性修飾拡充（最小次数 `27 → 28`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,744` 件・D1切り抜き `554` 件・公開配信 `6,303` 件 / `12,174` エッジ / 越境 `3,071` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: メン限混入 `0` 件・ゼロ配信ライバー `0` 名・`うみゃみーとは` 定型フッター付与4件はいずれも実コラボで誤検出 `0` 件）、`/api/clips`（`200`: `569` 件・メン限混入 `0` 件）、`/api/metrics`（`200`: `49` 枠）、`/feed.xml`（`200`）、`/sitemap.xml`（`200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）、オープン Issue `1` 件（`#15`: `b40455a` の自動ロールバック起票分 — 直後の `6ec2a41` および後続 Loop B `528572...` 等・Loop A `528613...`・Loop C `528602...` すべて Green で復旧済み）。一方、グラフ全体の最小次数 `27` 帯の疎結合ノード全 `4` 名（`nina-kosaka`, `reo-sumeragi`, `roa-yuzuki`, `shin-yuya`）に、YouTube 公式チャンネルおよび公式番組で公開されている実在コラボ・企画・卒業動画が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・`isMembersOnlyStream === false`・公式チャンネル一致）を実測検証した公開コラボ配信・公式番組・卒業企画 **11 本** を `data/streams/curated-streams.yaml` へ追加（`nina-kosaka`: `fqE6AxUbgtk`, `9nts0wTcgYs`, `2qV7fQsG7Ds`, `_PNf7lOX1tY`, `ziEq_lqDNKA` / `reo-sumeragi`: `3et9EMGTFD0` / `roa-yuzuki`: `koIOHhhUdDI`, `_BHFaqpYyrk`, `qeVmxz3gMG4`, `-Qui-HChOX0` / `shin-yuya`: `txeY8CrpWQM`）
  - `data/relations/qualifiers.yaml` に上記実共演（ホラー朗読コラボ・フランス語雑談コラボ・雀魂 EN×ID コラボ・`#FOXGUIN2021` 国際 Among Us・`#くろなん` 新人10人企画・秘密結社Xero・水中マリカ・世界のアソビ大全51・卒業企画「最後の思い出保管箱」）の `sourceUrl` 付き関係性修飾 **17 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`nina-kosaka >= 32`〔ローカル `34`〕, `reo-sumeragi >= 31`〔`32`〕, `roa-yuzuki >= 30`〔`31`〕, `shin-yuya >= 28`〔`28`〕, `hex-haywire >= 28`〔`29`〕、全 240 ライバー最小次数 **`27 → 28`**）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 181/181 PASS**）、`pnpm run build` PASS（ローカル `6,303 → 6,314` 配信 / ローカルエッジ `11,961 → 12,012` / 越境 `3,039 → 3,059` / `42` インサイト / `sitemap.xml` `18,668` URL / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6303 -> 6314`）
- **次回候補**:
  - 次期疎結合帯（`degree = 28` 帯: `victoria-brightshield`, `mone-kozue`, `shin-yuya`, `riksa-dhirendra` ※`riksa-dhirendra` 本人主催配信 `own = 0` の補完含む）の実在コラボ拡充
  - Open Issue `#15`（`b40455a` 自動ロールバック起票分、`6ec2a41` 以降復旧済み）のクローズ整理確認、および `curated-streams.yaml` の既知重複エントリ（`cur-3N7hy8oCYtA` / `cur-gNjqLHGEGPU`）整理検討
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 117（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 28`）5名の実在コラボ・本人配信・関係性修飾拡充＆`curated-streams.yaml` 重複10件整理
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,746` 件・D1切り抜き `554` 件・公開配信 `6,314` 件 / `11,985` エッジ / 越境 `3,056` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `554` 件・メン限混入 `0` 件）、`/api/metrics`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）、オープン Issue `1` 件（`#15`: `b40455a` 自動ロールバック起票分 — 直後の `6ec2a41` および後続 Loop B `52866191648` 等・Loop A `52861375085`・Loop C `52860209056` すべて Green で復旧済み）。一方、本番/ローカル双方の疎結合帯（`degree = 28` 帯: `victoria-brightshield`, `mone-kozue`, `riksa-dhirendra`〔スナップショット本人主催 `own = 0`〕, `kotone-mikogami`〔本番 `28`〕, `rayon`〔本番 `28`〕）に公式公開済みの実在コラボ・公式番組・本人枠が未登録で残存しており、あわせて `data/streams/curated-streams.yaml` 内に同一エントリの重複10件（`cur-1PYfpWdCcdY`〜`cur-gNjqLHGEGPU`）を検知した
- **データ・テスト改善（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/loader.test.ts`, `packages/graph-engine/test/graph.test.ts`）**:
  - `data/streams/curated-streams.yaml` から同一重複10件を除去し、`loader.test.ts` に `curated-streams.yaml` の ID・`youtubeVideoId` 重複ゼロを検証する回帰テストを追加
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・非メン限・公式チャンネル一致）を実測検証した公開コラボ配信・公式番組・本人枠 **9 本** を `data/streams/curated-streams.yaml` へ追加（`victoria-brightshield`: `LMED1KCY_zY`, `FuF97eh3v7s` / `mone-kozue`: `O0MHwdzmIsA`, `wnoQ2kh0cwY` / `riksa-dhirendra`: `rrbgc6FbnYg`, `m93S-tkkMGQ`, `DMc3ZiSijBY` / `kotone-mikogami`: `WQR67_KrMKU`, `W3aWAPqdPdA` / `rayon`: `W3aWAPqdPdA`）。これにより `riksa-dhirendra` の本人主催配信ゼロ（`own: 0→2`）を解消
  - `data/relations/qualifiers.yaml` に上記実共演（EN公式舞台『Terrasanji』・Golf With Friends・LOCK ON FLEEK マリカ対決・もこどろ Phasmophobia・`#くろなん` 外国語指示検証・100% Orange Juice・MIMESIS 4人コラボ・`#ガチY4T4バトル`）の `sourceUrl` 付き関係性修飾 **16 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`victoria-brightshield: 27→30`〔実値 `31`〕, `mone-kozue: 28→30`〔`31`〕, `riksa-dhirendra >= 31`〔`32`, `own >= 2`〕, `kotone-mikogami >= 31`〔`32`〕, `rayon: 28→30`〔`32`〕、なお `shin-yuya` は240名範囲内の実在コラボ28名すべて収録済みのため下限 `28` を維持）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 182/182 PASS**）、`pnpm run build` PASS（ローカル `6,314 → 6,323` 配信 / ローカルエッジ `12,012 → 12,040` / 越境 `3,059 → 3,063` / `42` インサイト / `sitemap.xml` `18,705` URL / メン限混入 `0` 件 / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6314 -> 6323`）
- **次回候補**:
  - 次期疎結合帯（`degree = 29〜30` 帯: `hex-haywire`, `mysta-rias`, `kunai-nakasato`, `madoka-minamo`, `ayane-shirasa`）の実在コラボ拡充検討
  - オープン Issue `#15`（`b40455a` 自動ロールバック起票分、`6ec2a41` 以降復旧済み）のクローズ整理確認、および新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 118（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 29〜30`）全5名の実在コラボ・公式番組・大会・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / D1配信 `8,752` 件・D1切り抜き `561` 件・公開配信 `6,323` 件 / `12,014` エッジ / 越境 `3,060` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` `2,529 / 6,323` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `557` 件・メン限混入 `0` 件）、`/api/metrics`（`200`）・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）、オープン Issue `1` 件（`#15`: `b40455a` の自動ロールバック起票分 — 直後の `6ec2a41` 以降、最新 Loop B `52874932282`・Loop A `52861375085`・Loop C `52860209056` すべて Green で復旧済み）。一方、グラフ全体の疎結合帯 `degree = 29〜30` 全 `5` 名（`hex-haywire` `29`, `mysta-rias` `30`, `kunai-nakasato` `30`, `madoka-minamo` `30`, `ayane-shirasa` `30`）に、YouTube 公式チャンネルおよび共演者・公式番組で公開されている実在コラボ・大会・バラエティ番組が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・非メン限・公式チャンネル一致）を実測検証した公開コラボ配信・公式番組・大会枠 **10 本** を `data/streams/curated-streams.yaml` へ追加（`hex-haywire`: `ovftJV9Q3fU`, `JeAFE2IeFxk`, `zJ7q1eu-CQA` / `mysta-rias`: `OcsTsfwj4CY` / `kunai-nakasato`: `EZeRtwQze9M`, `4HRirNiSSRQ`, `rMZiIzR-2AI`, `9-IPmiRawKU` / `madoka-minamo`・`ayane-shirasa`: `BeuDqZ-sj2E`, `VMk6WvMS3Uo`）
  - `data/relations/qualifiers.yaml` に上記実共演（EN男子マリカコラボ・NIJI EN 5v5 VALORANT・Fulgur誕生日Crab Game・EN×JP 40人 Crab Game・日本語爆弾解除コラボ・`#NIJISuika2023`・`にじクイ #65`・`LOCK ON FLEEK`）の `sourceUrl` 付き関係性修飾 **15 件**（`605 → 620` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`hex-haywire: 28→37`〔実値 `38`, `own: 3→4`〕, `mysta-rias: 29→38`〔実値 `39`, `own: 8→9`〕, `kunai-nakasato: 28→35`〔実値 `36`, `own: 3→4`〕, `madoka-minamo: 30→42`〔実値 `44`〕, `ayane-shirasa: 27→45`〔実値 `47`〕）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 182/182 PASS**）、`pnpm run build` PASS（ローカル `6,323 → 6,333` 配信 / ローカルエッジ `12,040 → 12,192`〔本番比 `12,014 → 12,192`〕 / 越境 `3,060 → 3,159` / `42` インサイト / `sitemap.xml` `18,867` URL / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6323 -> 6333`）
- **次回候補**:
  - 次期疎結合帯（`degree = 31` 帯: `victoria-brightshield`, `mone-kozue`, `lulu-suzuhara`, `rai-galilei`, `ryuichiro-yamada`, `roa-yuzuki`, `axia-krone` ※`axia-krone` 本人主催枠の公開アーカイブ有無確認含む）の実在コラボ拡充検討
  - オープン Issue `#15`（`b40455a` 自動ロールバック起票分、`6ec2a41` 以降復旧済み）のクローズ整理確認、および新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 119（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 31`）実在コラボ・公式番組・関係性修飾拡充＆Issue `#15` クローズ整理
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `8,754` 件・D1切り抜き `574` 件・公開配信 `6,333` 件 / `12,166` エッジ / 越境 `3,156` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `gameTag` `2,539 / 6,333` 件・`43` インサイト・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: 返却 `48` 件 / D1合計 `573` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）、直近 GitHub Actions 最新5 run（Loop B `528824...`・`528749...`・`528661...` / Loop A `528613...` / Loop C `528602...`）すべて Green。オープン Issue `1` 件（`#15`: `b40455a` の自動ロールバック起票分 — 直後の `6ec2a41` / Loop B `52838898556` 以降6連続 Green で復旧済みのため履歴確認の上クローズ整理）。また疎結合帯 `degree = 31` の `axia-krone` 本人チャンネル RSS エントリ `5DVKzbpfF5E` は `LIVE_STREAM_OFFLINE` で再生不可（卒業に伴う本人枠非公開化）を確認する一方、共演者・公式チャンネル公開済みの実在コラボ・公式企画が `mone-kozue`, `lulu-suzuhara`, `rai-galilei`, `ryuichiro-yamada`, `roa-yuzuki`, `axia-krone` の6名で未登録のまま残存していた（なお `victoria-brightshield` は 240名範囲内の実在コラボ `31/31` 全件収録済みを確認）
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式チャンネル一致）を実測検証した公開コラボ配信・公式番組・3D企画 **16 本** を `data/streams/curated-streams.yaml` へ追加（`mone-kozue`: `Ug1JNzB69r0`, `2Xh9zUIkSSw`, `F7Tsxcb153c` / `lulu-suzuhara`: `Smiwz4XIR4M`, `SVARews5jyg`, `_fahqRm28Cc`, `4gnjlctxSKA` / `rai-galilei`: `AR6PuCmNR7c`, `Uof1bxbyGZE`, `VRxqlxCLHqY` / `ryuichiro-yamada`: `Ox7R43LMSXY` / `roa-yuzuki`: `6UEgMwSMejs` / `axia-krone`: `MGJrEROSVCQ`, `Symo4DkIp48`, `GFedJXD9LSc`, `zWlOf8TOiYw`）
  - `data/relations/qualifiers.yaml` に上記実共演（3Dショート楽曲カラオケ・3D飲み会・Zepp Namba前日食事コラボ・にじさんじおもちゃコンペ・でびでび裁判・`#にじNELLマットレス`・にじスプラ祭りチーム14・Speaking English Practice・`#にじイカ祭り2026` 練習プラベ・MF文庫J スコップ無双CM・マリオパーティ・Tower of Fantasy・帝華高校野球部 Phasmophobia）の `sourceUrl` 付き関係性修飾 **21 件**（`619 → 640` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`mone-kozue: 30→34`〔実値 `35`〕, `lulu-suzuhara: 30→40`〔`42`〕, `rai-galilei: 30→40`〔`41`〕, `ryuichiro-yamada >= 33`〔`34`〕, `roa-yuzuki: 30→37`〔`38`〕, `axia-krone: 20→33`〔`34`〕）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 182/182 PASS**）、`pnpm run build` PASS（ローカル `6,333 → 6,349` 配信 / ローカルエッジ `12,192 → 12,257`〔本番比 `12,166 → 12,257`〕 / 越境 `3,159 → 3,181`〔本番比 `3,156 → 3,181`〕 / `42` インサイト / `sitemap.xml` `18,948` URL / メン限混入 `0` 件 / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6333 -> 6349`）
- **次回候補**:
  - 次期疎結合帯（`degree = 32` 帯: `zeal-ginjoka`, `kaelix-debonair`, `nana-tamanoi`, `reo-sumeragi`, `taiga-kaminaga`, `kotone-mikogami`, `rayon`, `riksa-dhirendra`）の実在コラボ拡充検討
  - 非公式切り抜き抽出精度（例: `clip-lhFvogHgK18` の `えびお` / `不破＆` 検出など）および新着配信に対する `inferGameTag` / コラボ抽出精度の点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 120（2026-12-31）— 日次自律ループ: 非公式切り抜き・配信コラボ抽出エイリアス拡充（`不破`/`えびお`/`渡会`/`ひまわり`/`レイン`/`リオン`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `8,754` 件・D1切り抜き `574` 件・公開配信 `6,349` 件 / `12,231` エッジ / 越境 `3,178` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: メン限混入 `0` 件・`gameTag` `2,547 / 6,349` 件）・`/api/clips`（`200`: `574` 件・メン限混入 `0` 件）・`/api/metrics`（`200`: `49` 枠）・`/changelog`・`/stats`・`/livers`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop B `52890320680` 等 4 件 / Loop A `52861375085` / Loop C `52860209056`）すべて Green。一方、本番切り抜き全 `574` 件および公開配信 `6,349` 件に対する抽出精度点検で、`clip-lhFvogHgK18`（「不破＆葛葉視点」「えびお」）・`clip-i9Ch1MnW9T0`（「不破」）・`clip-poeu_fEXmjk`（「レイン」「ひまわり」「渡会」「不破」「リオン」）・`rss-7XHpNg3mVaA`（「大ジャンプ中の渡会をスナイパーで射抜くセラフ」）における通称・苗字エイリアス未登録による抽出漏れを特定
- **マスタ・テスト改善（`data/livers/jp.yaml`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/clips.test.ts`）**:
  - `data/livers/jp.yaml` に既存の他ライバーと重複しない 6 エイリアスを追加（`minato-fuwa`: `不破`, `ex-albio`: `えびお`, `hibari-watarai`: `渡会`, `himawari-honma`: `ひまわり`, `lain-paterson`: `レイン`, `rion-takamiya`: `リオン`）
  - 本番 `6,349` 配信および `574` 切り抜き全件に対する変更後 `extractCollaborators` 照合で、**`8` 件の真陽性補完（`clip-lhFvogHgK18` +2, `clip-i9Ch1MnW9T0` +1, `clip-poeu_fEXmjk` +5, `rss-7XHpNg3mVaA` +1 含む）かつ誤検出 `0` 件** を確認し、`data/streams/rss-streams.yaml` の `rss-7XHpNg3mVaA` を同期更新
  - `data/golden-set/collab-extraction.json` に 2 ケース（計 `37` ケース：`clip-lhFvogHgK18` 型抽出＋「ひまわりの約束」「オリオン」「ヘビーレイン」「えびおどり」境界ガード）を追加し、`packages/graph-engine/test/clips.test.ts` に `refreshAutoSyncedClipMetadata` 回帰テスト 1 件（計 `12` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 185/185 PASS**）、`pnpm run build` PASS（ローカル `6,349` 配信 / ローカルエッジ `12,257` / 越境 `3,181` / `42` インサイト / `sitemap.xml` `18,948` URL / メン限混入 `0` 件 / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6349 -> 6349`）
- **次回候補**:
  - 次期疎結合帯（`degree = 30〜32` 帯: `nana-tamanoi`, `rayon`, `zeal-ginjoka`, `kaelix-debonair`, `reo-sumeragi`, `taiga-kaminaga`, `kotone-mikogami`, `riksa-dhirendra`）の実在コラボ拡充検討
  - 新着配信（`rss-rEj-S7XIBq0`「インボギア」等）・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 121（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 30〜32`）6名の実在コラボ・公式番組・大会枠・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `8,896` 件・D1切り抜き `574` 件・公開配信 `6,349` 件 / `12,231` エッジ / 越境 `3,178` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分、D1 `submissions` `research_status`: `verified_tier1` 2 件・`pending` 0 件）、`/api/snapshot`（`200`: `44` インサイト・`gameTag` `2,547 / 6,349` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `574` 件・メン限混入 `0` 件）、`/api/metrics`（`200`: `49` 枠）・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（Loop B `52896991926`・`52890320680`・`52882499949`・`52874932282`・`52866191648`、Loop A `52861375085`、Loop C `52860209056`）すべて Green。一方、本番疎結合帯 `degree = 30〜32` のうち 6 名（`nana-tamanoi` `30`, `rayon` `30`, `reo-sumeragi` `32`, `taiga-kaminaga` `32`, `kotone-mikogami` `32`, `riksa-dhirendra` `32`）に、YouTube 公式チャンネルおよび公式番組（`LOCK ON FLEEK`・`にじトイ`・`#くろなん`）・大会/コラボ枠で公開されている実在コラボ配信・番組が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致）を実測検証した公開コラボ配信・公式番組・大会枠 **15 本** を `data/streams/curated-streams.yaml` へ追加（`nana-tamanoi`: `QJWEaq-2wGA`, `fGPTL_K49F8`, `lDWjEEKbys4`, `yxv-87c67Dw` / `rayon`: `qRGrYQauSAk`, `-be1ji4AyDQ`, `0LdsfAYzIgk` / `reo-sumeragi`・`kotone-mikogami`: `6QClI5MXtd4`, `ZxKnbVJr2NI`, `4QjQPrKQcCw` / `kotone-mikogami`: `qP5JxNAA0Jg`, `5WY3zw_H2dE`, `NIS4aMSmsS4` / `taiga-kaminaga`: `KZeGdGBjO9U` / `riksa-dhirendra`: `kWtBXTCPESA`）
  - `data/relations/qualifiers.yaml` に上記実共演（`#特級キーパーズ` Core Keeper・にじトイ `#57` / `#86`・`LOCK ON FLEEK` 歌う怪盗団 / Y4T4参戦 / 100回凸待ちSP / すぷれあ初参戦・`#ぶいすぽGG` Apex・にじスプラDREAM MATCH・スプラ3コラボフェス・`#くろなん`・にじさんじ麻雀杯 Group Q）の `sourceUrl` 付き関係性修飾 **19 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを D1 同期前後双方で成立する値へ更新（`nana-tamanoi: 29→39`〔ローカル `41` / D1同期 `39`〕, `rayon: 30→33`〔`35` / `33`〕, `reo-sumeragi: 31→44`〔`45`〕, `taiga-kaminaga: 31→34`〔`34`〕, `kotone-mikogami: 31→50`〔`52`〕, `riksa-dhirendra: 31→34`〔`34`, `own: 2→3`〕, `ryuichiro-yamada: 33→36`〔`37`〕）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 185/185 PASS**）、`pnpm run build` PASS（ローカル `6,349 → 6,364` 配信 / ローカルエッジ `12,257 → 12,387`〔本番比 `12,231 → 12,387`〕 / 越境 `3,181 → 3,183` / `41` インサイト / `sitemap.xml` `19,093` URL / メン限混入 `0` 件 / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6349 -> 6364`）
- **次回候補**:
  - 新着配信（`rss-rEj-S7XIBq0`「インボギア」→ `インボキア` 等の表記揺れ）・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の点検
  - 次期疎結合帯（`degree = 34〜36` 帯: `axia-krone`, `melissa-kinrenka`, `ryu-hari`, `hina-asuka`, `klara-charmwood`, `kunai-nakasato`, `chitose-kudou`）の実在コラボ拡充検討
  - D1 の Loop C キューおよび `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 122（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 32〜35`）8名の実在コラボ・公式番組・大会・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `8,896` 件・D1切り抜き `574` 件・公開配信 `6,364` 件 / `12,361` エッジ / 越境 `3,180` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分、D1 `submissions`: `verified_tier1` 2 件・`pending` 0 件）、`/api/snapshot`（`200`: `43` インサイト・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `574` 件・メン限混入 `0` 件）、`/api/metrics`（`200`）・`/feed.xml`（`200`）・`/sitemap.xml`（`200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop B `52904974307` / `52896991926` / `52890320680` / `52882499949`・Loop C `52904950779`）すべて Green。一方、本番/ローカルの疎結合帯 `degree = 32〜35` の 8 名（`zeal-ginjoka` `32`, `kaelix-debonair` `32`, `taiga-kaminaga` `34`, `axia-krone` `34`, `melissa-kinrenka` `34`, `riksa-dhirendra` `34`, `ryu-hari` `35`, `hina-asuka` `35`）に、YouTube 公式チャンネル・本人/共演者チャンネル公開済みの実在コラボ・公式番組・大会卓・個人歌動画が未登録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致）を実測検証した公開コラボ配信・公式番組・大会卓・個人歌動画 **18 本** を `data/streams/curated-streams.yaml` へ追加（`zeal-ginjoka`・`kaelix-debonair`: `Zl8GiFd5Vt0`, `ryABXkWtBDE`, `KO_9pTqZh44`, `BSGiZud1kIo`, `48BSMRMakJU`, `hMhxyVnGXcQ` / `taiga-kaminaga`: `T-Z_GDK4WD0`, `daOH_---DAE`, `0i6-LELnZYM` / `axia-krone`: `QJImofpV7AU`, `HqR1YPL6tTc` / `melissa-kinrenka`: `ZtlpYTuY2rg`, `tAg-kHh3Xvc`, `GDIg1O4ztQQ` / `ryu-hari`: `Z5klYkIcZ0I` / `hina-asuka`: `KMpszFB027E`, `7hMJAdEposw` / `riksa-dhirendra`: `-ov9cBh5e9g`）
  - `data/relations/qualifiers.yaml` に上記実共演（BTB vs. すぷれあ MECCHA CHAMELEON・にじバラ仮 `#124`・V最協決定戦S4 `#PPPWIN`・にじさんじ麻雀杯2021/2022/2026各卓・深夜Apex・町田ちま20万人記念凸待ち）の `sourceUrl` 付き関係性修飾 **24 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数下限回帰アサーションを更新（`zeal-ginjoka: 25→35`〔実値 `36`〕, `kaelix-debonair: 30→35`〔`36`〕, `taiga-kaminaga: 34→38`〔`39`〕, `axia-krone: 33→36`〔`36`〕, `melissa-kinrenka: 32→37`〔`38`〕, `ryu-hari: 28→37`〔`38`〕, `hina-asuka: 34→42`〔`44`〕, `riksa-dhirendra` 本人主催配信 `>= 4`）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 185/185 PASS**）、`pnpm run build` PASS（ローカル `6,364 → 6,382` 配信 / ローカルエッジ `12,387 → 12,443`〔本番比 `12,361 → 12,443`〕 / 越境 `3,183 → 3,201`〔本番比 `3,180 → 3,201`〕 / `41` インサイト / `sitemap.xml` `19,167` URL / `snapshot.json` `21M` / Worker SSR `1,548.96 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6364 -> 6382`）
- **次回候補**:
  - 新着配信（`rss-rEj-S7XIBq0`「インボギア」→ `インボキア` 表記揺れ等）および非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の点検
  - 次期疎結合帯（`degree = 35〜36` 帯: `rayon`, `klara-charmwood`, `kunai-nakasato`, `axia-krone`, `chitose-kudou`, `zeal-ginjoka`, `kaelix-debonair`）の実在コラボ拡充検討
  - D1 の Loop C キューおよび `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 123（2026-12-31）— 日次自律ループ: 切り抜き外部勢誤検出ガード（如月れん→`ren-zotto`）＆ `inferGameTag` 精度改善（インボギア/`MADTOWNβ`/`誘拐事件`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `8,896` 件・D1切り抜き `574` 件・公開配信 `6,382` 件 / `12,418` エッジ / 越境 `3,198` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: メン限混入 `0` 件・ゼロ配信ライバー `0` 名）・`/api/clips`（`200`: 全 `574` 件・メン限混入 `0` 件）・`/api/metrics`（`200`）・`/changelog`・`/stats`・`/livers`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B 4 件・Loop C 1 件）すべて Green。一方、前回候補の新着配信・全切り抜き抽出点検で、① `rss-rEj-S7XIBq0`（「たすかみインボギア」）のゲームタグ未付与、② `【MADTOWNβ】` 切り抜き 4 件（`clip-4We6omp3yx8`, `clip-AP3F0bYYQPk`, `clip-BRIZxWSWXeY`, `clip-l2t2b98zoxM`）の `GTA V` 未分類および `clip-l2t2b98zoxM` 概要欄 `如月れん -Ren kisaragi-` による `ren-zotto` 誤検出、③ `clip-15jcXzUnm0E`（`【誘拐事件】`）の未分類を特定
- **抽出・ゲームタグ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `stripCollabPromoBoilerplate` に外部 VTuber `如月れん` / `Ren Kisaragi` / `Kisaragi Ren` の除外ルールを追加し、`ren-zotto` への誤検出を解消（`Ren Zotto` 本人検出は維持）
  - `GAME_TAG_RULES` を改善：① `インボ[キギ]ア|\binvokyr\b` → `"インボキア"`、② `GTA V` ルールに `(?<![a-z0-9])#?madtown(?:\s*[αβ])?(?![a-z0-9])` を追加、③ `(?:【|［|\[)\s*誘拐事件\s*(?:】|］|\])|the\s*kidnapping\s*incident` → `"誘拐事件"` を追加（雑談の一般語「誘拐事件」には誤爆しない括弧・英題境界付き）
  - 本番 `6,382` 配信・`574` 切り抜き全件に対する差分検証で、配信ゲームタグ `+1` 件（`rss-rEj-S7XIBq0` → `インボキア`）・切り抜きゲームタグ `+5` 件（`MADTOWNβ` 4 件 → `GTA V`、`clip-15jcXzUnm0E` → `誘拐事件`）・誤検出除去 `1` 件（`clip-l2t2b98zoxM` の `ren-zotto` 除去）・意図しない変更 `0` 件を確認
  - ゴールデンセット 1 ケース（計 `38` ケース）・`extractor.test.ts`（`103` テスト）・`clips.test.ts`（`13` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 188/188 PASS**）、`pnpm run build` PASS（ローカル `6,382` 配信 / `12,443` エッジ / 越境 `3,201` / `41` インサイト / `sitemap.xml` `19,167` URL / Worker SSR `1,549.13 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6382 -> 6382`）
- **次回候補**:
  - 次期疎結合帯（`degree = 35〜36` 帯: `rayon`, `klara-charmwood`, `kunai-nakasato`, `axia-krone`, `chitose-kudou`, `zeal-ginjoka`, `kaelix-debonair`）の実在コラボ拡充検討
  - Loop B 反映後の `rss-rEj-S7XIBq0`・`MADTOWNβ`・`誘拐事件`・`clip-l2t2b98zoxM` 本番状態確認、および新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 124（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 33〜36`）8名の実在コラボ・公式企画・カバー動画・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `8,896` 件・D1切り抜き `574` 件・公開配信 `6,382` 件 / `12,418` エッジ / 越境 `3,198` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分、D1 `submissions`: `verified_tier1` 2 件・`pending` 0 件）、`/api/snapshot`（`200`: `43` インサイト・メン限混入 `0` 件・Loop 123 対象 `rss-rEj-S7XIBq0` の `gameTag: "インボキア"` 反映確認）、`/api/clips`（`200`: 全 `574` 件・メン限混入 `0` 件・Loop 123 対象 `clip-l2t2b98zoxM` の `ren-zotto` 誤検出除去＆`GTA V` 付与、`MADTOWNβ` 4 件の `GTA V` 付与、`clip-15jcXzUnm0E` の `誘拐事件` 付与を本番確認）、`/api/metrics`（`200`）・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 10 run（Loop B / Loop C / Loop A）すべて Green。一方、疎結合帯 `degree = 33〜36` の 8 名（`rayon` `33`, `riksa-dhirendra` `34`, `klara-charmwood` `36`, `zeal-ginjoka` `36`, `kaelix-debonair` `36`, `kunai-nakasato` `36`, `axia-krone` `36`, `chitose-kudou` `36`）に、YouTube 公式チャンネルおよび本人/共演者チャンネルで公開されている実在コラボ配信・大型大会・カバー動画が未収録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致）を実測検証した公開コラボ配信・公式企画・カバー動画 **19 本** を `data/streams/curated-streams.yaml` へ追加（`rayon`: `Um08XCSDljI`, `g_yoP7UhXKs`, `GoDFFi2iK28`, `eXgF8XAgpp8` / `riksa-dhirendra`: `BR-aIzE3QI0`, `tiEw_bfNhbo` / `klara-charmwood`: `OER0k-L_Kl0`, `Bdk7LVSeuwE`, `zrGQkHldPXA` / `zeal-ginjoka`・`kaelix-debonair`: `Ur0FJVQac4k`, `jLJtzSgEsxw`, `to1-hxOjQeg`, `EGNZCYsXox0` / `kunai-nakasato`: `wvDXJNuA0lg`, `ENNIY-5H020`, `hvhJ7VzQpKc`, `7WajZ4KhYMs` / `axia-krone`: `y9vCVlEtbzE` / `chitose-kudou`: `3B5OaFFCAyI`）
  - `data/relations/qualifiers.yaml` に上記実共演（Apex朝活フルパ・にじLoLカスタム・Dead by Daylight突発コラボ・NIJISANJI ID 1周年MV『into reality』・`#NIJISANJI_Day`・『チューリングラブ』デュエットカバー・メイドお茶会・マリオパーティジャンボリー・MK8DX大型コラボ・NIJI EN-Route! Mario Kart World Cup・Lethal Companyコラボ・レバガチャダイパン杯スマブラ大運動会2021・『幸福な死を』MV制作協力）の `sourceUrl` 付き関係性修飾 **24 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数・主催配信下限回帰アサーションを更新（`rayon >= 44`〔実値 `45`〕, `axia-krone >= 48`〔`50`〕, `klara-charmwood >= 37`〔`37`〕, `zeal-ginjoka >= 37`〔`37`〕, `kaelix-debonair >= 37`〔`37`〕, `kunai-nakasato >= 36`〔`36`, `own >= 8`〕, `chitose-kudou >= 36`〔`36`, `own >= 2`〕）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 188/188 PASS**）、`pnpm run build` PASS（ローカル `6,382 → 6,401` 配信 / ローカルエッジ `12,443 → 12,494`〔本番比 `12,418 → 12,494`〕 / 越境 `3,201 → 3,202`〔本番比 `3,198 → 3,202`〕 / `41` インサイト / `sitemap.xml` `19,237` URL / メン限混入 `0` 件 / Worker SSR `1,549.13 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6382 -> 6401`）
- **次回候補**:
  - 次期疎結合帯（`degree = 37` 帯: `nina-kosaka`, `mone-kozue`, `ryuichiro-yamada`, `tsumugu-kataribe`, `klara-charmwood`, `zeal-ginjoka`, `kaelix-debonair` ＆ `riksa-dhirendra` `34`）の実在コラボ拡充検討
  - 新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キューおよび `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 125（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 34〜37`）7名の実在コラボ・公式企画・ショートカバー・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `8,907` 件・D1切り抜き `577` 件・公開配信 `6,401` 件 / `12,470` エッジ / 越境 `3,199` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,584 / 6,401` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: D1合計 `577` 件・メン限混入 `0` 件）、`/api/metrics`（`200`: 集計 `49` 枠）・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `52927321008` / `52918878634` / `52912649875` / `52904974307`・Loop C `52904950779`）すべて Green。一方、前回候補の疎結合帯 `degree = 34〜37` の 7 名（`riksa-dhirendra` `34`, `nina-kosaka` `37`, `klara-charmwood` `37`, `zeal-ginjoka` `37`, `kaelix-debonair` `37`, `mone-kozue` `37`, `ryuichiro-yamada` `37`）に、YouTube 公式チャンネルおよび本人/共演者チャンネルで公開されている実在コラボ配信・オフコラボ・公式企画・大会枠が未収録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致）を実測検証した公開コラボ配信・公式企画・ショート動画 **23 本** を `data/streams/curated-streams.yaml` へ追加（`riksa-dhirendra`: `-a-9OvKgPVg`, `6HOhrniVlgw` / `nina-kosaka`: `yHSI59lCq1Y`, `z7sk9dfOPlU`, `Aqb8Ig8Ccek`, `MpgHzplUtIA`, `dGi0sY5VSGY` / `klara-charmwood`: `8JL9hbAkgh4`, `F4TR_E7k9Ck`, `Qr087KezqTU`, `j9e1SXGTvME`, `r_4YKfLz-eY` / `zeal-ginjoka`・`kaelix-debonair`: `Ikx5atx4LKs`, `nJNshMGARVg`, `3TEQqldapIU` / `mone-kozue`: `7CjBqQU5TT8`, `cOm-9g4zIFo`, `0L7Kx-Uyxrw`, `hFBsb-8Q3jE` / `ryuichiro-yamada`: `Ee7agF80d_Q`, `ej7oOqYm0t4`, `w7LXCanCLaU`, `jcaSvhuf068` ※検証時に `UNPLAYABLE`／メン限だった `m5-ErEzlaiQ` は除外）
  - `data/relations/qualifiers.yaml` に上記実共演（3-GU FOOTSIES・Astral Wifi MHW・飲み雑談・TIERS・UNO!・Unrailed!・R.E.P.O.・`#にじSSS` お茶会/PEAK/Escape Simulator 2/ショート歌みた・BY THE BEAT Gateholt/公式インタビュー/公式ショート・`びゅーてぃーぴーち`・あやかき鳴き麻雀/初Gartic Phone・ただイカ Phasmophobia・初Apex・スミナガ祭り・ミュージシャン対談）の `sourceUrl` 付き関係性修飾 **24 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数・主催配信下限回帰アサーションを更新（`nina-kosaka >= 37`〔`own >= 13`〕, `mone-kozue >= 37`, `ryuichiro-yamada >= 38`, `klara-charmwood >= 39`, `riksa-dhirendra >= 34`〔`own >= 6`〕）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 188/188 PASS**）、`pnpm run build` PASS（ローカル `6,401 → 6,424` 配信 / ローカルエッジ `12,494 → 12,499`〔本番比 `12,470 → 12,499`〕 / 越境 `3,202 → 3,205`〔本番比 `3,199 → 3,205`〕 / `41` インサイト / `sitemap.xml` `19,265` URL / メン限混入 `0` 件 / Worker SSR `1,549.13 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6401 -> 6424`）
- **次回候補**:
  - 次期疎結合帯（`degree = 37〜38` 帯: `zeal-ginjoka`, `kaelix-debonair`, `nina-kosaka`, `mone-kozue`, `tsumugu-kataribe`, `ryoma-barrenwort`, `hex-haywire`, `mayuzumi-kai`, `ryu-hari`, `ryuichiro-yamada` ＆ `kunai-nakasato` `36` / `chitose-kudou` `36`）の実在コラボ拡充検討
  - 新着切り抜き（`clip-eYaSLtDnU-s` の `#めろこ` 等）および新着配信に対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 126（2026-12-31）— 日次自律ループ: 切り抜きひらがなエイリアス補完（`めろこ`）＆ `inferGameTag` 拡充（`TETRIS99`・`#pukey`・`CODENAMES`・`テイルズ オブ`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `8,923` 件・D1切り抜き `586` 件・公開配信 `6,424` 件 / `12,473` エッジ / 越境 `3,202` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`、D1 `submissions`: `verified_tier1` + `hold` `2` 件・`pending` `0` 件）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,585 / 6,424` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `594` 件取得・メン限混入 `0` 件）、`/api/metrics`（`200`）・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `52934869248` 等）すべて Green。一方、前回候補の新着切り抜き・配信点検において、① `clip-eYaSLtDnU-s`（「…#ルンルン #リモ先 #めろこ…」）が `data/livers/en.yaml` の `meloco-kyoran` にひらがな表記 `めろこ` 未登録のため抽出漏れしていた点、② `rss-ilYoQsg_CmQ`（「【耐久】TETRIS99…」）が `\btetris\b` の単語境界により `テトリス` 未分類となっていた点、③ `clip-k695l1V7k8U` / `clip-C9lOyfG83e4`（`#pukey`）が `PUKEY GODDESS SHOT TRICK` 未分類、④ `clip-e5R8UEVEzII`（`【 CODENAMES ONLINE 】`）および `clip-wL-5Vqi_kto`（`#テイルズオブジアビス`）が未分類となっていた点を特定
- **マスタ・抽出・テスト改善（`data/livers/en.yaml`, `packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `data/livers/en.yaml` の `meloco-kyoran` `aliases` に `めろこ` を追加（本番 `6,424` 配信・`594` 切り抜き全件照合で `clip-eYaSLtDnU-s` の真陽性補完 `1` 件・誤検出 `0` 件を確認）
  - `packages/graph-engine/src/extractor.ts` の `GAME_TAG_RULES` を改善：① `テトリス` ルールを `\btetris(?:\s*99)?\b` へ拡張、② `PUKEY GODDESS SHOT TRICK` ルールへ `#pukey\b` を追加、③ `\bcodenames(?:\s+online)?\b|コードネーム` → `"CODENAMES"`、④ `テイルズ\s*オブ|\btales\s+of\s+(?:the\s+abyss|...)` → `"テイルズ オブ"` を追加（本番全件照合で配信 `+1`・切り抜き `+4` 件のタグ補完、既存タグ変更・誤検出 `0` 件）
  - `data/golden-set/collab-extraction.json` に `#めろこ` 抽出ケース（計 `39` ケース）、`extractor.test.ts`（`105` テスト）および `clips.test.ts`（`14` テスト）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 191/191 PASS**）、`pnpm run build` PASS（ローカル `6,424` 配信 / `12,499` エッジ / 越境 `3,205` / `41` インサイト / `sitemap.xml` `19,265` URL / Worker SSR `1,549.43 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6424 -> 6424`）
- **次回候補**:
  - 次期疎結合帯（`degree = 36〜38` 帯: `kunai-nakasato`, `chitose-kudou`, `zeal-ginjoka`, `kaelix-debonair`, `nina-kosaka`, `mone-kozue`, `tsumugu-kataribe`, `ryoma-barrenwort`, `hex-haywire`, `mayuzumi-kai`, `ryu-hari`, `ryuichiro-yamada`）の実在コラボ拡充検討
  - Loop B 反映後の `clip-eYaSLtDnU-s`（`meloco-kyoran` 追加）・`rss-ilYoQsg_CmQ`（`テトリス`）・`clip-k695l1V7k8U` / `clip-C9lOyfG83e4`（`PUKEY GODDESS SHOT TRICK`）・`clip-e5R8UEVEzII`（`CODENAMES`）・`clip-wL-5Vqi_kto`（`テイルズ オブ`）の本番反映確認、および新着配信・切り抜き点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 127（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 36〜38`）10名の実在コラボ・カバー動画・公式企画・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,015` 件・D1切り抜き `613` 件・公開配信 `6,424` 件 / `12,473` エッジ / 越境 `3,202` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`、D1 `submissions`: `hold` + `verified_tier1` `2` 件・`pending` `0` 件）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,586 / 6,424` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `611` 件取得・メン限混入 `0` 件・Loop 126 対象 `clip-eYaSLtDnU-s`・`clip-k695l1V7k8U`・`clip-C9lOyfG83e4`・`clip-e5R8UEVEzII`・`clip-wL-5Vqi_kto` および `rss-ilYoQsg_CmQ` の本番反映を確認）、`/api/metrics`（`200`）・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `5294269...` 等）すべて Green。一方、疎結合帯 `degree = 36〜38` の 10 名（`zeal-ginjoka` `37`, `kaelix-debonair` `37`, `nina-kosaka` `37`, `mayuzumi-kai` `38`, `ryuichiro-yamada` `38`, `chitose-kudou` `36`, `kunai-nakasato` `36`, `hex-haywire` `38`, `mone-kozue` `37`, `ryu-hari` `38`）に、YouTube 公式チャンネルおよび本人チャンネルで公開されている実在コラボ・大型企画・カバー動画が未収録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致）を実測検証した公開コラボ・公式ショート・カバー動画 **17 本** を `data/streams/curated-streams.yaml` へ追加（`zeal-ginjoka`・`kaelix-debonair`: `nlr52LVrnQE` / `nina-kosaka`: `G4EWprlqN0c`, `wBV50s4hGRs`, `3lK25CVPXxg`, `yWWWpUaCxJ4` / `mayuzumi-kai`: `eeyaMUrWOog`, `wH0--YvEpc4`, `rlBU145giYI`, `hp_yR_0pG6I` / `ryuichiro-yamada`: `P_R_FapO_vE` / `chitose-kudou`: `qDcImXDUMFQ`, `oH7Xi__8k7E` / `kunai-nakasato`: `PaktgftMKRw` / `hex-haywire`: `d06GIIoxxvU`, `Ss9AjwvRHGk` / `mone-kozue`: `DmFloRfsutg` / `ryu-hari`: `J-2iFqmUcW0`）
  - `data/relations/qualifiers.yaml` に上記実共演（にじ鯖夏祭り2026アニメショート・『Yume No Dead End』MV制作・Mornings with Fox Mom・JP×EN狐ショート・NIJISANJI EN国際コラボショート・`#にじゆる言語トーク`・`#リスナーBUSAIKU`・バーチャル朗読劇・ぎじさんじ・`#にじONELIFE`・『CHO-DARI-』映像制作・飲酒雑談・あやかき×Speciale女子組 Feather Party・Stardew Valley定期コラボ）の `sourceUrl` 付き関係性修飾 **21 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数・主催配信下限回帰アサーションを更新（`zeal-ginjoka: 37→39`, `kaelix-debonair: 37→39`, `nina-kosaka: 37→42`〔`own: 13→17`〕, `mayuzumi-kai: 30→44`〔実値 `45`〕, `ryuichiro-yamada: 38→39`, `ryu-hari: 37→38`, `hex-haywire: 37→38`, `kunai-nakasato` `own: 8→9`, `chitose-kudou` `own: 2→4`）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 191/191 PASS**）、`pnpm run build` PASS（ローカル `6,424 → 6,441` 配信 / ローカルエッジ `12,499 → 12,521`〔本番比 `12,473 → 12,521`〕 / 越境 `3,205 → 3,221`〔本番比 `3,202 → 3,221`〕 / `41` インサイト / `sitemap.xml` `19,304` URL / Worker SSR `1,549.43 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6424 -> 6441`）
- **次回候補**:
  - 抽出精度・ゲームタグ改善（`◆Editor Kou (@kousubs)` → `kou-uzuki`・`TN credit: Luis` → `luis-cammy`・`素敵なサムネイルありがとうございます！ Sou 様` → `hayase-sou`・`Zerpent animation by Momo Shi` → `momo-azuchi` 等の外部制作者クレジット誤検出ガード、および `clip-r4JHPboO4x8` の `PICO PARK` / `rss-FaQ7ZjWNc3I` の `Voidling Bound` 等の `inferGameTag` 拡充）
  - 残余疎結合帯（`degree = 36〜38` 帯: `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `mone-kozue`, `hex-haywire`, `ryu-hari`, `ryoma-barrenwort` および `39` 帯）の実在コラボ拡充検討
  - D1 の Loop C キューおよび `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 128（2026-12-31）— 日次自律ループ: 中黒省略表記（`・`なし）自動コラボ抽出・外部制作者クレジット誤検出ガード・`inferGameTag` 拡充（`PICO PARK`/`Voidling Bound`/`DrainSim`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,028` 件・D1切り抜き `625` 件・公開配信 `6,441` 件 / `12,494` エッジ / 越境 `3,218` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`、D1 `submissions`: `verified_tier1` 2 件・`pending` 0 件）、`/api/snapshot`（`200`: `44` インサイト・`gameTag` `2,584 / 6,441` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `626` 件・メン限混入 `0` 件）、`/api/metrics`（`200`）・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（すべて `Loop B`）Green。一方、本番 `6,441` 配信・`626` 切り抜き全件を監査した結果、① 中黒 `・` を含むライバー名についてハッシュタグ・連結タイトル（`#セラフダズルガーデン`, `#リゼヘルエスタ`, `#シスタークレア`, `アルスアルマル`, `エクスアルビオ`, `エリーコニファー`, `ぷりんららもーど`）で **配信 `7` 件・切り抜き `3` 件（計 `10` 件・`11` リンク）** が抽出漏れしていた点、② `clip-r4JHPboO4x8` / `clip-wGj_-q1Bq_o` の `PICO PARK`、および `rss-FaQ7ZjWNc3I` の `Voidling Bound`、`rss-nmgKcC9w6F0` の `DrainSim` が `GAME_TAG_RULES` 未登録のため未分類となっていた点を特定
- **抽出・ゲームタグ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `extractCollaborators` で `liver.nameJa` に中黒 `・` を含む場合、除去後 5 文字以上のドット省略表記を自動照合候補に追加（3〜4 文字の `イロハ`・`ソナギ` 等の誤検出は除外、本番 `6,441` 配信・`626` 切り抜き照合で真陽性 `11` リンク補完・誤検出 `0` 件を確認）
  - `stripCollabDescriptionBoilerplate` に外部制作者クレジット誤検出ガード（`◆Editor Kou (@kousubs)`, `TN credit: Luis`, `素敵なサムネイルありがとうございます！ ...様`, `Zerpent animation by Momo Shi`）を追加
  - `GAME_TAG_RULES` に `PICO PARK`（`pico\s*park|ピコパーク`）・`Voidling Bound`・`DrainSim` を追加
  - `data/golden-set/collab-extraction.json`（計 `40` ケース）・`extractor.test.ts`（`108` テスト）・`clips.test.ts`（`15` テスト）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 195/195 PASS**）、`pnpm run build` PASS（ローカル `6,441` 配信 / `12,521` エッジ / 越境 `3,221` / `41` インサイト / `sitemap.xml` `19,304` URL / Worker SSR `1,549.56 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6441 -> 6441`）
- **次回候補**:
  - Loop B 反映後の `clip-r4JHPboO4x8` / `clip-wGj_-q1Bq_o`（`PICO PARK`）・`rss-FaQ7ZjWNc3I`（`Voidling Bound`）・中黒省略表記 10 件（`clip-K_4knnmcdWU` / `clip-IECtWaH6_pY` / `clip-gmCv1GNwg7E` / `rss-346rhBXiJac` / `rss-u-2FCKdaaW8` 等）の本番反映確認
  - 残余疎結合帯（`degree = 36〜38` 帯: `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `mone-kozue`, `hex-haywire`, `ryu-hari`, `ryoma-barrenwort` および `39` 帯）の実在コラボ拡充検討
  - D1 の Loop C キューおよび `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 129（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 36〜38`）8名の実在コラボ・公式番組・歌企画・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,048` 件・D1切り抜き `627` 件・公開配信 `6,441` 件 / `12,494` エッジ / 越境 `3,218` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 128 対象 `rss-FaQ7ZjWNc3I` `Voidling Bound` / `rss-nmgKcC9w6F0` `DrainSim` / `rss-u-2FCKdaaW8` 等反映確認）、`/api/clips`（`200`: 合計 `627` 件・メン限混入 `0` 件・`clip-r4JHPboO4x8` / `clip-wGj_-q1Bq_o` の `PICO PARK` 付与確認）、`/api/metrics`（`200`）・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 10 run（Loop B 9 件・Loop C 1 件）すべて Green。一方、残余疎結合帯 `degree = 36〜38` の 8 名（`kunai-nakasato` `36`, `mone-kozue` `37`, `melissa-kinrenka` `38`, `ryoma-barrenwort` `38`, `roa-yuzuki` `38`, `sayo-amemori` `38`, `hex-haywire` `38`, `ryu-hari` `38`）に、YouTube 公式チャンネルおよび本人/共演者チャンネルで公開されている実在コラボ・公式番組・歌企画が未収録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致）を実測検証した公開コラボ・公式番組・音楽企画 **19 本** を `data/streams/curated-streams.yaml` へ追加（`sayo-amemori`: `2Kgs-I41YQ8`, `54cchVisr2A`, `a1ENF43IIeI` / `melissa-kinrenka`: `hewyF3aC8gw`, `knlAAaEPJeE`, `AbLoBuqnMOI`, `Te0iFUruYCU` / `ryoma-barrenwort`: `UuW27SR8uZo`, `oNuTz8GaG1o`, `-ZSCynq5u7I` / `roa-yuzuki`: `qjQOIe9yY6Q`, `XAJQVW0l2-k` / `mone-kozue`: `L79DEkpf1Lk` / `kunai-nakasato`: `JebSygojkM4`, `Vz7CnEZ898Y`, `Tb7d45G0Fw4`, `8LW0kVd7fQE` / `hex-haywire`: `f4cGSOEuK6w` / `ryu-hari`: `fmvJW0nqIHE`）
  - `data/relations/qualifiers.yaml` に上記実共演（『ウエディング・ベル』カバー・`#にじロック`・`レバガチャダイパン #55/#56/CONTINUE #12`・`#NIJI_TEKKEN8` Team VIRuS・よわよわモンハン部・`にじさんじ☆ぷちさんじ`・`#ふぃことりすた`・TTT『DESIRE』MV＆初コラボ・XSOLEIL初コラボ・ホワイトデー恋愛相談）の `sourceUrl` 付き関係性修飾 **21 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数・主催配信下限回帰アサーションを更新（`melissa-kinrenka: 37→42`, `ryoma-barrenwort: 4→40`, `roa-yuzuki: 37→39`, `sayo-amemori >= 39`, `kunai-nakasato` `own: 9→13`, `hex-haywire` `own >= 7`, `roa-yuzuki` `own >= 25`）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 195/195 PASS**）、`pnpm run build` PASS（ローカル `6,441 → 6,460` 配信 / ローカルエッジ `12,521 → 12,531`〔本番比 `12,494 → 12,531`〕 / 越境 `3,221 → 3,224`〔本番比 `3,218 → 3,224`〕 / `41` インサイト / `sitemap.xml` `19,333` URL / メン限混入 `0` 件 / Worker SSR `1,549.56 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6441 -> 6460`）
- **次回候補**:
  - 残余疎結合帯（`degree = 36〜39` 帯: `kunai-nakasato`, `chitose-kudou`, `mone-kozue`, `tsumugu-kataribe`, `hex-haywire`, `ryu-hari`, `roa-yuzuki`, `sayo-amemori`, `klara-charmwood`, `zeal-ginjoka`, `kaelix-debonair`, `nana-tamanoi`, `ryuichiro-yamada`）の実在コラボ拡充検討
  - 新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 130（2026-12-31）— 日次自律ループ: 敬称なしサムネ表記直後のコラボ `@mention` 欠落修正＆`inferGameTag` 拡充（`VCR GTA3`/`VCRGTA`/`魔界村`/`Propnight`/`SpyParty`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,071` 件・D1切り抜き `638` 件・公開配信 `6,460` 件 / `12,504` エッジ / 越境 `3,221` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `gameTag` `2,589 / 6,460` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名）、`/api/clips`（`200`: `639` 件取得・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（すべて `Loop B`）Green。一方、本番配信の抽出精度点検で、① `rss-I48HKP6CGdM`（「【 OUTLIER 】ばるつすぷれあコラボ！」）の概要欄先頭 `サムネ:れおぴ @KaidaHaru @GenzukiTojiro...` において敬称なしサムネ表記が直後のコラボ相手 `@KaidaHaru` を誤って巻き込み `haru-kaida` が抽出漏れしていた点、② `GAME_TAG_RULES` で `rss-DRsMjyC_450`（`【VCR GTA3】`）・`rss-Rl4C7_3Biao` / `rss-NDLK74u8pjQ`（`VCRGTA` / `スト鯖GTA`）、新着 `rss-rr9bPkl-jAk`（`【帰ってきた 魔界村】`）、および `cur-YXnwD5YY4yg` / `cur-5GTsKkjBXLI`（`Propnight`）・`cur-czZf5B2lNCo` / `cur-B58lm6bFAqk`（`SPY PARTY`）が未分類となっていた点を特定
- **抽出・ゲームタグ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` のサムネ制作者除去正規表現を改善し、敬称（`様`/`さん`/`ちゃん`/`くん`/`氏`）および明示ラベル（`告知用画像・配信用サムネイル作成`/`サムネイル制作`/`サムネ制作`）のない `サムネ:れおぴ @KaidaHaru @GenzukiTojiro` 形式では後続 `@mention` 群を誤除去しないよう修正（既存の正当なサムネクレジット 42 件の誤検出抑止は維持）
  - `data/streams/rss-streams.yaml` の `rss-I48HKP6CGdM` に `haru-kaida` を同期反映
  - `GAME_TAG_RULES` の `GTA V` ルールへ `vcr\s*gta(?:\s*[23])?|スト鯖\s*gta` を追加し、新規に `魔界村`・`Propnight`・`SpyParty` の 3 ルールを追加（ローカルスナップショット上で `gameTag` `2,589 → 2,596` [+7件]、加えて D1 新着 `rss-rr9bPkl-jAk` も Loop B 同期時に `魔界村` 付与）
  - `data/golden-set/collab-extraction.json` に 1 ケース（計 `41` ケース）、`extractor.test.ts` に回帰テスト 2 件（8 アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 198/198 PASS**）、`pnpm run build` PASS（ローカル `6,460` 配信 / `12,531` エッジ / 越境 `3,224` / `41` インサイト / `sitemap.xml` `19,333` URL / メン限混入 `0` 件 / Worker SSR `1,549.70 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6460 -> 6460`）
- **次回候補**:
  - Loop B 反映後の `rss-I48HKP6CGdM`（`haru-kaida` 補完）および `rss-rr9bPkl-jAk`（`魔界村`）・`VCR GTA3`/`VCRGTA`・`Propnight`・`SpyParty` の本番 `/api/snapshot` 反映確認
  - 残余疎結合帯（`degree = 28〜38` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `mone-kozue`, `tsumugu-kataribe`, `hex-haywire`, `ryu-hari`）の実在コラボ拡充検討
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 131（2026-12-31）— 日次自律ループ: 疎結合帯（`degree = 34〜39`）の公式番組・歌ってみた・ユニットコラボ・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,080` 件・D1切り抜き `641` 件・公開配信 `6,460` 件 / `12,504` エッジ / 越境 `3,221` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 130 対象 `rss-I48HKP6CGdM` `haru-kaida` 補完および `rss-rr9bPkl-jAk` `魔界村`・`VCR GTA3`・`Propnight`・`SpyParty` 反映を確認）、`/api/clips`（`200`: `total: 641` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B `52976651816` 等 4 件・Loop C `52976577932`）すべて Green。一方、疎結合帯 `degree = 34〜39`（`mone-kozue` `37`, `ryu-hari` `38`, `hex-haywire` `38`, `kunai-nakasato` `36`, `riksa-dhirendra` `34`, `kaelix-debonair` `39`, `zeal-ginjoka` `39`, `klara-charmwood` `39`）に公式チャンネルおよび共演者チャンネル公開済みの実在コラボ・公式番組・歌ってみたが未収録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致）を実測検証した公開公式番組・歌ってみた・ユニットコラボ **18 本** を `data/streams/curated-streams.yaml` へ追加（`mone-kozue`: `#にじクイ #49` `3nzmQChuirE` / `#にじクイ #66` `z1x3u1zphh0` / あやかき『だんだん早くなる』`MgZ9zYJoChg` / 綺沙良×梢桃音『トリコロージュ』`ebQmqQcUAFs`、`ryu-hari`: `#にじ鯖夏祭り2026` `2hsefORpmhk` / `Minecraft/VSF BACKROOMS` `RVa37dFyKDs` / `R.E.P.O.` `rtJzMAWlQt8` / 好きなお菓子紹介 `cn4Grlru6h0`、`hex-haywire`: `RVCu8Ro6N_o` / `glvqZ5PMxDE` / `CcxSr213ZL4` / `R4o7cgzKFls`、`kunai-nakasato`: `#NIJIEN_MKBattle` 特訓 `UAVVr1jQcXU`、`riksa-dhirendra`: `CloverMcOver`『Virtual to LIVE』`9P7q951BnQk` / `100% Orange Juice` `MpltD5ylwUA`、`kaelix-debonair` / `zeal-ginjoka` / `klara-charmwood`: `NIJI Mix EN' Match!` `kUh2xNkyWYA` / `BY THE BEAT` デビュー特番 `b0Jn_smn-aw` / `Denauth` デビュー特番 `yBz225e4RNc`）
  - `data/relations/qualifiers.yaml` に上記実共演の `sourceUrl` 付き関係性修飾 **22 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数・主催配信下限回帰アサーションを更新（`mone-kozue: 37→47`, `ryu-hari: 38→42`, `nana-tamanoi: 39→42`〔ローカル `44` / D1同期 `42`〕, `kunai-nakasato` `own: 13→14`, `riksa-dhirendra` `own: 6→8`, `hex-haywire` `own: 7→10`）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 198/198 PASS**）、`pnpm run build` PASS（ローカル `6,460 → 6,478` 配信 / ローカルエッジ `12,531 → 12,563`〔本番比 `12,504 → 12,563`〕 / 越境 `3,224 → 3,230`〔本番比 `3,221 → 3,230`〕 / `41` インサイト / `sitemap.xml` `19,383` URL / メン限混入 `0` 件 / Worker SSR `1,549.70 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6460 -> 6478`）
- **次回候補**:
  - Loop B 反映後の `mone-kozue`（`37→47`）・`ryu-hari`（`38→42`）・`nana-tamanoi`（`41→44`）の連結増加および新規 18 配信の本番 `/api/snapshot` 反映確認
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `klara-charmwood`, `zeal-ginjoka`, `kaelix-debonair`, `taiga-kaminaga`, `ryuichiro-yamada`）および新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 132（2027-01-01）— 日次自律ループ: 600文字切り詰め・後追い更新による大型合唱/3Dお披露目/コラボ参加者欠落の補完（`BWpjj4fbIGg`・`JEbBbsqis8E`・`Boi-9y99OUs`・`yfMTQ7pbAL8`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,086` 件・D1切り抜き `641` 件・公開配信 `6,478` 件 / `12,536` エッジ / 越境 `3,227` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,595 / 6,478` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 131 対象 `mone-kozue` `47` / `ryu-hari` `42` / `nana-tamanoi` `42` 反映確認）、`/api/clips`（`200`: `total: 641` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `52986055408`・`52976651816`・Loop C `52976577932`）すべて Green（Loop 131 の一時失敗 `52985739357` は `9e1d3c2` で解消済み）。一方、12月下旬の大型コラボ・3Dお披露目を監査した結果、① `rss-BWpjj4fbIGg`（『【合唱cover】 シルエット 【にじさんじJP+EN28名】』）が RSS/D1 の 600 文字切り詰めにより後半の **JP 14 名**（`kaede-higuchi`〜`reo-sumeragi`）を丸ごと欠落し `14` 名止まり、② `rss-JEbBbsqis8E`（『【 #五木左京3D 】はじめまして3D！』）が同様に **29 名**を欠落し `9` 名止まり、③ `rss-Boi-9y99OUs`（五木左京の年末 Among Us 枠）が初回取得時の仮概要欄（「後ほど更新します」）のまま `1` 名止まり、④ `rss-yfMTQ7pbAL8`（鷹宮リオン『【有馬記念】競馬キッズコラボ』）が `1` 名止まりとなっていた欠落を特定
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・非メン限・全概要欄テキストと本人チャンネル一致）を実測検証し、全参加者リストを復元した **4 件**（`cur-BWpjj4fbIGg`: JP14+EN14 計 `28` 名 / `cur-JEbBbsqis8E`: 主催+ゲスト計 `38` 名 / `cur-Boi-9y99OUs`: `Among Us` 計 `10` 名 / `cur-yfMTQ7pbAL8`: `rion-takamiya`, `nes-sakaki`, `kokoro-amamiya` 計 `3` 名）を `data/streams/curated-streams.yaml` へ追加（`loadMasterDataset` と `sync-from-d1` により `rss-*` 重複は自動優先置換）
  - `data/relations/qualifiers.yaml` に上記実共演（『シルエット』28名合唱カバーの `klara-charmwood` / `kaelix-debonair` / `reo-sumeragi` / `nana-tamanoi` / `berry-saotome` / `ittetsu-saiki`、五木左京3Dの `maria-marionette` / `hayato-kagami` / `eru` / `tsubasa-hanakago` / `belmond-banderas` / `shellin-burgundy`、有馬記念コラボの `rion-takamiya` × `nes-sakaki` / `kokoro-amamiya`）の `sourceUrl` 付き関係性修飾 **14 件** を追加
  - `packages/graph-engine/test/graph.test.ts` に上記 4 配信の完全参加者数・主要メンバー保持の回帰テスト 1 件を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 199/199 PASS**）、`pnpm run build` PASS（`6,478` 配信・エッジ `12,536 → 12,865` [+329]・越境 `3,227 → 3,347` [+120]・疎結合帯 `klara-charmwood` `39→52` / `kaelix-debonair` `39→52` / `nana-tamanoi` `42→68`・`39` インサイト・`sitemap.xml` `19,685` URL・メン限混入 `0` 件・Worker SSR `1,549.70 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6478 -> 6478`）
- **次回候補**:
  - Loop B 反映後の `BWpjj4fbIGg`（28名）・`JEbBbsqis8E`（38名）・`Boi-9y99OUs`（10名）・`yfMTQ7pbAL8`（3名）の本番 `/api/snapshot` 反映、および `klara-charmwood` / `kaelix-debonair` 等の次数増加確認
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `zeal-ginjoka`, `taiga-kaminaga`, `ryuichiro-yamada`, `roa-yuzuki`, `sayo-amemori`）の実在コラボ拡充検討
  - 新着配信・切り抜きに対する `inferGameTag`（例: `rss--NTZHIiiWXg`「mahjong probably」概要欄 `Mahjong Soul` 等）およびコラボ抽出精度（`rss-_e-Y01ryfDA` チャプター誤検出等）の継続点検と D1 Loop C キュー定期観測

### Loop 133（2027-01-01）— 日次自律ループ: チャプター話題誤検出ガード（`rss-_e-Y01ryfDA`）＆`inferGameTag` 安全概要欄フォールバック・ゲームルール拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,101` 件・D1切り抜き `650` 件・公開配信 `6,482` 件 / `12,837` エッジ / 越境 `3,344` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `42` インサイト・`gameTag` `2,594 / 6,482` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 132 対象 `cur-BWpjj4fbIGg` `28` 名 / `cur-JEbBbsqis8E` `38` 名 / `cur-Boi-9y99OUs` `10` 名 / `cur-yfMTQ7pbAL8` `3` 名 反映確認）、`/api/clips`（`200`: 全 `642` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `52993977196`・`52986055408`・`52976651816`・Loop C `52976577932`）すべて Green（`52985739357` は `9e1d3c2` で解消済み）。一方、前回候補の抽出精度監査で ① `rss-_e-Y01ryfDA`（叶のソロ振り返り切り抜き）が概要欄チャプター `26:06 狂蘭メロコを巡る争い` により `meloco-kyoran` を誤検出していた点、② `rss--NTZHIiiWXg`（「whatever we want (mahjong probably)」概要欄 `plays Mahjong Soul`）・`rss-o0qDlvYRVqk`（`プレイ中のゲーム：#違う星のぼくら`）・`rss-byz6mSmgnlw`（`プレイ中のゲーム：#CursedCompanions`）・`rss-L3joUNBxjz0`（`【Home Sweet Home】`）・`rss-9r9j8qADs2c` 等 3 件（`#にじさんじLOL #にじLOL`）・`rss-SnY1p0yzdTs` / `rss-ZNdIsN7U1J4`（`ぽこポケ`）・`rss-vwSNw1Om-Y8`（`VCraftENchanted`）・`rss-N_ncyFt1Xck`（`Bakery Simulator`）等の計 `14` 件が `gameTag` 未分類となっていた点を特定
- **抽出・ゲームタグ・テスト改善（`packages/graph-engine/src/extractor.ts`, `loader.ts`, `scripts/sync-from-d1.ts`, `scripts/sync-youtube-rss.ts`, `apps/web/worker/index.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` にタイムスタンプ付き話題表記 `を巡る(?:争い|戦い|議論|騒動)` ガードを追加し、`rss-_e-Y01ryfDA` の誤検出を除去（`vsルンルン` 等の実共演チャプターは維持）
  - `GAME_TAG_RULES` に `ぽこポケ`（`ポケモン`）・`vcraftenchanted`（`Minecraft`）・`#?にじ(?:さんじ)?lol\b`（`League of Legends`）・`#?cursedcompanions\b`（`Cursed Companions`）・`違う星のぼくら`・`Home Sweet Home`・`Bakery Simulator` を追加
  - `InferGameTagOptions` に `description?: string` を追加し、タイトル未一致時のみ明示的メタデータ（`プレイ中のゲーム：...`・冒頭 `plays <Game>`・冒頭 `【<Game>】`・明示ゲームハッシュタグ）から安全に補完する `inferGameTagFromDescription` を実装し、全 4 同期/取得経路（`loader.ts` / `sync-from-d1.ts` / `sync-youtube-rss.ts` / `worker/index.ts`）へ接続
  - 本番 `6,482` 件全件照合で **誤コラボ除去 `1` 件（`rss-_e-Y01ryfDA`）・ゲームタグ補完 `+14` 件（既存タグ変更 `0` 件・誤検出 `0` 件）** を確認し、ゴールデンセット 1 ケース（計 `42` ケース）と単体回帰テスト 2 件を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 201/201 PASS**）、`pnpm run build` PASS（ローカル `6,478` 配信・`12,865` エッジ・越境 `3,347`・`sitemap.xml` `19,685` URL・メン限混入 `0` 件・Worker SSR `1,551.68 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6482 -> 6478`）
- **次回候補**:
  - Loop B 反映後の `rss-_e-Y01ryfDA`（単独化）および `rss--NTZHIiiWXg`（`雀魂`）・`rss-o0qDlvYRVqk`（`違う星のぼくら`）・`rss-L3joUNBxjz0`（`Home Sweet Home`）等の本番 `/api/snapshot` 反映確認
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `zeal-ginjoka`, `taiga-kaminaga`, `ryuichiro-yamada`, `roa-yuzuki`, `sayo-amemori`）の実在コラボ拡充検討
  - D1 の Loop C キュー（保留 2 件含む）および `/api/health`・`/api/clips`・`/api/metrics`・`/changelog`・`/feed.xml` の定期観測

### Loop 134（2027-01-01）— 日次自律ループ: 英語連結ハッシュタグ `#FirstLast` コラボ抽出＆欠落苗字・表記揺れエイリアス補完（`風楽`/`戌亥`/`オリバ・エバンス`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,114` 件・D1切り抜き `657` 件・公開配信 `6,482` 件 / `12,837` エッジ / 越境 `3,344` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※Loop 36 で既対応分）、`/api/snapshot`（`200`: `42` インサイト・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 133 対象 `rss-_e-Y01ryfDA` 単独化および `rss--NTZHIiiWXg` `雀魂` / `rss-o0qDlvYRVqk` `違う星のぼくら` / `rss-L3joUNBxjz0` `Home Sweet Home` 反映確認）、`/api/clips`（`200`: D1 合計 `650` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `53002829908`・`52993977196`・`52986055408`・`52976651816`・Loop C `52976577932`）すべて Green。一方、本番 `6,482` 配信・`650` 切り抜き全件のコラボ抽出監査で、① `#UkiVioleta`・`#ShuYamino`・`#PetraGurin`・`#EnnaAlouette`・`#MariaMarionette`・`#EliraPendora` 等の英語連結ハッシュタグ（`FirstLast` 形式）が `@handle` のみ対象のため `6` 配信（`8` リンク）で抽出漏れしていた点、② `data/livers/jp.yaml` で `kanato-fura` に `風楽`（`#にじクアドラ` 4 配信で `w/叶さん、風楽さん、伊波さん` 漏れ）・`toko-inui` に `戌亥`（`rss-o0qDlvYRVqk` 漏れ）・`oliver-evans` に `オリバ・エバンス`（`rss-nr7uAp5LWxM` 長音抜けタイトル漏れ）が未登録だった点を特定
- **抽出・マスタ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/livers/jp.yaml`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `buildUniqueCollapsedHandleMaps` / `extractMentionedCollapsedTagLiverIds` を共通化し、`@handle` 照合に加えて URL 除去後テキスト上の複数語英語連結 `#FirstLast` / `#LastFirst` ハッシュタグを曖昧さゼロ（一意多語のみ）で抽出する `name_hashtag` 照合を追加（単一語ゲームタグ `#naraka` や URL フラグメントは除外）
  - `data/livers/jp.yaml` の `aliases` に `戌亥`（`toko-inui`）・`風楽`（`kanato-fura`）・`オリバ・エバンス`（`oliver-evans`）を追加
  - 本番 `6,482` 配信・`650` 切り抜き全件照合で **真陽性 `14` リンク（`12` 配信）補完・既存リンク削除 `0` 件・誤検出 `0` 件** を確認し、`data/streams/rss-streams.yaml` の対象 `12` 配信を更新
  - `data/golden-set/collab-extraction.json` に 2 ケース（計 `44` ケース）、`extractor.test.ts` に回帰テスト 1 件（5 ケース・計 `116` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 204/204 PASS**）、`pnpm run build` PASS（ローカル `6,478` 配信 / `12,866` エッジ / 越境 `3,347` / `sitemap.xml` `19,686` URL / メン限混入 `0` 件 / Worker SSR `1,551.68 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6482 -> 6478`）
- **次回候補**:
  - Loop B 反映後の `rss-KV5K1hjiFSs`・`rss-JFJW-BRLh5Q`・`rss-3ZPKtCSpaPQ`・`rss-Nx6Xu_RGjYU`・`rss-zfR9dV7JG8g`・`rss-YJ_22Dszl_s`（英語連結 `#FirstLast` 補完）および `rss-Marwe6M8wzc` 等 4 件（`kanato-fura` 補完）・`rss-o0qDlvYRVqk`（`toko-inui` 補完）・`rss-nr7uAp5LWxM`（`oliver-evans` 補完）の本番 `/api/snapshot` 反映確認
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `zeal-ginjoka`, `taiga-kaminaga`, `ryuichiro-yamada`, `roa-yuzuki`, `sayo-amemori`）の実在コラボ拡充検討
  - 新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 135（2027-01-01）— 日次自律ループ: 疎結合帯（`degree = 34〜39`）6名の実在コラボ・公式大会・凸待ち・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,175` 件・D1切り抜き `663` 件・公開配信 `6,482` 件 / `12,840` エッジ / 越境 `3,344` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `43` インサイト・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 134 対象 `rss-KV5K1hjiFSs` / `rss-JFJW-BRLh5Q` / `rss-3ZPKtCSpaPQ` / `rss-Nx6Xu_RGjYU` / `rss-zfR9dV7JG8g` / `rss-YJ_22Dszl_s` / `rss-Marwe6M8wzc` / `rss-o0qDlvYRVqk` / `rss-nr7uAp5LWxM` 反映確認）、`/api/clips`（`200`: `total: 658` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `53011710635`・`53002829908`・`52993977196`・`52986055408`）すべて Green。一方、疎結合帯 `degree = 34〜39` の 6 名（`zeal-ginjoka` `39`, `ryuichiro-yamada` `39`, `taiga-kaminaga` `39`, `sayo-amemori` `39`, `hex-haywire` `38`, `riksa-dhirendra` `34`）に、YouTube 公式・本人・共演者チャンネルで公開済みの大会チーム配信・ごちゃまぜプラベ・誕生日凸待ち・歌カバー・ゲームコラボが未収録のまま残存していた
- **データ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP 200）および `watch`（`playabilityStatus: OK`・非メン限・チャンネル一致）を実測検証した公開コラボ配信・公式大会・カバー MV **18 本** を `data/streams/curated-streams.yaml` へ追加（`zeal-ginjoka`: `#にじプロセカフェス` Cチーム `_luVLqXzikk`・`SqHdyLyQD9g` / `#HBDKD25` `_QYqvKWFly4` / `Don't Starve Together` `idaV7nP8F1Y` / `YAPYAP` `puwfuixS2so` / 国際DBD `7BiqfWv03kc`、`ryuichiro-yamada`: `#にじイカ祭り2026` プラベ `VCHfxkrCY7U`・`oAPJc3Gq-ok` / 本番 `5_HW6rUxhaA`、`taiga-kaminaga`: `#にじイカ祭り2026` 対抗戦・合同FB `fDyzcgPCdK8` / RhyZyGy『Like an Explosion』`diUPLodlQAQ`、`sayo-amemori`: 社築誕生日初凸待ち `w-M6VBr8zhY` / にじロック『ソラニン』`nrFKOk4TObg` / `舞元力一#12` `cZFJZ1EfuDw`、`hex-haywire`: `Lethal Company w/KRISIS` `DMAaZtLTNvI` / `Phasmophobia` `DkLM5ObhXXY`、`riksa-dhirendra`: `Deceit` `tZXbeTxxAGg` / `Minecraft 1.19` `o68d_q2kLsg`）
  - `data/relations/qualifiers.yaml` に上記実共演の `sourceUrl` 付き関係性修飾 **21 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の次数・主催配信下限回帰アサーションを更新（`zeal-ginjoka: 39→42`, `ryuichiro-yamada: 39→43`, `taiga-kaminaga: 38→41`, `sayo-amemori: 39→49`, `riksa-dhirendra` `own: 8→10`, `hex-haywire` `own: 10→11`）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 204/204 PASS**）、`pnpm run build` PASS（ローカル `6,478 → 6,496` 配信 / ローカルエッジ `12,866 → 12,896`〔本番比 `12,840 → 12,896`〕 / 越境 `3,347 → 3,356`〔本番比 `3,344 → 3,356`〕 / `40` インサイト / `sitemap.xml` `19,734` URL / メン限混入 `0` 件 / Worker SSR `1,551.68 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6482 -> 6496`）
- **次回候補**:
  - Loop B 反映後の `zeal-ginjoka`（`39→42+`）・`ryuichiro-yamada`（`39→43+`）・`taiga-kaminaga`（`39→41+`）・`sayo-amemori`（`39→49+`）および新規 18 配信の本番 `/api/snapshot` 反映確認
  - 新着配信・切り抜きに対する `inferGameTag` 拡充点検（`World of Horror` `rss-I3LVLu9i5J0`、`gogh` `rss-DTAZjaxRhnI`、`Unrailed!`、`Escape Simulator`、`Golf With Your Friends` 等）およびコラボ抽出精度点検
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）と D1 Loop C キュー（保留 2 件含む）の定期観測

### Loop 136（2027-01-01）— 日次自律ループ: `inferGameTag` 20タイトル拡充（`World of Horror`/`gogh`/`Unrailed!`/`Escape Simulator`/`Golf With Your Friends` 等 21 件補完）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,180` 件・D1切り抜き `671` 件・公開配信 `6,500` 件 / `12,871` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,610 / 6,500` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 135 対象 `zeal-ginjoka` `42` / `ryuichiro-yamada` `43` / `taiga-kaminaga` `41` / `sayo-amemori` `49` および新規 18 配信反映確認）、`/api/clips`（`200`: `670` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（すべて `Loop B`）＋直近 `Loop C` 3 run すべて Green。一方、新着及び既存公開配信の中で `World of Horrors`（`rss-I3LVLu9i5J0`）・`gogh`（`rss-DTAZjaxRhnI`）・`Unrailed!`（`cur-dGi0sY5VSGY`）・`Escape Simulator 2`（`cur-Qr087KezqTU`）・`Golf With Your Friends`（`cur-FuF97eh3v7s`）・`Keep Talking and Nobody Explodes`（`cur-EZeRtwQze9M`）・`Left 4 Dead 2`・`Trine`・`Don't Starve Together` 等 **21 件** の実ゲーム配信が `gameTag` 未付与のまま残存していた
- **抽出・テスト改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `GAME_TAG_RULES` に `World of Horror`（`world\s*of\s*horrors?|恐怖の世界`）・`gogh`（括弧限定）・`Unrailed!`・`Escape Simulator`・`Golf With Your Friends`・`Keep Talking and Nobody Explodes`・`Left 4 Dead 2`・`Trine`（括弧限定）・`Neverending Nightmares`・`100% Orange Juice`・`Tower of Fantasy`・`Don't Starve Together`・`Biped`（括弧限定）・`Waterpark Simulator`・`PANICORE`・`Pummel Party`・`Unravel Two`・`Fortnite`・`Kemono Friends: Kingdom`・`Shadow Corridor` の 20 ルールを追加
  - 本番 `6,500` 件全件に対する事前照合で **未分類 `21` 件の新規ゲームタグ補完・既存キュレーションタグ一致 `3` 件・誤検出 `0` 件** を確認し、`extractor.test.ts` に単体回帰テスト 1 件（23 アサーション: 陽性 20 件・括弧境界偽陽性抑止 3 件）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 205/205 PASS**）、`pnpm run build` PASS（ローカル `6,496` 配信 / `12,896` エッジ / 越境 `3,356` / `gameTag` `2,646` 件 / `40` インサイト / `sitemap.xml` `19,734` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6500 -> 6496`）
- **次回候補**:
  - Loop B 反映後の `rss-I3LVLu9i5J0`（`World of Horror`）・`rss-DTAZjaxRhnI`（`gogh`）・`cur-dGi0sY5VSGY`（`Unrailed!`）・`cur-Qr087KezqTU`（`Escape Simulator`）・`cur-FuF97eh3v7s`（`Golf With Your Friends`）等の本番 `/api/snapshot` 反映確認
  - コラボ抽出精度点検（`rss-iwJNtPbdQHU`「ベルアン」・`rss-rmQWgVXDE7Q`「さくゆい」等の2名コンビ愛称判定、および切り抜き `clip-yvvNTlskuTY` の話題言及ガード検討）
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 137（2027-01-01）— 日次自律ループ: 2名コンビ愛称コラボ抽出一般化（`DUO_COMBO_RULES` 18組）＆ タイトル話題言及（`<Name>を巡って`）誤検出ガード
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,181` 件・D1切り抜き `671` 件・公開配信 `6,500` 件 / `12,871` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `43` インサイト・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 136 対象 `rss-I3LVLu9i5J0` `World of Horror` / `rss-DTAZjaxRhnI` `gogh` / `cur-dGi0sY5VSGY` `Unrailed!` / `cur-Qr087KezqTU` `Escape Simulator` / `cur-FuF97eh3v7s` `Golf With Your Friends` の本番反映を確認）、`/api/clips`（`200`: D1 合計 `671` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（すべて `Loop B`）Green。一方、本番 `6,500` 配信・`671` 切り抜き全件のコラボ抽出点検において、① `ソフィろこ` のみ個別実装だった 2名コンビ愛称判定が他の主要コンビ（`ベルアン` `rss-iwJNtPbdQHU`・`さくゆい` `rss-rmQWgVXDE7Q` / `rss-FNP6j5k130M` / `rss-t5zrVmAATfM`・`ChroNoiR` `rss--iPEVGTVPOk`・`咎人` `rss-mE5gFrdLI6k`・`Denauth` `rss-eZ7Cgi8fuUQ`・`LAN_Nee3s` `rss-j3sPkU-OsCo`）に未適用で `8` 配信で相方抽出漏れしていた点、② `clip-yvvNTlskuTY`（「狂蘭メロコを巡ってリモーネ先生と怒鳴り合うルンルン」）で話題対象としての `狂蘭メロコを巡って`＋ハッシュタグ `#狂蘭メロコ` により `meloco-kyoran` が誤検出されていた点を特定
- **抽出・データ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `extractCollaborators` の `ソフィろこ` 個別分岐を 18 組のテーブル `DUO_COMBO_RULES`（`ソフィろこ`・`ベルアン`・`さくゆい`・`Crossick`・`えりぶり`・`おしぃりぃ`・`リゼるる`・`でびるる`・`紅ズワイガニ`・`スローンズ`・`LAN_Nee3s`、および概要欄フッター誤爆防止の `titleOnly` 指定 7 組: `ChroNoiR`・`咎人`・`舞元力一`・`Denauth`・`うみゃみー`・`RhyZyGy`・`ぽっぷん・パーラー`）へ一般化し、ホストが 2 名メンバーのどちらかである場合のみ相方を補完（第三者の `さくゆい体操` 等での誤検出を抑止）
  - `TOPIC_MENTION_TITLE_RE`（`([^\s、。・/／|｜【】「」『』()（）#＃]{2,24})を巡(?:って|る(?:争い|戦い|議論|騒動))`）を追加し、タイトル上で話題言及のみに現れ・他箇所のタイトル共起や `@handle`/チャンネルID 等の強い共演根拠を持たないライバーの平文/ハッシュタグ誤検出を抑止（明示共演タイトル時は維持）
  - 本番 `6,500` 配信・`671` 切り抜き全件に対する差分検証で、**配信真陽性補完 `8` 件・切り抜き誤検出除去 `1` 件（`clip-yvvNTlskuTY`）・意図しない変更 `0` 件** を確認し、`data/streams/rss-streams.yaml` の対象 `8` 件を同期更新
  - `data/golden-set/collab-extraction.json` に 3 ケース（計 `47` ケース）、`extractor.test.ts` に単体テスト 1 件（8 アサーション・計 `121` テスト）、`clips.test.ts` に `refreshAutoSyncedClipMetadata` 回帰テスト 1 件を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 209/209 PASS**）、`pnpm run build` PASS（ローカル `6,496` 配信 / `12,896` エッジ / 越境 `3,356` / `40` インサイト / `sitemap.xml` `19,734` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6500 -> 6496`）
- **次回候補**:
  - Loop B 反映後の `rss-iwJNtPbdQHU`（`ベルアン`）・`rss-rmQWgVXDE7Q` / `rss-FNP6j5k130M` / `rss-t5zrVmAATfM`（`さくゆい`）・`rss--iPEVGTVPOk`（`ChroNoiR`）・`rss-mE5gFrdLI6k`（`咎人`）・`rss-eZ7Cgi8fuUQ`（`Denauth`）・`rss-j3sPkU-OsCo`（`LAN_Nee3s`）および `clip-yvvNTlskuTY`（`meloco-kyoran` 誤検出除去）の本番反映確認
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ拡充検討
  - 新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 138（2027-01-01）— 日次自律ループ: 明示的ユニットコラボ構文の自動抽出（`UNIT_COLLAB_RULES` 14ユニット・12配信補完）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,182` 件・D1切り抜き `672` 件・公開配信 `6,500` 件 / `12,871` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※D1 `submissions` `verified_tier1`・`hold` 2 件 / `pending` 0 件）、`/api/snapshot`（`200`: `43` インサイト・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 137 対象 `rss-iwJNtPbdQHU` / `rss-rmQWgVXDE7Q` / `rss-FNP6j5k130M` / `rss-t5zrVmAATfM` / `rss--iPEVGTVPOk` / `rss-mE5gFrdLI6k` / `rss-eZ7Cgi8fuUQ` / `rss-j3sPkU-OsCo` の本番反映を確認）、`/api/clips`（`200`: `total: 672` 件・`clip-yvvNTlskuTY` の誤検出除去反映確認・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B `5303625...` 等 5 件・Loop C `529765...`）すべて Green。一方、本番 `6,500` 配信のタイトル/概要欄を監査した結果、概要欄が空または 600 文字切り詰めにより個人名・`@handle` が記載されず、タイトルのユニットコラボ表現のみが根拠となっている **12 配信**（`rss-dgEkOz4nw_Q`「with ヴォルタdeリベンジ！」・`rss-FTk0jFUwbME`「。withヴォルタ」・`rss-oYiDdNm2ibw`「新シーズン頭はヴォルタで！！」・`rss-tpk8g4AXllc` / `rss-TsCUF4N3m7c` / `rss-k_KrYizvmoc` / `rss-hfx_L2htN5c`「VΔLZ×すぷれあ」・`rss-pOiCWzWu_1A` / `rss-P178Bp8-ElE` / `rss-Jmy1n59V4UA` / `rss-rgJZJc20aBk` / `rss-2DQcPvdVSqQ`「VOLTACTION×3SKM」/「ヴォルタもすくみも」）で共演メンバーが抽出漏れしていた点を特定
- **抽出・データ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `extractExplicitUnitCollabLiverIds` および固定現役 3 名以上ユニット 14 組の `UNIT_COLLAB_RULES`（`voltaction`, `valz`, `3skm`, `splare`, `krisis`, `by-the-beat`, `rof-mao`, `sanbaka`, `idios`, `oriens`, `dytica`, `speciale`, `ayakaki`, `yoiyume`）を追加し、タイトル限定で ① 異ユニット掛け合わせコラボ構文（`×`/`＆`/`と`/`vs`/`も〜も`/密接カナ連結、ホスト所属必須）および ② ホスト自ユニットの明示同伴構文（`with`/`w/`/`で！！`/`と過ごす` 等）から `status === "active"` メンバーを動的解決して展開
  - 誤検出防止のため、ソロ所属表記（`【城瀬いすみ / すぷれあ / にじさんじ】`）、仮定/回想タイトル（`もしVΔLZで〜`）、サブセット修飾子（`あやかき×すぺしゃーれ女子組` 等）、および音楽・踊ってみた枠（`#3SKM #Magicチャレンジ` 等）をガード
  - 本番 `6,500` 配信・`672` 切り抜き全件照合で **真陽性 `12` 配信の補完・既存削除 `0` 件・切り抜き誤検出 `0` 件** を確認し、ローカル `data/streams/rss-streams.yaml` の対象 `11` 件を同期更新（`rss-dgEkOz4nw_Q` は Loop B の `data:sync-d1` にて自動補完）
  - `data/golden-set/collab-extraction.json` に 3 ケース（計 `50` ケース）、`extractor.test.ts` に単体回帰テスト 1 件（6 アサーション・計 `125` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 213/213 PASS**）、`pnpm run build` PASS（ローカル `6,496` 配信 / `12,896` エッジ / 越境 `3,356` / `40` インサイト / `sitemap.xml` `19,734` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6500 -> 6496`）
- **次回候補**:
  - Loop B 反映後の `rss-dgEkOz4nw_Q`（4 名）・`rss-FTk0jFUwbME`（4 名）・`rss-oYiDdNm2ibw`（4 名）・`rss-tpk8g4AXllc` / `rss-TsCUF4N3m7c` / `rss-k_KrYizvmoc` / `rss-hfx_L2htN5c`（VΔLZ×すぷれあ 7 名）・`rss-pOiCWzWu_1A` / `rss-P178Bp8-ElE` / `rss-Jmy1n59V4UA` / `rss-rgJZJc20aBk` / `rss-2DQcPvdVSqQ`（VOLTACTION×3SKM 7 名）の本番 `/api/snapshot` 反映確認
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ拡充検討
  - 新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 139（2027-01-01）— 日次自律ループ: Poller の後追い概要欄更新（`description` 差分追従）実装＆欠落大型コラボ 3 配信補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,182` 件・D1切り抜き `687` 件・公開配信 `6,500` 件 / `12,871` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2` ※D1 `submissions` `verified_tier1`・`hold` 2 件 / `pending` 0 件）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,628 / 6,500` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 138 対象 12 配信すべての本番反映を確認）、`/api/clips`（`200`: `total: 687` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（Loop B 5 件・Loop A 3 件・Loop C 3 件）すべて Green。一方、年末大型コラボの監査において、① `rss-LQFGIpehXSo`（『元日だよ！にじさんじバスターズ3Dバラエティ番組』・YouTube 公開概要欄に 7 名の共演者 `@handle` 記載済み）が初回取得時の仮概要欄（`サムネイル 笹木咲`）のまま固定されて **6 名欠落**（2 名扱い）、② `rss-WMhpH4k6tC4`（レイン・パターソン Among Us 10 名村・YouTube 公開概要欄に 9 名の共演者 `@handle` 記載済み）が空概要欄のまま固定されて **9 名欠落**（1 名扱い）、③ 同村のえる視点 `rss-hjQzIjss0Xo` も 1 名扱いとなっていた点を確認。根本原因として `workers/poller/src/rss.ts` の `computeDiffEntries` が `title` と `mediaFormat` の変更のみを検知しており、`index.ts` の `SELECT` も `description` を取得していなかったため、配信枠作成後の概要欄追記が D1 へ書き戻されない構造を特定
- **Poller 改善・データ・テスト拡充（`workers/poller/src/rss.ts`, `workers/poller/src/index.ts`, `packages/graph-engine/test/poller.test.ts`, `data/streams/curated-streams.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - `workers/poller/src/rss.ts` に `normalizePollerDescription` と `PollerDiffResult.updatedDescription` を追加し、既存 D1 の `description` が 600 文字以下（キュレーション完全版等を上書きしない安全ガード）かつ RSS の正規化済み概要欄が非空・実質変化した場合に `changeKind: "update"` を発火（空白/改行差のみの場合は書込 0 件を維持）
  - `workers/poller/src/index.ts` の `SELECT`（通常・フォールバック両方）に `description` を追加し、`ON CONFLICT(youtube_video_id) DO UPDATE SET` を `length(excluded.description) > 0 AND length(streams.description) <= 600` ガード付きに強化、完了ログへ `updatedDescription` を出力
  - `packages/graph-engine/test/poller.test.ts` に後追い概要欄補完・仮概要欄更新・空白差スキップ・600 文字超保護・空候補保護の回帰テストを追加
  - YouTube `oEmbed`（HTTP 200）および `watch`（非メン限・チャンネル一致・全共演者記載）を実測検証した 3 配信（`cur-LQFGIpehXSo`: にじさんじバスターズ 8 名 / `cur-WMhpH4k6tC4`: レイン視点 Among Us 10 名 / `cur-hjQzIjss0Xo`: える視点 Among Us 10 名）を `data/streams/curated-streams.yaml` に追加し、`graph.test.ts` に完全参加者保持の回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 214/214 PASS**）、`pnpm run build` PASS（ローカル `6,497` 配信 / `12,896` エッジ / 越境 `3,356` / `sitemap.xml` `19,735` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6500 -> 6497`）
- **次回候補**:
  - Loop B 反映後の `cur-LQFGIpehXSo`（8 名）・`cur-WMhpH4k6tC4`（10 名）・`cur-hjQzIjss0Xo`（10 名）の本番 `/api/snapshot` 反映確認、および `nijina-link-poller` デプロイ後の Cron ログで `updatedDescription` による自動追従動作確認
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ拡充検討
  - 新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 140（2027-01-01）— 日次自律ループ: サムネ/イラスト/Xポスト参照/試聴ボイス宣伝の誤検出ガード強化＆密着`@handle`救済
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,185` 件・D1切り抜き `688` 件・公開配信 `6,503` 件 / `12,969` エッジ / 越境 `3,385` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,621 / 6,503` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 139 対象 `cur-LQFGIpehXSo` `8` 名 / `cur-WMhpH4k6tC4` `10` 名 / `cur-hjQzIjss0Xo` `10` 名の本番反映を確認）、`/api/clips`（`200`: `total: 695` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/units`・`/events`・`/schedule`・`/graph`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（Loop A `53054008305`・Loop C `53053256643`・Loop B `53051227564` 等）すべて Green。一方、本番 `6,503` 配信の抽出精度監査において、① `@handle` を伴わないサムネ制作クレジット（`rss-NDSWkkxdb3k` `サムネイル える様 x frfrharuka`・`rss-wrbIV6eqRYs` `サムネ制作：西園チグサ`・`rss-dKKKAi_Ep0U` `サムネイル：西園チグサ先輩 https://twitter.com/...`・`rss-RAYGV7_xM_w` `サムネ ちぐちゃん @NishizonoChigusa`・`rss-GNHBk6KPbyA` `サムネは @NishizonoChigusa`・`rss-z0SMm6l1oCk` `サムネイルは西園チグサさん！！... @NishizonoChigusa`・`rss-hPqcxUtI2o8` `THUMBNAIL ART: @petragurin`）、② `Illust(Special thanks💕): @Seffyna @Seffyna2434`（`rss-ukMT_or4hdY`）、③ 他ライバー X ポスト参照（`rss-mOQQYoP0NG4` `すこやさんの恋愛取扱説明書 https://x.com/sukosuko_sukoya/status/...`）、④ ソロ ASMR ルート試聴動画のペア商品宣伝（`rss-CLdyf8M69aQ`）による `10` 件の誤検出を発見。また、密着ハンドル `@KoyanagiRou@ItsukiSakyo`（`rss-dcLZfpmjWZk`）で後続ハンドルが境界条件によりスキップされていた構造も特定
- **抽出精度・データ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` 末尾へ非 `@handle`・英語・助詞付きサムネクレジット除去、`Illust(Special thanks...)` クレジット除去、および `<Name>さんの... https://x.com/.../status/...` 参照除去を追加（既存 `浮気判定シート` ガードの後段に配置し `rss-OfqlED9TPLA` 等の再露出ゼロを維持）
  - `extractCollaborators` に `試聴動画` かつ `ルート` タイトル時のソロボイス試聴商品宣伝ガードを追加
  - `extractMentionedCollapsedTagLiverIds` で `@handle1@handle2` の密着連結を空白分割してから照合するよう改善し、`rss-dcLZfpmjWZk` の `sakyo-itsuki` を `@ItsukiSakyo` 由来で確実に維持
  - 本番 `6,503` 配信・切り抜き全件照合で **誤検出 `10` 件・`10` リンク除去（単独化 `7` 件、真陽性削除 `0` 件、意図しない追加 `0` 件、切り抜き差分 `0` 件）** を確認し、`data/streams/rss-streams.yaml` の該当 `6` 件を同期更新、ゴールデンセット `3` ケース（計 `53` ケース）と単体回帰テスト `1` 件（7 アサーション・計 `129` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 218/218 PASS**）、`pnpm run build` PASS（ローカル `6,497` 配信 / `12,895` エッジ / 越境 `3,356` / `40` インサイト / `sitemap.xml` `19,734` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6503 -> 6497`）
- **次回候補**:
  - Loop B 反映後の `rss-NDSWkkxdb3k`・`rss-RAYGV7_xM_w`・`rss-mOQQYoP0NG4`・`rss-dKKKAi_Ep0U`・`rss-GNHBk6KPbyA`・`rss-wrbIV6eqRYs`・`rss-hPqcxUtI2o8`・`rss-z0SMm6l1oCk`・`rss-CLdyf8M69aQ`・`rss-ukMT_or4hdY` の誤検出除去および `rss-dcLZfpmjWZk` の `sakyo-itsuki` 維持の本番 `/api/snapshot` 反映確認
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `chitose-kudou`, `kunai-nakasato`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki` ※前段で公式/本人動画 `H7BroSExQbY`, `Cq1YbSq1CVA`, `x_DTs3fOXiE`, `Veq0XUJdc_o`, `qvUVzOKzu8Y`, `zUJo4QvsQTk`, `1FccobMCnmY`, `n436djQsQog` は確認済み）の実在コラボ・関係性修飾拡充検討
  - 新着配信・非公式切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 141（2027-01-01）— 日次自律ループ: 疎結合帯（`degree = 28〜39`）7名の実在コラボ・デビュー特番・公式切り抜き・関係性修飾拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,187` 件・D1切り抜き `688` 件・公開配信 `6,503` 件 / `12,897` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions` `verified_tier1` 2 件・`pending` 0 件〕）、`/api/snapshot`（`200`: `43` インサイト・`gameTag` `2,628 / 6,503` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 140 誤検出除去対象 10 件の除去反映を確認）、`/api/clips`・`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/units`・`/events`・`/schedule`・`/graph`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B 3 件・Loop A 1 件・Loop C 1 件）すべて Green。また、Loop 140 時点で概要欄空だった `rss-dcLZfpmjWZk` については Loop 139 の Poller `updatedDescription` 追従により D1 側へ `596` 文字が自動補完され、ローカル `data:sync-d1` 上で 5 名全員の抽出復旧を確認。一方、残余疎結合帯（`degree = 28〜39`: `shin-yuya` `28`, `victoria-brightshield` `31`, `riksa-dhirendra` `34`, `kunai-nakasato` `36`, `chitose-kudou` `36`, `tsumugu-kataribe` `37`, `hex-haywire` `38`, `roa-yuzuki` `39`）に、YouTube 公式/本人チャンネルで公開されている実在コラボ・デビュー特番・カバー動画・公式切り抜きが未収録のまま残存していた
- **データ・関係性修飾・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致）を実測検証した公開コラボ・公式企画・カバーMV・公式切り抜き **17 本** を `data/streams/curated-streams.yaml` へ追加（`victoria-brightshield` / `kunai-nakasato` / `claude-clawmark`: `H7BroSExQbY`, `37Lqbyb47xg`, `Qd-roVOz7Ko`, `JyEY8t2Lh00`, `Cq1YbSq1CVA`, `2UMDhXIxT7M` / `chitose-kudou`: `x_DTs3fOXiE` / `shin-yuya`: `Veq0XUJdc_o`, `qvUVzOKzu8Y`, `zUJo4QvsQTk`, `v0KCWE8lI2g`, `hhSgk9k1w10`, `n436djQsQog`, `1FccobMCnmY` / `riksa-dhirendra`: `990Zet-6kec` / `roa-yuzuki`: `LIXLIgcf7TQ` / `hex-haywire`: `e3WhPX9nIl8`）
  - `data/relations/qualifiers.yaml` に上記実共演（TTTデビュー特番・Party Animals TTT初コラボ＆Rabbit & Steel・LOCKDOWN Protocol・『昏迷の味』MV映像制作・はーとふる彼氏吹替/We Were Here/事故物件・アソビ大全罰ゲーム飲酒・Rabbit & Steel体験版・Minecraftノープラン・It Takes Two卒業カウントダウン）の `sourceUrl` 付き関係性修飾 **10 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の主催配信数下限回帰アサーションを更新（`kunai-nakasato: 14→15`, `chitose-kudou: 4→5`, `victoria-brightshield >= 5`〔旧 2〕, `shin-yuya >= 22`〔旧 17〕, `riksa-dhirendra: 10→11`, `hex-haywire: 11→12`, `roa-yuzuki: 25→26`）
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 218/218 PASS**）、`pnpm run build` PASS（ローカル `6,497 → 6,514` 配信 / `12,895` エッジ / 越境 `3,356` / `40` インサイト / `sitemap.xml` `19,751` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6503 -> 6514`）
- **次回候補**:
  - Loop B 反映後の `cur-H7BroSExQbY` 等新規 17 配信および `rss-dcLZfpmjWZk`（Poller 自動補完経由 5 名復旧）の本番 `/api/snapshot` 反映確認
  - 非公式切り抜き `clip-nzicEVaB5MA` における外部 VCR STORY 参加者 `ペトラナイトメア`（`@ptrrr_nightmare`）による `petra-gurin` 誤検出ガード、および新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度点検
  - 残余疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 142（2027-01-01）— 日次自律ループ: 外部参加者 `ペトラナイトメア`（`@ptrrr_nightmare`）による `petra-gurin` 誤検出ガード実装
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,193` 件・D1切り抜き `691` 件・公開配信 `6,520` 件 / `12,915` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 141 対象 `cur-H7BroSExQbY` 5 名および `rss-dcLZfpmjWZk` 5 名の反映を確認）、`/api/clips`（`200`: `total: 688` 件・メン限混入 `0` 件）、`/api/metrics`・`/feed.xml`・`/sitemap.xml`（すべて `200`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（Loop B 3 件・Loop A 1 件・Loop C 1 件）すべて Green。一方、非公式切り抜き `clip-nzicEVaB5MA` において外部 VCR STORY 参加者 `ペトラナイトメア` に対する本文呼称 `ペトラさん` が `petra-gurin`（ペトラ グリン）の短縮エイリアス `ペトラ` に誤一致していた点を特定（他 687 切り抜きおよび全 6,520 配信に同種の外部 VTuber 名衝突がないことも照合確認）
- **抽出精度・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `extractCollaborators` へ外部参加者 `ペトラナイトメア` / `@ptrrr_nightmare` / `Petra Nightmare` ガードを追加。`ペトラ グリン` / `Petra Gurin` / `@Petra_Gurin` の明示がない場合のみ、`ペトラナイトメア` 等と短縮呼称 `ペトラ(?:さん|ちゃん|くん|様|先輩|氏)?` / `\bPetra(?:-?san|-?chan)?\b` を照合対象から除去（`ペトラ グリン` 共起時や通常の `ペトラ` 切り抜きは維持）
  - 本番 `6,520` 配信・`688` 切り抜き全件に対する差分検証で、**配信差分 `0` 件・切り抜き差分 `1` 件（`clip-nzicEVaB5MA`: `lunlun,petra-gurin` → `lunlun`）・意図しない変更 `0` 件** を確認
  - `data/golden-set/collab-extraction.json` に 1 ケース（計 `54` ケース）、`extractor.test.ts` に回帰アサーション 4 件（`clip-nzicEVaB5MA` ガード・`rss-5DAK510SAcc` ハンドル併記ガード・通常 `ペトラ` 維持・`ペトラ グリン` 共起維持、計 `130` テスト）、`clips.test.ts` に `refreshAutoSyncedClipMetadata` 回帰テスト 1 件（計 `15` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 219/219 PASS**）、`pnpm run build` PASS（ローカル `6,514` 配信 / `12,895` エッジ / 越境 `3,356` / `40` インサイト / `sitemap.xml` `19,751` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6520 -> 6514`）
- **次回候補**:
  - Loop B 反映後の `/api/clips` 上の `clip-nzicEVaB5MA`（`["lunlun"]` への単独化）確認、および年越し・正月特番（`rss-RaSjYj4Hv2M` 等）の Poller 概要欄追従反映確認
  - 残余疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と関係性修飾拡充検討
  - 新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 143（2027-01-01）— 日次自律ループ: 深夜ラジオ話題列挙・`#にじ24ラジオ` 企画表記・`#にじさんじサイレン甲子園` の誤検出ガード強化
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,194` 件・D1切り抜き `696` 件・公開配信 `6,520` 件 / `13,008` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/clips`（`200`: `total: 693` 件・メン限混入 `0` 件・Loop 142 対象 `clip-nzicEVaB5MA` の `["lunlun"]` 単独化反映を確認）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（Loop B 3 件・Loop A 1 件・Loop C 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube RSS 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,520` 配信のコラボ抽出監査において、① 猫屋敷美紅の個人深夜ラジオ `rss-Htw6xZc3GJw` の話題列挙（`話したこと：詩乃ちゃん10万人耐久通話/...`）による `shino-yagyu` 誤検出、② `#にじ24ラジオ` 参加枠 `rss-Y67lniLbQAc`（`企画：五木さん @ItsukiSakyo`）および `rss-kWkMmwjI36g`（`#にじ24ラジオ 主催!! ☽ @ItsukiSakyo`）の企画主催者クレジットによる `sakyo-itsuki` 誤検出、③ `#にじさんじサイレン甲子園` 単独投稿 `rss-rPKrGrp5snU`（`全部わたくしです` / `でろーん監督`）による `kaede-higuchi` 誤検出、および `rss-glAroKjVOe4`（`最高の企画 ... ジョー・力一 @JoeRikiichi さん 狂蘭メロコ @MelocoKyoran さん ありがとうございました！`）の大会主催者謝辞による誤検出を特定
- **抽出精度・データ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `extractCollaborators` でタイトルにコラボ/ゲスト/凸待ち/サシ飲み等の明示がない場合に限り、概要欄の `話したこと：...` 話題サマリ行（改行区切りおよび D1 整形後の `皆様こんばんは` / `美紅のノクターにゃルラジオ` 等の区切り前）を照合対象から除去するガードを追加
  - `stripCollabDescriptionBoilerplate` の `#にじ24ラジオ` / 五木左京主催クレジット除去を `企画：五木さん @ItsukiSakyo`・`#にじ24ラジオ 主催!! ☽ @ItsukiSakyo` へ一般化し、あわせて `#にじさんじサイレン甲子園 2024` 主催者謝辞（`ジョー・力一 @JoeRikiichi さん 狂蘭メロコ @MelocoKyoran さん`）の除去ルールを追加
  - `extractCollaborators` に `#にじさんじサイレン甲子園` / `全部わたくし` タイトルかつ `樋口楓` / `@HiguchiKaede` 未明示時の `でろーん監督` ガードを追加
  - 本番 `6,520` 配信・`693` 切り抜き全件に対する差分検証で、**対象 `5` 配信（`rss-Htw6xZc3GJw`, `rss-Y67lniLbQAc`, `rss-kWkMmwjI36g`, `rss-rPKrGrp5snU`, `rss-glAroKjVOe4`）の誤検出除去・意図しない配信変更 `0` 件・切り抜き変更 `0` 件** を確認し、ローカル `data/streams/rss-streams.yaml` の該当 `2` 件（`rss-rPKrGrp5snU`, `rss-glAroKjVOe4`）を更新（D1 側にのみ追従済み概要欄を持つ `rss-Htw6xZc3GJw`, `rss-Y67lniLbQAc`, `rss-kWkMmwjI36g` は Loop B の `data:sync-d1` にて自動反映）
  - `data/golden-set/collab-extraction.json` に `3` ケース（計 `57` ケース）、`extractor.test.ts` に単体回帰テスト `1` 件（`7` アサーション: 個人ラジオ単行/複数行・`#にじ24ラジオ` 企画/主催・サイレン甲子園 2 種・`ゲスト` タイトル時の陽性維持、計 `134` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 223/223 PASS**）、`pnpm run build` PASS（ローカル `6,514` 配信 / `12,895` エッジ / 越境 `3,356` / `40` インサイト / `sitemap.xml` `19,751` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6520 -> 6514`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-Htw6xZc3GJw`（単独化）・`rss-Y67lniLbQAc`（2名化）・`rss-kWkMmwjI36g`（2名化）・`rss-rPKrGrp5snU`（単独化）・`rss-glAroKjVOe4`（単独化）の反映確認
  - `rss-RaSjYj4Hv2M`（`あゆゆ生誕2027`）の概要欄追記追従、および新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 144（2027-01-01）— 日次自律ループ: コンビ愛称・ユニットコラボ構文拡充（`ぽぷぱら`/`るるあみゃ`/`Y4T4男集合`/`VOLTACTION/3SKM`/`Krisis`/`XSOLEIL`/`LazuLight`/`Idios`/`でびちゃん・ドラちゃん`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,197` 件・D1切り抜き `702` 件・公開配信 `6,520` 件 / `13,019` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・メン限混入 `0` 件・Loop 143 対象 `rss-Htw6xZc3GJw` 単独化 / `rss-Y67lniLbQAc` 2名化 / `rss-kWkMmwjI36g` 2名化 / `rss-rPKrGrp5snU` 単独化 / `rss-glAroKjVOe4` 単独化 本番反映を確認）、`/api/clips`（`200`: `total: 696` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/units`・`/events`・`/schedule`・`/graph`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 10 run（Loop B・Loop A・Loop C）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,520` 配信のコラボ抽出監査において、① コンビ略称・愛称の抽出漏れ（`rss-34ud3Tt70Yw` `ぽぷぱらコラボ`・`rss-wPoqxB0JRS0` `るるあみゃ新人二人で踊ってみた`）、② サブユニット `Y4T4男` の抽出漏れ（`rss-0wyfBofVhAw` `Y4T4男初コラボ`・`rss-XOcsfBSEAf8` `Y4T4男集合！...今年振り返り！` ※`振り返` スキップ語による除外）、③ スラッシュ区切りユニットコラボ `VOLTACTION/3SKM`（`rss-7XHpNg3mVaA`）および明示的ユニット企画タイトル（`rss-O7HbOuDcU8E`・`rss-i1eK2qqacy0` `Krisis Word Wolf`、`rss-OjkWkMS5Td0` `XSOLEIL Has Gone...`、`rss-CzyiHg96emA` `LAZULIGHT 3D KEHAIGIRI`、`rss-lZ9JC10u3rs` `#推し色QTTA ... 【Idios】`）の抽出漏れ、④ `でびちゃん` / `ドラちゃん` 表記（`rss-x2qa7COI9u8`・`rss-7DnVCIQCqas`）の抽出漏れ（計 `12` 配信）を特定
- **抽出精度・マスタ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/livers/jp.yaml`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `DUO_COMBO_RULES` に `ぽぷぱら`（`ぽっぷん・パーラー` パターン拡張）と `るるあみゃ`（`lulu-suzuhara` × `kokoro-amamiya`、`titleOnly: true`）を追加
  - `extractExplicitUnitCollabLiverIds` に固定サブユニット `SUBGROUP_COLLAB_RULES`（`Y4T4男`: `onotora`, `daichi-tsukahara`, `rayon`, `eita-kuri`）、`SLASH_UNIT_PAIR_PHRASES`（`VOLTACTION/3SKM` ※切り抜きタグ列挙ガード付）、`UNIT_TITLE_COLLAB_PHRASES`（`Krisis Word Wolf` / `XSOLEIL Has Gone` / `LAZULIGHT 3D` / `推し色QTTA最強決定戦...【Idios】`）を追加し、`集合` を含む場合は `振り返` スキップを解除
  - `stripCollabDescriptionBoilerplate` へ `夜見＆でびちゃんの描き下ろし＆デザインになります` グッズ告知ガードを追加した上で、`data/livers/jp.yaml` の `debidebi-debiru` に `でびちゃん`・`dola` に `ドラちゃん` エイリアスを追加（全 `6,520` 配信・`696` 切り抜き照合で `rena-yorumi` ソロ配信等の誤爆 `0` 件を確認）
  - 本番 `6,520` 配信・`696` 切り抜き全件に対する差分検証で **対象 `12` 配信のコラボ補完・意図しない配信変更 `0` 件・切り抜き変更 `0` 件** を確認し、ローカル `data/streams/rss-streams.yaml` を最新ルールで同期更新
  - `data/golden-set/collab-extraction.json` に `4` ケース（計 `61` ケース）、`extractor.test.ts` に単体回帰テスト `1` 件（`7` アサーション、計 `140` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 228/228 PASS**）、`pnpm run build` PASS（ローカル `6,514` 配信 / `12,879` エッジ / 越境 `3,353` / `41` インサイト / `sitemap.xml` `19,735` URL / メン限混入 `0` 件 / Worker SSR `1,552.88 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6520 -> 6514`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で対象 `12` 配信（`rss-wPoqxB0JRS0`, `rss-34ud3Tt70Yw`, `rss-XOcsfBSEAf8`, `rss-0wyfBofVhAw`, `rss-7XHpNg3mVaA`, `rss-OjkWkMS5Td0`, `rss-O7HbOuDcU8E`, `rss-i1eK2qqacy0`, `rss-CzyiHg96emA`, `rss-lZ9JC10u3rs`, `rss-x2qa7COI9u8`, `rss-7DnVCIQCqas`）の本番反映確認
  - `rss-RaSjYj4Hv2M`（`あゆゆ生誕2027`）の概要欄追記追従、および新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 145（2027-01-01）— 日次自律ループ: Steam URL ゲームタグフォールバック＆`inferGameTag` 拡充（`にじなな`/`マリオスポーツミックス`/`Mage Arena`/`PHOGS!`/`【爆弾解除】`/`Chillas_Art_The_Kidnap`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,232` 件・D1切り抜き `702` 件・公開配信 `6,520` 件 / `13,019` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions`: `verified_tier1` + `hold` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,635 / 6,520` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 144 対象 `12` 配信すべての本番反映を確認）、`/api/clips`（`200`: `total: 702` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（すべて `Loop B`）Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,520` 配信・`702` 切り抜き全件の `inferGameTag` 点検において、① `rss-_hPzG6qw0kc` が概要欄 `Game: https://store.steampowered.com/app/2593900/Chillas_Art_The_Kidnap/` のみ記載していたため `誘拐事件` 未分類となっていた点、② `cur-kSL7j16lENc`（`【爆弾解除 】ししょーがいれば...`）が `Keep Talking and Nobody Explodes` 未分類、`cur-knlAAaEPJeE`（`【マリオスポーツミックス】...`）が未分類、③ `にじなな` / `NIJISANJI 7 Colors Card Game` 関連（配信 `6` 件・切り抜き `3` 件）、切り抜き `clip-xU_sWthvHgQ`（`PHOGS!`）・`clip-qh6riCLe3V4`（`Mage Arena`）が未分類となっていた点を特定
- **ゲームタグ・テスト改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `inferGameTagFromDescription` に `EXPLICIT_STEAM_GAME_URL_RE` を追加し、`Game: https://store.steampowered.com/app/...` 形式の明示 Steam ストア URL からも安全にゲームタグを推論できるよう改善
  - `GAME_TAG_RULES` に `NIJISANJI 7 Colors Card Game`・`マリオスポーツミックス`・`Mage Arena`・`PHOGS!` を追加し、`誘拐事件` に `chillas?_?art_?the_?kidnap\b`、`Keep Talking and Nobody Explodes` に括弧限定 `(?:【|\[)\s*爆弾解除\s*(?:】|\])` を追加
  - 本番 `6,520` 配信・`702` 切り抜き全件照合で **配信 `+9` 件・切り抜き `+5` 件のゲームタグ補完（既存変更・誤検出 `0` 件）** を確認し、`extractor.test.ts`（`140` テスト）および `clips.test.ts`（`16` テスト）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 230/230 PASS**）、`pnpm run build` PASS（ローカル `6,514` 配信 / `12,879` エッジ / 越境 `3,353` / `41` インサイト / `sitemap.xml` `19,735` URL / メン限混入 `0` 件 / Worker SSR `1,553.60 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6520 -> 6514`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot`・`/api/clips` 上で `NIJISANJI 7 Colors Card Game`（`rss-7U_mdvy8d8w` 等 6 配信・`clip-qUZW9EYddBc` 等 3 切り抜き）・`cur-kSL7j16lENc`（`Keep Talking and Nobody Explodes`）・`cur-knlAAaEPJeE`（`マリオスポーツミックス`）・`rss-_hPzG6qw0kc`（`誘拐事件`）・`clip-xU_sWthvHgQ`（`PHOGS!`）・`clip-qh6riCLe3V4`（`Mage Arena`）の本番反映確認
  - `rss-RaSjYj4Hv2M`（`あゆゆ生誕2027`）の概要欄追記追従、および新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 146（2027-01-01）— 日次自律ループ: 疎結合帯（`degree = 28〜39`）6名の実在コラボ19配信・関係性修飾12件拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,232` 件・D1切り抜き `702` 件・公開配信 `6,520` 件 / `13,019` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,644 / 6,520` 件・メン限混入 `0` 件・ゼロ配信ライバー `0` 名・Loop 145 対象 `rss-7U_mdvy8d8w` `NIJISANJI 7 Colors Card Game` / `cur-kSL7j16lENc` `Keep Talking and Nobody Explodes` / `cur-knlAAaEPJeE` `マリオスポーツミックス` / `rss-_hPzG6qw0kc` `誘拐事件` の本番反映を確認）、`/api/clips`（`200`: `total: 702` 件・メン限混入 `0` 件・`clip-qUZW9EYddBc` / `clip-xU_sWthvHgQ` / `clip-qh6riCLe3V4` 反映確認）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（`Loop C` `53093580855`・`Loop B` `53091239259` 等 10 run）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、疎結合帯 `degree = 28〜39` の 6 名（`shin-yuya` `28`, `victoria-brightshield` `31`, `riksa-dhirendra` `34`, `kunai-nakasato` `36`, `hex-haywire` `38`, `roa-yuzuki` `39`）について YouTube チャンネル公開リストを監査し、本人チャンネル公開済みの実在コラボ配信 **19 本** および未付与の関係性修飾 **12 件** が未収録のまま残存していた点を特定
- **データ・関係性修飾・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・本人チャンネル一致）を実測検証した公開コラボ配信 **19 本** を `data/streams/curated-streams.yaml` へ追加（`shin-yuya`: KR闇鍋オフコラボ `BLjkZNN-R_o`・出雲霞コラボ `W1uf0s1c5l0`・ハナ・マキア Fall Guys `p0p5438gK2A`・#YUNIBO Apex `ClzVd9eW--I` / `uhO-aYdyh_g`、`victoria-brightshield`: Chained Together `_41Qa5uf3qk`・The Quarry w/Kunai `2VKmW7Dr0A8` / `I-yU5zSisFQ`・A Way Out w/Kunai `xz8Ea6-WDJQ`・TTT半年記念 `48kifByI804`、`riksa-dhirendra`: ID 10名 Goose Goose Duck `Ht4Qhajrc5c`、`kunai-nakasato`: Dinkum `RmQedFJT7tM`・Lethal Company `GocsgINw4eU`、`hex-haywire`: w/Meloco `hBoixvCZqPg` / `VkjpSm7qMTc` / `Y0j7Mt14_aE`・The Past Within w/Enna `q0XS1MTtHPY`、`roa-yuzuki`: ろあるまりん Fall Guys `iP1UH6Rf_iw` / Human Fall Flat `An3FZrKzZlM`）
  - `data/relations/qualifiers.yaml` に上記実共演（KR闇鍋オフコラボ `gaon`、Chained Together `reimu-endou` / `enna-alouette` / `maria-marionette`、TTT半年記念 `claude-clawmark`、Dinkum `vantacrow-bringer`、ID Goose Goose Duck `derem-kado` / `nagisa-arcinia` / `layla-alstroemeria` / `reza-avanluna` / `hyona-elatiora`）の `sourceUrl` 付き関係性修飾 **12 件** を追加
  - `packages/graph-engine/test/graph.test.ts` の主催配信数下限回帰アサーション（`kunai-nakasato: 15→17`, `victoria-brightshield: 5→10`, `shin-yuya: 22→28`, `riksa-dhirendra: 11→12`, `hex-haywire: 12→16`, `roa-yuzuki: 26→28`）および新規キュレーション配信の参加者保持テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 230/230 PASS**）、`pnpm run build` PASS（ローカル `6,514 → 6,533` 配信 / `12,879` エッジ / 越境 `3,353` / `41` インサイト / `sitemap.xml` `19,754` URL / メン限混入 `0` 件 / Worker SSR `1,553.60 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6520 -> 6533`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で新規 `19` 配信・関係性修飾 `12` 件の本番反映、および `shin-yuya`（`own: 28`）・`victoria-brightshield`（`own: 10`）・`kunai-nakasato`（`own: 17`）・`hex-haywire`（`own: 16`）・`roa-yuzuki`（`own: 28`）・`riksa-dhirendra`（`own: 12`）の共有配信増加確認
  - 新着配信・切り抜きに対する `inferGameTag`（例: `cur-c0iU448C4Ro` 以外の未分類ゲーム `Rabbit & Steel` / `LOCKDOWN Protocol` / `Deceit` / `凶寓` 等）およびコラボ抽出精度の継続点検
  - `rss-RaSjYj4Hv2M`（`あゆゆ生誕2027`）の概要欄追記追従、疎結合帯の未開拓エッジ探索、および D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 147（2027-01-01）— 日次自律ループ: `MAIMOTO＆RIKIICHI` / 切り詰め `舞元力一グ` グッズ告知ガード＆`inferGameTag` 12ゲーム拡充（`Rabbit and Steel` / `LOCKDOWN Protocol` / `・ゲーム :` 等 14 配信補完）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,232` 件・D1切り抜き `702` 件・公開配信 `6,539` 件 / `13,019` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions`: `verified_tier1` + `hold` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,654 / 6,539` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 146 対象 `cur-BLjkZNN-R_o` / `cur-_41Qa5uf3qk` / `cur-Ht4Qhajrc5c` / `cur-RmQedFJT7tM` / `cur-hBoixvCZqPg` / `cur-iP1UH6Rf_iw` の反映および `shin-yuya` `own: 28` / `victoria-brightshield` `own: 10` / `kunai-nakasato` `own: 17` / `hex-haywire` `own: 16` / `roa-yuzuki` `own: 28` / `riksa-dhirendra` `own: 12` 反映を確認）、`/api/clips`（`200`: `total: 702` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 10 run（Loop B・Loop A・Loop C）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,539` 配信の監査において、① ジョー・力一ソロ配信 `rss-GUf68oc4lA0`（`空昼ブランコ #114`）および `rss-c3TO4ZOJsn4`（`マジの夜勤事件 2026年末`）が D1 追従概要欄の `MAIMOTO＆RIKIICHIグッズ` および 600 文字切り詰め末尾の `舞元力一グ` により `maimoto-keisuke` を誤検出していた点、② `inferGameTag` で Loop 146 次回候補の `Rabbit & Steel`（`cur-Cq1YbSq1CVA`）・`LOCKDOWN Protocol`（`cur-2UMDhXIxT7M`、および概要欄 `・ゲーム : LOCKDOWN Protocol` 記載の `rss-_gR2uSiW20s`）・`Deceit`（`cur-tZXbeTxxAGg`）・`凶寓`（`cur-wtQnBPOtsXs`）を含む計 `14` 件の実ゲーム配信が未分類となっていた点を特定
- **抽出・ゲームタグ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` の `舞元力一グッズ` ガードを `MAIMOTO＆RIKIICHIグッズ` および 600 文字切り詰め `舞元力一グ(?:ッズ...)?` へ拡張し、実コラボ（`ラジオ「舞元力一」#91` 等）は維持したままソロ配信 `2` 件の誤検出を除去
  - `EXPLICIT_PLAYING_GAME_RE` に `・\s*ゲーム\s*[：:]`（`・ゲーム : LOCKDOWN Protocol` 等、次行演者ラベル `社築先輩 : @...` 手前で境界停止）を追加
  - `GAME_TAG_RULES` に `Rabbit and Steel`・`LOCKDOWN Protocol`・`Deceit`・`凶寓`・`The Quarry`・`Human: Fall Flat`・`The Past Within`・`Tick Tock: A Tale for Two`・`事故物件`（括弧/コロン限定）・`はーとふる彼氏`・`DJMAX`・`FOOTSIES` の `12` ルールを追加
  - 本番 `6,539` 配信・`702` 切り抜き全件照合で **誤コラボ除去 `2` 件（`rss-GUf68oc4lA0`, `rss-c3TO4ZOJsn4`）・ゲームタグ補完 `+14` 件（既存変更 `0` 件・誤検出 `0` 件・意図しない配信変更 `0` 件）** を確認し、ゴールデンセット `1` ケース（計 `62` ケース）と単体回帰テスト（`extractor.test.ts` 計 `142` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 232/232 PASS**）、`pnpm run build` PASS（ローカル `6,533` 配信 / `12,879` エッジ / 越境 `3,353` / `41` インサイト / `gameTag` `2,686` 件 / `sitemap.xml` `19,754` URL / メン限混入 `0` 件 / Worker SSR `1,554.33 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6539 -> 6533`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-GUf68oc4lA0` / `rss-c3TO4ZOJsn4` の単独化（`["rikiichi-joe"]`）および `rss-_gR2uSiW20s` / `cur-2UMDhXIxT7M`（`LOCKDOWN Protocol`）・`cur-Cq1YbSq1CVA`（`Rabbit and Steel`）・`cur-tZXbeTxxAGg`（`Deceit`）・`cur-wtQnBPOtsXs`（`凶寓`）等 14 件のゲームタグ反映確認
  - `rss-RaSjYj4Hv2M`（`あゆゆ生誕2027`）の概要欄追記追従、および新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 148（2027-01-01）— 日次自律ループ: 装飾サムネ`Rin_kk`/`ボクラノヨル`誤検出ガード＆`らぶスノ`/`ロリコロール`DanceMV/`KNT`/`ひばり`/`皇先輩`コラボ抽出補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,232` 件・D1切り抜き `702` 件・公開配信 `6,539` 件 / `13,019` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,668 / 6,539` 件・メン限混入 `0` 件・Loop 147 対象 `rss-GUf68oc4lA0`・`rss-c3TO4ZOJsn4` 単独化および `rss-_gR2uSiW20s` / `cur-2UMDhXIxT7M` / `cur-Cq1YbSq1CVA` / `cur-tZXbeTxxAGg` / `cur-wtQnBPOtsXs` のゲームタグ反映を確認）、`/api/clips`（`200`: `total: 702` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 10 run（Loop B・Loop A・Loop C）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,539` 配信の全件コラボ抽出監査において、① `rss-7y98ssNbl9Y`（倉持めると『絶対遵守』）が D1 追従概要欄の `☽ 素敵なサムネ ☽ Rin_kk. 様` により `rin-shizuka` を誤検出していた点（装飾記号区切りおよび 3 文字以下 ASCII 境界の `_` 未考慮）、② `rss-LXwoY1aWBaM`（愛園愛美『#ボクラノヨル #らぶスノ で #踊ってみた』）が原曲参照「めるとちゃんの曲を…」により `meruto-kuramochi` を誤検出しつつ、ユニット `らぶスノ` 相方の `tomoe-shirayuki` を欠落していた点（`rss-da0JvdWFfbs` も同様）、③ `rss-tAyxL75zXFo`（`w/ ひばり`）・`rss-_WXPcECJ3S8`（`w/KNT`）・`rss-OkkBA8EHusQ`（`皇先輩`）で無曖昧エイリアスが未登録だった点、④ `rss-kI7klHpkhXY`（`【DanceMV】いただきハート×ルート｜ロリコロール`）で `kokoro-amamiya`・`luis-cammy` が欠落していた点を特定
- **抽出・マスタ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/livers/jp.yaml`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` に記号区切り装飾サムネ/イラストクレジット除去（`素敵なサムネ ☽ ... 様`）を追加し、`matchesCandidateName` の 3 文字以下 ASCII 境界を `[^a-zA-Z0-9_]` へ厳格化して `Rin_kk` 誤爆を防止
  - `#?ボクラノヨル` の他ライバー踊ってみた原曲言及ガードを追加し、`DUO_COMBO_RULES` に `らぶスノ`（`manami-aizono` × `tomoe-shirayuki`）を追加
  - `MUSIC_UNIT_MV_RULES` に `ロリコロール`（`kokoro-amamiya` / `lain-paterson` / `luis-cammy`、`DanceMV`/`MV`/`オリジナル曲` 限定・`練習`/`ソロ` 除外）を追加し、`data/livers/jp.yaml` の `aliases` に `KNT`（`kanato-fura`）・`ひばり`（`hibari-watarai`）・`皇先輩`（`reo-sumeragi`）を追加
  - 本番 `6,539` 配信・切り抜き照合で **誤検出 `2` 件除去（`rss-7y98ssNbl9Y`, `rss-LXwoY1aWBaM`）・コラボ補完 `6` 配信（`rss-LXwoY1aWBaM`, `rss-da0JvdWFfbs`, `rss-tAyxL75zXFo`, `rss-_WXPcECJ3S8`, `rss-OkkBA8EHusQ`, `rss-kI7klHpkhXY`）・意図しない配信/切り抜き変更 `0` 件** を確認し、ローカル `data/streams/rss-streams.yaml`（`rss-6RgXf0XuER4` 含む `7` 件）を同期更新
  - `data/golden-set/collab-extraction.json` に `4` ケース（計 `66` ケース）、`extractor.test.ts` に単体回帰テスト `1` 件（`7` アサーション、計 `147` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **10/10 files 237/237 PASS**）、`pnpm run build` PASS（ローカル `6,533` 配信 / `12,879` エッジ / 越境 `3,353` / `40` インサイト / `gameTag` `2,686` 件 / `sitemap.xml` `19,754` URL / メン限混入 `0` 件 / Worker SSR `1,554.33 kB`・クライアントエントリ `451.37 kB`・gzip `128.79 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6539 -> 6533`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-7y98ssNbl9Y`（単独化）・`rss-LXwoY1aWBaM`（`manami-aizono` + `tomoe-shirayuki`）・`rss-da0JvdWFfbs`・`rss-tAyxL75zXFo`・`rss-_WXPcECJ3S8`・`rss-OkkBA8EHusQ`・`rss-kI7klHpkhXY` の本番反映確認
  - 新着配信・切り抜きに対する `inferGameTag`（例: `Woodo` 以外の `Moldwasher` / `IGNITED ENTRY` / `Astrophobia` 等は既存対応済み、未分類ゲームタイトル定期監査）およびコラボ抽出精度の継続点検
  - `rss-RaSjYj4Hv2M`（`あゆゆ生誕2027`）の概要欄追記追従、疎結合帯の未開拓エッジ探索、および D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 149（2027-01-01）— 日次自律ループ: `@handle` 制作スタッフクレジット誤検出ガード（編集/MIX/Illust）＆助詞前接ひらがな敬称（`とぷりんちゃん`）・`4人で`+`ラストすぷれあ`補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,266` 件・D1切り抜き `704` 件・公開配信 `6,539` 件 / `13,018` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,668 / 6,539` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 148 対象 `rss-7y98ssNbl9Y` 単独化および `rss-LXwoY1aWBaM`・`rss-da0JvdWFfbs`・`rss-tAyxL75zXFo`・`rss-_WXPcECJ3S8`・`rss-OkkBA8EHusQ`・`rss-kI7klHpkhXY` の本番反映を確認）、`/api/clips`（`200`: `total: 704` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（Loop B・Loop C）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,539` 配信・`704` 切り抜き全件のコラボ抽出監査において、① `@handle` 表記の舞台裏制作クレジット（`rss-eb6X-Ejox28`・`rss-_WuGsirGDcI` `編集：@ShiroseIsumi`、`rss-T1u67tslYTA` `MIXミックス: @ZealGinjoka`、`rss-HZb5Q-9QFdA` `Illust: @SoNagi`、`rss-TcLkHw8teYU` `▾Illust 轟京子 @TodorokiKyoko`、`rss-bFPctUgIvjg` `❏■Illustration➠轟京子 @TodorokiKyoko`、`rss-bqQ11q8jkzY` `illust : @YangNari`、`rss-H9PPtvpOT0Q` `Illustration：양나리 (@NariYang2434)`）により `8` 配信で非共演の制作担当ライバーが誤検出されていた点、② 助詞 `と` が直前に付いた短尺ひらがな敬称 `とぷりんちゃん`（`rss-5ZHCUlXvb8w`）が `(?<!ALL_JA_CHAR_CLASS)` 境界に阻まれ `purin-lala-mode` を抽出漏れしていた点、③ `rss-kTdseqmKD6M`（`【 R.E.P.O. 】４人でお年玉かっさらいにいくぞ！！！！`、概要欄 `2026ラストすぷれあ`）で `splare` 他 3 名が抽出漏れしていた点を特定
- **抽出精度・データ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` に `@handle` 付き制作スタッフクレジット除去（`編集`/`動画編集`/`MIXミックス`/`MIX`/`Mix`/`Illustration`/`Illust`、他ラベル横断防止境界付き）を追加（`chorus` や `Vocals` 併記コラボは維持）
  - `matchesCandidateName` の 2〜4 文字純ひらがな分岐へ `(?<=[とやも])${escaped}(?=${JAPANESE_HONORIFICS})` を追加し、`とぷりんちゃん` 等を誤爆ゼロで救済
  - `extractExplicitUnitCollabLiverIds` へホスト自ユニット人数（`4人で`/`４人で`）＋ `(?:20\d{2}\s*)?ラスト<unit>` 条件を追加し、`rss-kTdseqmKD6M` から `splare` 全 4 名を抽出
  - 本番 `6,539` 配信・`704` 切り抜き全件照合で **誤検出 `8` 配信除去・コラボ補完 `2` 配信（`rss-5ZHCUlXvb8w`, `rss-kTdseqmKD6M`）・意図しない配信/切り抜き変更 `0` 件** を確認し、`data/streams/rss-streams.yaml` の該当 `10` 件を同期更新、ゴールデンセット `3` ケース（計 `69` ケース）と単体回帰テスト `1` 件（`6` アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 245/245 PASS**）、`pnpm run build` PASS（ローカル `6,533` 配信 / `12,879` エッジ / 越境 `3,353` / `40` インサイト / `sitemap.xml` `19,755` URL / メン限混入 `0` 件 / Worker SSR `1,568.21 kB`・クライアントエントリ `466.19 kB`・gzip `131.01 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6539 -> 6533`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-kTdseqmKD6M`（`splare` 4 名）・`rss-5ZHCUlXvb8w`（`purin-lala-mode` 追加 3 名）および制作クレジット誤検出除去 8 件（`rss-eb6X-Ejox28`, `rss-_WuGsirGDcI`, `rss-TcLkHw8teYU`, `rss-HZb5Q-9QFdA`, `rss-T1u67tslYTA`, `rss-bFPctUgIvjg`, `rss-bqQ11q8jkzY`, `rss-H9PPtvpOT0Q`）の本番反映確認
  - `inferGameTag` 未分類タイトル・明示ラベル補完（`ToHeart`・`I'm on Observation Duty`・`Japanese Ramen Simulator`・`MIMESIS`・`遊んだゲーム 【ドキドキサバイバル 海辺のsecret】`・`Nintendo Switch Resort` 等）および `rss-RaSjYj4Hv2M` 概要欄追従点検
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 150（2027-01-01）— 日次自律ループ: `inferGameTag` 新規 5 タイトル＋明示ラベル／単一 Steam 枠ブロック／ハッシュタグ補完（11 配信）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,280` 件・D1切り抜き `709` 件・公開配信 `6,539` 件 / `13,023` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,667 / 6,539` 件・メン限混入 `0` 件・Loop 149 対象 `rss-kTdseqmKD6M`・`rss-5ZHCUlXvb8w` および制作クレジット誤検出除去 `8` 件の本番反映を確認）、`/api/live`（`200`: 配信中 `17` 件・予定 `25` 件）・`/api/clips`（`200`: `total: 709` 件）・`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）。未解決 Issue は `#18`（`9acb5f0` 時点の `/live` モバイル横溢れ検知・直後の `47e5dfc` ＆ Loop B `53122458769` 成功で本番復旧済み）1 件のみ。なお `rss-RaSjYj4Hv2M` 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,539` 配信の `inferGameTag` 監査において、① `rss-mE5gFrdLI6k`（`プレイしたゲーム ToHeart`）・`rss-tGN3P2eIBak`（`遊んだゲーム 【ドキドキサバイバル 海辺のsecret】PS2`）・`rss-7EgpjbeDsBE` / `rss-Eym5bqOGfdU`（`今回利用させていただいたゲームはこちら 「I'm on Observation Duty...」`）の無コロン/新規ゲーム表記漏れ、② `rss-HApRrT2_LKA`（`【Nintendo Switch Resort】`）の表記揺れ漏れ、③ `rss--LjZp06LOe0`・`rss-Rvgrt0fTwvk`・`rss-8CY4lNqRnd8`・`rss-ojfskffwRKA`（区切り枠内単一 Steam URL ブロック）および `rss-WtCjxhpE-78`（`#japaneseramensimulator`）・`rss-xvCWTIXQ3Bo`（`『夜勤事件』`）の `11` 配信が未分類だった点を特定
- **ゲームタグ抽出・テスト改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `GAME_TAG_RULES` の `Nintendo Switch Sports` を `Nintendo Switch Resort` 対応へ拡張し、`ToHeart`・`I'm on Observation Duty`・`ドキドキサバイバル`・`Santa Simulator`・括弧限定 `夜勤事件`（`マジの夜勤事件` 雑談枠誤爆防止）を追加
  - `EXPLICIT_PLAYING_GAME_RE` へ `プレイしたゲーム`・`遊んだゲーム`・`今回利用させていただいたゲーム(?:はこちら)?`（空白区切り対応）を追加し、`EXPLICIT_DESC_GAME_HASHTAG_RE` へ `japaneseramensimulator` を追加
  - `inferGameTagFromDescription` へ「概要欄内の Steam URL が 1 件のみ、かつ `====` / `୨୧┈┈୨୧` 枠内にゲーム名＋Steam URL がある」場合のみ照合する `FRAMED_STEAM_BLOCK_RE` を追加（複数ゲーム列挙の `rss-rgPEA7_QRzo` 等や雑談の `rss-LcYeArUXTNw` は除外維持）
  - 本番 `6,539` 配信・`709` 切り抜き全件照合で **新規ゲームタグ補完 `+11` 件・既存タグ変更 `0` 件・誤検出 `0` 件** を確認し、`extractor.test.ts` に単体回帰テスト 1 件（`10` アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 246/246 PASS**）、`pnpm run build` PASS（ローカル `6,533` 配信 / `12,879` エッジ / 越境 `3,353` / `40` インサイト / `gameTag` `2,695` 件 / `sitemap.xml` `19,755` URL / メン限混入 `0` 件 / Worker SSR `1,569.36 kB`・クライアントエントリ `466.04 kB`・gzip `130.99 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6539 -> 6533`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で対象 `11` 配信（`rss-mE5gFrdLI6k` `ToHeart`・`rss-7EgpjbeDsBE` / `rss-Eym5bqOGfdU` `I'm on Observation Duty`・`rss-tGN3P2eIBak` `ドキドキサバイバル`・`rss-HApRrT2_LKA` `Nintendo Switch Sports`・`rss--LjZp06LOe0` / `rss-WtCjxhpE-78` `Japanese Ramen Simulator`・`rss-Rvgrt0fTwvk` `MIMESIS`・`rss-8CY4lNqRnd8` `Street Fighter 6`・`rss-ojfskffwRKA` `Santa Simulator`・`rss-xvCWTIXQ3Bo` `夜勤事件`）の本番反映確認
  - `/live` ページおよび新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 残余疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 151（2027-01-01）— 日次自律ループ: 疎結合帯（`degree = 28〜39`）実在コラボ 18 配信・関係性修飾 12 件拡充＆ Issue `#18` クローズ整理
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,293` 件・D1切り抜き `717` 件・公開配信 `6,539` 件 / `13,023` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,674 / 6,539` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 150 対象 `11` 配信すべての本番反映を確認）、`/api/live`（`200`: 配信中 `18` 件・予定 `32` 件）・`/api/clips`（`200`: `total: 718` 件、`limit=200` メン限混入 `0` 件）・`/api/metrics`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）、直近 Loop B（`53127995291`・`53122458769`）・Loop A・Loop C すべて Green。オープン Issue `#18`（`9acb5f0` 時点の自動ロールバック起票分）は後続 `47e5dfc`（`53122458769`）および `4631247`（`53127995291`）で復旧済みのため確認の上クローズ整理。なお `rss-RaSjYj4Hv2M` の概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、疎結合帯（`degree = 28〜39`：`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `hex-haywire`, `roa-yuzuki`）について YouTube 公開配信を精査し、本人・共演者・公式チャンネル公開済みの実在コラボ `18` 本および未登録の関係性修飾 `12` 件を特定した
- **データ・関係性修飾・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・チャンネル一致）を実測検証した公開コラボ配信・大型特番 **18 本**（`539 → 557` 件）を `data/streams/curated-streams.yaml` へ追加（`victoria-brightshield`: `GSCO-drdsBQ`, `UBwM_XFxGRI`, `ZtnOHPWZ1aM`, `jzEej10XJGI` / `shu-yamino`: `WHr2phbljQ0` / `kunai-nakasato`: `oO5qw1QE4yY`, `DPWTySs6DU0` / `enna-alouette`: `zUMc47dR0XE` / `roa-yuzuki`: `lkx_UCS5VzA` / `debidebi-debiru`: `ZzrhC2AEl4o` / `shin-yuya`: `ccqjHbFbPDk` / `suha-min`: `VOWMhPPxckY` / `riksa-dhirendra`: `orGPIIZ-zBM`, `HU20ellMOWs`, `kUGyJDvDUsg`, `qH9uRjKzx5g`, `CHeRiZDwAvQ` / 公式特番『にじさんじ学院24時 最強クラス決定戦 完全版』`XGdqUJ_BcuA` 29 名 ※年齢制限 `LOGIN_REQUIRED` だった `P1cjjeg9gNc` は除外）
  - `data/relations/qualifiers.yaml` に上記実共演（EN 新年雀魂コラボ・Lethal Company 4人コラボ・Chit Chat Chantai 第4回・A Way Out 協力・ID マイクラ・KR We Were Here / LoL コラボ・あくまいくら）の `sourceUrl` 付き関係性修飾 **12 件**（`850 → 862` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` の主催配信数下限回帰アサーション（`kunai-nakasato: 17→19`, `victoria-brightshield: 10→14`, `shin-yuya: 28→29`, `riksa-dhirendra: 12→17`, `roa-yuzuki: 28→29`）および `cur-XGdqUJ_BcuA` / `cur-ZtnOHPWZ1aM` / `cur-lkx_UCS5VzA` / `cur-HU20ellMOWs` の参加者保持テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 246/246 PASS**）、`pnpm run build` PASS（ローカル `6,533 → 6,551` 配信 / ローカルエッジ `12,879 → 12,910` / 越境 `3,353` / `40` インサイト / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,569.36 kB`・クライアントエントリ `466.04 kB`・gzip `130.99 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6539 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で新規 `18` 配信（`cur-XGdqUJ_BcuA`・`cur-ZtnOHPWZ1aM`・`cur-lkx_UCS5VzA`・`cur-HU20ellMOWs`・`cur-ccqjHbFbPDk` 等）および関係性修飾 `12` 件の本番反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` / コラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）のさらなる他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 152（2027-01-01）— 日次自律ループ: `inferGameTag` 新規タイトル（`1/8192`/`ウラヤマ`/`Rust`）＆単一 Steam URL / 指差しラベル補完（6 配信＋ライブ枠）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,307` 件・D1切り抜き `719` 件・公開配信 `6,557` 件 / `13,052` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,683 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 151 対象 `cur-XGdqUJ_BcuA` `29` 名 / `cur-ZtnOHPWZ1aM` `4` 名 / `cur-lkx_UCS5VzA` `2` 名 / `cur-HU20ellMOWs` `3` 名 / `cur-ccqjHbFbPDk` `2` 名の本番反映を確認）、`/api/live`（`200`: 配信中 `19` 件・予定 `35` 件）・`/api/clips`（`200`: `total: 719` 件・メン限混入 `0` 件）・`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 3 run（すべて `Loop B`）Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,557` 配信および `/api/live` の `inferGameTag` 監査において、① `1/8192`（`rss-wqFCtNp2Ml0`・`rss--WF-5aYiPgI` および配信中 `yt--WF-5aYiPgI`）・`にじらす`（`rss-MUnHn19CcT0` `Rust`）が `GAME_TAG_RULES` 未登録だった点、② `rss-TK-yLp1j5Oo`（`ウラヤマ☟ https://store.steampowered.com/app/2939550/_/`）・`rss-_Z877Kiwvlo`（`https://store.steampowered.com/app/4968640/`）・`rss-x6RztT1chBE`（`https://store.steampowered.com/app/3948460/_/`）の単一 Steam URL / 指差しラベル表記が未分類だった点を特定
- **ゲームタグ抽出・テスト改善（`packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `GAME_TAG_RULES` に `1/8192`・`ウラヤマ`・`Rust`（`にじらす`/`にじRUST`/`【Rust】`・大文字境界限定 `RUST`）を追加（ポケモン色違い確率 `1/8192` や英語 `"shake off the rust"` の誤検出を回避）
  - `inferGameTagFromDescription` の単一 Steam URL ブロックへ `STEAM_POINTER_LABEL_RE`（`ウラヤマ☟ ...` 等）と `STEAM_APP_ID_GAME_TAGS`（`2939550`: `ウラヤマ`, `3948460`: `妹に運転を教える`, `4968640`: `Japanese Ramen Simulator`）を追加し、`やるかも|やる予定|プレイ予定` 前置（`rss-LcYeArUXTNw` 等）を除外
  - 本番 `6,557` 配信全件照合で **新規ゲームタグ補完 `+6` 件（`rss-wqFCtNp2Ml0`, `rss--WF-5aYiPgI`, `rss-_Z877Kiwvlo`, `rss-x6RztT1chBE`, `rss-TK-yLp1j5Oo`, `rss-MUnHn19CcT0`）・既存タグ変更 `0` 件・誤検出 `0` 件** を確認し、`extractor.test.ts` に単体回帰テスト 1 件（`10` アサーション）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 247/247 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `40` インサイト / `gameTag` `2,711` 件 / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / クライアントエントリ `466.04 kB`・gzip `130.99 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot`・`/api/live` 上で `rss-wqFCtNp2Ml0` / `rss--WF-5aYiPgI`（`1/8192`）・`rss-TK-yLp1j5Oo`（`ウラヤマ`）・`rss-MUnHn19CcT0`（`Rust`）・`rss-_Z877Kiwvlo`（`Japanese Ramen Simulator`）・`rss-x6RztT1chBE`（`妹に運転を教える`）の本番反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` / コラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の実在コラボ・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 153（2027-01-01）— 日次自律ループ: `/live` ページ UX 改善（ゲームタグ絞り込み・配信予定全件展開・未登録時マイ推し導線）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,320` 件・D1切り抜き `721` 件・公開配信 `6,557` 件 / `13,052` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,684 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 152 対象 `rss-wqFCtNp2Ml0` / `rss--WF-5aYiPgI` `1/8192`・`rss-TK-yLp1j5Oo` `ウラヤマ`・`rss-MUnHn19CcT0` `Rust`・`rss-_Z877Kiwvlo` `Japanese Ramen Simulator`・`rss-x6RztT1chBE` `妹に運転を教える` の本番反映を確認）、`/api/live`（`200`: 配信中 `27〜28` 件・予定 `29` 件・メン限混入 `0` 件）・`/api/clips`（`200`: `total: 721` 件、`limit=200` メン限混入 `0` 件）・`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 4 run（`Loop B`）・`Loop A` 3 run・`Loop C` 3 run すべて Green（`53122251034` は `47e5dfc` にて解消済み）。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、`/live`（`apps/web/src/pages/LivePage.tsx`）を監査した結果、① 配信予定が `rawUpcoming` に `29` 件あるにもかかわらず `.slice(0, 12)` で固定打ち切りされ残り `17` 件を表示する手段も総件数表示もなかった点、② `LiveStreamItem` に `gameTag` があるにもかかわらずゲーム別クイック絞り込みチップがなかった点、③ マイ推し未登録（`oshiIds.length === 0`）状態でも `推し圏内のみ (0名)` トグルが表示され押下すると一覧が空になる点を特定
- **UI改善（`apps/web/src/pages/LivePage.tsx`, `apps/web/src/App.tsx`）**:
  - 配信予定セクションに `allFilteredUpcoming` の総件数表示と「すべて表示 (残りN件) / 上位12件に戻す」展開トグル（`showAllUpcoming`）を追加
  - 配信中＋予定枠から抽出した上位 8 件のゲームタグ絞り込みチップ（`selectedGameTag`・`条件をリセット` 連動）を追加
  - `App.tsx` から `onOpenOshi` を渡し、`oshiIds.length === 0` の場合は「マイ推し登録で絞り込み」導線ボタンを表示してモーダルを開けるよう改善
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 247/247 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `40` インサイト / `gameTag` `2,711` 件 / メン限混入 `0` 件 / Worker SSR `1,571.25 kB`・クライアントエントリ `466.10 kB`・`LivePage` `12.93 kB`・gzip `131.02 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/live`（ゲームタグ絞り込み・配信予定全件展開・モバイル 390px UI スモーク含む）の本番動作確認
  - 新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度点検（`rss-GdBa3WcfS_I` の `あみゃ` 補完・`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 154（2027-01-01）— 日次自律ループ: コラボ抽出精度改善（`あみゃ` / `リリ先輩` / `リリと(踊|歌|コラボ)` / 敬称付きひらがな助詞境界 `おのさんも`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,327` 件・D1切り抜き `723` 件・公開配信 `6,557` 件 / `13,052` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,678 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/live`（`200`: 配信中 `24` 件・予定 `28` 件・メン限混入 `0` 件）、`/api/clips`（`200`: 全 `723` 件取得確認・メン限混入 `0` 件）、`/api/metrics`・`/feed.xml`・`/sitemap.xml`・`/live`（すべて `200`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**、Loop 153 `/live` デスクトップ/モバイル 390px 含む）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 5 run（`Loop C` 1 件・`Loop B` 4 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,557` 配信・`723` 切り抜き全件のコラボ抽出監査において、① `rss-GdBa3WcfS_I`（`シェアハウスでも泣かないあみゃ🎐👻`、`yuika-shiina`）で `kokoro-amamiya` の通称 `あみゃ` が未登録・非敬称境界により抽出漏れ、② `rss-Xda_tLACMPk`（`ぷりんが思うリリ先輩のすっきゃねんななとこ`、`purin-lala-mode`）および `rss-LE_CjuJWpyc`（`リリと踊ったよ`、`mugi-ienaga`）で `yuhi-riri` の `リリ先輩` / `リリと踊ったよ` が抽出漏れ（一方 bare `リリ` では `rss-FPwDkojmaTI` 概要欄の `Story＆Supervisor：リリぴ` へ誤爆リスクあり）、③ `rss-MlNfvU8FOLI`（`おのさんもおののいているか`、`iruka-kokonami`）で `onotora` の通称 `おのさん` が未登録かつ 4 文字敬称付きひらがな末尾の助詞 `も` 境界に阻まれ抽出漏れしていた計 `4` 配信を特定した
- **抽出精度・マスタ・テスト改善（`data/livers/jp.yaml`, `packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `data/livers/jp.yaml` に `kokoro-amamiya` の `あみゃ`、`yuhi-riri` の `リリ先輩`、`onotora` の `おのさん` を追加（検索・抽出共通化）
  - `packages/graph-engine/src/extractor.ts` の `DISTINCTIVE_HIRAGANA_SUBSTRINGS` に `"あみゃ"` を追加、`matchesCandidateName` の 3〜4 文字ひらがな分岐で末尾に敬称（`さん`/`ちゃん`/`くん`）を含む場合は直後の助詞（`と`/`の`/`が`/`を`/`は`/`も`）を許可し `おのさんも` 等を救済、さらに `extractCollaborators` で `yuhi-riri` 限定の `(?<![\u30A0-\u30FFー])リリと(?:踊|歌|コラボ)` 照合を追加（`リリぴ` 制作クレジット誤検出を回避）
  - ローカル `data/streams/rss-streams.yaml` の `rss-LE_CjuJWpyc` を更新し、本番全 `6,557` 配信照合で **対象 `4` 配信（`rss-GdBa3WcfS_I`, `rss-Xda_tLACMPk`, `rss-LE_CjuJWpyc`, `rss-MlNfvU8FOLI`）のみ補完・意図しない差分 `0` 件** を確認
  - `data/golden-set/collab-extraction.json` に `2` ケース（計 `71` ケース）、`extractor.test.ts` に回帰テスト `1` 件（`5` アサーション、計 `156` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 250/250 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `40` インサイト / `sitemap.xml` `19,804` URL / Worker SSR `1,571.25 kB`・クライアントエントリ `466.10 kB`・gzip `131.02 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-GdBa3WcfS_I`（`kokoro-amamiya`, `yuika-shiina`）・`rss-Xda_tLACMPk`（`purin-lala-mode`, `yuhi-riri`）・`rss-LE_CjuJWpyc`（`mugi-ienaga`, `yuhi-riri`）・`rss-MlNfvU8FOLI`（`iruka-kokonami`, `onotora`）の本番反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` / コラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 155（2027-01-02）— 日次自律ループ: 非公式切り抜き概要欄の宣伝枠・SEOスパムタグ誤検出ガード実装
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,350` 件・D1切り抜き `724` 件・公開配信 `6,557` 件 / `13,052` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions`: `verified_tier1` 2 件・`pending` 0 件〕）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,679 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 154 対象 `rss-GdBa3WcfS_I` / `rss-Xda_tLACMPk` / `rss-LE_CjuJWpyc` / `rss-MlNfvU8FOLI` の本番反映を確認）、`/api/live`（`200`: 配信中 `20` 件・予定 `27` 件・メン限混入 `0` 件）、`/api/clips`（`200`: `total: 724` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 7 run（`Loop B` 6 件・`Loop C` 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番非公式切り抜き `724` 件の参加者抽出監査において、① 切り抜き元URL前に配置された別配信予告バナー（`clip-Ntp5XIiFL2A` `にじさんじ新人人狼2027は1月6日21時〜 一橋綾人さんのCh.にて📺 @HitotsubashiAyato`）による `ayato-hitotsubashi` 誤検出、② `#ぶいすぽ`＋`#ホロライブ` 併記の横断 SEO スパムタグ内の `#葛葉`（`clip-vrhCrVJLDoM`, `clip-VIaFeNkfp6Y`, `clip-Av5VwmlgpzI`, `clip-3sYwuWkqirM`, `clip-jj6oDYomvh8` の `5` 件）、③ `#shorts` 直後に連結した人気ライバーSEOタグ列 `#shorts#葛葉#月ノ美兎#叶`（`clip-BMVTAgmYtQk`）、④ 葛葉ソロ枠切り抜きへの `ChroNoiR` 固定テンプレート `#叶 #かなえ#ChroNoiR #くろのわ #クロノワール`（`clip-kskRS10Lgu4`）、⑤ 明示 `@handle` キャスト列挙末尾の残留 `#宇佐美リト`（`clip-a8KGDJm-2q0`）により計 `9` 件で非共演ライバーが誤付与されていた点を特定した
- **切り抜き抽出精度・テスト改善（`packages/graph-engine/src/clips.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `sanitizeClipDescriptionForCollab` を新設し、`extractClipMetadata` のコラボ抽出前処理として上記 5 種の切り抜き固有ノイズ（元配信前予告バナー、他箱併記 SEO タグの `#葛葉`、`#shorts` 連結トップライバー SEO タグ列、タイトルに叶不在時の `ChroNoiR` テンプレート、明示 `さん @handle` 列挙末尾の残留 `#宇佐美リト`）を除去（本人枠・タイトル言及・`inferGameTag` 用のハッシュタグは維持）
  - 本番 `724` 切り抜き全件に対する `refreshAutoSyncedClipMetadata` 差分検証で **対象 `9` 件（`clip-Ntp5XIiFL2A`, `clip-vrhCrVJLDoM`, `clip-VIaFeNkfp6Y`, `clip-Av5VwmlgpzI`, `clip-a8KGDJm-2q0`, `clip-kskRS10Lgu4`, `clip-3sYwuWkqirM`, `clip-jj6oDYomvh8`, `clip-BMVTAgmYtQk`）の誤検出除去のみ・意図しない差分 `0` 件** を確認し、`clips.test.ts` に単体回帰テスト 1 件（6 アサーション、計 `17` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 251/251 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `39` インサイト / `gameTag` `2,711` 件 / `52` ローカル切り抜き / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / クライアントエントリ `466.10 kB`・gzip `131.02 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/clips` 上で対象 `9` 件（`clip-Ntp5XIiFL2A`, `clip-vrhCrVJLDoM`, `clip-VIaFeNkfp6Y`, `clip-Av5VwmlgpzI`, `clip-a8KGDJm-2q0`, `clip-kskRS10Lgu4`, `clip-3sYwuWkqirM`, `clip-jj6oDYomvh8`, `clip-BMVTAgmYtQk`）の誤検出除去反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag`（`A Short Hike` 等）およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 156（2027-01-02）— 日次自律ループ: pre-MV 配信 `streamType` 誤分類修正＆`A Short Hike` / `A Little to the Left` / `日本事故物件監視協会` / `#にじさんじLリーグ` `inferGameTag` 拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,353` 件・D1切り抜き `724` 件・公開配信 `6,557` 件 / `13,052` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,679 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/clips`（`200`: `total: 724` 件・メン限混入 `0` 件・Loop 155 対象 `9` 件の誤検出除去反映を確認）、`/api/live`（`200`: 配信中 `13` 件・予定 `30` 件・メン限混入 `0` 件 ※なお `upcoming` に公式チャンネル `OFFICIAL` `3` 件が存在する一方 `live` の `OFFICIAL` が `0` 件のため `/live` の `公式ch` フィルタボタンが非表示になる現象を確認）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（`Loop B` 4 件・`Loop C` 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、新着配信・切り抜きの `inferGameTag` 監査において、① `rss-gVUG0ThdnHQ`（`let's play gartic phone before our group song mv premiere...`）が `mv` 語に反応して `streamType: "music"` と誤分類され `Gartic Phone` タグが付与されていなかった点、② 切り抜き `clip-ujdrJBKx-_s`（`A Short Hike`）・`clip-paT5rxSXrXc` / `clip-wRcTbLbXvu0`（`A Little to the Left`）・`clip-4SVwaCK52WU`（`日本事故物件監視協会`）・`clip-svWCwpYYUsg`（`#にじさんじLリーグ` → `雀魂`）および配信 `rss-vuPPD7GN73U`（概要欄冒頭 `日本事故物件監視協会3より`）が未分類だった点を特定した
- **抽出・ゲームタグ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `inferStreamType` で `\bbefore\s+[^.!?\n]{0,40}(?<![a-z])mv(?:\s+premiere)?(?![a-z])` を音楽判定から除外し、MV 公開直前のゲーム配信（`rss-gVUG0ThdnHQ`）を `live` として `Gartic Phone` タグを付与できるよう修正（通常の MV 投稿は `music` を維持）
  - `GAME_TAG_RULES` に `A Short Hike`・`A Little to the Left`・`日本事故物件監視協会` を追加し、`雀魂` ルールに `#?にじさんじ\s*l\s*リーグ` を統合
  - `inferGameTagFromDescription` に冒頭 `^([^\n]{2,45}?)より(?=\s|$)` 照合（`matchGameTagRules` 一致時のみ採用）を追加し、本番 `6,557` 配信全件照合で誤爆 `0` 件のまま `rss-vuPPD7GN73U`（`日本事故物件監視協会`）を補完
  - `data/streams/rss-streams.yaml` の `rss-gVUG0ThdnHQ` / `rss-vuPPD7GN73U` を更新し、`extractor.test.ts`（`158` テスト）・`clips.test.ts`（`18` テスト）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 254/254 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `39` インサイト / `gameTag` `2,713` 件 / `52` ローカル切り抜き / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.10 kB`・gzip `131.02 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot`・`/api/clips` 上で `rss-gVUG0ThdnHQ`（`Gartic Phone` / `streamType: "live"`）・`rss-vuPPD7GN73U`（`日本事故物件監視協会`）・`clip-ujdrJBKx-_s`（`A Short Hike`）・`clip-paT5rxSXrXc` / `clip-wRcTbLbXvu0`（`A Little to the Left`）・`clip-4SVwaCK52WU`（`日本事故物件監視協会`）・`clip-svWCwpYYUsg`（`雀魂`）の本番反映確認
  - `/live` ページ（`apps/web/src/pages/LivePage.tsx`）の支部フィルタ表示判定を `rawLive + rawUpcoming` ベースに改善（配信中 `0` 件でも予定枠がある `公式ch` 等で絞り込めるようにする）
  - `rss-RaSjYj4Hv2M`（`あゆゆ生誕2027`）概要欄追従点検、疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索、および D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 157（2027-01-02）— 日次自律ループ: `/live` 支部フィルタの `rawLive + rawUpcoming` ベース化（配信予定のみの支部・公式ch絞り込み解消）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,357` 件・D1切り抜き `724` 件・公開配信 `6,557` 件 / `13,052` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,680 / 6,557` 件・メン限混入 `0` 件・Loop 156 対象 `rss-gVUG0ThdnHQ` `Gartic Phone`/`live` および `rss-vuPPD7GN73U` `日本事故物件監視協会` の本番反映を確認）、`/api/clips`（`200`: `total: 726` 件・メン限混入 `0` 件・Loop 156 対象 `clip-ujdrJBKx-_s` / `clip-paT5rxSXrXc` / `clip-wRcTbLbXvu0` / `clip-4SVwaCK52WU` / `clip-svWCwpYYUsg` の本番反映を確認）、`/api/live`（`200`: 配信中 `6` 件〔`JP: 5`, `ex-KR: 1`〕・予定 `30` 件〔`JP: 26`, `EN: 4`〕）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`・`/live`・`/stats`・`/livers`・`/units`・`/events`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B` 5件・`Loop A` 3件・`Loop C` 3件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、`/live`（`apps/web/src/pages/LivePage.tsx`）の現行データでは配信中に `EN` が `0` 件・予定に `EN` が `4` 件あるにもかかわらず、`branchCounts` が `rawLive` のみを集計していたため `EN`（および同様の状況での `公式ch`）フィルタボタンが非表示となり、予定枠の絞り込みに使えない状態を確認した
- **UI・ロジック・テスト改善（`packages/graph-engine/src/live.ts`, `packages/graph-engine/test/live.test.ts`, `apps/web/src/pages/LivePage.tsx`）**:
  - `packages/graph-engine/src/live.ts` に純粋ヘルパー `countLiveAndUpcomingByBranch`（`LiveBranchFilterKey` / `LiveBranchCountBreakdown`）を追加し、`rawLive` と `rawUpcoming` の双方を支部（`JP`/`EN`/`ex-ID`/`ex-KR`/`OFFICIAL`/`ALL`）ごとに集計（`live` / `upcoming` / `total`）
  - `apps/web/src/pages/LivePage.tsx` の支部フィルタボタン表示条件とバッジ件数を `counts.total`（`rawLive + rawUpcoming` ベース、`title` ツールチップで `配信中 X件・予定 Y件` を明示）へ変更し、配信中 0 件かつ予定枠がある条件で絞り込んだ際も「下に配信予定 N 件があります」と案内するよう改善
  - `packages/graph-engine/test/live.test.ts` に配信中なし・予定のみの `EN` / `公式ch` を含む集計テスト 1 件（`live.test.ts` 計 `5` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 255/255 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `39` インサイト / `gameTag` `2,713` 件 / `52` ローカル切り抜き / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.10 kB`・`LivePage` `13.53 kB`・gzip `131.02 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/live` で配信予定のみの支部（`EN`・`公式ch` 等）フィルタボタン表示・切替および `smoke:ui`（`26/26`）の本番反映確認
  - 新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 158（2027-01-02）— 日次自律ループ: `/live` ゲームタグチップ・支部件数のフィルタ連動（空振りチップ解消）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,362` 件・D1切り抜き `726` 件・公開配信 `6,557` 件 / `13,052` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,678 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/live`（`200`: 配信中 `3` 件〔`JP: 3`〕・予定 `35` 件〔`JP: 27`, `EN: 5`, `OFFICIAL: 3`〕・メン限混入 `0` 件）、`/api/clips`（`200`: `total: 726` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`・`/live`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**、Loop 157 `/live` 支部集計反映確認）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B` 4件・`Loop A` 3件・`Loop C` 3件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、`/live`（`apps/web/src/pages/LivePage.tsx`）のゲームタグ絞り込みチップ（`liveGameTags`）が全配信・予定枠から上位 8 件を固定抽出していたため、`EN`（予定 `5` 件・`IGNITED ENTRY` 等）や `公式ch`（予定 `3` 件・`NIJISANJI 7 Colors Card Game` 等）または `推し圏内のみ` を選択した際にも他支部のゲーム（0 件になる空振りチップ）が並び、選択中支部の実ゲームが押し出される課題を確認した
- **UI・ロジック・テスト改善（`packages/graph-engine/src/live.ts`, `packages/graph-engine/test/live.test.ts`, `apps/web/src/pages/LivePage.tsx`）**:
  - `packages/graph-engine/src/live.ts` に純粋ヘルパー `matchesLiveBranchFilter` と `collectLiveGameTags` を新設し、重複していた支部判定を一本化しつつ、頻度順＋日本語ロケール順のゲームタグ集計を切り出し
  - `apps/web/src/pages/LivePage.tsx` で `circleScopedLive` / `circleScopedUpcoming`（`推し圏内のみ` 適用後）を基準に `branchCounts` および選択中 `branchFilter` 連動の `liveGameTags` を計算するよう改善し、支部・推し圏内切替時に該当ゲームが存在しない `selectedGameTag` は自動リセットするよう整理
  - `packages/graph-engine/test/live.test.ts` に支部フィルタ＋スコープ済みゲームタグ集計の単体テスト 1 件（`live.test.ts` 計 `6` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 256/256 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `39` インサイト / `gameTag` `2,713` 件 / `52` ローカル切り抜き / `sitemap.xml` `19,804` URL / Worker SSR `1,571.82 kB`・クライアントエントリ `466.10 kB`・`LivePage` `13.74 kB`・gzip `131.01 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/live` で支部（`EN`・`公式ch` 等）や `推し圏内のみ` 切替時に連動するゲームタグチップ表示・支部件数と `smoke:ui`（`26/26`）の本番動作確認
  - 新着配信・切り抜きに対する `inferGameTag` / コラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 159（2027-01-02）— 日次自律ループ: 固有ひらがな愛称（`なちゅめ` / `えるえる`）の助詞連続コラボ抽出改善
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,364` 件・D1切り抜き `727` 件・公開配信 `6,557` 件 / `13,051` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,677 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/live`（`200`: 配信中 `2` 件〔`JP: 2`〕・予定 `35` 件〔`JP: 30`, `EN: 5`〕・メン限混入 `0` 件）、`/api/clips`（`200`: `total: 727` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`・`/live`・`/stats`・`/livers`・`/units`・`/events`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**、Loop 158 `/live` 含む）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B` 5件・`Loop A` 3件・`Loop C` 3件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,557` 配信・`727` 切り抜き全件のコラボ抽出監査において、① `rss-z-A5XDNCirU`（ましろ爻『まななつ7周年 - なちゅめからの挑戦状』）で来栖夏芽の愛称 `なちゅめ` が `aliases` 未登録かつ 4 文字ひらがな助詞境界（`なちゅめから`）により抽出漏れしていた点、② `rss-7sQ4e33mQD8`（家長むぎ『プロポーズ/なとり えるえるといっしょ🎶』）および `rss-QnOBcx8xqKo`（家長むぎ『ころしちゃった! えるえるといっしょ🎶』）でえるの固有愛称 `えるえる` が 4 文字ひらがな境界 `と(?![\u3040-\u309F])` により `といっしょ` に阻まれ抽出漏れしていた計 `3` 配信を特定した（全 3 件とも YouTube oEmbed HTTP 200 実測検証済み）
- **マスタ・抽出精度・テスト改善（`data/livers/jp.yaml`, `packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `data/livers/jp.yaml` の `natsume-kurusu` の `aliases` に `なちゅめ` を追加
  - `packages/graph-engine/src/extractor.ts` の `DISTINCTIVE_HIRAGANA_SUBSTRINGS` に `"なちゅめ"` と `"えるえる"` を追加し、本番 `6,557` 配信・`727` 切り抜き全件照合で **真陽性 `3` 配信（`rss-z-A5XDNCirU`, `rss-7sQ4e33mQD8`, `rss-QnOBcx8xqKo`）のみ補完・誤検出 `0` 件** を確認
  - `data/streams/rss-streams.yaml` の対象 `3` 件を更新し、`data/golden-set/collab-extraction.json` に `2` ケース（計 `73` ケース）、`extractor.test.ts` に単体回帰テスト `1` 件（`3` アサーション、計 `161` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 259/259 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `38` インサイト / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.10 kB`・gzip `131.01 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-z-A5XDNCirU`（`mashiro-meme`, `natsume-kurusu`）・`rss-7sQ4e33mQD8` / `rss-QnOBcx8xqKo`（`mugi-ienaga`, `eru`）の本番反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` / コラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演探索と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 160（2027-01-02）— 日次自律ループ: 固定企画ユニットコラボ抽出拡充（`にじさんじバスターズ` / `Krisisis` / `NØVA plays`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,367` 件・D1切り抜き `727` 件・公開配信 `6,557` 件 / `13,051` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,675 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 159 対象 `rss-z-A5XDNCirU` / `rss-7sQ4e33mQD8` / `rss-QnOBcx8xqKo` の本番反映を確認）、`/api/live`（`200`: 配信中 `2` 件・予定 `35` 件・メン限混入 `0` 件）、`/api/clips`（`200`: `total: 727` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/units`・`/events`・`/schedule`・`/graph`・`/live`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B` 最新 5 run・`Loop C` 3 run）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,557` 配信およびローカル `6,551` 配信・`727` 切り抜きの全件監査において、① 8 名固定企画ユニット「にじさんじバスターズ」の他視点配信 `rss-IfrQTBZ_4UM`（剣持視点）およびローカル `rss-8u6ud8FoFSM`（周央サンゴ視点）がソロ扱い（1 名）になっていた点（一方で切り抜き `clip-QrDF716DW_0` 等は 8 名）、② 公式コラボユニット「Krisisis」（Krisis 3 名 + Claude Clawmark、`M_iPMXbudSk` 概要欄で 4 名確定検証済み）の `rss-jKMKlv2Caio`（`camp krisisis`）が 1 名になっていた点、③ EN 企画ユニット「NØVA」のゲーム視点枠 `rss-maPQyl5ODD8`（`NØVA plays The Legend of Zelda Four Swords!`）が 1 名になっていた点（同日他視点 `rss-WKmUyZ1NQOs`・切り抜き `clip-9lmcX2Y7vaA` は 4 名）を特定した（全対象 YouTube oEmbed / watch 実測確認済み）
- **抽出精度・データ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `SUBGROUP_COLLAB_RULES` に `nijisanji-busters`（8 名、`/にじさんじバスターズ/`）、`krisisis`（4 名、`/\bkrisisis\b/i`）、`nova-en`（4 名、`/NØVA\s+(?:plays|collab)\b/i`）を追加（タイトル限定・メンバーホスト限定のため、剣持概要欄「にじさんじバスターズくん」・`Merry Krisis Lily`・`NØVA DANCED` ショートへの誤爆を回避）
  - 本番 `6,557` 配信・ローカル `6,551` 配信・`727` 切り抜き全件照合で **対象配信のみ補完（本番 `3` 件 / ローカル `4` 件）・意図しない配信変更 `0` 件・切り抜き差分 `0` 件** を確認
  - `data/streams/rss-streams.yaml` の対象 `4` 件（`rss-maPQyl5ODD8`, `rss-8u6ud8FoFSM`, `rss-IfrQTBZ_4UM`, `rss-jKMKlv2Caio`）の `participantIds` / `streamType: collab` を同期更新し、`data/golden-set/collab-extraction.json` に `3` ケース（計 `76` ケース）、`extractor.test.ts` に回帰テスト `1` 件（`6` アサーション、計 `165` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 263/263 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `38` インサイト / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.10 kB`・gzip `131.01 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-IfrQTBZ_4UM`（8 名）・`rss-jKMKlv2Caio`（4 名）・`rss-maPQyl5ODD8`（4 名）の本番反映確認
  - 非公式切り抜き概要欄の「1本目のソロ元配信＋2本目の別配信/過去ライブ参考リンク」による誤検出（例: `clip-v86ZoNhCXQ4`, `clip-ci1Q-_btYp0`）の安全なガード設計、および新着配信・切り抜き・`/live` の点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 161（2027-01-02）— 日次自律ループ: 非公式切り抜き概要欄の別配信・過去ライブ・話題リンク誤検出ガード（`clip-v86ZoNhCXQ4` / `clip-ci1Q-_btYp0` / `clip-Hdc0c6BXJeM`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,367` 件・D1切り抜き `729` 件・公開配信 `6,557` 件 / `13,051` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,674 / 6,557` 件・メン限混入 `0` 件・Loop 160 対象 `rss-IfrQTBZ_4UM` 8 名 / `rss-jKMKlv2Caio` 4 名 / `rss-maPQyl5ODD8` 4 名の本番反映を確認）、`/api/live`（`200`: 配信中 `2` 件・予定 `36` 件）、`/api/clips`（`200`: `total: 729` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`・`/live`・`/stats`・`/livers`・`/units`・`/events`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B`・`Loop C`）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番切り抜き `729` 件の全件監査において、① `clip-v86ZoNhCXQ4`（蝸堂みかる朝活切り抜き）で `■元配信` 1本目のソロ配信の後に並んだ昨日の忘年会配信リンクにより `miku-nekoyashiki`・`nonoha-togawa`・`shino-yagyu` が誤検出されていた点、② `clip-ci1Q-_btYp0`（五木左京切り抜き）で `元配信` 1本目の後に付された `【ライブ本編】... @nijisanji @ShigaRiko @KiraraTamako` により `riko-shiga`・`tamako-kirara` が誤検出されていた点、③ `clip-Hdc0c6BXJeM`（綺沙良切り抜き）で `【話題に上がったコラボ配信＆動画】` セクション内の別配信リンクにより `yusei-kitami` が誤検出されていた点の計 `3` 件を特定した
- **切り抜き抽出精度・テスト改善（`packages/graph-engine/src/clips.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `URL_EXTRACT_RE` と共有の `CLIP_YT_VIDEO_URL_PART` および改行許容境界 `CLIP_REF_BODY_CHAR` を整理し、`sanitizeClipDescriptionForCollab` に ① `【話題に上がった...】` セクション内動画リンク群の除去（`CLIP_TOPIC_SECTION_RE`）、② 前方に別配信 URL がある場合の `【ライブ本編】...` 参考リンク除去（`CLIP_LIVE_HONPEN_RE`）、③ 複数視点・総集編以外の切り抜きにおける `元配信` 1本目直後の関連動画ブロック除去（`CLIP_FIRST_SOURCE_VIDEO_RE` / `CLIP_TRAILING_REF_VIDEOS_RE`）を追加（改行あり生テキスト・D1 圧縮テキスト双方に対応）
  - 本番 `729` 切り抜き全件照合で **対象 `3` 件（`clip-v86ZoNhCXQ4`, `clip-ci1Q-_btYp0`, `clip-Hdc0c6BXJeM`）の誤検出除去のみ・意図しない差分 `0` 件** を確認し、`clips.test.ts` に単体回帰テスト `1` 件（`6` アサーション、計 `19` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 264/264 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `38` インサイト / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.10 kB`・gzip `131.01 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/clips` 上で `clip-v86ZoNhCXQ4`（`["mikaru-kadou"]`）・`clip-ci1Q-_btYp0`（`["sakyo-itsuki"]`）・`clip-Hdc0c6BXJeM`（`["kisara"]`）の本番反映確認
  - 切り抜き元配信解決（`clip-UpkBe6D8qyA` / `clip-Hdc0c6BXJeM` 等で 1本目以外の動画 URL が `sourceVideoId` になるケースの優先順点検）、および新着配信・切り抜き・`/live` の定期点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 162（2027-01-02）— 日次自律ループ: 切り抜き元配信解決ガード（`source_lookup_deferred` / Poller キャッシュ汚染解消）＆D1 17件修復
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,367` 件・D1切り抜き `730` 件・公開配信 `6,557` 件 / `13,051` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・メン限混入 `0` 件）、`/api/live`（`200`: 配信中 `3` 件・予定 `34` 件）、`/api/clips`（`200`: `total: 730` 件・メン限混入 `0` 件・Loop 161 対象 `clip-v86ZoNhCXQ4` 単独化の本番反映を確認）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（`Loop B`）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番切り抜き `730` 件およびリモート D1 `source_video_cache` の監査において、① `source_video_cache` `588` 件のうち `444` 件（`75.5%`）が `channel_id IS NULL` でキャッシュ汚染されていた点、② `workers/poller/src/index.ts` が `MAX_SOURCE_LOOKUPS = 6` 到達・`NULL` キャッシュ・一時失敗時に `null` を返し、`verifyUnofficialClipCandidate` が「確定非公式チャンネル」と区別せず後続の `knownStreamByVideoId`（歌ってみた MV や別日配信）へフォールバックしていたため、`18` 件の切り抜き（`clip-UpkBe6D8qyA`, `clip-Hdc0c6BXJeM`, `clip-pm1gCK3kcqY`, `clip-svWCwpYYUsg`, `clip-GP_w2ImcZM4`, `clip-jVHuAvpnsh0`, `clip-1sOM4d0wa88`, `clip-uOtNeI2Mq3s` 等）で 1 本目以外の動画 URL が `sourceVideoId` / `sourceLiverId` に誤紐付けされ、`clip-UpkBe6D8qyA`・`clip-pm1gCK3kcqY`・`clip-GP_w2ImcZM4` では非共演者まで `participantIds` に混入していた点（他 2 件 `clip-Kcy3SGYj0Ds`, `clip-3-D_XdJMgKk` は 1 本目が確定他 ch のため正当フォールバック）、③ `extractSourceVideoUrlsFromDescription` の先読み窓が `80` 文字で長文タイトルを挟む `clip-v86ZoNhCXQ4`（`87` 文字）・`clip-iV4otZ3zbeE`（`86` 文字）が `hasSourceCue: false` になっていた点を特定した
- **抽出・Poller・D1 修復・テスト改善（`packages/graph-engine/src/clips.ts`, `workers/poller/src/rss.ts`, `workers/poller/src/index.ts`, `scripts/sync-unofficial-clips.ts`, `packages/graph-engine/test/clips.test.ts`, `packages/graph-engine/test/poller.test.ts`）**:
  - `clips.ts` に `SourceChannelLookupResult`（`resolved` / `unavailable` / `deferred`）と拒否理由 `source_lookup_deferred` を追加し、`deferred` 時は後続 `knownStreamByVideoId` 等へフォールバックせず次回ポーリングへ繰越すよう修正（確定非公式チャンネルおよび `404/410` の `unavailable` のみ次候補へ継続）。`extractSourceVideoUrlsFromDescription` の先読み窓を `80 → 140` 文字へ拡張
  - `workers/poller/src/rss.ts` に `classifySourceLookupHttpStatus` を追加し、`workers/poller/src/index.ts` で `source_video_cache` の `channel_id IS NOT NULL` のみ参照・ブラウザ UA 採用・確定 `UC...` 取得時のみキャッシュ書込へ刷新（`scripts/sync-unofficial-clips.ts` も `resolveSourceVideoChannelDetailed` へ統一）
  - リモート D1 上の汚染 `source_video_cache`（`channel_id IS NULL` `444` 件）を削除し、誤紐付けが確認された `17` 件（`clip-UpkBe6D8qyA`, `clip-Hdc0c6BXJeM`, `clip-pm1gCK3kcqY`, `clip-svWCwpYYUsg`, `clip-GP_w2ImcZM4`, `clip-jVHuAvpnsh0`, `clip-Jvtq6hxvqPY`, `clip-yukCJoOpxPs`, `clip-i0X2aOy3mao`, `clip-2THXMtlAcds`, `clip-1sOM4d0wa88`, `clip-njK1ma2RwM4`, `clip-Fxqqam2Q_jo`, `clip-XrTosOrdh5U`, `clip-v65pmnzgI_A`, `clip-uOtNeI2Mq3s`, `clip-E2wSFgOT5ww`）の `source_video_id`・`source_liver_id`・`participant_ids_json` を修復（35 クエリ・`5.16ms`・`478` 行変更）
  - `clips.test.ts`（`20` テスト）・`poller.test.ts`（`10` テスト）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 266/266 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `38` インサイト / `52` ローカル切り抜き / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.10 kB`・gzip `131.01 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/clips` 上で修復対象 `17` 件（`clip-UpkBe6D8qyA` `m75WR8CZ6mw`/`sho-hoshirube`・`clip-Hdc0c6BXJeM` `2Rb1nw5bdAc`・`clip-pm1gCK3kcqY` `O8fqqg1R7go`/`lulu-suzuhara`・`clip-GP_w2ImcZM4` `gdX3Xys5Sfo`/`kokoro-amamiya` 等）の本番反映、および `workers/poller` 自動デプロイ後の `source_video_cache` 非 NULL 解決状況確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` / コラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 163（2027-01-02）— 日次自律ループ: ライバー詳細ページの非公式切り抜きページング＆総数表示修正
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,367` 件・D1切り抜き `732` 件・公開配信 `6,557` 件 / `13,101` エッジ / 越境 `3,385` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `41` インサイト・`gameTag` `2,662 / 6,557` 件・メン限混入 `0` 件）、`/api/live`（`200`: 配信中 `5` 件・予定 `31` 件）、`/api/clips`（`200`: `total: 740` 件・メン限混入 `0` 件・Loop 162 修復対象 `clip-UpkBe6D8qyA` / `clip-Hdc0c6BXJeM` / `clip-pm1gCK3kcqY` / `clip-GP_w2ImcZM4` / `clip-svWCwpYYUsg` / `clip-1sOM4d0wa88` / `clip-uOtNeI2Mq3s` の本番反映を確認）、D1 `source_video_cache`（`165 / 165` 件すべて非 NULL・NULL 行 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`・`/live`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新（`Loop A` / `Loop C` / `Loop B`）すべて Green。なお `rss-RaSjYj4Hv2M` の概要欄は引き続き仮文言（`あとで書く♡`）だった。一方、`apps/web/src/pages/LiverDetailPage.tsx` を監査したところ、① `fetchLiverClips(liver.slug, 60)` の取得件数上限と API `counts` 未参照により葛葉（実計 `89` 件）等でタブ件数が `60` 件止まりになっていた点、② 「非公式切り抜き」タブ内で `filteredClips.slice(0, visibleStreamCount)` と先頭 `12` 件にスライスしていながら「さらに表示」ボタンが実装されておらず、`13` 件目以降の切り抜きを閲覧できない UI バグを特定した
- **UI・API・テスト改善（`packages/graph-engine/src/clips.ts`, `apps/web/src/lib/api.ts`, `apps/web/src/pages/LiverDetailPage.tsx`, `packages/graph-engine/test/clips.test.ts`）**:
  - `packages/graph-engine/src/clips.ts` にページング境界の重複排除マージ用純粋ヘルパー `mergeUniqueClips` を追加し、`packages/graph-engine/test/clips.test.ts` に単体テスト 1 件を追加
  - `apps/web/src/lib/api.ts` の `fetchLiverClips` に `offset`・`format` クエリパラメータを追加（既定値互換を維持）
  - `apps/web/src/pages/LiverDetailPage.tsx` で初回取得上限を `200` 件へ拡張しつつ API 応答の `counts`（`all` / `video` / `short`）をタブ・サブフィルタ・見出し件数へ反映し、切り抜きタブ下部へ「さらにN件表示」（`200` 件超時は `offset` による追加取得も自動実行）と「`X / Y 件を表示中`」表示を追加。またライバー遷移時にタブ／絞り込み／表示件数状態をリセットするよう整理
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 267/267 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `52` ローカル切り抜き / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.23 kB`・`LiverDetailPage` `15.66 kB`・gzip `131.07 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/livers/kuzuha`（`89` 件）・`/livers/kanae`（`51` 件）等の「非公式切り抜き」タブで総数表示・段階表示ボタン（「さらに12件表示」）および `smoke:ui`（`26/26`）の本番反映確認
  - 単独配信ベースの話題言及・モノマネ切り抜き（`clip-kRZoMI3TTG0`, `clip-bMguAF20JH8`, `clip-ZhHHSp9iPyA`, `clip-FOa8Doqz5gw` 等）に対する安全な非共演ガード検討と、新着配信・切り抜き・`/live` の `inferGameTag`（`Potato Please` 等）点検
  - 疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 164（2027-01-02）— 日次自律ループ: 単独配信ベースの話題言及・モノマネ・振り返りハッシュタグ切り抜き非共演ガード（8件修正）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,368` 件・D1切り抜き `733` 件・公開配信 `6,557` 件 / `13,051` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,674 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/clips`（`200`: `total: 733` 件・メン限混入 `0` 件・Loop 163 対象 `/api/livers/kuzuha/clips` `88` 件および `/api/livers/kanae/clips` `53` 件の総数返却を確認）、`/api/live`（`200`: 配信中 `5` 件・予定 `31` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（`Loop B` 3 件・`Loop A` 1 件・`Loop C` 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の概要欄は引き続き仮文言（`あとで書く♡`）、`rss-lDWUZQD7U-k`（`NO POTATO!`）と `rss-LlfTT4jq-es`（`potatoになっていく Cover`）はゲーム配信ではないことを確認。一方、本番切り抜き `733` 件の全件監査において、単独配信から他ライバーを話題・モノマネ・振り返り対象として取り上げた切り抜き `8` 件（`clip-kRZoMI3TTG0`「2026年の家長むぎ（？）の活躍について語る未来人」+ `#える`、`clip-bMguAF20JH8`「えりぶりの3Dについて話す雲母たまこ」、`clip-ZhHHSp9iPyA`「加賀美ハヤトからステージングを学んでいた五木左京」、`clip-FOa8Doqz5gw`「葛葉のモノマネをするちょま」、`clip-t6rpMXwNDTM`「叶がVCRのるるルンルンを見て感じたこt事」、`clip-DFAGcgHZ4Sw`「舞元さんのお金を...と宣言」、`clip-O6ApumlbQEc`「剣持の振り返り配信まとめ」+ `#葛葉`、`clip-VpRfpgLzpbI` 凸待ち中の「花畑チャイカ先輩に触れるちょま」）で非共演ライバーが `participantIds` に混入していた点を特定した
- **切り抜き抽出精度・テスト改善（`packages/graph-engine/src/clips.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `prepareSingleSourceClipInputsForCollab` を新設し、単一配信切り抜き（多視点・コラボまとめを除外）の本文タイトルから話題・単独モノマネ・振り返り構文（`〜について語る/話す`, `〜に触れる`, `〜から〜を学んでいた/学んだ`, `〜のモノマネ/声真似をする`, `〜を見て感じた/思った`, `〜のお金/財布〜と宣言`, `振り返り配信`）と末尾の純ハッシュタグ括弧 `【#...】` を分離評価し、元配信タイトル行に共演記載がない話題対象・振り返りハッシュタグを除外（実コラボでのモノマネ `clip-7LnB79MCinQ` や非ライバーモノマネ+登場ライバー記載 `clip-I_pRXVH0MZc`、および `clip-VpRfpgLzpbI` の実共演者 `ayato-hitotsubashi` + `lunlun` は維持）
  - 本番 `733` 切り抜き全件照合で **対象 `8` 件の誤検出除去のみ・意図しない差分 `0` 件** を確認し、`clips.test.ts` に単体回帰テスト `1` 件（10 アサーション、計 `22` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 268/268 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `38` インサイト / `52` ローカル切り抜き / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.23 kB`・gzip `131.07 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/clips` 上で対象 `8` 件（`clip-kRZoMI3TTG0`, `clip-bMguAF20JH8`, `clip-ZhHHSp9iPyA`, `clip-FOa8Doqz5gw`, `clip-t6rpMXwNDTM`, `clip-DFAGcgHZ4Sw`, `clip-O6ApumlbQEc`, `clip-VpRfpgLzpbI`）の誤検出除去反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 165（2027-01-02）— 日次自律ループ: 切り抜き深掘り話題（`について深堀する`）× 末尾スラッシュタグ括弧の非共演ガード（2件修正）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,370` 件・D1切り抜き `735` 件・公開配信 `6,557` 件 / `13,051` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,674 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/clips`（`200`: `total: 734〜735` 件・メン限混入 `0` 件・Loop 164 対象 `8` 件の誤検出除去反映を確認）、`/api/live`（`200`: 配信中 `7` 件・予定 `30` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`・`/live`・`/stats`・`/livers`・`/units`・`/events`・`/graph`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（`Loop B` 3 件・`Loop A` 1 件・`Loop C` 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番切り抜き全 `735` 件の監査において、① `CLIP_TOPIC_CLAUSE_RE` が `について深堀する` に対応しておらず、② 末尾タグ括弧が `#` 区切りではなく `/` 区切り（`【にじさんじ/.../千凛あゆむ/...】` や `【にじさんじ/.../Rei7】`）だったため `inOutsideNarrative` に話題対象ライバーが残留してしまい、`clip-aTEjnyIB8KY`（`千凛あゆむについて深堀する石神のぞみ` → 非共演 `ayumu-senri` 混入）および `clip-nsAhnT771_g`（`Y4T4やRei7について深堀する石神のぞみ` → 非共演 `reina` 混入）の `2` 件で非共演ライバーが誤付与されていた点を特定した
- **切り抜き抽出精度・テスト改善（`packages/graph-engine/src/clips.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `CLIP_TOPIC_CLAUSE_RE` の `について(?:語る|話す)` を `について(?:語る|話す|深[堀掘](?:り(?:する)?|する)?)` へ拡張
  - `CLIP_TRAILING_TAG_BRACKET_RE`（`にじさんじ`/`切り抜き`/`NIJISANJI`/`clip` を含む末尾スラッシュ区切りタグ括弧）を追加し、`outsideNarrative` から話題除外判定用 `outsideForTopicCheck` を算出する際に末尾タグ括弧のみを除外することで、話題対象ライバーだけを `topicOnlyIds` として正確に除外しつつ実共演者（`toru-koshimizu`, `berry-saotome`）は維持するよう改善
  - 本番 `735` 切り抜き全件照合で **対象 `2` 件（`clip-aTEjnyIB8KY`, `clip-nsAhnT771_g`）の誤検出除去のみ・意図しない差分 `0` 件** を確認し、`clips.test.ts` に単体回帰テスト `1` 件（`3` アサーション、計 `23` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 269/269 PASS**）、`pnpm run build` PASS（ローカル `6,551` 配信 / `12,910` エッジ / 越境 `3,353` / `38` インサイト / `52` ローカル切り抜き / `sitemap.xml` `19,804` URL / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.23 kB`・gzip `131.07 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6551`）
- **次回候補**:
  - Loop B 反映後の `/api/clips` 上で `clip-aTEjnyIB8KY`（`["nozomi-ishigami", "toru-koshimizu", "berry-saotome"]`）・`clip-nsAhnT771_g`（`["nozomi-ishigami"]`）の本番反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`degree = 28〜39` 帯: `shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 166（2027-01-02）— 日次自律ループ: 疎結合帯（`degree = 28〜39`）中心の実在コラボ 24 配信・関係性修飾 10 件拡充
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,370` 件・D1切り抜き `742` 件・公開配信 `6,557` 件 / `13,051` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,674 / 6,557` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/clips`（`200`: `total: 741` 件・メン限混入 `0` 件・Loop 165 対象 `clip-aTEjnyIB8KY` `["nozomi-ishigami", "toru-koshimizu", "berry-saotome"]` および `clip-nsAhnT771_g` `["nozomi-ishigami"]` の本番反映を確認）、`/api/live`（`200`: 配信中 `7` 件・予定 `33` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`・`/live`・`/stats`・`/livers`・`/units`・`/events`・`/graph`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B` `53232130124` 含む直近 8 run）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、疎結合帯（`degree = 28〜39`: `shin-yuya` `28`, `victoria-brightshield` `31`, `riksa-dhirendra` `34`, `kunai-nakasato` `36`, `chitose-kudou` `36`, `tsumugu-kataribe` `37`, `hex-haywire` `38`, `roa-yuzuki` `39`）および長期未取得コラボを監査し、YouTube 上で公開再生可能な実在コラボ・音楽・周年配信 **24 本** および未付与の関係性修飾 **10 件** が未収録であった点を特定した（なお `jSvj4HdQywc` は `UNPLAYABLE`、`XZWQKUtTGjU` は `LOGIN_REQUIRED` のため除外）
- **データ・関係性修飾・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式チャンネル一致・公開日時確認）を実測検証した公開コラボ・記念・楽曲配信 **24 本**（`557 → 581` 件）を `data/streams/curated-streams.yaml` へ追加（`hex-haywire`: Phasmophobia w/Krisis `pxjPNzHhGqk`・XSOLEIL 1周年 `mSzwao-DKaE`・Party Animals `uguMf3AClaY`・w/Meloco `DlNaGLYGIfI` / `IS9d7pBD8-c` / XSOLEIL 4周年 `BoDwLIjCJx8`・めろちょまオフコラボ `RBUkPbiOyQQ`、`victoria-brightshield`: Lethal Company 4人コラボ `BCEIl2zlOxQ`、`riksa-dhirendra`: 100% Orange Juice `GH-vmr8HcmU` / `z5Aj09qnBEE`・Astral Wifi Fall Guys `MxA5xTiE2SA`・Bakamitai編曲 `Y-gq1WQyaF8`、`derem-kado`: マイクラ案内 `HuQimy8BzqA`、`shin-yuya`: Apex w/Suha `G307WXugP8c`・ホラゲ/Layers of Fear w/Nagi `yPK3BoumVOI` / `tKIAVikYVQk`・世界のにじさんじ Among Us `awGjv95-0lk`・殺戮の天使朗読 `lQ6s96ygUlE`、`roa-yuzuki`: ミックスマスター `a3XFCiNj7c0` / `_OORBUsaAbc`・Splatoon 2 `FEnzNJwHijM`・影廊 `1xxI_g-LtRw`・あくまのなつやすみ `qpn_UlgDkU0`、`gilzaren-iii`: にじ鯖マイクラ `eBDM96TDOeQ`）
  - `data/relations/qualifiers.yaml` に上記実共演（`hex-haywire` × `vezalius-bandage`、`victoria-brightshield` × `pomu-rainpuff` / `selen-tatsuki`、`riksa-dhirendra` × `zea-cornelia` / `nara-haramaung` / `amicia-michella`、`shin-yuya` × `hana-macchia` / `suha-min`、`gilzaren-iii` × `chaika-hanabatake` / `akari-shishido`）の `sourceUrl` 付き関係性修飾 **10 件**（`862 → 872` 件）を追加
  - `packages/graph-engine/test/graph.test.ts` の主催配信数下限回帰アサーション（`victoria-brightshield: 14→15`, `shin-yuya: 29→33`, `riksa-dhirendra: 17→20`, `hex-haywire: 16→21`, `roa-yuzuki: 29→31`）および新規キュレーション配信の参加者保持テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 269/269 PASS**）、`pnpm run build` PASS（ローカル `6,551 → 6,575` 配信 / ローカルエッジ `12,910 → 12,912` / 越境 `3,353` / `37` インサイト / メン限混入 `0` 件 / クライアントエントリ `466.23 kB`・gzip `131.07 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6557 -> 6575`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で新規 `24` 配信・関係性修飾 `10` 件の本番反映、および `hex-haywire` / `shin-yuya` / `riksa-dhirendra` / `victoria-brightshield` / `roa-yuzuki` の収録配信数・関係性タグ増加確認
  - 単独配信クリップ `clip-iDfcsagwKQY`（`ローレンのDiscord Checkpoint2026は…？`）のハッシュタグ由来誤検出（`kuzuha`, `ibrahim`, `akina-saegusa`）ガード検討、および新着配信・切り抜き・`/live` の `inferGameTag` / 抽出精度継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - `StreamDetailPage.tsx` の関連配信遷移時における埋め込み再生状態（`playingEmbed` / `thumbFailed`）リセット検討、および残余疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`）と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 167（2027-01-02）— 日次自律ループ: `StreamDetailPage` 関連配信遷移時の埋め込み／サムネイル状態リセット＆`/streams/:id` UIスモーク追加
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,370` 件・D1切り抜き `742` 件・公開配信 `6,581` 件 / `13,053` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `39` インサイト・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 166 新規 `cur-pxjPNzHhGqk` / `cur-GH-vmr8HcmU` / `cur-G307WXugP8c` / `cur-a3XFCiNj7c0` / `cur-eBDM96TDOeQ` 等および参加配信数の本番反映確認）、`/api/live`（`200`: 配信中 `13` 件・予定 `27` 件）、`/api/clips`（`200`: 全 `742` 件取得〔`video: 251`, `short: 491`〕・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（**`26/26` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B` 最新 5 run・`Loop A`・`Loop C`）すべて Green。なお `rss-RaSjYj4Hv2M` の概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、前回候補の `apps/web/src/pages/StreamDetailPage.tsx` を確認したところ、`playingEmbed` と `thumbFailed` が単なる `boolean` 状態のままで `stream.id` に紐づいておらず、同じコンポーネント上で「同じ出演者の関連配信・動画」等から別配信へ遷移した際、遷移前の埋め込み再生状態（`?autoplay=1` 付き `<iframe>`）やサムネイル取得失敗状態が遷移先配信へ引き継がれてしまう UI 不具合を確認した
- **UI修正・スモーク拡充（`apps/web/src/pages/StreamDetailPage.tsx`, `scripts/ui-smoke.ts`）**:
  - `StreamDetailPage.tsx` の `playingEmbed` / `thumbFailed` を既存の `streamClipsData` / `streamMetrics` と同様に `stream.id` スコープ状態（`playingEmbedStreamId` / `failedThumbStreamId`）へ変更し、配信遷移時の 1 フレーム遅延や誤自動再生・サムネイル失敗状態引き継ぎを解消。あわせて `relatedStreams` の `onSelectStream` にも `encodeURIComponent(id)` を適用
  - `scripts/ui-smoke.ts` の監視ルートに `/streams/cur-LQFGIpehXSo` を追加し、Loop B Preview スモークの自動検証対象を **13 → 14 ルート（26 → 28 チェック）** へ拡張
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 269/269 PASS**）、`pnpm run build` PASS（ローカル `6,575` 配信 / `12,912` エッジ / 越境 `3,353` / `37` インサイト / `sitemap.xml` `19,830` URL / Worker SSR `1,571.82 kB`・クライアントエントリ `466.23 kB`・`StreamDetailPage` `15.76 kB`・gzip `131.07 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6581 -> 6575`）。さらにローカル `vite preview` + ヘッドレス Chrome で `/streams/cur-LQFGIpehXSo` 埋め込み再生後に関連配信 `/streams/cur-XGdqUJ_BcuA` へ遷移し、`iframe` 数 `1 → 0`・サムネイル再生ボタン復元を実機確認
- **次回候補**:
  - Loop B 反映後の `/streams/cur-LQFGIpehXSo` を含む `smoke:ui`（**`28/28`**）成功確認
  - 単独配信クリップ `clip-iDfcsagwKQY`（`ローレンのDiscord Checkpoint2026は…？`）のハッシュタグ由来誤検出（`kuzuha`, `ibrahim`, `akina-saegusa`）の安全なガード設計（同クリップチャンネルの正当な共演タグ `#なるせ` 等を維持しつつ非共演トピックハッシュタグを抑制）
  - 残余疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`）の他枠共演・関係性修飾拡充、および新着配信・切り抜き・`/live` の `inferGameTag` / 抽出精度点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）と D1 Loop C キュー定期観測

### Loop 168（2027-01-02）— 日次自律ループ: 切り抜き `Discord Checkpoint` ハッシュタグ誤検出＆`VCR`/`@nq2` `#なるせ`×`naru-naruse` 誤混同ガード
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,370` 件・D1切り抜き `742` 件・公開配信 `6,581` 件 / `13,053` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`）、`/api/snapshot`（`200`: `39` インサイト・`gameTag` `2,689 / 6,581` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/live`（`200`: 配信中 `17` 件・予定 `23` 件）、`/api/clips`（`200`: `total: 742` 件・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、および本番 UI スモーク `pnpm run smoke:ui`（Loop 167 `/streams/cur-LQFGIpehXSo` 含む **`28/28` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 10 run（`Loop B`・`Loop A`・`Loop C`）すべて Green。なお `rss-RaSjYj4Hv2M` の概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番切り抜き全 `742` 件の監査において、① `clip-iDfcsagwKQY`（`ローレンのDiscord Checkpoint2026は…？`）が元配信名内の `【VCR STORY】` により単独振り返りガードの `preUrlHasCollab` をすり抜け、末尾ハッシュタグ `#葛葉 #イブラヒム #三枝明那` を共演者として誤検出していた点、② `clip-KqZboxulON8`（`@nq2` 明記）・`clip-yIwOTAmDAXI`・`clip-1j2K1h5ysQM` の 2026 年 12 月末 VCR STORY 切り抜き `3` 件で外部歌い手・配信者 **nqrse**（`#なるせ` / `@nq2`）が 2024-08-31 卒業の `naru-naruse`（成瀬鳴）と誤混同され、`naru-naruse` が参加者へ誤付与されていた点（他卒業ライバー `40` 名の全 `6,581` 配信・`742` 切り抜き横断監査では他に誤爆なし）を特定した
- **切り抜き抽出精度・テスト改善（`packages/graph-engine/src/clips.ts`, `packages/graph-engine/test/clips.test.ts`）**:
  - `prepareSingleSourceClipInputsForCollab` に単独 `Discord Checkpoint` / `Checkpoint 20\d{2}` トピック判定（`isSoloCheckpointRecap`）を追加し、タイトル・元配信タイトルに他ライバー不在時は元配信名の `VCR` 語に妨げられずトピック由来ハッシュタグ（`#葛葉 #イブラヒム #三枝明那`）を除外するよう改善
  - `extractClipMetadata` に `isLikelyNqrseContext`（ホストが `naru-naruse` 以外、かつ `成瀬鳴` の明示がなく、`@nq2` または `VCR STORY` / `VCR GTA` / `MADTOWN` 文脈がある場合）を追加し、nqrse への言及による `naru-naruse` 誤抽出を防止（正当な `成瀬鳴` 追悼・振り返り切り抜きは維持）
  - 本番 `742` 切り抜き全件の `refreshAutoSyncedClipMetadata` 差分照合で **対象 `4` 件（`clip-iDfcsagwKQY`, `clip-KqZboxulON8`, `clip-yIwOTAmDAXI`, `clip-1j2K1h5ysQM`）のみ修正・意図しない差分 `0` 件** を確認し、`clips.test.ts` に回帰テスト `1` 件（`4` アサーション、計 `24` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 270/270 PASS**）、`pnpm run build` PASS（ローカル `6,575` 配信 / `12,912` エッジ / 越境 `3,353` / `37` インサイト / `52` ローカル切り抜き / メン限混入 `0` 件 / Worker SSR `1,571.82 kB`・クライアントエントリ `466.23 kB`・gzip `131.07 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6581 -> 6575`）
- **次回候補**:
  - Loop B 反映後の `/api/clips` 上で `clip-iDfcsagwKQY`（`["lauren-iroas"]`）・`clip-KqZboxulON8`（`["lauren-iroas", "ibrahim"]`）・`clip-yIwOTAmDAXI`（`["lauren-iroas"]`）・`clip-1j2K1h5ysQM`（`["lauren-iroas"]`）の本番反映確認
  - 残余疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`）の他枠共演・関係性修飾拡充、および新着配信・切り抜き・`/live` の `inferGameTag` / 抽出精度点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - D1 Loop C キュー（保留 2 件含む）および次期 Loop A 同期後の新着配信・切り抜き定期観測

### Loop 169（2027-01-02）— 日次自律ループ: 疎結合帯の実在コラボ 12 配信・関係性修飾 8 件拡充＆`inferGameTag` 4 タイトル追加
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,371` 件・D1切り抜き `742` 件・公開配信 `6,581` 件 / `13,053` エッジ / 越境 `3,353` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions` 2026-12-27 分 `verified_tier1` + `hold` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `39` インサイト・`gameTag` `2,689 / 6,581` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/live`（`200`: 配信中 `16` 件・予定 `24` 件）、`/api/clips`（`200`: `total: 742` 件・メン限混入 `0` 件・Loop 168 対象 `clip-iDfcsagwKQY` `["lauren-iroas"]` / `clip-KqZboxulON8` `["lauren-iroas", "ibrahim"]` / `clip-yIwOTAmDAXI` `["lauren-iroas"]` / `clip-1j2K1h5ysQM` `["lauren-iroas"]` の本番反映を確認）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/units`・`/events`・`/schedule`・`/graph`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、`pnpm run d1:check-drift`（`needsSeed: false`・`240/240`）、および本番 UI スモーク `pnpm run smoke:ui`（**`28/28` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（`Loop B` 4 件・`Loop C` 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、疎結合帯（`shin-yuya` `deg=28`, `victoria-brightshield` `31`, `riksa-dhirendra` `34`, `kunai-nakasato` `36`, `chitose-kudou` `36`, `tsumugu-kataribe` `37`, `roa-yuzuki` `39`）の未収録コラボおよび `/live` を含む未分類ゲームタイトル（`Castle Crashers`, `The Watchers`, `Super Animal Royale`, `HORSE MAGNIFIER`）を特定した
- **データ・関係性修飾・ゲームタグ・テスト改善（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式/本人チャンネル一致・公開日時確認）を実測検証した公開コラボ配信 **12 本**（`581 → 593` 件）を `data/streams/curated-streams.yaml` へ追加（`riksa-dhirendra`: ID×KR大型Fall Guys `cE-ebZeIDFU`〔15名〕・CloverMcOver Castle Crashers `uDFEMZpdNNE`、`kyo-kaneko`: Lethal Company w/Shu & Kunai `2nBSvAfcb2Q`、`claude-clawmark`: TTT Super Animal Royale `FpUiJA0HLcM`、`victoria-brightshield`: SF6 w/Reimu `IUMFBMeGuZE`、`chigusa-nishizono`: Apex w/Chihiro & Yuya `tYv3jpMKUVs`、`shin-yuya`: Dawn Radio `xu1fFnmV1is`、`hana-macchia`: 国際Among Us `s0OnCYi8bes`・ID×KR L4D2 `3ki6PqikNzg`・Fall Guys w/Yuya `5z_fnbj0WB8`、`roa-yuzuki`: Raft `vnIYIa3tpDM`・The Watchers `obfRyL4grMA`）
  - `data/relations/qualifiers.yaml` に上記実共演（`riksa-dhirendra` × `so-nagi` / `oh-jiyu` / `ryu-hari` / `na-sera` / `rai-galilei`、`kunai-nakasato` × `shu-yamino`、`shin-yuya` × `chihiro-yuki`、`roa-yuzuki` × `belmond-banderas`）の `sourceUrl` 付き関係性修飾 **8 件**（`872 → 880` 件）を追加
  - `packages/graph-engine/src/extractor.ts` の `GAME_TAG_RULES` に `Castle Crashers`（`#CastleCrasher` ハッシュタグ対応含む）・`The Watchers`（括弧限定）・`Super Animal Royale`・`HORSE MAGNIFIER` を追加し、`extractor.test.ts`（`166` テスト）に回帰テストを追加
  - `packages/graph-engine/test/graph.test.ts` の主催配信数下限回帰アサーション（`victoria-brightshield: 15→16`, `shin-yuya: 33→34`, `riksa-dhirendra: 20→22`, `roa-yuzuki: 31→33`）および新規キュレーション配信の参加者保持テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 271/271 PASS**）、`pnpm run build` PASS（ローカル `6,575 → 6,587` 配信 / ローカルエッジ `12,912 → 12,918`〔`+6`〕 / 越境 `3,353 → 3,359`〔`+6`〕 / `37` インサイト / `gameTag` `2,740` 件 / `sitemap.xml` `19,848` URL / メン限混入 `0` 件 / クライアントエントリ `466.23 kB`・gzip `131.07 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6581 -> 6587`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で新規 `12` 配信・関係性修飾 `8` 件・`edges`（`+6` 越境エッジ）および `/live` 上の `HORSE MAGNIFIER` タグの本番反映確認
  - 公式動画 Short `rss-Xda_tLACMPk`（`ぷりんが思うリリ先輩のすっきゃねんななとこ`）等の単独語りに含まれる先輩言及の扱い検討、および新着配信・切り抜き・`/live` の `inferGameTag` / 抽出精度継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - D1 Loop C キュー（保留 2 件含む）および次期 Loop A 同期後の新着配信・切り抜き定期観測

### Loop 170（2027-01-02）— 日次自律ループ: 単独語りショート動画の非共演ガード（先輩褒め・例え・オススメ）＆`星導ショウ`愛称`るべ`追加
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,371` 件・D1切り抜き `742` 件・公開配信 `6,593` 件 / `13,059` エッジ / 越境 `3,359` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions` `verified_tier1` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `39` インサイト・`gameTag` `2,701 / 6,593` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 169 新規 `12 / 12` 配信の本番反映確認）、`/api/live`（`200`: 配信中 `12` 件・予定 `26` 件・`HORSE MAGNIFIER` タグ反映確認）、`/api/clips`（`200`: `total: 742` 件〔`video: 251`, `short: 491`, `liverSourced: 733`, `officialChannelSourced: 9`〕・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/units`・`/events`・`/schedule`・`/graph`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、`pnpm run d1:check-drift`（`needsSeed: false`・`240/240`）、および本番 UI スモーク `pnpm run smoke:ui`（**`28/28` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（`Loop B` 4 件・`Loop C` 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番 `6,593` 配信のコラボ抽出監査において、① 単独語りショート動画・切り抜き `3` 件（`rss-Xda_tLACMPk`「【ドカメロ】ぷりんが思うリリ先輩のすっきゃねんななとこ🍮💌」、`rss-e2G8kofAzRQ`「ゲームで出てくるキャラを九里詠太に例えて遊んでたら...?」、`rss-pM1ZrMtA1TI`「五木左京オススメのマックカスタマイズとは！」）で話題・例え・おすすめ言及対象が共演者として誤抽出されていた点、② `sho-hoshirube` の愛称 `るべ` 未登録により `rss-8c1jRtInN-4`（「【APEX】深夜ゲーム部【不破湊/るべ/カゲツ/にじさんじ】」）で `sho-hoshirube` が抽出漏れしていた点を特定した
- **抽出精度・マスタ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/livers/jp.yaml`, `data/streams/rss-streams.yaml`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `packages/graph-engine/src/extractor.ts` に `SOLO_TOPIC_MENTION_TITLE_PATTERNS`（`〜が思う〜の(すっきゃねん|好きな|...)ところ/とこ`、`を〜に例えて`、`〜(さん/...)オススメ/おすすめの`）を追加し、タイトルに明示コラボ語（`コラボ|ゲスト|対談|凸待ち|逆凸`）がなくトピック外タイトルにも対象ライバー不在の場合のみ非共演として除外するよう改善
  - `data/livers/jp.yaml` の `sho-hoshirube` `aliases` に `るべ` を追加（2文字純ひらがな境界により複合語誤爆を防止しつつ `rss-8c1jRtInN-4` を補完）
  - 本番 `6,593` 配信・`742` 切り抜き全件照合で **対象 `4` 配信（`rss-Xda_tLACMPk`, `rss-e2G8kofAzRQ`, `rss-pM1ZrMtA1TI`, `rss-8c1jRtInN-4`）のみ更新・意図しない差分 `0` 件** を確認し、`data/streams/rss-streams.yaml`（ローカル該当 3 件）を更新
  - `data/golden-set/collab-extraction.json`（76 → `80` ケース、旧 Loop 154 の `riri-senpai` テスト文例を実コラボ表記へ更新しつつ 4 件追加）および `packages/graph-engine/test/extractor.test.ts`（`172` テスト）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 276/276 PASS**）、`pnpm run build` PASS（ローカル `6,587` 配信 / ローカルエッジ `12,918` / 越境 `3,359` / `37` インサイト / `gameTag` `2,740` 件 / `sitemap.xml` `19,848` URL / メン限混入 `0` 件 / Worker SSR `1,572.06 kB`・クライアントエントリ `466.23 kB`・gzip `131.07 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6593 -> 6587`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-Xda_tLACMPk`（`["purin-lala-mode"]`）・`rss-e2G8kofAzRQ`（`["rayon"]`）・`rss-pM1ZrMtA1TI`（`["shoichi-kanda"]`）・`rss-8c1jRtInN-4`（`["minato-fuwa", "kagetsu-murakumo", "sho-hoshirube"]`）の本番反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - D1 Loop C キュー（保留 2 件含む）および次期 Loop A 同期後の新着配信・切り抜き定期観測

### Loop 171（2027-01-02）— 日次自律ループ: `/schedule` 非公式切り抜きタブの全件ページング取得＆別名検索・リセット改善
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,406` 件・D1切り抜き `742` 件・公開配信 `6,593` 件 / `13,059` エッジ / 越境 `3,359` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions` `verified_tier1` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `39` インサイト・`gameTag` `2,701 / 6,593` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 170 対象 `rss-Xda_tLACMPk` `["purin-lala-mode"]` / `rss-e2G8kofAzRQ` `["rayon"]` / `rss-pM1ZrMtA1TI` `["shoichi-kanda"]` / `rss-8c1jRtInN-4` `["minato-fuwa", "sho-hoshirube", "kagetsu-murakumo"]` の本番反映確認）、`/api/live`（`200`: 配信中 `15` 件・予定 `23` 件）、`/api/clips`（`200`: `total: 742` 件〔`video: 251`, `short: 491`, `liverSourced: 733`, `officialChannelSourced: 9`〕・メン限混入 `0` 件）、`/api/metrics`・`/changelog`・`/stats`・`/livers`・`/units`・`/events`・`/schedule`・`/graph`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、`pnpm run d1:check-drift`（`needsSeed: false`・`240/240`）、および本番 UI スモーク `pnpm run smoke:ui`（**`28/28` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（`Loop B` 4 件・`Loop C` 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、`apps/web/src/pages/SchedulePage.tsx`（「非公式切り抜き」タブ）を監査したところ、`/api/clips` のサーバー上限が `200` 件であるにもかかわらず初回 `fetchClips({ limit: 200 })` のみで追加ページ取得を行っていなかったため、タブ件数 `742` に対して見出し・検索・`推し圏内のみ`・ページング対象が最新 `200` 件止まりとなり、201〜742 件目が閲覧・検索できない UI バグを特定した（あわせて切り抜き検索のライバー `aliases` 未対応と検索クリアボタン時のページリセット漏れも確認）
- **UI・ロジック・テスト改善（`packages/graph-engine/src/clips.ts`, `packages/graph-engine/test/clips.test.ts`, `apps/web/src/pages/SchedulePage.tsx`）**:
  - `packages/graph-engine/src/clips.ts` に純粋ヘルパー `filterUnofficialClips` を新設し、形式・切り抜き元種別・`推し圏内`・フリーワード検索（タイトル / 切り抜き ch 名 / `gameTag` / 参加ライバーの `nameJa`・`nameEn`・`aliases`）を一本化
  - `apps/web/src/pages/SchedulePage.tsx` で初回ロードは先頭 `200` 件＋`counts` 取得に留めつつ、「非公式切り抜き」タブ（`activeTab === "clips"`）を開いた際に `mergeUniqueClips` で未取得ページ（`offset = 200, 400, ...`）を最後まで自動順次ロードするよう改善（進捗表示・最大ページ数/無進捗ガード・`条件をリセット` ボタン・検索クリア時ページ位置リセットを含む）
  - `packages/graph-engine/test/clips.test.ts` に `filterUnofficialClips` の単体テスト 1 件（別名検索・大文字小文字無視・複合フィルタ・推し圏内判定の 4 アサーション、計 `25` テスト）を追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 277/277 PASS**）、`pnpm run build` PASS（ローカル `6,587` 配信 / ローカルエッジ `12,918` / 越境 `3,359` / `37` インサイト / `52` ローカル切り抜き / `sitemap.xml` `19,848` URL / メン限混入 `0` 件 / Worker SSR `1,572.06 kB`・クライアントエントリ `466.27 kB`・`SchedulePage` `27.92 kB`〔gzip `6.89 kB`〕・gzip `131.08 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6593 -> 6587`）。さらにローカル `vite preview` + ヘッドレス Chrome（`/api/clips` 250 件モック 2 ページ）でタブ切替時の `offset=0, 200` 自動取得・246 件目アイテムのヒット・別名検索（`かなかな`）・`条件をリセット` 動作を確認
- **次回候補**:
  - Loop B 反映後の `/schedule`「非公式切り抜き」タブで全 `742` 件の自動ページング読み込み・検索・件数表示一致および `smoke:ui`（`28/28`）の本番反映確認
  - 新着配信（`rss-X93gt_iRang` 経験値トラップ等の未分類ゲームタグ含む）・切り抜き・`/live` に対する `inferGameTag` およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`tsumugu-kataribe`, `roa-yuzuki`, `ryoma-barrenwort`, `rai-galilei` 等）の他枠共演・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 172（2027-01-02）— 日次自律ループ: EN 同期/ユニットリンクフッター誤検出ガード（Denauth / TTT / BY THE BEAT）＆`経験値トラップ`→`Minecraft`補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,412` 件・D1切り抜き `754` 件・公開配信 `6,593` 件 / `13,059` エッジ / 越境 `3,359` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions` `verified_tier1` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `39` インサイト・`gameTag` `2,701 / 6,593` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名）、`/api/live`（`200`: 配信中 `13` 件・予定 `21` 件）、`/api/clips`（`200`: `total: 750` 件〔`video: 251`, `short: 499`, `liverSourced: 741`, `officialChannelSourced: 9`〕・メン限混入 `0` 件）、`/schedule`「非公式切り抜き」タブ実ブラウザ検証（全 `750 件` 自動ページング読み込み・コンソール/ページエラー `0` 件）、`/api/metrics`・`/changelog`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、`pnpm run d1:check-drift`（`needsSeed: false`・`240/240`）、および本番 UI スモーク `pnpm run smoke:ui`（**`28/28` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（`Loop B` 4 件・`Loop C` 1 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、疎結合帯チャンネルおよび D1 新着配信（`yt-30hZRAnVZ2E` 等）の抽出監査において、① `ryoma-barrenwort` 概要欄の `【Denauth - Follow my genmates!】`、② `kunai-nakasato` 概要欄の `TTT Genmates` リンク列、③ `zeal-ginjoka` 概要欄の `『BY THE BEAT』` メンバー SNS リンク列が既存の `stripCollabDescriptionBoilerplate` をすり抜け、単独配信へ同期/ユニットメンバーを誤抽出するリスクを特定した（あわせて `rss-X93gt_iRang` の `経験値トラップ` 未タグも確認）
- **抽出・ゲームタグ・テスト改善（`packages/graph-engine/src/extractor.ts`, `data/golden-set/collab-extraction.json`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `stripCollabDescriptionBoilerplate` に `【Denauth - Follow my genmates!】`、`TTT Genmates`（Twitter/YouTube ラベル2件以上伴うブロック限定）、`『BY THE BEAT』`（SNS URL 2件以上伴うブロック限定）の除去を追加し、`cur-b0Jn_smn-aw` 等の通常文脈や冒頭明示コラボ（`@Seible_nijisanji @ClaudeClawmark` 等）を維持したまま単独配信フッター誤爆を防止
  - `GAME_TAG_RULES` の `Minecraft` ルールに `経験値トラップ` を追加し、本番 `6,593` 配信全件照合で **対象 `rss-X93gt_iRang` のみ `Minecraft` 補完・既存コラボ配列差分 `0` 件** を確認
  - `data/golden-set/collab-extraction.json`（80 → `83` ケース）および `packages/graph-engine/test/extractor.test.ts`（`175` テスト）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 281/281 PASS**）、`pnpm run build` PASS（ローカル `6,587` 配信 / ローカルエッジ `12,918` / 越境 `3,359` / `37` インサイト / `sitemap.xml` `19,848` URL / クライアントエントリ `466.27 kB`・gzip `131.08 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6593 -> 6587`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で `rss-X93gt_iRang`（`gameTag: "Minecraft"`）および D1 還流後 `rss-30hZRAnVZ2E`（`["ryoma-barrenwort"]` 単独維持）の本番反映確認
  - 疎結合帯（`tsumugu-kataribe`, `roa-yuzuki`, `ryoma-barrenwort`, `rai-galilei`, `chitose-kudou`, `kunai-nakasato`, `rosemi-lovelock`, `lulu-suzuhara`）の他枠共演・関係性修飾拡充（例: `L0Nzsq4EpnA`, `i8o_ITbMruo`, `hJ7YuZCzWtg`, `A9qseRY0tRc` 等の watch 再検証・追記）
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従および D1 Loop C キュー保留 2 件の定期観測含む）

### Loop 173（2027-01-02）— 日次自律ループ: 疎結合帯の実在コラボ 12 配信・関係性修飾 5 件拡充＆`inferGameTag`（`アソビ大会51` / `It Takes Two` / `事故物件鑑定士試験`）補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,419` 件・D1切り抜き `771` 件・公開配信 `6,593` 件 / `13,059` エッジ / 越境 `3,359` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions` 2026-12-27 分 `verified_tier1` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `39` インサイト・メン限混入 `0` 件・Loop 172 対象 `rss-X93gt_iRang` `gameTag: "Minecraft"` および `rss-30hZRAnVZ2E` `["ryoma-barrenwort"]` の本番反映を確認）、`/api/live`（`200`: 配信中 `11` 件・予定 `25` 件）、`/api/clips`（`200`: `total: 764` 件〔`video: 256`, `short: 508`, `liverSourced: 755`, `officialChannelSourced: 9`〕・メン限混入 `0` 件）、`/api/metrics`・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、`pnpm run d1:check-drift`（`needsSeed: false`・`240/240`）、および本番 UI スモーク `pnpm run smoke:ui`（**`28/28` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions 最新 5 run（すべて `Loop B`）Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、疎結合帯（`rosemi-lovelock` `12` 配信・`ryoma-barrenwort` `42` 配信・`lulu-suzuhara` `53` 配信等）の未収録実在コラボ候補（`L0Nzsq4EpnA`, `i8o_ITbMruo`, `hJ7YuZCzWtg`, `A9qseRY0tRc` ほか）と `/live` の `yt-eK3jeDy-keQ`（`事故物件鑑定士試験`）および `It Takes Two` / `アソビ大会51` の `GAME_TAG_RULES` 未登録を特定した
- **データ・関係性修飾・ゲームタグ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/extractor.test.ts`, `packages/graph-engine/test/graph.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式チャンネル一致・公開日時確認）を実測検証した公開コラボ・音楽配信 **12 本**（`593 → 605` 件）を `data/streams/curated-streams.yaml` へ追加（`rosemi-lovelock`: アソビ大全51 w/アンジュ `L0Nzsq4EpnA`・PEAK w/ペトラ `i8o_ITbMruo`・OBSYDIA Minecraft `cyeGtI-tKfo`・OBSYDIA オフコラボ `cjNiFKV81vE`、`ryoma-barrenwort`: Chopcon PUBG w/Seible & Claude `hJ7YuZCzWtg`・Denauth MV `aKM-oIZSY1s`、`lulu-suzuhara`: スプラ3 w/天宮 `A9qseRY0tRc`・でびるるオフ `K18S_43iEr4`・でびるる It Takes Two `Nxg_yaGNz0w`・リゼるる デュエプレ `Yb-MctUVDcc`・リゼるる 3Dホラゲ `j-jrjqpoq2U`・十河ののは先輩後輩オフ `C-Q1BXa34FY`）
  - `data/relations/qualifiers.yaml` に未付与ペア（`rosemi-lovelock` × `ange-katrina` / `petra-gurin`、`ryoma-barrenwort` × `seible`、`lulu-suzuhara` × `kokoro-amamiya`、`nonoha-togawa` × `lulu-suzuhara`）の `sourceUrl` 付き関係性修飾 **5 件**（`880 → 885` 件）を追加
  - `packages/graph-engine/src/extractor.ts` の `GAME_TAG_RULES` に `アソビ大会\s*51`（`世界のアソビ大全51`）、`It Takes Two`、`事故物件鑑定士試験` を追加し、`extractor.test.ts`（`+3` アサーション）および `graph.test.ts`（新規 `6` 配信の参加者保持アサーション）を拡充
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 281/281 PASS**）、`pnpm run build` PASS（ローカル `6,587 → 6,599` 配信 / ローカルエッジ `12,918 → 12,920`〔`+2`〕 / 越境 `3,359 → 3,360`〔`+1`〕 / `37` インサイト / `gameTag` `2,747` 件 / `sitemap.xml` `19,848 → 19,862` URL / メン限混入 `0` 件 / Worker SSR `1,572.22 kB`・クライアントエントリ `466.27 kB`・gzip `131.08 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6593 -> 6599`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で新規 `12` 配信（`cur-L0Nzsq4EpnA`, `cur-i8o_ITbMruo`, `cur-cyeGtI-tKfo`, `cur-cjNiFKV81vE`, `cur-hJ7YuZCzWtg`, `cur-aKM-oIZSY1s`, `cur-A9qseRY0tRc`, `cur-K18S_43iEr4`, `cur-Nxg_yaGNz0w`, `cur-Yb-MctUVDcc`, `cur-j-jrjqpoq2U`, `cur-C-Q1BXa34FY`）・関係性修飾 `5` 件および `/live` 上の `事故物件鑑定士試験` タグ反映確認
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従含む）
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`, `ryoma-barrenwort`, `rai-galilei`）の他枠共演・関係性修飾拡充と D1 Loop C キュー（保留 2 件含む）定期観測

### Loop 174（2027-01-02）— 日次自律ループ: 単独振り返り切り抜き末尾タグ・チャンネル列誤検出ガード＆`inferGameTag` 4ルール追加（`人生ゲーム` / `Infliction` / `めっちゃカメレオン` / `キーボードパズル`）
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,426` 件・D1切り抜き `798` 件・公開配信 `6,605` 件 / `13,062` エッジ / 越境 `3,361` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions` 2026-12-27 分 `verified_tier1` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,705 / 6,605` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 173 新規 `12` 配信の本番反映確認）、`/api/live`（`200`: 配信中 `11` 件・予定 `31` 件・`事故物件鑑定士試験` タグ反映確認）、`/api/clips`（`200`: `total: 788〜789` 件〔初回確認 `788`: `video: 260`, `short: 528`, `liverSourced: 779`, `officialChannelSourced: 9`〕・メン限混入 `0` 件）、`/api/metrics`（`49` 件）・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、`pnpm run d1:check-drift`（`needsSeed: false`・`240/240`）、および本番 UI スモーク `pnpm run smoke:ui`（**`28/28` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B` 5 件・`Loop A` 3 件・`Loop C` 3 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、本番切り抜き全 `789` 件および `/live`・`/api/snapshot` の監査において、① 元配信タイトル行（`preUrl`）に「振り返り」を含む単独振り返り配信の切り抜きで、末尾の話題ハッシュタグ（`#レヨン` / `#倉持めると` 等）や URL 以降の話題対象チャンネル列（`@LuluSuzuhara`, `www.youtube.com/@Saotomeberry` 等）により非共演ライバーが誤抽出されていた `5` 件（`clip-dR5fKvSpFe8`, `clip-UNc5CtAkEvM`, `clip-1xC2vyhvp8Y`, `clip-pI2Kpk8p7Uo`, `clip-dBlBvFrTtAM`）を特定し、② `/live` の `yt-ciLXy03p94c`（`【人生ゲーム for Nintendo Switch】`）・`/api/snapshot` の `rss-Fb6-smpM-M4`（`#infliction`）・`rss-jcqSmquYk6w`（`【キーボードパズル】`）等で `GAME_TAG_RULES` が未登録であった点を特定した
- **切り抜きガード・ゲームタグ・テスト改善（`packages/graph-engine/src/clips.ts`, `packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/clips.test.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - `prepareSingleSourceClipInputsForCollab` で `preUrl` 側の `振り返り` も `isSoloReflection` 判定に含め、コラボ語・非ホスト共演者不在時は URL 以降の `#` タグに加えてチャンネルハンドル列（`CLIP_POST_URL_CHANNEL_HANDLE_RE`）を除外するよう改善（タイトルに共演者が明記された `clip-ek9BenA7Y9Y` 等は維持）。本番 `789` 切り抜き全件の `refreshAutoSyncedClipMetadata` 照合で **対象 `5` 件のみ誤検出除去・意図しない差分 `0` 件** を確認
  - `GAME_TAG_RULES` に `人生ゲーム`・`Infliction`・`めっちゃカメレオン`・`キーボードパズル` の `4` ルールを追加し、本番 `6,605` 配信全件照合で **対象 `2` 配信（`rss-Fb6-smpM-M4`, `rss-jcqSmquYk6w`）＋ `/live` `1` 件（`yt-ciLXy03p94c`）のみ補完・誤爆 `0` 件** を確認
  - `clips.test.ts`（`26` テスト、計 `4` ケース追加）および `extractor.test.ts`（`+4` アサーション）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 282/282 PASS**）、`pnpm run build` PASS（ローカル `6,599` 配信 / ローカルエッジ `12,920` / 越境 `3,360` / `52` ローカル切り抜き / `sitemap.xml` `19,862` URL / クライアントエントリ `466.27 kB`・gzip `131.08 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6605 -> 6599`）
- **次回候補**:
  - Loop B 反映後の `/api/clips` 上で対象 `5` 件（`clip-dR5fKvSpFe8` `["kotone-mikogami"]`, `clip-UNc5CtAkEvM` `["berry-saotome"]`, `clip-1xC2vyhvp8Y` `["lulu-suzuhara"]`, `clip-pI2Kpk8p7Uo` `["nozomi-ishigami","ruri-shioriha"]`, `clip-dBlBvFrTtAM` `["mito-tsukino"]`）および `/api/snapshot`・`/live` 上の `Infliction` / `キーボードパズル` / `人生ゲーム` タグの本番反映確認
  - 疎結合帯（`shin-yuya` `deg=28`, `victoria-brightshield` `31`, `riksa-dhirendra` `34`, `chitose-kudou` `36`, `kunai-nakasato` `36`, `tsumugu-kataribe` `37`, `hex-haywire` `38`, `roa-yuzuki` `39`）の他枠共演・関係性修飾拡充
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従および D1 Loop C キュー保留 2 件の定期観測含む）

### Loop 175（2027-01-02）— 日次自律ループ: 疎結合帯の実在コラボ 12 配信・関係性修飾 5 件拡充＆`inferGameTag` 枠内ゲーム URL / マリオメーカー2 補完
- **観測**: `/api/health` 正常（`240` ライバー・現役 `200` / 卒業 `40` / JP `172` / EN `41` / D1配信 `9,441` 件・D1切り抜き `811` 件・公開配信 `6,605` 件 / `13,062` エッジ / 越境 `3,361` / Loop C審査 `liveTelemetry`: 承認 `0`・却下 `0`・保留 `2`〔D1 `submissions` `verified_tier1` `2` 件・`pending` `0` 件〕）、`/api/snapshot`（`200`: `40` インサイト・`gameTag` `2,706 / 6,605` 件・メン限混入 `0` 件・ゼロ参加ライバー `0` 名・Loop 174 対象 `rss-Fb6-smpM-M4` `Infliction`〔なお `ange-katrina` × `so-nagi` は過去コラボ切り抜きショートと確認〕および `rss-jcqSmquYk6w` `キーボードパズル` の本番反映確認）、`/api/live`（`200`: 配信中 `14` 件・予定 `36` 件・`yt-ciLXy03p94c` `人生ゲーム` 反映確認）、`/api/clips`（`200`: `total: 808` 件〔`video: 273`, `short: 535`, `liverSourced: 799`, `officialChannelSourced: 9`〕・メン限混入 `0` 件・Loop 174 対象 `5` 件の誤検出除去反映確認）、`/api/metrics`（`49` 件）・`/feed.xml`・`/sitemap.xml`（すべて `200`）、`/api/nonexistent-check`（`404`）、`pnpm run d1:check-drift`（`needsSeed: false`・`240/240`）、および本番 UI スモーク `pnpm run smoke:ui`（**`28/28` 全パス**）正常を確認。オープン PR `0` 件（Loop C 自動 PR `0` 件）・未解決 Issue `0` 件・直近 GitHub Actions（`Loop B` 5 件・`Loop A` 3 件・`Loop C` 3 件）すべて Green。なお `rss-RaSjYj4Hv2M` の YouTube watch 概要欄は引き続き仮文言（`あとで書く♡`）のままだった。一方、疎結合帯（`shin-yuya` `deg=28`, `riksa-dhirendra` `34`, `chitose-kudou` `36`, `hex-haywire` `38`, `roa-yuzuki` `39`）の未収録実在コラボ・関係性修飾候補と、新着 `rss-6aREOToWZrY` 概要欄の `＝＝＝ PUKEY GODDESS SHOT TRICK https://alliance-arts.co.jp/products/... ＝＝＝` 枠内ゲームタグ未検出を特定した
- **データ・関係性修飾・ゲームタグ・テスト拡充（`data/streams/curated-streams.yaml`, `data/relations/qualifiers.yaml`, `packages/graph-engine/src/extractor.ts`, `packages/graph-engine/test/graph.test.ts`, `packages/graph-engine/test/extractor.test.ts`）**:
  - YouTube `oEmbed`（全件 HTTP `200`）および `watch`（`playabilityStatus: OK`・非メン限・公式チャンネル一致・公開日時確認）を実測検証した公開コラボ・音楽配信 **12 本**（`605 → 617` 件）を `data/streams/curated-streams.yaml` へ追加（`roa-yuzuki`: 紅白饅頭 マリオメーカー2 `OwvRamXpvWs`・マリオパーティ w/ルイス `x8-q0yqIYLU`・こあくまん マイクラ `8I4d4ZRRoJo`, `qCQg38rKwn4`, `wWUUFCCHMeI`、`chitose-kudou`: ちとでびる マイクラ `i5HXb0JPSi4`、`shin-yuya` / `riksa-dhirendra`: ID×KR L4D2 `j4AKiwEdpX8`・KR LoL `DIT453Ifgjs`・レイ先生の日本語教室 `1NH-VVV6WAw`・Horror game w/Nagi `Ke1tB-UeIGY`・生演奏リレー `jPuAzw2jCfY`、`hex-haywire`: Phasmophobia w/Kotoka `NGJYEvbw3pw`）
  - `data/relations/qualifiers.yaml` に上記実共演（`debidebi-debiru` × `chitose-kudou`、`roa-yuzuki` × `akina-saegusa`、`ririmu-makaino` × `roa-yuzuki`「こあくまん」、`riksa-dhirendra` × `layla-alstroemeria`、`hex-haywire` × `kotoka-torahime`）の `sourceUrl` 付き関係性修飾 **5 件**（`885 → 890` 件）を追加
  - `packages/graph-engine/src/extractor.ts` に `スーパーマリオメーカー2` ルールと `FRAMED_GAME_URL_BLOCK_RE`（`alliance-arts.co.jp/products/` 枠内URL判定）を追加し、本番 `6,000` RSS 配信照合で **対象 `rss-6aREOToWZrY`（`PUKEY GODDESS SHOT TRICK`）のみ補完・誤爆 `0` 件** を確認
  - `graph.test.ts`（新規 `6` 配信の参加者保持テスト）および `extractor.test.ts`（`+2` アサーション）に回帰テストを追加
- **検証**: `pnpm run typecheck` PASS、`pnpm run test`（`vitest` **11/11 files 282/282 PASS**）、`pnpm run build` PASS（ローカル `6,599 → 6,611` 配信 / ローカルエッジ `12,920` / 越境 `3,360` / `37` インサイト / `gameTag` `2,757` 件 / `52` ローカル切り抜き / `sitemap.xml` `19,874` URL / メン限混入 `0` 件 / Worker SSR `1,572.94 kB`・クライアントエントリ `466.27 kB`・gzip `131.08 kB`・500kB 超警告 0 件）、`pnpm run data:shrink-guard` PASS（`liveLivers: 240 -> 240`, `liveStreams: 6605 -> 6611`）
- **次回候補**:
  - Loop B 反映後の `/api/snapshot` 上で新規 `12` 配信（`cur-OwvRamXpvWs`, `cur-x8-q0yqIYLU`, `cur-8I4d4ZRRoJo`, `cur-qCQg38rKwn4`, `cur-wWUUFCCHMeI`, `cur-i5HXb0JPSi4`, `cur-j4AKiwEdpX8`, `cur-DIT453Ifgjs`, `cur-1NH-VVV6WAw`, `cur-Ke1tB-UeIGY`, `cur-jPuAzw2jCfY`, `cur-NGJYEvbw3pw`）・関係性修飾 `5` 件および `rss-6aREOToWZrY`（`PUKEY GODDESS SHOT TRICK`）の本番反映確認
  - 疎結合帯（`shin-yuya`, `victoria-brightshield`, `riksa-dhirendra`, `kunai-nakasato`, `chitose-kudou`, `tsumugu-kataribe`, `hex-haywire`, `roa-yuzuki`）の他枠共演・新エッジ探索（未接続ペア補完）
  - 新着配信・切り抜き・`/live` に対する `inferGameTag` およびコラボ抽出精度の継続点検（`rss-RaSjYj4Hv2M` 概要欄追従および D1 Loop C キュー保留 2 件の定期観測含む）

---

## 次回改善候補キュー（Loop 18 以降）

- [x] **UI小改善**: ヘッダー検索欄プレースホルダーを「検索...」等に短縮し、狭い画面での見切れを解消
- [x] **UI小改善**: ライバー詳細ページ（`LiverDetailPage.tsx`）の「マイ推しに登録」「この人の情報を提供」ボタンに `whitespace-nowrap` を付与
- [x] **データ拡充**: にじさんじ JP（Idios・定番ハブ勢）および NIJISANJI EN（Krisis・Ethyria）を 20 名追加（計 80 名、全件実測検証済み）
- [x] **グラフ深化**: グラフ画面に「ユニット／企画フォーカス」および最短経路の「Xシェア用テキストコピー」を追加
- [x] **データ拡充（次期）**: にじさんじ JP（あやかき・ぽさんけ・Nornis・定番先輩ハブ）および NIJISANJI EN（ILUNA・XSOLEIL）を 20 名追加（**計 100 名到達**、全件実測検証済み）
- [x] **Loop C 強化**: `data/golden-set/submission-triage.json` を 6 → **14 ケース** に拡充し、日英メン限/FC限定/インジェクション/個人情報/曖昧短文の判定抜けを修正（Loop 23）
- [x] **品質ゲート**: Playwright（`playwright-core` + システム Chrome）によるデスクトップ/モバイル幅チェック・コンソールエラー検証・バッジ可視性チェックを Loop B Preview スモークへ自動化（`scripts/ui-smoke.ts`）
