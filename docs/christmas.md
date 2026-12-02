# クリスマスプレゼント特設ページ（/christmas）の仕組み

年齢別に定番・人気のおもちゃを並べ、楽天・Yahoo!の「いまの最安」と「12月の価格（いつもより高い／いつも通り／安い）」を出すページ。
大物モデル辞書（`docs/staples.md`）と同じ仕組みで動く。来年以降もそのまま使える。

## 構成

| 部分 | ファイル |
|---|---|
| ギフト辞書（年齢・テーマ・予算・品目・照合ルール） | `src/lib/giftItems.js` |
| 価格の取得（毎日の同期に `gift-<id>` として相乗り） | `app/api/cron/sync-staples/route.js`（`SYNC_TARGETS` に `GIFT_STAPLES`） |
| ページのデータ（最安・画像・12月の判定） | `src/lib/giftServer.js` |
| ページ本体（入口と年齢別で共用） | `src/components/ChristmasGiftPage.jsx` |
| 絞り込みバー（年齢・誰向け・テーマ・予算・検索） | `src/components/GiftFilter.jsx` |
| ページ | `app/christmas/page.jsx`、`app/christmas/[age]/page.jsx`（`0-6m` `6-12m` `1sai` `2sai` `3sai` `4-5sai` `6-8sai`） |
| ホームの案内 | `src/components/ChristmasBanner.jsx`（11/20〜12/25 JST に自動表示）、画面下の告知バー `SalePromoBar.jsx`（セールが無いときだけクリスマスを案内） |

## Amazon のセール（ブラックフライデー等）との連動

- Amazon のセール中（`sales` に shop=amazon が開催中）は、クリスマスページ上部にセールの帯（`/sale/amazon#xmas` へ）を出し、各商品の「いまの最安」を「Amazonの買いライン（これ以下なら買い）」として見せる。
- 買いライン早見表（`/sale/amazon`）には「クリスマスプレゼント」コーナー（`data-bl-section="xmas"`、絞り込みチップあり）を置き、人気の定番を買いライン付きで並べて `/christmas` へ案内する。出す品は `app/sale/amazon/page.jsx` の `XMAS_PICKS`（年齢がばらけるように選ぶ）。
- セールが終われば帯は自動で消える。早見表のコーナーは価格がある限り残る。

## 守ること

- Amazon の価格は載せない（検索リンクのみ）。`docs/staples.md` の「Amazon の扱い」と同じ。
- 「いまの最安」は出品が2件以上あるときだけ出す。送料無料の出品があればその中の最安。
- 「12月の価格」は、3日より前〜60日前の日ごとの最安の中央値と比べる（±5%）。記録が5日分たまるまでは出さない（データの無い判定をしない）。
- 性別は「みんな」が初期値。`gender` は販売の傾向で、ページでは「男の子に人気／女の子に人気」と書く。どちらの絞り込みでも `all` の品は出る。
- 安全メモには対象年齢（メーカー表示）と小さな部品を書く。分からないことは書かない。

## 品目を追加・修正する手順

1. 本番の検索API（`/api/rakuten?query=...&noFilter=1`、`/api/yahoo?...`、2秒以上あける）で、商品名と価格を確認する。
   セット品・中古・付属品・キャラクター違い・並行輸入品がどう書かれているかも見る。
2. `GIFT_ITEMS` に1行足す：`id`（英小文字とハイフン）、`name`、`brand`、`themes`（1つ目が主テーマ）、`ages`（`GIFT_AGES` の key）、`gender`、`why`（選んだ理由を1〜2行）、`safety`、
   `must`（AND of ORs。シリーズ名だけでなく型番・セット名まで）、`not`（別ライン・付属品）、`range`（本体価格の下限・上限）、`kw`（検索語。Amazon 検索リンクにも使う）。
3. 照合テスト：取ってきた商品名で `matchGiftListing` を回し、同じ商品だけ拾えているか確かめる（例：アニアは `AL-01` まで、マグ・フォーマーは「ベーシック 62」まで指定）。
4. 品目が増えて同期の1回が長くなったら、`sync-staples` の `PARTS` と `vercel.json` の cron を増やす（`docs/staples.md` の手順5）。
5. 反映後、次の同期のあとに `staple_offers`（`staple_id like 'gift-%'`）の件数と、ページのリンク先が正しい商品かを実ブラウザで確認する。

## SNSでの宣伝

画像・投稿文の作り方とルールは `docs/promo.md` の「クリスマス特設ページの宣伝」。作例は `marketing/2026-christmas/`。

## 来年の準備

- 11月中旬に、人気の入れ替わり（ベイブレード・たまごっちなどの新作、キャラクター物）を見直して辞書を更新する。
- 12月の判定には11月の記録が要るので、同期は年中動かしたままにする（辞書から消さない）。
