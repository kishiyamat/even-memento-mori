# プライバシー / Privacy

以下はMVPのプライバシー設計です。公開前に配布ビルドの実装と照合します。

Memento Moriは、生年月日、表示言語、時間の配分、資産額と試算の前提をスマートフォン上のEven Hub SDKローカルストレージに保存します。計算は端末上で行い、時間とお金の試算結果をEven G2に表示します。生年月日、資産設定、利用データを開発者や第三者のサーバーに送信しません。アプリ独自のアカウント、外部API、アクセス解析、マイクは使用しません。Even Realitiesアプリ自体の利用には提供元のポリシーが適用されます。

This describes the privacy design for the MVP. It will be checked against the distribution build before release.

Memento Mori saves your date of birth, language, time allocations, asset balance, and projection assumptions on your phone using Even Hub SDK local storage. It calculates results on-device and shows time and money projections on Even G2. The app does not send your date of birth, financial settings, or usage data to the developer or third-party servers. It does not use its own account system, external APIs, analytics, or the microphone. The Even Realities app is governed by its provider’s policies.
