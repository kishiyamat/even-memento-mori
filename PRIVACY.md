# プライバシー / Privacy

以下はMVPのプライバシー設計です。公開前に配布ビルドの実装と照合します。

大切な人を登録する場合は、イニシャル、関係、年齢とその入力日、設定した試算条件をスマートフォンに保存します。イニシャル、関係、週数の試算をペアリング済みのEven G2で表示します。

Memento Moriは、年齢の計算基準（旧版の生年月日を含む場合があります）、表示言語、大切な人と過ごす頻度や仕事時間、通貨、資産額と試算の前提をスマートフォン上のEven Hub SDKローカルストレージに保存します。大切な人への支出や相続を入力した場合は、支出先の区分、ご自身の予定年齢、概算額も同じ場所で管理します。計算は端末上で行い、時間とお金の試算結果をEven G2に表示します。年齢の計算基準、資産設定、利用データを開発者や第三者のサーバーに送信しません。アプリ独自のアカウント、外部API、アクセス解析、マイクは使用しません。Even Realitiesアプリ自体の利用には提供元のポリシーが適用されます。

This describes the privacy design for the MVP. It will be checked against the distribution build before release.

If you register someone, their initials, relationship, age, the date you entered their age, and any projection settings are stored on your phone. The paired Even G2 shows their initials, relationship, and estimated weeks together.

Memento Mori saves your age reference (which may include a birth date from an older version), language, how often you spend time with loved ones, work hours, currency, asset balance, and projection assumptions on your phone using Even Hub SDK local storage. If you enter a planned expense or an estimated inheritance, the app stores the expense’s recipient category, your age at the event, and the estimated amount in the same place. It calculates results on-device and shows time and money projections on Even G2. The app does not send your age reference, financial settings, or usage data to the developer or third-party servers. It does not use its own account system, external APIs, analytics, or the microphone. The Even Realities app is governed by its provider’s policies.
