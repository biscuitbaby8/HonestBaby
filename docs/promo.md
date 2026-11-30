# SNS宣伝画像の作り方（セール告知など）

セールに合わせて SNS 用の画像と投稿文を作るときの手順・ルール。前回の作例：`marketing/2026-black-friday/`（Amazonブラックフライデー → `/sale/amazon`）。

## 守ること（必須）
- **Amazon の価格は画像にも本文にも載せない**（アソシエイト規約 参加要件2(b)。詳細は `docs/staples.md`）。載せるのは楽天・Yahoo!から計算した「買いライン」・単価だけ。
- Amazon のロゴ・商標デザインは使わない（文字の「Amazon」は可）。公式・提携に見えないよう「※HonestBabyはAmazonの公式サイトではありません」を注記に入れる。
- メーカーのロゴ・商品写真は使わない（文字・図形・アイコンで構成）。商品の効能はうたわない（薬機法）。
- 数字は本番の実データだけ。架空の数字・誇張は入れない。画像に「◯月◯日時点」と、計算方法（楽天・Yahoo!の最安単価×同じ数量）・価格は変動する旨を入れる。
- 品目数などは実数から切り下げて書く（例：123品目 → 「120品目以上」）。

## サイズ
| 用途 | サイズ | 注意 |
|---|---|---|
| Instagram カルーセル | 1080×1350 | 6〜7枚。1枚目つかみ → 表（保存される実データ）→ 使い方 → プロフィールのリンクへ |
| Instagram ストーリーズ | 1080×1920 | 上230px・下300pxは UI に隠れるので文字を置かない。リンクスタンプを置く余白を空ける |
| X | 1600×900 | 1列5行まで。タイムラインで縮小されるので文字は大きめ |

文字はスマホで一目で読める大きさ（本文28px以上、価格は40〜56px）。注記だけ22〜24px。

## デザイン
サイトに合わせる：ベージュ地 `#FBF9F7`、紺 `#232F3E`、オレンジ `#FF9F43`、緑 `#5E7259`、文字 `#5A4C4C`。フォントは Google Fonts の Zen Maru Gothic（太字 700/900）。
環境の標準フォントには丸ゴシックが無いので、HTML で Google Fonts を読み込み `document.fonts.ready` を待ってから撮影する。

## 手順（作例のスクリプトを複製して使う）
1. `marketing/<年>-<キャンペーン名>/` を作り、前回の `scrape.cjs` / `build.cjs` をコピーする（リポジトリは `"type":"module"` なので拡張子は `.cjs`）。
2. 実データ取得：`node scrape.cjs data.json`
   本番ページを Playwright で開き（`waitUntil: 'load'` のあと数秒待つ。networkidle は待たない）、`data-bl-section` / `data-bl-group` / `data-bl-item` から品目・パック・買いライン・単価を JSON にする。
   ページ構造を変えたらこのスクリプトも直す。DB から取るなら Supabase の `staple_offers` / `staple_history`。
3. 画像生成：`node build.cjs`（`node build.cjs ig-02` のように前方一致で1枚だけも可）
   品目は名前で `data.json` から引く（数字を手で書かない）。`html/*.html` を書き出し、`out/*.png` に撮影する。はみ出しがあると「⚠ はみ出しあり」と出るので、行数・余白を調整する。
4. 目で確認：全画像を見て、数字が本番ページと一致しているか・文字が枠からはみ出していないかを確認する。
5. 投稿文を `captions.md` に書く（ハッシュタグ込み、リンクは下の UTM 付き）。
6. 画像は SendUserFile で運営者へ送る。`out/`（PNG）は `.gitignore` で除外し、スクリプト・HTML・`data.json`・`captions.md` をコミットする（CLAUDE.md のワークフローで main へ）。

## リンクと計測（UTM）
`https://honestbaby-care.com/<ページ>?utm_source=<媒体>&utm_medium=social&utm_campaign=<キャンペーン>`
- `utm_source`：`instagram` / `x` / `threads` など媒体名の小文字
- `utm_campaign`：`<セール名略><年>`（例：`bf2026`）。同じキャンペーンの投稿は全部同じ値にする
- Vercel Web Analytics で流入元別に見られる。早見表内のクリックは `affiliate_click`（`data-cta-position`）で見る（`docs/staples.md`）

## 投稿の順番の目安
本セール初日にカルーセル＋ストーリーズ1枚＋X 1本 → 2〜3日目に X の表（おむつ）→ 週末に大物（ストーリーズ・X）→ 最終日前日に「終了まであと◯日」でカルーセルを再告知（ストーリーズでシェア）。
数字は変わるので、日をまたいで新しい画像を出すときは `scrape.cjs` から作り直す。
