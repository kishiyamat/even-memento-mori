# Memento Mori for Even G2

Memento Moriは、人生の残り時間を年・月・週・日と、これから迎える季節や行事の回数で見るEven G2向けアプリです。『DIE WITH ZERO』p.110に登場するFinal Countdownを着想源に、自由な時間を大切な活動や経験に配分するきっかけをつくります。

現在は開発基盤の段階です。Even Realitiesアプリ内の既存アプリ調査を完了し、同等アプリが見つからなければMVPの実装を開始します。

## セットアップと確認

Node.js 24とnpmを使用します。

```sh
npm ci
npm run dev
```

別ターミナルで `npm run simulate` を実行し、シミュレーターで起動画面を確認します。

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

## G2での確認

1. G2とR1をペアリングし、Even RealitiesアプリでDeveloper Modeを有効にします。
2. スマートフォンと同じLAN上のPCで `npm run dev -- --host 0.0.0.0` を実行します。
3. `npx evenhub qr --url "http://<PCのLAN IP>:5173"` を実行し、Even HubからQRコードを読み取ります。
4. 日本語・英語の視認性、R1操作、起動と終了、設定の復元、日付変更後の表示を確認します。オフラインとiPhoneロック中の起動・操作は配布ビルドで確認します。使用バージョンと結果を記録してください。

[公式クイックスタート](https://hub.evenrealities.com/docs/get-started/quickstart) · [QR実機検証](https://hub.evenrealities.com/docs/test/local-testing) · [審査・QA](https://hub.evenrealities.com/docs/ship/app-submission)

## 開発フロー

作業はGitHub Issueに記録し、Issueごとに `main` から目的を絞ったブランチを作成します。変更をPRにし、本文に `Closes #<issue>` を記載してください。CI成功とレビュー後にsquash mergeします。

[設計と検証項目](docs/design.md) · [プライバシー](PRIVACY.md) · [変更履歴](CHANGELOG.md)
