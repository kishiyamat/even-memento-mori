# Memento Mori for Even G2

Memento Moriは、人生の残り時間を年・月・週・日と、これから迎える季節や行事の回数で見るEven G2向けアプリです。『DIE WITH ZERO』p.110に登場するFinal Countdownを着想源に、自由な時間を大切な活動や経験に配分するきっかけをつくります。

MVPではスマートフォンで生年月日と想定寿命を設定し、Even G2で残り時間と経験回数を確認できます。表示は日本語と英語を選べます。春と夏の基準日は変更でき、既定値は4月1日と7月1日です。想定寿命は計算上の仮定です。

Settings and glasses views are available in English and Japanese. Set a date of birth and an assumed lifespan to see the time and experiences remaining under that assumption. Spring and summer dates are configurable.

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
4. スマートフォンで設定を保存し、グラスで残り日数などを確認します。R1の上下スクロールでページを送り、ダブルタップでシステム終了確認を開きます。
5. 日英の視認性、設定の復元、日付変更後の表示を確認します。オフラインとiPhoneロック中の起動・操作は配布ビルドで確認します。使用バージョンと結果を記録してください。

開発者ポータルのPrivate build用パッケージは `npm run pack` で `out.ehpk` に生成できます。

[公式クイックスタート](https://hub.evenrealities.com/docs/get-started/quickstart) · [QR実機検証](https://hub.evenrealities.com/docs/test/local-testing) · [審査・QA](https://hub.evenrealities.com/docs/ship/app-submission)

## 開発フロー

作業はGitHub Issueに記録し、Issueごとに `main` から目的を絞ったブランチを作成します。変更をPRにし、本文に `Closes #<issue>` を記載してください。CI成功とレビュー後にsquash mergeします。

[設計と検証項目](docs/design.md) · [プライバシー](PRIVACY.md) · [変更履歴](CHANGELOG.md)
