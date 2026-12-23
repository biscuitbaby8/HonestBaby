# HonestBaby 週次点検の手順

毎週月曜の朝に、商品の精度と仕組みが正しく回っているかを点検し、問題があれば直してから運営者に報告する。
点検項目を変えるときはこのファイルを更新する（定期実行のプロンプトはこのファイルを読むだけにしてある）。

始める前に `git pull` で main を最新にする。Supabase の project_id は `dvklyvkgxdcxqgcfczqj`、
Vercel は team `team_ifcAiqHjmcBJXqUZr48047Wq` / project `prj_8IWCsOvCLDQXh4o5SPeSO5oCbYpg`。

## 点検項目（数字を取る）

1. **価格の鮮度**
   - 直近7日の `price_history` を日別・ショップ別（shop_name に yahoo を含むか）に件数集計。
     楽天が1日300件未満、Yahoo!が1日50件未満の日が続いていたら異常。
   - `products.refresh_checked_at` が過去7日に進んだ件数（ブロック済みを除く）。
   - 商品データの鮮度と退場：代表商品のうち7日以内に更新された割合（目安90%以上）と、`retired_at` の付いた商品数の増え方（急増なら楽天・Yahoo! の API 不調を疑う）。手順と基準は `docs/products.md`。
2. **単価データ（おむつ・おしりふき・粉ミルク・iHerb）**
   - `staple_offers` の定番ごとの件数と最終取得時刻。`fetched_at` が36時間以上前の定番、出品が2件未満の定番を列挙。
     （`iherb-carlson-baby-d3` は iHerb 楽天公式店のみの出品なので1件で正常）
   - `staple_history` で前週比の最安単価が±30%以上動いた定番があれば、誤突合を疑って中身を確認。
3. **精度の抜き取り検査**
   - /omutsu・/oshirifuki・/milk から各2銘柄（計6件、毎週違う銘柄）を選び、「いまの最安」のリンク先を実ブラウザで開いて、
     商品・内容量・価格がページ表示と一致するか、中古やおむつケーキ等の別商品でないかを確認。
   - リンク先で最初に出る金額は「メーカー希望小売価格」のことがあるので、販売価格を見て判定する。
4. **買いライン早見表（/sale/amazon）**
   - ページが表示され、パック表記（「62枚×4個」）と大物の各カテゴリが出ているか。
   - 大物のモデル辞書（`src/lib/bigItems.js`）の点検：
     - 各モデルの買いライン（楽天・Yahoo!最安値）が、前週から±30%以上動いていないか。動いていたら照合している商品名を DB で確認し、
       旧モデル・付属品・セット品が混ざっていれば辞書の `must` / `not` を直す。
     - ベビーカー・抱っこ紐・車用品・寝具・ベッドの各カテゴリで、ブランドが付いていて home_score 上位の商品のうち
       辞書のどのモデルにも当たらないものを洗い出し、人気モデルなら辞書に追加する（追加したら本番で表示を確認）。
   - **終売・規格変更の点検**：出品が2件未満の定番（`staple_offers` を `staple_id` ごとに数える）を洗い出す。2週続けて2件未満なら、
     メーカー公式で終売・容量変更（例：ほほえみ 800g→780g、マミーポコ テープの終売）を確認し、辞書を直すか外す（`docs/staples.md`「終売品・規格変更」）。
   - Amazonの価格は載せない（アソシエイト規約 参加要件2(b)。公式API導入までは買いラインのみ）。
   - Amazon Creators API は「直近30日の発送済み注文10件以上」で使えるようになる（詳細は `docs/staples.md`）。本番の `/api/amazon` を開き、`eligible` が true になったかだけ確かめる。false のあいだは報告に一行書くだけでよい。
   - **店頭で撮って比べる**：テスト用の写真 `docs/assets/store-scan-test.jpg`（おやさいきなこ・税込321円。`{"image":"data:image/jpeg;base64,..."}` で送る）を `/api/store-scan` に送り、商品名と値段が読めるか確かめる。`no-model` なら Groq のモデルが変わったので `src/lib/groq.js` の希望順を直す（`docs/store-scan.md`）。
5. **表示**
   - 主要ページ（/、/tanka、/ranking、/omutsu、/oshirifuki、/milk、/sale、/sale/amazon、/category/おむつ、/iherb）が200で返り、
     実ブラウザ（スマホ幅）で横はみ出しやJSエラーが無いか（Playwright は `/opt/pw-browsers/chromium`、networkidle は待たず load 後に数秒待つ）。
   - Vercel のランタイムエラー（直近7日）が増えていないか。
   - /ranking と各カテゴリのランキング（/ranking/<カテゴリ>）の上位に、付属品・カテゴリ違い・同じモデルの重複が入っていないか。見つけたら `CATEGORY_NOISE`（docs/site-quality.md）に足す。
   - 商品名の文字化け（`select count(*) from products where name like '%'||chr(65533)||'%'`）が減っているか（docs/products.md）。
