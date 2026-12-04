# 単価比較（定番）と買いライン早見表の仕組み

HonestBaby の「本当に安いか」を判断する仕組み。品目を追加・修正するときはこの手順に従う。

## 全体像

| 仕組み | 対象 | データ | 表示先 |
|---|---|---|---|
| 定番（staples） | 単位で比べられる消耗品（おむつ・おしりふき・粉ミルク・液体ミルク・母乳パッド・ミルトン・ベビーソープ詰め替え・ベビーローション・おむつ防臭袋 BOS） | `staple_offers`（現在の出品）/ `staple_history`（日別の最安単価） | 各グループのページ（`GROUPS[*].path`）と `/sale/amazon` |
| 大物モデル辞書 | 型番で特定できる商品（ベビーカー・抱っこ紐・チャイルドシート・寝具・バウンサー・ベビーモニター・哺乳瓶・ハイチェア/テーブルチェア・ハイローチェア・ベビーバス・鼻水吸引器・搾乳器・調乳ポット/哺乳びん除菌） | 主：モデルごとに楽天・Yahoo!を直接検索した `staple_offers` / `staple_history`（`staple_id = model-<id>`）。予備：同期データが無いモデルだけ `products` + `shops_prices` + `price_history` から照合 | `/sale/amazon` の「ベビーカー・大物・定番グッズ」 |
| iHerb | 輸入サプリ・スキンケア | `staple_offers`（`iherb-*`） | `/iherb` |
| ギフト辞書 | クリスマス等のプレゼント（おもちゃ） | `staple_offers` / `staple_history`（`gift-*`） | `/christmas`（`docs/christmas.md`） |

- 定番のカタログと照合ルール：`src/lib/staples.js`
- 同期（楽天・Yahoo!を検索して照合・保存）：`app/api/cron/sync-staples/route.js`（1日2回、`PARTS` 分割で `vercel.json` の cron から実行）
- 買いライン計算・パック表記の読み取り：`src/lib/buyline.js`
- 大物モデル辞書：`src/lib/bigItems.js`
- 買いライン早見表：`app/sale/amazon/page.jsx`

## Amazon の扱い（重要）

Amazon の価格は**載せない**。アソシエイト・プログラム・ポリシー 参加要件2(b) により、価格を表示できるのは Amazon 提供の価格つきリンクか公式API（Creators API / PA-API）で取得した場合だけ。
拡張機能やスクレイピングでの取得もIPライセンス1・2(e)で認められていない。買いライン早見表は楽天・Yahoo!の実データから「この金額以下なら買い」を出し、Amazon へは検索リンク（アソシエイトタグ付き）だけを置く。
公式APIが使えるようになったら、取得時刻・注意書き・新品と中古の最低価格を添えて比較表示できる。

## 定番（消耗品）を追加する手順

1. **候補の出品を見る**：本番の検索APIで楽天・Yahoo!の商品名と価格を確認する（キーワードは2文字以上の語だけにする。楽天APIは1文字の語を拒否する）。
   `https://honestbaby-care.com/api/rakuten?query=<語>&noFilter=1` と `/api/yahoo?...`（レート制限があるので2秒以上あける）
2. **カタログに追加**（`src/lib/staples.js`）
   - 既存グループなら該当の `simple('<group>', [...])` に1行足す。`must`（AND of ORs）と `not` で、別ライン・別容量・付属品を確実に弾く。
   - 新しいグループなら：`simple()` の配列を作って `STAPLES` に加え、`GROUPS` に `path / hub / perLabel / scale / decimals / qtyUnit` を、`EXTRA_RULES` に照合ルール（`unit`・`ng`・1個あたりの量の範囲・単価の妥当範囲）を足す。
     単位は `UNIT_PATTERNS`（枚・g・ml・粒(錠)）から選ぶ。
3. **照合テスト**：取ってきた商品名で `matchOffer` を回し、拾うべきものを拾い、拾ってはいけないもの（セット品・本体・別ライン・付属品）を弾けているか確認する。
   おむつの回帰テストも通すこと（パックの読み取りや GLOBAL_NG を触った場合）。
4. **新グループならページを作る**：`app/<path>/page.jsx`（`StapleListHub`）と `app/<path>/[id]/page.jsx`（`StapleDetail`）。既存の `/oshirifuki` をコピーして GROUP・タイトル・説明・FAQ を変える。
   `/sale/amazon` の `SECTIONS` にも追加する。サイトマップは出品がある定番だけ自動で載る。
