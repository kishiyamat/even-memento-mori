# プライバシー / Privacy

以下はMVPのプライバシー設計です。公開前に配布ビルドの実装と照合します。

Memento Moriは、年齢の計算基準（旧版の生年月日を含む場合があります）、表示言語、時間の配分、通貨、資産額と試算の前提をスマートフォン上のEven Hub SDKローカルストレージに保存します。親のための支出や相続の予定を入力した場合は、ご自身の予定年齢と概算額も同じ場所で管理します。計算は端末上で行い、時間とお金の試算結果をEven G2に表示します。年齢の計算基準、資産設定、利用データを開発者や第三者のサーバーに送信しません。アプリ独自のアカウント、外部API、アクセス解析、マイクは使用しません。Even Realitiesアプリ自体の利用には提供元のポリシーが適用されます。

This describes the privacy design for the MVP. It will be checked against the distribution build before release.

Memento Mori saves your age reference (which may include a birth date from an older version), language, time allocations, currency, asset balance, and projection assumptions on your phone using Even Hub SDK local storage. If you enter a planned expense for a parent or an estimated inheritance, the app stores your age at the event and the estimated amount in the same place. It calculates results on-device and shows time and money projections on Even G2. The app does not send your age reference, financial settings, or usage data to the developer or third-party servers. It does not use its own account system, external APIs, analytics, or the microphone. The Even Realities app is governed by its provider’s policies.
