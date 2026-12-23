# 会員向けの機能（口コミ・価格アラート・プッシュ通知・お問い合わせ）

2026-12-23 の点検で、口コミ・価格アラート・週次通知がどれも動いていなかった（エラーを捨てていたので気づけなかった）。
直した内容と、触るときの決まりをまとめる。DBの権限は `supabase/migrations/040_harden_public_writes.sql`。

| 機能 | 保存先 | 書ける人 | 注意 |
|---|---|---|---|
| 口コミ | `reviews` | ログインした本人だけ。1商品1件 | 表示名は「HonestBabyユーザー」固定。**Googleの本名・メールの一部は公開しない**。写真は縮小して作り直し、撮影場所などの情報を落としてから上げる。`helpful_count` は `/api/review-helpful` だけが書く |
| 価格アラート | `price_alerts` | ログインした本人だけ | `(user_id, product_code)` で1件。設定し直すと `triggered_at` が空に戻り、もう一度知らせる。判定と通知は sync-products の最後 |
| 通知の登録 | `push_subscriptions` | ログインした本人だけ | 同じ端末の登録し直しに UPDATE の許可が要る |
| 週次通知 | `app/api/cron/weekly-push` | cron | 毎週月曜 朝8時台（日本時間）。ホームの順位（`home_rank`）の上位3件 |
| お問い合わせ | `inquiries` | ログインした本人が送るだけ | **ブラウザからは誰も読めない**。Supabase の Table Editor で見る |

## 決まり
- Supabase の書き込みは失敗しても例外にならない。必ず `error` を見て、利用者に知らせるかログに残す。
- cron で「0件」と「読めなかった」を分ける。読めなかったら 500 を返す。
- 権限を変えたら、匿名・本人・他人名義の3通りで実際に書いてみて確かめる（`begin; set local role …; rollback;` なら本番のデータを変えずに試せる）。
- 口コミの削除は Supabase の Table Editor で行う（管理画面はまだ無い）。
