# 変更履歴（CHANGELOG）

## v2.0.0 - 2026-12-12

First release of the redesigned implementation. Commands, user-facing
strings, and data formats preserve parity with the previous release,
while the internal structure and safe defaults were rebuilt.


### 変更

- レイヤード構成へ再設計（`src/config` / `src/platform` / `src/domain` /
  `src/discord`、境界・公開スキャンを CI に追加）。コマンド定義・文言・
  閾値・SQLite スキーマは本番と同一（`docs/parity.md`、フィクスチャ照合テスト）
- 安全な既定値: punitive moderation actions and privileged intents are now opt-in (`MODERATION_ACTIONS_ENABLED=true` + `ENABLE_PRIVILEGED_INTENTS=true` restore previous behaviour)
- `LOG_LEVEL` / `EMBED_FOOTER` を追加（既定は従来どおり）。環境変数の
  タイポ警告と値検証を追加。`ecosystem.config.cjs` は `deploy/` へ移動し
  systemd ユニット雛形を追加

## v1.0.0（2026-11-28）

### 追加

- 統一開発フローの土台（Issue / PR テンプレート、CONTRIBUTING、CI ワークフロー、Dependabot）を追加
- ワンコマンドビルド（build.sh / build.bat）を追加
- プレゼンス・サイクルの単体テスト（整形・位相・送信スケジュール）を追加

### 変更

- ゼロから再実装し、バージョンを 1.0.0 に振り直した。旧実装（最終 v0.2.1）の全機能・全コマンドを再現し、保存形式（SQLite `data/mabubot-guard.db`）と pm2 アプリ名は旧実装と同一に保った
- テストの配置を `src/test/` からルートの `tests/` に移し、ビルド成果物を `dist/src/` と `dist/tests/` に分けた（aegis-bot の構成に統一）
- コメント規約（バナー見出し＋絵文字マーカー）とドキュメント形式（README のメタ表・コマンド表・環境変数表・判断記録）を基準に統一した

### 修正

- `/watching set` の返信文面テストの前提を実挙動に合わせて修正した。旧テストは旧統一形式（`/help | {ping}ms`）の表示を期待していたが、実装はプレゼンス・サイクルへ移行済みで、旧テストは本番スナップショットの時点でも失敗していた。実装の振る舞いは変更せず、テスト側をサイクル文言の検証に直した