6. **利用状況**
   - `product_events` の直近7日の件数（event_type・shop別）と前週比。単価ページ・買いライン・クリスマスのショップへのクリックは `staple_events`（staple_id・shop別）も数える（2026-12-14 から）。
   - Vercel Web Analytics は**有効になっている**（ダッシュボードの Analytics タブで見られる）。ただし Hobby プランでは MCP / API の集計（`count_pageviews` 等）が「Web Analytics not found」(404) になり取れない。点検では「取得不可・ダッシュボードのスクリーンショットをもらえれば読む」と書く。
   - **GA4 は Windsor.ai の MCP で読める**（コネクタ `googleanalytics4`、アカウント `537924517` = HonestBaby）。直近7日のページ別閲覧（`page_path`・`screen_page_views`・`active_users`）、流入元（`landing_page`・`source`・`sessions`）、`affiliate_click` のページ別件数（`event_name`・`page_path`・`event_count`）を取り、特設ページ（`/sale/amazon`・`/christmas`）の閲覧とクリックを報告する。ボタン位置別は GA4 にカスタムディメンション `cta` が登録されていれば取れる。Search Console は Windsor に HonestBaby が追加されていれば `searchconsole` で読む。
   - 「撮って比べる」の利用は GA4 の `store_scan`（読めたか）・`store_search`（見つかったか）の件数を読む（2026-12-21 から。`docs/store-scan.md`）。
   - GA4 の「(direct)」が1日に数十件はね上がり、訪問数＝ユーザー数（1人1回）のときは、Playwright での点検や巡回ロボットが混ざっていることが多い。実際の読者の増減は chatgpt.com・openai・threads・google など流入元ごとに見る。

## 問題があったとき

- 小さく安全に直せるものは直して `npm run build` を通し、CLAUDE.md のワークフロー（作業ブランチ → main → push）で本番に反映し、本番で再確認してから報告に含める。
- 大きな変更・判断が要るものは直さずに提案として報告する。

## 報告の形

冒頭に1行で総評（「正常」「要注意」「異常あり」）。続けて各項目を数字つきで1〜2行ずつ。
直したものがあれば何をどう直したか。最後に運営者へのお願い（あれば）。日本語で、数分で読める長さに。

## 依存パッケージの脆弱性（月1回・2026-12-13 追加）
- `npm audit --omit=dev` を実行する。**本番で動くもの**（next・sharp・react など）に critical / high があれば、同じメジャー版の中で上げる。
- 上げたあとは次を確かめる。問題があれば Vercel で直前のデプロイに戻す。
  1. `npm run build` が通る
  2. ローカルの `next start` で主要ページが200を返す
  3. 本番でも主要ページが200を返す
- 2026-12-13 は next 16.2.9 に critical が複数あった。画像最適化APIでのリモートコード実行など。16.5.1 へ、sharp を 0.35 へ上げた。
- ビルドのときだけ使う道具の警告は、本番には影響しない。上げる手段ができたときに直す。
  - workbox・terser・serialize-javascript など（next-pwa が使うもの）
- Supabase の安全性チェック（advisors）に出る「Leaked Password Protection Disabled」は**対応しない**。有料プランだけの機能で、運営者は無料プランを使う（2026-12-13 確認）。ほかの WARN / ERROR は確認して報告する。

## セールの登録（毎週）
- これから2週間のうちに始まる大きなセール（Amazon・楽天市場・Yahoo!ショッピング）を検索で調べ、**公式の発表（公式サイトか、公式発表を伝えるニュース記事）で日時が確かめられたものだけ**を `sales` に登録する（`docs/staples.md`「セールの導線」）。まとめサイトの予想の日付は使わない。
- **2026-12-28 の回で必ず見る**：年始の初売り。12/23 の時点ではどのモールも 2027年の日程を発表していなかった。Amazon は、2026年の回が 1/3 9:00〜1/7 23:59 で、案内は前年の 12/27 だった。

## 転送量（Supabase の無料枠5.5GB/月）の点検（毎週・2026-12-13 追加）
- Supabase の `query_logs` で、直近24時間の `edge_logs` を集計する。返した行数は `response.headers.content_range` から出す。
  - 「誰が（server/browser）・どの表・何行」で集計し、GET の行数が多い順に見る。
  - 1行は約700バイト（定番の出品表）。行数×700で、1日の量を見積もる。
- 目安：1日 **150MB 以下**（月4.5GB）。超えていたら、多い順に原因を探す。よくある原因は次の3つ。
  - キャッシュなしの読み込み（`supabaseServer` をページで使っている）
  - 開くたびに作り直すページ（ビルドの一覧で `ƒ`。商品・カテゴリ・ブランドは意図したもの）
  - 1,000行の上限を、丸ごと読み込みで回避しようとしている所
- **デプロイの回数**も転送量になる（ビルドのたびに約150ページを作る）。1日の回数が多い週は報告に書く。
- 2026-12-13 の経緯：作り始めのころからのキャッシュなしの読み込みと、11月以降の定番ページ・記事の追加、12月のデプロイの多さが重なって、無料枠を超え停止した。`docs/site-quality.md`「2026-12-13 の点検で直したこと」を参照。
