# 開発ガイド

- Even G2は短く読み取れる表示に絞る。スマートフォン側で設定を編集し、日英の文言を一緒に管理する。
- Vite、TypeScript、公式Even Hub SDKを使う。追加依存は具体的な用途がある場合に限る。SDKとCLIの動作は採用バージョンの型定義と公式資料で確認する。
- 日付計算はSDK、UI、現在時刻への直接アクセスから分離する。入力に暦日を渡し、DSTやタイムゾーンで日数がずれないようにする。
- 日本の出生時平均寿命は出典・年を明示した共通の基準とする。時間と資産の試算条件を明記する。起動と操作に合わせて表示を更新し、常時表示や通知を追加しない。
- 設定はSDKのローカルストレージに保存する。外部サーバー、外部API、LLM、利用データの送信、マイクを使わない。個人情報をログやテストデータに残さない。
- UIの変更では日英の表示とR1操作を確認する。ルートのダブルタップはSDKのシステム終了確認を開く。複合ジェスチャーに依存しない。
- PR前にLint、Format check、Type check、単体テスト、Buildを実行する。シミュレーター、QR実機、配布ビルドの検証結果は使用モードを添えて記録する。
- MVP着手前にEven Realitiesアプリ内で同等アプリの有無を確認する。任意の繰り返しイベントやダッシュボード連携は個別Issueで扱う。

## GitHub flow

During MVP development, make small, reviewable commits on `3-5-usable-mvp` and use PR #13 against `main` for review. Track individual improvements in GitHub Issues and add the relevant `Closes #<issue>` references to the shared PR. Run CI on updates and review the MVP before merging it into `main`.
