# にじナ！（nijina.link）

**にじさんじの「今」と「つながり」が見える、非公式ナレッジグラフ＆活動データベース**

> [!NOTE]
> 本プロジェクトは ANYCOLOR株式会社 および にじさんじ公式 とは一切関係のない、個人運営の非公式ファンサイトです。
> 公式トレーディングカードゲーム『NIJISANJI 7 Colors Card Game（通称：にじなな）』とも無関係です。

## 特徴（3つの自律ループ）

1. **Loop A（データ＆ナレッジ自律更新）**: Cloudflare Workers Cron（15分ごとのYouTube RSS差分監視）と GitHub Actions によるコラボ自動抽出・検証・R2配信・KVアトミック切替。
2. **Loop B（プロダクト自律リリース）**: 型チェック・スキーマ整合性・Golden Set抽出精度・メン限混入ゼロテストを通過した変更のみを Cloudflare Workers Gradual Deployments（10% → スモーク → 100%）で展開。失敗時は自動ロールバック。
3. **Loop C（集合知育成）**: ユーザーからのシンプルなテキスト情報提供を **Gemini Decisions API (`gemini-decision-2`, `v1beta`)** で1パス多軸確率審査（スパム・メン限/前世NG・関連性・カテゴリ・検討価値）。合格分のみを **`gemini-helium`** で一次ソース裏取り調査し、Tier 1 自動反映 / Tier 2 マスタ更新PR自動起票。

## ローカル起動

```bash
pnpm install
pnpm run dev
```

APIキー（`GEMINI_API_KEY`）が未設定でも、Decisions API / Interactions API と同じスキーマの決定論的ローカルフォールバックが動作し、全画面・全API・全テストをローカル完結で検証できます。

## コマンド一覧

- `pnpm run data:build` — `data/*.yaml` を検証し、`apps/web/public/data/snapshot.json` を生成
- `pnpm run typecheck` — 全パッケージ・スクリプトの TypeScript 型チェック
- `pnpm run test` — Golden Set（コラボ抽出・メン限除外・Decisions API トリアージ・グラフ計算）テスト
- `pnpm run build` — 全ワークスペース（Webアプリ + Poller Worker）をビルド
- `pnpm run smoke` — 起動中のサーバーに対して自動スモークテストを実行（`SMOKE_BASE_URL` 指定可）
- `pnpm run loop:triage` — Loop C 審査＆裏取り調査 CLI

## ドキュメント

- [企画書 v1.1](docs/product-spec.md)
- [アーキテクチャ設計](docs/architecture.md)
- [ループエンジニアリング設計](docs/loop-engineering.md)
