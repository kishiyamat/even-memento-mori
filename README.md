# Memento Mori for Even G2

Memento Moriは、人生の残り時間を年・月・週・日と、これから迎える季節や行事の回数で見るEven G2向けアプリです。『DIE WITH ZERO』p.110に登場するFinal Countdownを着想源に、自由な時間を大切な活動や経験に配分するきっかけをつくります。

MVPではスマートフォンで生年月日と想定寿命を設定し、Even G2で残り時間と経験回数を確認できます。表示は日本語と英語を選べます。春と夏の基準日は変更でき、既定値は4月1日と7月1日です。想定寿命は計算上の仮定です。

Settings and glasses views are available in English and Japanese. Set a date of birth and an assumed lifespan to see the time and experiences remaining under that assumption. Spring and summer dates are configurable.

## セットアップと確認

Node.js 24を推奨します。Node.js 22.13以降の22系も使えます。どちらも同梱のnpmで `npm ci` を実行でき、CIではNode.js 22と24で検証します。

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

## 開発者向けノート

- `src/calendar.ts` は暦日を受け取って残り時間と経験回数を計算します。端末の現地日付は呼び出し側で取得します。月末、うるう年、終了日の扱いは設計書に記載しています。 [設計書](docs/design.md)
- `src/settings.ts` は設定をバージョン付きJSONとしてEven Hub SDKのローカルストレージに保存します。`src/phone.ts` がスマートフォンの設定画面、`src/glasses.ts` がG2の描画とR1イベントを担当します。テストや不具合報告には架空の生年月日を使ってください。
- `npm run check` でCIと同じLint、整形、型検査、単体テスト、ビルドを実行できます。MVP v0.1.0では単体テスト24件と、模擬ブリッジを使ったChromiumでの日英切り替え、設定復元、日付変更、画面操作の確認が通過しました。 [MVPのCI結果](https://github.com/kishiyamat/even-memento-mori/actions/runs/47491839561)
- 公式シミュレーターはCloud環境でWebKitの実行ファイルがシステムの固定パスに必要なため、描画確認が未完了です。G2・R1実機、Private build、Betaの結果は、アプリ版・ファームウェア版・検証モードを添えて記録してください。iPhoneロック中の検証にはBetaビルドを使用します。 [実機検証Issue #6](https://github.com/kishiyamat/even-memento-mori/issues/6)
- `npm run pack` で生成した `.ehpk` をPrivate buildとしてアップロードするには、Even Hubの開発者アカウントが必要です。CLI経由で作業する場合は `npx evenhub self-check` で認証状態を確認できます。v0.1.0が要求するEven Realitiesアプリの最低バージョンは `2.2.10` です。

## 開発フロー

作業はGitHub Issueに記録し、Issueごとに `main` から目的を絞ったブランチを作成します。変更をPRにし、本文に `Closes #<issue>` を記載してください。CI成功とレビュー後にsquash mergeします。

[設計と検証項目](docs/design.md) · [プライバシー](PRIVACY.md) · [変更履歴](CHANGELOG.md)
