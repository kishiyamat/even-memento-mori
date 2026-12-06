# Memento Mori for Even G2

Memento Moriは、『DIE WITH ZERO』を着想源に、大切な人との経験、仕事で取り組める目標、お金を同じ時間軸で考えるEven G2向けアプリです。スマートフォンのホームとG2で3つの試算を確認できます。入力と保存はスマートフォンの「設定」と「お金」のダイアログで行います。

「大切な人を追加」からイニシャル・年齢・関係と、旅行・食事の頻度を選ぶと、その人とこれからできる回数を見積もれます。映画、コンサート、お出かけ、スポーツも人ごとに追加できます。たとえば「2年に1回の旅行」「月1回の食事」のように選べます。寿命の平均とばらつきは生命表から初期設定し、調整できます。 [計算と出典](docs/design.md#大切な人ごとの試算)

「仕事」では、3つの長さで退職までに完了できる件数を概算します。初期値は1年・5年・10年で、月または年単位で変更できます。たとえば残りが23年なら、初期値での概算はそれぞれ23件・4件・2件です。

期間の基準は日本の出生時平均寿命84.13歳です。2024年の男女計の値を全員に共通で使います。自分の年齢は「あなた」のホイールで選べます。初回は40歳です。正確な生年月日は詳細設定で入力できます。お金は、現在の資産総額、税引後の期待年率、年間インフレ率、年間の手取り給与と支出から試算します。国・地域に応じた通貨を初期表示し、設定で変更できます。試算額は選んだ通貨の現在価値で表示します。 [日本版死亡データベース](https://www.ipss.go.jp/p-toukei/jmd/00/STATS/E0per.txt)

Memento Mori estimates how many activities you could share with each loved one and how many projects could fit before retirement. Choose a frequency for trips and meals, and add activities such as movies or concerts. Project durations default to one, five, and ten years and can be changed in months or years. Each estimate assumes projects of that length are completed one at a time. The phone and glasses support English and Japanese. The planning horizon uses Japan’s 2024 life expectancy at birth for both sexes. To estimate future balances, enter your assets, expected annual after-tax return, annual inflation, plus your annual after-tax pay and spending. The app starts with the currency for your device’s country or region and shows balances in today’s value in the currency you choose.

「お金」では、現在の金融資産、年間支出、税引後リターンをもとに概算と資産推移を表示します。手取り給与は必要に応じて入力できます。「お金」のダイアログで基本・試算・詳細を切り替えます。「詳細」から年金、ローン、単発支出、インフレ率などを項目ごとに開いて設定できます。「試算の内訳」「年ごとの試算」は保存前に確認できます。 [資産シミュレーションの調査](docs/finance-research.md)

Enter an annual spending total and optionally break it down by purpose. Enter pension separately with its starting age and annual take-home amount. Preview annual cash flow and the asset forecast before saving.

手取り給与は退職年齢まで計上します。資産の運用損益は税引後リターンとインフレ率から現在価値で計算します。旧版で保存した入金額・出金額はそれぞれ該当する欄に引き継ぎます。

After-tax work income ends at the retirement age you choose. Investment gains and losses are shown separately in today’s money. Saved inflows and outflows carry over to their corresponding fields.

単発支出は目的、支払うときの自分の年齢、負担する金額を指定します。必要に応じて大切な人のイニシャル・関係と、一緒に過ごす日数を付けられます。相続の手取り見込みは別に設定し、スマートフォンで相続を含む場合と含まない場合の資産推移を比較できます。

For each one-time expense, choose its purpose, your age when you’ll pay, and the amount. You can also tag a loved one and record how many days you plan to spend together. Enter an estimated net inheritance separately to compare both balance paths with the same expenses.

住宅ローンなどの借入は、現在の残債、適用金利、残りの返済月数から試算します。年ごとの試算で返済額・残債・金融資産を確認できます。借入欄に登録した返済額は、年間支出に入力済みであればそちらから外してください。車の買い替えや自宅の修繕などは、発生年齢と金額を付けた単発支出として登録できます。

Enter the outstanding balance, fixed annual rate, and months remaining for an existing loan. The forecast shows repayments, debt balances, and financial assets by year. If repayments are already included in annual spending, remove them from that total when setting up the loan. Add car replacements or home repairs as one-time expenses with an age and amount.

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

1. G2とR1をペアリングし、Even Realitiesアプリでプロトタイプモードを開けるようにします。
2. スマートフォンと同じLAN上のPCで `npm run dev -- --host 0.0.0.0` を実行します。
3. `npx evenhub qr --url "http://<PCのLAN IP>:5173"` を実行し、Even HubのプロトタイプモードでQRコードを読み取ります。
4. スマートフォンで設定を保存し、グラスで大切な人とのレジャーの回数、仕事のプロジェクト件数、資産の試算額を確認します。R1の上下スクロールでページを送り、ダブルタップでシステム終了確認を開きます。
5. 日英の視認性、設定の復元、日付変更後の表示を確認します。オフラインとiPhoneロック中の起動・操作は配布ビルドで確認します。使用バージョンと結果を記録してください。

開発者ポータルのPrivate build用パッケージは `npm run pack` で `out.ehpk` に生成できます。

[公式クイックスタート](https://hub.evenrealities.com/docs/get-started/quickstart) · [QR実機検証](https://hub.evenrealities.com/docs/test/local-testing) · [審査・QA](https://hub.evenrealities.com/docs/ship/app-submission)

## 開発者向けノート

- お金の入力画面は少数の入力と利率の切り替えを重視します。金額の桁区切り、試算用の利率候補、調査元を設計書に記載しています。 [資産の試算](docs/design.md#資産の試算)
- `src/projection.ts` は共通の基準年齢からイベント回数とプロジェクト件数を、`src/finance.ts` は年齢帯ごとの入出金から資産推移を試算します。現地日付は呼び出し側で取得します。 [設計書](docs/design.md)
- `src/settings.ts` は設定をバージョン付きJSONとしてEven Hub SDKのローカルストレージに保存します。`src/phone.ts` がスマートフォンの設定画面、`src/glasses.ts` がG2の描画とR1イベントを担当します。テストや不具合報告には架空の年齢と金額を使ってください。
- `npm run check` でCIと同じLint、整形、型検査、単体テスト、ビルドを実行できます。
- 公式シミュレーターはCloud環境でWebKitの実行ファイルがシステムの固定パスに必要なため、描画確認が未完了です。G2・R1実機、Private build、Betaの結果は、アプリ版・ファームウェア版・検証モードを添えて記録してください。iPhoneロック中の検証にはBetaビルドを使用します。 [実機検証Issue #6](https://github.com/kishiyamat/even-memento-mori/issues/6)
- `npm run pack` で生成した `.ehpk` をPrivate buildとしてアップロードするには、Even Hubの開発者アカウントが必要です。CLI経由で作業する場合は `npx evenhub self-check` で認証状態を確認できます。Even Realitiesアプリの最低バージョンは `2.2.10` です。

## 開発フロー

MVPの改善は `3-5-usable-mvp` に小さなコミットで積み、`main` 向けのPR #13でレビューします。個別の改善はGitHub Issueで管理し、取り込んだIssueはPR本文の `Closes #<issue>` に記載します。CIとレビューで確認してからMVPを `main` に取り込みます。 [MVPのPR #13](https://github.com/kishiyamat/even-memento-mori/pull/13)

[設計と検証項目](docs/design.md) · [プライバシー](PRIVACY.md) · [変更履歴](CHANGELOG.md)
