# 「にじナ！」アーキテクチャ設計

## 1. システム全体構成（GitHub + Cloudflare + Gemini API）

```text
[宣言的マスタ: GitHub data/*.yaml]
   │  PR / 品質ゲート / Golden Setテスト
   ▼
[GitHub Actions: Loop A / B / C]
   ├── scripts/build-graph-snapshot.ts ─→ 検証済み snapshot.json
   ├── Loop A: コラボ自動抽出・検証 ─→ R2 (snapshot) + KV (ポインタ切替)
   ├── Loop B: Workers Gradual Deployment (10% → smoke → 100% / 自動rollback)
   └── Loop C: Gemini Decisions API (gemini-decision-2, v1beta)
                └─ 合格分 ─→ gemini-helium 裏取り調査 ─→ Tier 1 自動反映 / Tier 2 PR自動起票

[Cloudflare Edge]
   ├── workers/poller (Cron: */15 * * * *) ─→ YouTube RSS 差分監視 (メン限除外) ─→ D1
   ├── apps/web (Hono Worker + Static Assets)
   │     ├── /api/health, /api/graph, /api/insights, /api/schedule
   │     ├── /api/livers/:slug, /api/pairs/:a/:b
   │     └── /api/submissions ─→ Decisions API トリアージ (NG時は原文非保存)
   ├── Cloudflare D1 (SQLite): 配信・エッジ・投稿キュー・審査ログ
   ├── Cloudflare R2: 事前計算済みナレッジグラフJSON（Egress無料）
   └── Cloudflare KV: グラフバージョンポインタ & Feature Flags（1秒データロールバック）
```

## 2. 主要 ADR（アーキテクチャ決定記録）

### ADR-001: Webアプリ基盤に React 19 + Vite + Hono on Cloudflare Workers を採用
- **理由**: `@cloudflare/vite-plugin` によりローカル開発から本番 `workerd` までランタイム差異が最小で、SSRハイドレーション衝突なしに高フレームレートのインタラクティブグラフを提供できる。ビルド・CI品質ゲートが高速で、ループエンジニアリングの回転速度を最大化できる。

### ADR-002: `graphology` 計算エンジン + 高DPI Canvas 2D レンダラー
- **理由**: `packages/graph-engine` を純粋TypeScript（Node専用 `loader.ts` を分離）で実装することで、Worker・CLI・テスト・UI間で同一ロジック（最短経路、1ホップ推し圏内、初コラボ判定）を共有できる。Canvas 2D は WebGL 非対応のヘッドレス検証環境でも安定動作し、数百ノード規模で十分滑らか。ノード数が1,000超に育った場合は同じ `GraphSnapshot` 形式のまま Sigma.js (WebGL) へ差し替え可能。

### ADR-003: Loop C 入口トリアージに Gemini Decisions API (`gemini-decision-2`, `v1beta`) を採用
- **理由**: 自由生成LLMと違い、ゼロ出力トークン・1パスで複数質問（`noul` / `choice` / `score`）のキャリブレーション済み確率を返せるため、超低コスト・低遅延・プロンプトインジェクション耐性が高い。
- **フォールバック**: `GEMINI_API_KEY` 未設定のローカル環境・CIでは、同一返却型・確率レンジを持つ決定論的評価器へ自動フォールバックする。
- **モデルポリシー**: トリアージには `gemini-decision-2`、裏取り調査には `gemini-helium`（Interactions API）を使用する。レガシーモデル（`gemini-2.5-*` / `gemini-2.0-*` / `gemini-1.5-*`）は使用しない。

### ADR-004: ストレージ二層化（Git宣言的マスタ + D1/R2/KV動的データ）
- ライバー・同期・ユニット・大型企画などの構造マスタは `data/*.yaml` として Git 管理し、PRとスキーマ検証で進化させる。
- 配信スケジュール・動的エッジ・投稿キュー・監査ログは D1、計算済みグラフスナップショットは R2、現在アクティブなバージョンポインタは KV で管理し、アトミック切替と即時ロールバックを可能にする。

## 3. コスト見込み（初期〜中規模）

| リソース | 見込み | 備考 |
| :--- | :--- | :--- |
| Cloudflare (Workers / D1 / R2 / KV / DNS / Analytics) | 無料枠〜月額 \$5 | Workers Paid プラン範囲内、R2 Egress 無料 |
| GitHub Actions | 無料 | Publicなら無料、Privateでも高頻度監視をWorkers Cronに分離して枠内 |
| Gemini Decisions API (`gemini-decision-2`) | 月額数十円〜数百円 | 0出力トークン、\$0.10 / 1M入力トークン |
| Gemini Interactions API (`gemini-helium`) | 月額数百円 | 新着差分・合格投稿の裏取りのみバッチ実行 |
