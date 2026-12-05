# プライバシー / Privacy

以下はMVPのプライバシー設計です。公開前に配布ビルドの実装と照合します。

Memento Moriは、生年月日、想定寿命、表示言語、表示項目と春・夏の基準月日をスマートフォン上のEven Hub SDKローカルストレージに保存します。計算は端末上で行い、選択した結果をEven G2に表示します。生年月日や利用データを開発者や第三者のサーバーに送信しません。アプリ独自のアカウント、外部API、アクセス解析、マイクは使用しません。Even Realitiesアプリ自体の利用には提供元のポリシーが適用されます。

This describes the privacy design for the MVP. It will be checked against the distribution build before release.

Memento Mori saves your date of birth, assumed lifespan, language, display preferences, and the dates used to count springs and summers on your phone using Even Hub SDK local storage. It calculates results on-device and shows your selected results on Even G2. The app does not send your date of birth or usage data to the developer or third-party servers. It does not use its own account system, external APIs, analytics, or the microphone. The Even Realities app is governed by its provider’s policies.