5. **すぐに初回データを入れたいとき**：CRON_SECRET が手元に無いので、`vercel.json` に臨時の sync-staples cron を足して push する。Vercel のこのプランでは cron は指定した「時」の中のどこかで動く（分は守られない）ため、デプロイが有効になった後の時間帯（次の時と、その次の時の2回分）に12本並べ、データが入ったら必ず削除する。
6. **同期の分割数**：対象（定番＋iHerb＋大物モデル＋ギフト）が増えて1回の同期が60秒に近づいたら、`sync-staples` の `PARTS` を増やし、`vercel.json` に同じ数の cron を並べる（現在12分割、UTC 17時台と9時台に5分おき）。
7. **反映後の確認**：次の同期のあとに `staple_offers` の件数と、各ページの「いまの最安」のリンク先が正しい商品かを実ブラウザで確認する。

## サイズ違いを同じ名前で区別する定番（防臭袋）

- おむつ防臭袋 BOS（`boshu`、`/boshu-bukuro`）はベビー用 SS・S・M を別の定番にしている。サイズで1枚の値段が違うため。
- 「BOS Sサイズ」は空白を除くと「BOSSサイズ」になり、SS と区別できない。そのため定番に `sizeRe`（空白ありの名前に当てる正規表現）を持たせ、`matchSimple` で「サイズが1つだけ書かれている出品」に限って拾う。
- BOS の公式ショップは「BOS ベビー | SSサイズ 200枚×2個」のように、区切り（|）の後ろにサイズと枚数を書く。`sizeRe` がある定番だけは区切りの後ろも読む。
- 大人用・持ち歩き用（15枚）・圧縮袋とのセット・ふるさと納税は外す（`not` / `EXTRA_RULES.boshu`）。
- 候補：アップリカ ニオイポイのカセット（1個あたり）。「3個パック」の「個」が入数とセット数の両方に使われていて、今の読み取り（`parseTotal`）では数え方を誤るため、まだ入れていない。

## 定番の個別ページに載る説明文・1缶の値段

- **粉ミルクの1缶表示**（`canSummary`、`src/lib/staplesServer.js`）：定番名の「…800g缶」から1缶の量を読み、1缶だけの出品の最安をタイトルと一番上に出す。まとめ買いの単価（100gあたり）はその下。缶数ごとの1缶あたりの表と、送料無料で買えるいちばん少ない缶数のセットも出す。1缶の出品が2件未満なら出さない（`bestOffer` と同じ考え方）。定番名に「◯g缶」が無い粉ミルクでは何も出ない。
- **銘柄ごとの説明文とよくある質問**（`src/lib/stapleContent.js`）：定番IDごとに `about`（段落の配列）と `faq`（`{q, a}`）を書く。値段は書かない（値段はデータから出す）。事実はメーカー発表などの一次情報で確かめ、`source` に出典を残す。FAQ は FAQPage の JSON-LD にも出る。
- 更新日・記録上の最安の日付は年つき（`fmtDateJaFull`）。

## 大物モデルを追加する手順（`src/lib/bigItems.js`）

大物はサイトの商品DBに無くても載せられる（`MODEL_STAPLES` として sync-staples が楽天・Yahoo!を直接検索する）。
各カテゴリに定番モデルが揃っている状態を保つ（運営者の方針：ベビーバス・チェア系・保湿系・機械系〔ミルク系・鼻水ケア〕などの定番品は揃える）。

照合でよく混ざるもの（辞書の `not` や `PRICE_RANGE` で弾く）：セット品（ベビーセット・バンドルパック）、付属品・交換部品（クッション・ハーネス・ノズル・パッキン、見守りカメラの取付マウント・ブラケット）、
レンタル・レンタル延長、並行輸入品・アウトレット・訳あり（「パッケージ不良」「箱潰れ」「展示品」）、ベース別売のセパレートモデル（チャイルドシート）、容量違い（哺乳びんは容量まで `must` に入れる）、旧世代（ルーチェ フリー AB/AC など）、同名の別ライン（ミノン「全身保湿ミルク」の大人用、アロベビー「薬用」など）。

1. 本番の検索API（`/api/rakuten?query=...&noFilter=1`、`/api/yahoo?...`）で、本体・セット品・付属品・並行輸入品・旧モデルの商品名と価格を確認する。
   DB にあれば `products` を `name ~* '<モデル名>'` で見てもよい。
2. `BIG_MODELS` に1行足す：`brand` は `products.brand` と完全一致（`src/lib/brandDict.js` の正式名）。新しいブランドなら `BRAND_KW`（出品名でブランドを確かめる語）にも足す。
   `PRICE_RANGE` に本体価格の下限・上限（実売の5〜6割〜1.6倍前後）を必ず入れる。セット品・付属品を価格でも弾くため。
   `amazonKw` は Amazon 検索リンクと楽天・Yahoo!の検索語を兼ねる（1文字の語は自動で除く）。
   `must` は型番・世代まで特定できる語にする（例：ルーチェ フリーは AB/AC/AD 世代で価格が違うので `ad` まで必須）。
   付属品（カバー・ケープ等）は `COMMON_NOT` で共通除外、モデル固有の別物は `not` に書く。
