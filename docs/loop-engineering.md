# 「にじナ！」ループエンジニアリング運用設計

## 1. 3つの自律ループ

### Loop A: データ＆ナレッジ自律更新ループ（15分〜日次）
1. **Sense（15分 / `workers/poller`）**: YouTube RSS を差分巡回し、配信予定・LIVE・新着アーカイブを D1 へ upsert。
2. **Extract（日次 / `loop-data-sync.yml`）**: タイトル・概要欄のチャンネルURL・メンション・日英名・愛称からコラボ関係を自動抽出。
3. **Safety & Integrity Gate**: メンバーシップ限定・非公開・重複ID・孤立参照を検証で完全ブロック。
4. **Atomic Publish**: 検証済み `snapshot-{sha}.json` を R2 に保存し、KV の `active_snapshot_key` を切替（異常時はキーを1つ戻すだけで1秒ロールバック）。

### Loop B: プロダクト自律リリースループ（PR単位）
すべてのコード・マスタ・プロンプト変更は以下の多段品質ゲートを通過しないと本番に出ない。

1. **Gate 1 — 静的 & スキーマ検証**: `pnpm run data:build`（YAML参照整合性・メン限ゼロ）、`pnpm run typecheck`
2. **Gate 2 — Golden Set 回帰テスト**: `pnpm run test`（実配信想定のコラボ抽出、表記揺れ、JP×EN越境、メン限除外、最短経路、初コラボ/久々コラボ判定、Loop C トリアージ）
3. **Gate 3 — ビルド検証**: `pnpm run build`（Webアプリ + Poller Worker）
4. **Gate 4 — 段階デプロイ & 自動ロールバック** (`release-prod.yml`):
   - `wrangler versions upload` で新バージョンを作成
   - 本番トラフィック **10%** をカナリア割当
   - `scripts/smoke-test.ts` で主要API・非公式表記・投稿トリアージ正常/NG動作を検証
   - 合格 → **100%** 展開 / 失敗 → `wrangler rollback` ＋ 障害 Issue を自動起票

### Loop C: 集合知育成ループ（情報提供 → 審査 → 調査 → 反映）
```text
ユーザー（シンプルテキスト + 任意URL）
  ▼
POST /api/submissions（ログイン不要 / 本番は Cloudflare Turnstile 併用）
  ▼
Gemini Decisions API (gemini-decision-2, v1beta) 1パス5軸評価
  ・is_spam_or_abuse (noul)
  ・is_guideline_violation (noul: メン限/FC限定/前世/中の人/個人情報/不仲デマ)
  ・is_nijisanji_related (noul)
  ・submission_category (choice)
  ・actionability_score (score: 0〜4 ルーブリック)
  ▼
ルーター判定
  ・NG (violation >= 0.35 or spam >= 0.5) ─→ reject（原文非保存・即時破棄）
  ・合格 (related >= 0.7 and score >= 2.2) ─→ approve_for_research
  ・グレー ─→ hold（要確認キュー）
  ▼
裏取り調査 (gemini-helium / 一次ソース照合)
  ・Tier 1（客観ファクト確証あり：公開動画の紐づけ等）─→ 自動反映可能
  ・Tier 2（マスタ・文脈追加：非公式コンビ名・愛称等）─→ 根拠付き GitHub PR 自動起票
```

## 2. 緊急ロールバック手順

- **データのみ異常**: Cloudflare KV `active_snapshot_key` を直前の `snapshot-{prev}.json` へ戻す（約1秒）。
- **アプリ異常**: `release-prod.yml` が自動で `wrangler rollback` を実行。手動の場合は `cd apps/web && npx wrangler rollback`。

## 3. Loop 0 → Loop 4 ロードマップ

- **Loop 0（本構成）**: 設計ドキュメント、モノレポ骨格、JP/EN/卒業初期データ、グラフエンジン、動くMVP全6画面、Decisions APIトリアージUI、Poller骨格、GitHub Actions 4ワークフロー、全テスト＆スモークテスト開通。
- **Loop 1（実データ自律接続）**: Cloudflare リソース（D1/R2/KV）本番作成、全JP/EN/卒業ライバーマスタ拡充、YouTube RSS + API 差分巡回の本番稼働。
- **Loop 2（AI実審査＆裏取り本稼働）**: `GEMINI_API_KEY`・Turnstile 接続、実運用 Golden Set 拡充、確信度しきい値キャリブレーション、週次自己改善 PR 自動起票。
- **Loop 3（探索＆歴史の深化）**: 年代スライダー（2018→現在）、Sigma.js WebGLユニバースマップ切替、楽曲・歌ってみた特化グラフ、Playwright E2E・ビジュアル回帰ゲート追加。
- **Loop 4（盛り上げ＆拡散）**: 推し圏内マップ・A×Bコラボ記録のOG画像自動生成、六次の隔たりチャレンジ、今日の1本アーカイブガチャ。
