# 商品データの更新の仕組み（products / shops_prices / price_history）

サイトの商品ページ・カテゴリ・ランキングに並ぶ「商品」がどう入り、どう更新され、どう退場するかのまとめ。
単価比較の定番・大物モデル・ギフト（`staple_offers`）は別の仕組みで、`docs/staples.md` を参照。

## 流れ

| 段階 | 仕組み | 頻度 |
|---|---|---|
| 新しく入る | `app/api/cron/sync-products`：カテゴリごとに楽天のランキング・検索の上位を巡回し、商品と各モールの価格を保存（`products` / `shops_prices`）。価格履歴（`price_history`）も1日1行。 | 16カテゴリを1日1回ずつ（`?batch=1..16`、`vercel.json` で時間を分散） |
| 価格を取り直す | `app/api/cron/refresh-stale`：価格を最後に取れた日が古い順（`refresh_checked_at` の古い順）に、**商品コードの直接指定**で楽天・Yahoo!から取り直す。キーワード検索を使わないので別バリアントの取り違えが起きない。 | 1日12回 × 楽天・Yahoo!各60件 ≒ 1日1,400件。全商品が約3日で一巡 |
| 検索に出すか | `app/api/cron/rebuild-home-score` → `src/lib/seo.js`：レビュー200件以上・履歴7日以上・価格あり・画像あり・**価格が14日以内**の商品だけ `is_indexable`。ほかは noindex（follow は残す）。 | 毎晩 |
| 販売終了で退場 | `refresh-stale` の最後：**45日以上価格を取れず、この7日に取り直しても見つからない**商品を `is_blocked = true` ＋ `retired_at` で非表示（商品ページは404、一覧から消える）。 | 毎回 |
| 復活 | `refresh-stale` が非表示にした商品を毎回少し（楽天・Yahoo!各3件）確かめ直し、また買えるようになっていれば `is_blocked = false`・`retired_at = null` に戻す。 | 毎回 |

- `retired_at` が付いていない `is_blocked` は**手動の非表示**（管理画面・名入れ品など）。自動では戻さない。
- 閾値はコードの先頭の定数で変える：`RETIRE_AFTER_DAYS`（45日）・`REVIVE_LIMIT`（3件）（`refresh-stale`）、`INDEXABLE_MAX_STALE_DAYS`（14日）ほか（`src/lib/seo.js`）。
- 2026-12-04 時点：代表商品4,317件のうち3,865件（90%）が7日以内に更新。45日以上止まって退場の対象になったのは371件（約9%）。

## 一覧に出す商品

- ランキング・月齢ページは `isListNoise` でゴミ箱・おむつケーキなどを外す（`docs/site-quality.md`）。
- 重複商品は `canonical_id` で代表に寄せ、代表以外は一覧に出さない（商品ページは代表へ301）。

## 週次点検で見ること（`docs/weekly-check.md` 項目1）

- 更新の鮮度：代表商品のうち7日以内に更新された割合（目安90%以上）。下がっていたら `refresh-stale` / `sync-products` のログ（楽天のレート制限 429、Yahoo! の失敗）を見る。
- 退場・復活の件数：`retired_at` の付いた商品数の増え方。急に増えたら楽天・Yahoo! の API の不調を疑い、退場を止めて原因を調べる（APIが落ちていると「見つからない」が続くため）。

## 注意

- 楽天・Yahoo! の API が長く止まると、45日を超えたところで大量の商品が非表示になりうる。`refresh-stale` の応答の `retire.retired` が普段（1回あたり数件）より大きく跳ねたら、API の状態を確認する。
- 退場は削除ではない。データ（価格履歴など）は残り、復活すればそのまま使える。

## 商品名の文字化け（「���」）
- 楽天APIの応答を `res.on('data', c => data += c)` で受け取ると、細切れのデータを1つずつ文字にするため、切れ目にかかった日本語1文字が「���」（U+FFFD）に化ける。2026-12 に約60件見つかった。
- 受信する所（`app/api/cron/sync-products` `sync-staples` `refresh-stale`、`app/api/rakuten` `rakuten-product` `admin-diag`）はすべて `res.setEncoding('utf8')` を付けた。**新しく https で受信する処理を書くときも必ず付ける**（`fetch` なら不要）。
- すでに化けた名前は、次に sync-products でその商品が見つかったときに正しい名前で上書きされる。それまでは表示時に `cleanProductName` が「���」を取り除く（1文字欠けた表示になる）。
- 確認：`select count(*) from products where name like '%'||chr(65533)||'%'` が減っていくこと（週次点検で見る）。

## ショップ別の価格の鮮度（2026-12-05 精度点検）
- `shops_prices` の行は、価格を取り直すたびに `last_updated` を書き換える（sync-products・refresh-stale・ingest-product）。
  以前は sync-products が `last_updated` を書いておらず、取り直した行と放置された行の区別がつかなかった（2026-12-05 に修正）。
- 表示（`sanitizeShops`）は、同じ商品に新しい価格がある場合、30日以上更新されていないショップの価格を使わない。
  2026-05 に一度だけ取り込んだまま更新されていない行に、付属品・布地・部品の価格（エルゴ抱っこ紐に1,970円、スリングに176円など）が残っていた。
- 2026-12-05 に、30日以上更新されていない価格のうち、同じ商品に新しい価格がある行（約310件）を消した。
  消す前に、price_history（取り直すたびに毎日1行残る）で、直近30日に記録がある組み合わせが含まれていないことを確かめた（0件）。
  **同じ掃除をするときも、必ず price_history で「最近も更新されていた行」が含まれていないか確かめてから消す。**
- これとは別に、ほかのショップの価格の中央値の4割未満は最安に使わない（`OUTLIER_MIN_RATIO`。付属品の取り違えよけ）。