3. 新しい分類なら `BIG_CATEGORIES` に追加（`dbCategory` は `products.category` の値）。
4. 反映後、`/sale/amazon` で買いラインが前週・実売と大きくずれていないか確認する。ずれていたら照合されている商品名を DB で確認して辞書を直す。
   最安値は「上位側（75パーセンタイル）の60%未満は付属品として捨てる」で外れ値を除いている（`robustMin`）。

## 終売品・規格変更と相場外れ

- メーカーが容量を変えたり終売にしたりすると、旧規格の残り在庫や転売の割高な価格だけが残り、買いラインが高く出る。
  外部の評価でも指摘された（2026-12：ほほえみ 800g は2025年11月で製造終了し780gが現行品、マミーポコ テープは出品1件・1枚86円）。
- 対応：
  - 容量が変わった品目は、`must` に新しい容量（例：`['780']`）、`not` に旧容量（`'800g'`）を入れて新規格だけを拾う。名前・検索語も新容量にする。
  - 終売したラインは辞書から外す（おむつは `src/lib/staples.js` の `LINES` の `tape` / `pants` の配列から外す）。詳細ページは404になる。
  - 見つけ方は `docs/weekly-check.md` 項目4（出品が2週続けて2件未満）。
- 安全装置（`app/sale/amazon/page.jsx` の `OUTLIER_RATIO` / `OUTLIER_GROUPS`）：おむつは同じサイズ、粉ミルクは全銘柄の他銘柄の単価の中央値より1.6倍超高い品目は、
  買いラインに出さない。プレミアム品（メリーズ ファーストプレミアム、E赤ちゃん）は1.5倍前後なので出る。ローション・おしりふきは銘柄差が大きいので対象外。
- 早見表の上部には「表示価格（送料無料優先）での計算で、ポイント・クーポン・定期おトク便は含まない」と注記している。
- 「実質で比べる」計算機（`src/components/BuylineRebate.jsx`）：読者が楽天・Yahoo!の還元率とAmazonの割引率を入れると、ページ上の買いライン（`data-buy` 属性を持つ要素）を `× (1−還元率) ÷ (1−割引率)` に置き換える。新しく買いラインを表示するときは `data-buy={金額}` を付ける。

## 週次点検との関係

`docs/weekly-check.md` の項目4で、買いラインの急変と辞書にない人気モデルを毎週確認する。

## セールの導線（ホーム・告知バー・早見表）

- セールは `sales` テーブルに登録する（管理画面 `?admin=1` → セール管理、または SQL）。`shop`・`start_at`・`main_start_at`（先行セールがあるとき）・`end_at`・`period_label` を入れる。
- 登録すると自動で次が切り替わる：
  - ホームの大きなセールバナー（`src/components/SaleHeroBanner.jsx`、SSRホーム `app/page.jsx` と SPA `src/App.jsx` で共用）。Amazon のセール中は `/sale/amazon` へ直接、それ以外は `/sale`。
  - 画面下の告知バー（`src/components/SalePromoBar.jsx`、`app/layout.jsx` に設置）。`/api/active-sale` を読む。ホーム・/sale・/sale/amazon では出さない。Cookie 同意バーが出ている間は待つ。閉じたらそのセール中は出さない（localStorage）。全画面ポップアップはスマホ検索の評価を下げるので使わない。
  - 商品ページのショップ行のセールバッジ、`/sale` の開催中枠、早見表ヒーローの「終了まであと◯日」。
- 早見表の絞り込み（カテゴリ・おむつのタイプ/サイズ・キーワード）は `src/components/BuylineFilter.jsx`。一覧はサーバーで描画し（SEO）、`data-bl-section` / `data-bl-item`（`data-q`・`data-type`・`data-size`）/ `data-bl-group` を見て表示を切り替える。新しいセクションを足すときはこの属性を付ける。
- 早見表の「クリスマスプレゼント」コーナーはギフト辞書（`gift-*`）を使う。選ぶ品は `XMAS_PICKS`。詳しくは `docs/christmas.md`。
- 「まずはここから｜人気の定番」は `app/sale/amazon/page.jsx` の `PICK_STAPLES` / `PICK_MODELS` で選ぶ。
- クリック計測：早見表のリンクには `data-cta-position`（`buyline-pick` / `buyline-row` / `buyline-big` / `buyline-shop` / `buyline-hero`）、ホームバナーは `home-sale-banner`、告知バーは `promo-bar`。`affiliate_click` イベントは Vercel Analytics と GA4 の両方に送っている。Vercel のカスタムイベントは Pro プラン以上でないと画面に出ないため、Hobby の間は **GA4 のイベント（`affiliate_click`、パラメータ cta）** で位置別に見る。
