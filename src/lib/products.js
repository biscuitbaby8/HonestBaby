// 共有データユーティリティ（サーバー/クライアント両用、Reactに依存しない）
// SSRページ（app/category, app/product）と ProductCard で利用する。

import { KNOWN_BRANDS } from './brandDict.js';

export const CATEGORY_TREE = [
  { name: "すべて", id: "100533", keyword: "", subs: [] },
  {
    name: "おむつ", id: "205197", keyword: "おむつ", subs: [
      { name: "テープタイプ", subsubs: ["新生児", "S", "M", "L", "BIG", "BIGより大きい"] },
      { name: "パンツタイプ", subsubs: ["S", "M", "L", "BIG", "BIGより大きい"] },
      { name: "夜用おむつ", subsubs: ["M", "L", "BIG", "BIGより大きい"] },
      { name: "おしりふき" },
      { name: "ゴミ箱・袋", subsubs: ["おむつポット", "防臭袋"] },
      { name: "その他" },
    ]
  },
  { name: "ベビーカー", id: "200833", keyword: "ベビーカー", subs: ["A型", "B型", "AB型", "バギー", "周辺グッズ", "その他"] },
  { name: "抱っこ紐", id: "412209", keyword: "抱っこ紐", subs: ["縦抱き", "横抱き", "スリング", "ヒップシート", "周辺グッズ", "その他"] },
  { name: "ウェア", id: "111102", keyword: "ベビー服", subs: ["ロンパース", "カバーオール", "肌着", "アウター", "スタイ", "その他"] },
  { name: "ミルク・授乳", id: "205208", keyword: "ミルク 授乳", subs: ["ミルク", "哺乳瓶", "搾乳器", "授乳クッション", "母乳パッド", "その他"] },
  { name: "離乳食・食器", id: "213980", keyword: "離乳食", subs: ["ベビーフード", "食器セット", "ベビーチェア", "スプーン", "その他"] },
  { name: "寝具・ベッド", id: "200822", keyword: "ベビーベッド", subs: ["ベビーベッド", "ベビー布団", "スリーパー", "まくら", "その他"] },
  { name: "おもちゃ", id: "201591", keyword: "おもちゃ", subs: ["0ヶ月〜", "3ヶ月〜", "6ヶ月〜", "1歳〜", "その他"] },
  // 絵本: 楽天では「本・雑誌・コミック」ジャンル配下のため、ベビー用品ジャンル(100533)
  // 直下にIDを持たせず、レンタルと同様にキーワードマッチで関連性を担保する
  { name: "絵本", id: null, keyword: "絵本 赤ちゃん", subs: ["0歳〜", "1歳〜", "2歳〜", "しかけ絵本", "その他"] },
  { name: "安全グッズ", id: "200841", keyword: "ベビーゲート", subs: ["ベビーゲート", "コーナーガード", "扉ロック", "転倒防止", "ベビーモニター", "その他"] },
  { name: "お風呂用品", id: "200815", keyword: "ベビー お風呂", subs: ["ベビーバス", "ベビー用ソープ", "保湿クリーム", "その他"] },
  { name: "トイレ用品", id: "200819", keyword: "おまる", subs: ["補助便座", "おまる", "トイトレ", "おしりふき", "その他"] },
  { name: "車用品", id: "566088", keyword: "チャイルドシート", subs: ["新生児用", "1歳以上", "ジュニアシート", "2wayタイプ", "周辺グッズ", "その他"] },
  { name: "マタニティ", id: "553946", keyword: "マタニティ", subs: ["マタニティウェア", "腹帯", "葉酸サプリ", "授乳ブラ", "ノンカフェイン", "その他"] },
  { name: "ギフトセット", id: "205222", keyword: "出産祝い ギフト", subs: ["ロンパース・服", "おもちゃ", "スキンケア", "タオル・スタイ", "食器・哺乳瓶", "ブランドギフト", "その他"] },
  // レンタル: 単一ジャンルに集約されていないため genreId は持たせず、
  // keyword + サブカテゴリのキーワードマッチで関連性を担保する
  { name: "レンタル", keyword: "ベビー用品 レンタル", subs: ["ベビーカー", "チャイルドシート", "ベビーベッド", "抱っこ紐", "おもちゃ", "その他"] },
];

export const CATEGORIES = CATEGORY_TREE.map((c) => c.name);

// カテゴリ別 月齢→サブカテゴリ提案（おむつのサイズ、ベビーカー・車用品のタイプ切り替えなど）
// sub: 設定するサブカテゴリ（nullなら変更しない）/ subsub: 設定するサブサブカテゴリ（nullなら変更しない）
export const CATEGORY_AGE_SUGGESTIONS = {
  'おむつ': [
    { maxM: 1,   sub: 'テープタイプ', subsub: '新生児', label: '新生児サイズ' },
    { maxM: 5,   sub: 'テープタイプ', subsub: 'S',      label: 'Sサイズ' },
    { maxM: 13,  sub: null,           subsub: 'M',      label: 'Mサイズ' },
    { maxM: 25,  sub: null,           subsub: 'L',      label: 'Lサイズ' },
    { maxM: 999, sub: null,           subsub: 'BIG',    label: 'BIGサイズ' },
  ],
  'ベビーカー': [
    { maxM: 7,   sub: 'A型', subsub: null, label: 'A型' },
    { maxM: 999, sub: 'B型', subsub: null, label: 'B型' },
  ],
  '車用品': [
    { maxM: 12,  sub: '新生児用', subsub: null, label: '新生児用チャイルドシート' },
    { maxM: 999, sub: '1歳以上', subsub: null, label: '1歳以上向けチャイルドシート' },
  ],
};

// 後方互換: 既存コードからの参照用（おむつ専用の旧名称）
export const DIAPER_SIZE_BY_AGE = CATEGORY_AGE_SUGGESTIONS['おむつ'];

// カテゴリごとの SEO メタ情報（タイトル・説明）
export const CAT_META = {
  'おむつ':       { title: 'おむつ比較・おすすめランキング', desc: 'テープ・パンツタイプを1枚あたりの単価と価格推移で比較。' },
  'ベビーカー':   { title: 'ベビーカー比較・おすすめランキング', desc: 'A型・B型・バギー・二人乗りをタイプ別に徹底比較。最安値もチェック。' },
  '抱っこ紐':     { title: '抱っこ紐比較・おすすめランキング', desc: 'エルゴ・コニー・スリングなど人気ブランドを購入者評価・価格で比較。' },
  'ウェア':       { title: 'ベビー服・ウェア比較', desc: 'ロンパース・カバーオール・肌着をブランド・価格で比較。' },
  'ミルク・授乳': { title: 'ミルク・授乳グッズ比較', desc: '哺乳瓶・粉ミルク・搾乳器を購入者評価と価格で比較。' },
  '離乳食・食器': { title: '離乳食・食器比較', desc: 'ベビーフード・食器セット・ベビーチェアを購入者評価・価格で比較。' },
  '寝具・ベッド': { title: 'ベビーベッド・寝具比較', desc: 'ベビーベッド・ベビー布団・スリーパーを安全性・価格で比較。' },
  'おもちゃ':     { title: 'ベビーおもちゃ比較・おすすめ', desc: '知育玩具・メリー・ぬいぐるみを月齢・購入者評価で比較。' },
  '絵本':         { title: 'ベビー絵本比較・おすすめ', desc: 'しかけ絵本・知育絵本を月齢・購入者評価で比較。' },
  '安全グッズ':   { title: 'ベビー安全グッズ比較', desc: 'ベビーゲート・コーナーガード・ベビーモニターを購入者評価・価格で比較。' },
  'お風呂用品':   { title: 'ベビーお風呂用品比較', desc: 'ベビーバス・ソープ・保湿クリームを購入者評価・価格で比較。' },
  'トイレ用品':   { title: 'トイトレグッズ比較', desc: '補助便座・おまる・おしりふきを購入者評価と価格で比較。' },
  '車用品':       { title: 'チャイルドシート比較・おすすめ', desc: '新生児用・1歳以上・ジュニアシートを安全性・価格で徹底比較。' },
  'マタニティ':   { title: 'マタニティグッズ比較', desc: 'マタニティウェア・腹帯・葉酸サプリを購入者評価・価格で比較。' },
  'ギフトセット': { title: '出産祝い・ベビーギフト比較', desc: '出産祝い・誕生日ギフト・名入れギフトをシーン別に比較。' },
  'ゴミ箱・袋':   { title: 'おむつゴミ箱・防臭袋比較', desc: 'おむつポット・防臭袋・サニタリーボックスを購入者評価・価格で比較。' },
  'レンタル':     { title: 'ベビー用品レンタル比較', desc: 'ベビーカー・チャイルドシート・ベビーベッドなど、楽天市場のレンタルサービスを比較。短い期間しか使わないアイテムはレンタルがお得です。' },
};

// 楽天・Yahoo由来の商品名は【送料無料】＜芸能人愛用＞等の販促ノイズで
// 長くなりがちで、そのまま表示・<title>化すると読みにくくCTRも下がる。
// ①販促語を含む括弧ブロック除去 → ②括弧外の販促フレーズ除去 →
// ③本体名に含まれる語の末尾繰り返し（SEOキーワード羅列）除去 →
// ④語境界で切り詰め、の順で整形する。
const PROMO_WORDS_RE = /(送料無料|送料込|ポイント\d*倍|クーポン|あす楽|即納|翌日発送|正規品|公式|ラッピング|のし|熨斗|母の日|父の日|ギフト対応|ランキング\s*\d*位|楽天\S*1位|SALE|セール|期間限定|割引|%OFF|お買い物マラソン|スーパーセール|レビュー特典|プレゼント付き?|芸能人愛用|助産師推薦|口コミ\s*\d*位|\d+冠|高評価|満足度|No\.?\s*1|雑誌掲載|メディア紹介|TV紹介|受賞)/i;
// 括弧の外に書かれる販促フレーズ（誤除去を避けるため限定的な語のみ）。
// 「送料無料 袴 ロンパース…」「エントリーで全品P5倍 森永ノンラクト 300g」のように
// 括弧なしで商品名の先頭に付くケースが実データに多く、そのまま <title> に
// 入って品質を下げていたため、商品名の一部になり得ない語だけを追加している。
const PROMO_FREETEXT_RE = /([＼\\][^／\/]{0,24}[／\/]|口コミ\s*\d+\s*件|高評価\s*\d+\s*件|TVで紹介|ランキング\s*1位|スーパーSALE限定セール|限定セール|新色登場|ギフト無料|芸能人愛用|助産師推薦|高評価|口コミ\s*\d*\s*位|楽天(ランキング)?\s*\d+\s*位|\d+冠|レビュー特典(あり)?|満足度\s*No\.?\s*1|売上\s*No\.?\s*1|雑誌掲載|メディア紹介|TV紹介|送料無料|送料込み?|エントリーで(全品)?\s*P?\d*倍|ポイント\s*\d+\s*倍|P\d+倍|最大\s*\d+\s*倍|あす楽|即納|翌日発送|\d+\s*位受賞|お買い物マラソン|スーパー\s*(SALE|セール)|タイムセール|累計\s*[\d,.]+\s*万?\s*(枚|個|本|台|件|セット)?\s*(突破|販売)?|販売実績\s*[\d,.]+\s*万?\S*|新発売|大人気|話題の)/gi;

// 商品名から内容量（枚数）を解析する。「10枚入×24パック」等の掛け算も展開する。
// 数量が違う出品（例: おしりふき 単品 vs 24パック）を単価(¥/枚)で正しく比較するために使う。
// 解析できなければ null を返し、安全側で単価表示を出さない。
// SPA（App.jsx）と単価比較ページ（/unit-price）の両方で使うため共有ライブラリに置く。
export const parseQuantity = (name) => {
  const n = (name || '').replace(/[，,]/g, '');
  // 「A枚入×Bパック」「A枚×B個」など（枚が先）
  let m = n.match(/(\d+)\s*枚[^\d×xX＊*]{0,6}?[×xX＊*]\s*(\d+)/);
  if (m) return { count: parseInt(m[1], 10) * parseInt(m[2], 10), unit: '枚' };
  // 「Bパック×A枚」「B個×A枚」など（パック/個が先）
  m = n.match(/(\d+)\s*(?:パック|個|袋|セット|箱)[^\d×xX＊*]{0,6}?[×xX＊*]\s*(\d+)\s*枚/);
  if (m) return { count: parseInt(m[1], 10) * parseInt(m[2], 10), unit: '枚' };
  // 「A枚入り B個セット」など、×記号を使わないセット表記。
  // 「200枚入り 2個セット」を200枚と誤読していたため追加（実データでは
  // 「12個セット」「6個セット」等の大口セットも同様に取りこぼしていた）。
  // 間に数字を挟む場合（「52枚 6-11kg 4個セット」等）は対応関係が不確実なので
  // [^\d]{0,8} で数字をまたがせず、確実なケースだけを掛け算する。
  m = n.match(/(\d+)\s*枚[^\d×xX＊*]{0,8}?(\d+)\s*(?:個|パック|袋|セット|箱)/);
  if (m) return { count: parseInt(m[1], 10) * parseInt(m[2], 10), unit: '枚' };
  // 単純な「A枚」
  m = n.match(/(\d+)\s*枚/);
  if (m) return { count: parseInt(m[1], 10), unit: '枚' };
  return null;
};

// 単価(¥/枚)ページを用意するカテゴリ。内容量が「枚」で数えられ、かつ
// 解析できる商品が20件以上あるカテゴリだけに限定している（実データで確認）。
// 「おむつ117件・トイレ用品23件」に対し他カテゴリは1桁のため対象外。
// 名入れ・オーダーメイドなど、同じ商品が他店に無く価格を比べられない一点物。
// 価格比較サイトとして並べる意味が無いので、取り込み時に除外する。
// 「名入れ無料」「名入れ可」のように、普通の既製品に名入れを選べるだけのものは残す。
const PERSONALIZED_RE = /名入れ|名入り|名前入|ネーム入|お名前入|名前刺繍|オーダーメイド|セミオーダー|受注生産|受注製作|体重米|抱っこできるお米|ウェイトライス/;
const PERSONALIZED_OPTIONAL_RE = /名入れ(無料|可|対応|OK|できる|サービス)|名入れ刻印可|名入れ刻印半額/;
export const isPersonalizedItem = (name) => {
  const n = String(name || '');
  if (!PERSONALIZED_RE.test(n)) return false;
  if (/オーダーメイド|セミオーダー|受注生産|受注製作|体重米|抱っこできるお米|ウェイトライス/.test(n)) return true;
  return !PERSONALIZED_OPTIONAL_RE.test(n);
};

export const UNIT_PRICE_CATEGORIES = ['おむつ', 'トイレ用品'];

// iHerb特集（/iherb）と内容が直結するカテゴリだけに導線を絞る。
// マタニティ=葉酸/プレナタルサプリ、お風呂用品=保湿クリーム、ミルク・授乳=授乳期DHA。
export const IHERB_RELEVANT_CATEGORIES = ['マタニティ', 'お風呂用品', 'ミルク・授乳'];

export const cleanProductName = (name, maxLen = 50) => {
  // 「���」（受信時に化けた文字。2026-12 に受信側を直し、夜の同期で元の名前に戻る）は表示しない
  let n = String(name || '').replace(/\uFFFD+/g, '');
  // 【】[]（）()＜＞<>《》〈〉 の販促ブロックを除去（中身が販促語のときだけ）
  n = n.replace(/[【\[（(＜<《〈]([^】\]）)＞>》〉]*)[】\]）)＞>》〉]/g, (m, inner) =>
    PROMO_WORDS_RE.test(inner) ? ' ' : m
  );
  n = n.replace(PROMO_FREETEXT_RE, ' ');
  // 販促で付く記号（★●◆■◎☆♪！）と、中身が消えて残った「★ ★」などを取り除く
  n = n.replace(/[★☆●◆◇■□◎♪♡♥]+/g, ' ').replace(/^[\s!！・|｜/／\-ー]+|[\s!！・|｜/／\-]+$/g, '');
  n = n.replace(/\s+/g, ' ').trim();
  // 末尾のキーワード羅列（例:「哺乳瓶除菌乾燥機 哺乳瓶 除菌 乾燥」）を除去:
  // それまでの文字列に含まれる語が末尾に繰り返されている場合だけ削る
  const tokens = n.split(' ');
  while (tokens.length > 1) {
    const last = tokens[tokens.length - 1];
    const head = tokens.slice(0, -1).join(' ');
    if (last.length >= 2 && head.includes(last)) tokens.pop();
    else break;
  }
  n = tokens.join(' ');
  if (n.length > maxLen) {
    const cut = n.slice(0, maxLen);
    const lastSpace = cut.lastIndexOf(' ');
    n = (lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).trim();
  }
  return n || String(name || '');
};

export const getHighResImage = (url) => {
  if (!url) return 'https://placehold.jp/24/7b8e76/ffffff/400x400.png?text=Honest+Baby';
  try {
    if (url.indexOf('rakuten.co.jp') !== -1) {
      return url.split('?_ex=')[0] + '?_ex=1000x1000';
    }
    if (url.indexOf('yimg.jp') !== -1) {
      // /i/j/ は存在しないショップが多く画像欠落の原因になるため、確実に表示できる
      // native medium（/i/g/）を使う（APIが返す元のサイズコードはそのまま温存）。
      return url.replace(/\/i\/j\//, '/i/g/');
    }
    return url;
  } catch {
    return url;
  }
};

// 商品名からカテゴリを判定する（検索キーワードではなく「商品名」で判定するのが肝心）。
// サーバー同期(REQUIRED_KEYWORDS)と整合させ、表示・取り込みの両方で使う単一の判定源。
// 配列の順序＝優先順位（先にマッチしたものを採用）。具体的な語ほど上に置く。
// 例: 「アップリカ バスチェア ... お風呂」→ お風呂用品（バスチェア/お風呂で一致）。
export const CATEGORY_KEYWORDS = [
  // ギフトセットは最優先で判定する。「おむつケーキ」等は"おむつ"という文字列を
  // 含むため、おむつカテゴリより後ろに置くと先にヒットしてギフト品がおむつ本体
  // として誤登録されてしまう。「出産祝い」「出産準備セット」「おむつバッグ」は
  // 通常のベビー用品の宣伝文句・実物のバッグ表記とも被るため含めない
  // （誤分類防止。DB調査で単品商品の大半が該当してしまうことを確認済み）。
  ['ギフトセット', ['ギフトセット', 'カタログギフト', 'おむつケーキ', 'オムツケーキ', 'おむつタワー', 'オムツタワー']],
  ['おむつ', ['おむつ', 'オムツ', 'おしりふき', 'お尻拭き', 'おしり拭き', '防臭袋', 'おむつポット', 'おむつゴミ箱', 'おむつ用ゴミ箱']],
  ['抱っこ紐', ['抱っこ紐', '抱っこひも', 'だっこひも', 'ベビースリング', 'スリング', 'ヒップシート', 'ベビーキャリア', '抱っこ補助']],
  ['ベビーカー', ['ベビーカー', 'バギー', 'ストローラー']],
  ['車用品', ['チャイルドシート', 'ジュニアシート', 'ベビーシート', 'カーシート', '回転式シート']],
  ['マタニティ', ['マタニティ', '妊婦', '授乳ブラ', '葉酸', '腹帯', '妊娠', '産前産後']],
  ['お風呂用品', ['ベビーバス', '沐浴', 'バスチェア', 'バスマット', 'お風呂', 'おふろ', '湯温計', 'ベビーソープ', 'ベビーシャンプー', 'ベビーローション', '保湿クリーム', 'ベビーオイル', 'スイマーバ']],
  ['ミルク・授乳', ['哺乳瓶', '哺乳びん', '搾乳', '授乳クッション', '母乳パッド', '粉ミルク', '液体ミルク', 'フォローアップ', '調乳', '乳首', 'ニップル']],
  ['離乳食・食器', ['離乳食', 'ベビーフード', 'ベビーチェア', 'ハイチェア', 'ローチェア', 'ベビー食器', '食器セット', 'お食い初め', 'ストローマグ', 'マグカップ', '離乳食スプーン']],
  ['寝具・ベッド', ['ベビーベッド', 'ベビー布団', 'スリーパー', 'ベビー枕', 'ドーナツ枕', 'おやすみ', 'ベビーマットレス', '寝かしつけ']],
  ['安全グッズ', ['ベビーゲート', 'コーナーガード', 'ドアロック', '転倒防止', 'ベビーモニター', '見守りカメラ', 'チャイルドロック', 'ベビーフェンス']],
  ['トイレ用品', ['おまる', '補助便座', 'トイレトレーニング', 'トイトレ', 'トレーニングパンツ']],
  ['ウェア', ['ロンパース', 'カバーオール', '肌着', 'ベビー服', 'ボディスーツ', 'ツーウェイオール', 'プレオール', 'スタイ', 'よだれかけ', 'おくるみ', 'ベビーウェア', '前開き']],
  ['おもちゃ', ['おもちゃ', '知育玩具', 'ガラガラ', 'にぎにぎ', 'メリー', 'プレイマット', 'ぬいぐるみ', '積み木', '歯固め', 'ベビージム', '布絵本']],
  ['絵本', ['絵本', 'えほん', 'しかけ絵本', '飛び出す絵本']],
];

// 商品名→カテゴリ名（CATEGORY_TREE のいずれか）。該当なしは null。
export const categorizeByName = (name) => {
  const n = name || '';
  for (const [cat, kws] of CATEGORY_KEYWORDS) {
    if (kws.some((k) => n.includes(k))) return cat;
  }
  return null;
};

// 商品一覧カードのサムネイル用。詳細表示は getHighResImage の1000x1000を使う。
// 楽天画像は ?_ex= で任意の表示サイズを指定できる（CDN側で元画像から動的生成）ため、
// retinaディスプレイでも粗く見えないよう600x600を指定する。
// Yahoo(yimg)はサイズコードの安全な拡大方法が未確認のため、元のまま返す。
export const getCardImage = (url) => {
  if (!url) return 'https://placehold.jp/24/7b8e76/ffffff/400x400.png?text=Honest+Baby';
  try {
    if (url.indexOf('rakuten.co.jp') !== -1) {
      return url.split('?_ex=')[0] + '?_ex=600x600';
    }
    return getHighResImage(url);
  } catch {
    return url;
  }
};

// 商品画像を同一オリジンの画像プロキシ(/api/img)経由のURLに変換する。
// 楽天・Yahooの画像はサーバー側で「高画質→存在確認→確実なURL」とフォールバック
// してから配信するため、ホットリンク制限やサイズコードの当て推量による
// 「一部表示されない／画質が荒い」問題を解消できる。
// variant: 'thumb'（画面で150px以下の小さい画像。楽天は400px）/ 'card'（一覧サムネ、600px）/ 'hero'（詳細表示、最大サイズ）。
// プロキシ対象外（自前画像・プレースホルダ等）はそのまま返す。
export const getProxiedImage = (url, variant = 'card') => {
  if (!url) return 'https://placehold.jp/24/7b8e76/ffffff/400x400.png?text=Honest+Baby';
  try {
    if (/(^|\.)yimg\.jp|rakuten\.co\.jp/.test(new URL(url).hostname)) {
      const v = variant === 'hero' || variant === 'thumb' ? variant : 'card';
      return `/api/img?v=${v}&url=${encodeURIComponent(url)}`;
    }
    return url;
  } catch {
    return url;
  }
};

// ショップ行の価格を取り出す（formatDbProduct後/生データ両対応）
const shopPriceOf = (s) => Number(s?.lowestPrice ?? s?.lowest_price ?? s?.price ?? 0);

// 「楽天」表記なのにURLが楽天でない不正行（古いDBデータの取り違え）
const isBadRakutenRow = (s) => {
  const name = String(s?.name ?? s?.shop_name ?? '').toLowerCase();
  const url = String(s?.url ?? '').toLowerCase();
  return name.includes('楽天') && !!url && !url.includes('rakuten');
};

// Amazon の価格は載せない（アソシエイト規約 参加要件2(b)、docs/staples.md）。DB に行があっても価格として使わない。
export const isAmazonShop = (s) => /amazon|アマゾン/i.test(`${s?.name ?? ''} ${s?.shop_name ?? ''} ${s?.source ?? ''}`);

// 評価は、口コミの件数があるときだけ使う（件数0の評価は、以前の「無ければ4.0」の補完が残ったもの。docs/site-quality.md）
export const realRating = (p) => (Number(p?.reviews_count) > 0 ? Number(p.rating) || 0 : 0);

const medianOf = (nums) => {
  const a = [...nums].sort((x, y) => x - y);
  if (a.length === 0) return 0;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

// 同期時のキーワード検索が別商品(付属品・無関係な安値)を誤って紐付けることがあり、
// 単純な最小値だと一覧カードが実体とかけ離れた安値を表示してしまう。
// 表示前に (1)無効・不正行を除外 (2)中央値の40%未満の安値外れ値を除外 する。
// これによりカード/詳細ヒーロー/ショップ比較欄の価格が常に一致する。
const OUTLIER_MIN_RATIO = 0.4;
// 30日以上更新されていないショップの価格は、同じ商品に新しい価格があれば使わない
// （2026-05 に一度だけ取り込んだまま更新されていない行に、付属品・布地などの取り違えが残っていた。docs/products.md）
const STALE_SHOP_DAYS = 30;
const shopUpdatedAt = (s) => Date.parse(s?.last_updated ?? s?.lastUpdated ?? '') || 0;
export const sanitizeShops = (shops) => {
  if (!Array.isArray(shops)) return [];
  let valid = shops.filter((s) => {
    const p = shopPriceOf(s);
    return p > 0 && isFinite(p) && !isBadRakutenRow(s) && !isAmazonShop(s);
  });
  const cutoff = Date.now() - STALE_SHOP_DAYS * 86400000;
  const fresh = valid.filter((s) => shopUpdatedAt(s) === 0 || shopUpdatedAt(s) >= cutoff);
  if (fresh.length > 0 && fresh.length < valid.length) valid = fresh;
  if (valid.length < 2) return valid;
  const med = medianOf(valid.map(shopPriceOf));
  if (!(med > 0)) return valid;
  const kept = valid.filter((s) => shopPriceOf(s) >= med * OUTLIER_MIN_RATIO);
  return kept.length > 0 ? kept : valid;
};

// shops 配列から最安値を取得（表示用、official正規化なしの軽量版）
export const getLowestPrice = (shops) => {
  const prices = sanitizeShops(shops)
    .map(shopPriceOf)
    .filter((p) => p > 0 && isFinite(p));
  return prices.length > 0 ? Math.min(...prices) : 0;
};

// おむつのサイズ・サブサブ絞り込み用。products テーブルに sub_sub_category 列が
// 無いため、商品名からサイズを判定する。1商品が複数サイズを内包する（例「M L BIG」）
// ことが多いため、単一分類ではなく「含まれるサイズの配列」を返す包含マッチとする。
export const DIAPER_SIZE_LABELS = ['新生児', 'S', 'M', 'L', 'BIG', 'BIGより大きい'];
export const detectDiaperSizes = (name) => {
  const n = String(name || '');
  const out = [];
  if (/新生児|お誕生|うまれたて|生まれてすぐ/.test(n)) out.push('新生児');
  if (/ビッグ\s*より\s*大き|BIG\s*より\s*大き|スーパー\s*ビッグ|スーパー\s*BIG|ビッグより/i.test(n))
    out.push('BIGより大きい');
  if (/ビッグ|BIG/i.test(n)) out.push('BIG');
  // L/M/S はサイズ文脈のみ（ローマ字ブランド名などの誤爆を避け、単語境界を要求）
  if (/(?:^|[^A-Za-z])L(?:サイズ)?(?![A-Za-z])|Lサイズ/.test(n)) out.push('L');
  if (/(?:^|[^A-Za-z])M(?:サイズ)?(?![A-Za-z])|Mサイズ/.test(n)) out.push('M');
  if (/(?:^|[^A-Za-z])S(?:サイズ)?(?![A-Za-z])|Sサイズ/.test(n)) out.push('S');
  return out;
};

// サブサブ（サイズ/種別）フィルタの共通判定。
// おむつのサイズは名前から厳密に絞り込み（現状は列が無く常に全件通過していた）。
// サイズ以外のサブサブ（ゴミ箱・袋の種別、月齢など）は名前一致か、従来通り通す。
const DIAPER_SIZE_SET = new Set(DIAPER_SIZE_LABELS);
export const productMatchesSubSub = (product, subsub, category) => {
  if (!subsub || subsub === 'すべて') return true;
  if (category === 'おむつ' && DIAPER_SIZE_SET.has(subsub)) {
    // 別サイズと明示された商品だけ除外し、サイズ判定不能な商品は残す
    // （商品名にサイズ表記のない本物のおむつを取りこぼさないため）。
    const sizes = detectDiaperSizes(product?.name);
    return sizes.length === 0 ? true : sizes.includes(subsub);
  }
  const name = String(product?.name || '');
  if (name.includes(subsub)) return true;
  return !product?.subSubCategory || product.subSubCategory === subsub;
};

// Supabase の products 行をフロントエンド共通フォーマットへ変換（SSR用）
// 一覧（ホーム・カテゴリ・ランキング・月齢・ブランド）で読む列。一覧で使わない大きい列は読まない（2026-12-14、Supabase 転送量対策）。
// 外した列：products の description・ai_analysis・used_price_estimate・gift_tags・name_key、shops_prices の sellers（ショップURLの一覧。1行約450字）・benefits。
// 一覧はカードから商品ページへ飛ぶだけで、ショップURLは使わない。sellers の URL で弾いていた不正行（楽天表記なのに楽天でないURL）は 2026-12-14 時点で0件。
// 商品ページ（app/product/[id]）は全部の列を読む。
export const LIST_SELECT = 'id, name, category, sub_category, brand, image_url, rating, reviews_count, unit_count, unit_name, created_at, is_market_wide, rakuten_item_code, popularity_rank, last_synced_at, is_blocked, canonical_id, home_score, home_rank, is_indexable, retired_at, shops:shops_prices(id, product_id, shop_name, shop_type, lowest_price, last_updated, source)';

export const formatDbProduct = (p) => {
  const rating = realRating(p);
  return {
    ...p,
    rating,
    subCategory: p.sub_category,
    reviewsCount: p.reviews_count,
    image: getHighResImage(p.image_url),
    aiAnalysis: p.ai_analysis,
    giftTags: p.gift_tags || [],
    usedPrice: p.used_price_estimate,
    unitCount: p.unit_count,
    unitName: p.unit_name,
    popularity_rank: p.popularity_rank,
    isMarketWide: p.is_market_wide,
    isBestSeller: !!(p.popularity_rank && p.popularity_rank <= 3),
    isTopRated: rating >= 4.8,
    shops: (p.shops || []).filter((s) => !isAmazonShop(s)).map((s) => {
      let sellers = s.sellers;
      if (typeof sellers === 'string') {
        try { sellers = JSON.parse(sellers); } catch { sellers = []; }
      }
      const sellersArr = Array.isArray(sellers) ? sellers : [];
      // ショップ代表URL: shops_prices に url 列は無く、URLは sellers 内にのみ
      // 存在する（楽天はアフィリエイトURL済み）。最安セラーのURLを採用する。
      const cheapestWithUrl = sellersArr
        .filter((x) => x && x.url && Number(x.price) > 0)
        .sort((a, b) => Number(a.price) - Number(b.price))[0];
      return {
        ...s,
        name: s.shop_name,
        type: s.shop_type,
        lowestPrice: s.lowest_price,
        sellers: sellersArr,
        url: s.url || cheapestWithUrl?.url || null,
      };
    }),
  };
};

// =============================================
// ホームの「おすすめピックアップ」の並び順
//
// 以前は rating の降順だけで並べていた。しかし楽天/YahooのAPIは
// レビューが少ない商品ほど極端な数字を返すため、★5.00は「優れている」
// ではなく「まだ評価が固まっていない」の印になっている。
// 実測では掲載3,839件のうち★5.00ちょうどが244件あり、ホーム上位は
// その244件の中だけから、事実上根拠なく選ばれていた
// （1位はレビュー3件のベビーゲート、3位はトマトペーストだった）。
//
// ここでは「たくさんの人が買って、そのうえで満足している」を数値化する。
// 商品取得時の popularity_rank も捨てずにスコアへ混ぜる。
// =============================================

// レビュー50件以上の商品の実測平均。ベイズ平均の事前分布に使う。
const RATING_PRIOR_MEAN = 4.55;
// 事前分布の重み。全商品に「平均点のレビューがC件ある」とみなす。
// C=200 だと、レビュー3件の★5.00は4.56まで下がり、
// レビュー1万件の★4.9はほぼそのまま残る。
const RATING_PRIOR_WEIGHT = 200;
// レビュー数スコアの正規化に使う上限（実測の最大は48,828件）。
const REVIEWS_SCALE = Math.log(50000);

// ホームの一等地に置く最低条件。ここを緩めると質が落ち、
// 締めると候補が減る（数値だけ変えれば調整できる）。
export const PICKUP_MIN_REVIEWS = 20;

// カテゴリの普遍性（何割の家庭が必要とし、どれくらいの頻度で買うか）。
// レビュー数と満足度だけで並べると「はぐくみ太郎 鶏レバーパウダー」
// （★4.93 / レビュー13,469件）がホーム1位になる。数字は本物だが、
// 離乳食の粉末サプリはホームの一等地に置く「みんなが必要なもの」ではない。
// 消耗品（毎月買う）＞ 必需の耐久品（一度は買う）＞ 任意品 の順に重みを付ける。
export const CATEGORY_DEMAND_WEIGHT = {
  'おむつ':        1.30,  // ほぼ全世帯・毎月買う。サイトの主役
  'ミルク・授乳':  1.20,
  'ウェア':        1.10,  // サイズが変わるので繰り返し買う
  '抱っこ紐':      1.10,  // ほぼ全世帯が一度は買う
  'ベビーカー':    1.10,
  '寝具・ベッド':  1.05,
  'お風呂用品':    1.00,
  'トイレ用品':    1.00,
  '車用品':        1.00,
  'マタニティ':    0.95,  // 期間が限られる（月齢パーソナライズで別途上げる）
  '離乳食・食器':  0.90,  // 必要だが期間限定。サプリ系のニッチ商品も多い
  '安全グッズ':    0.90,
  'おもちゃ':      0.80,  // 無くても育児は成立する
  '絵本':          0.75,
};
const DEFAULT_CATEGORY_WEIGHT = 0.9;

// 付属品・周辺グッズはホームの一等地では本体に譲る。
// 実データで「マザーズバッグ」がベビーカー枠の10位に入り、実際のベビーカーを
// 押し下げていた。除外はしない（探している人はいる）が、順位は下げる。
const ACCESSORY_PENALTY = 0.85;
const ACCESSORY_SUBS = new Set(['周辺グッズ']);

// 月齢による関心の変化（Phase 3）。
// 行動ログが無くても効くパーソナライズ。負の月齢＝出産予定日が未来＝妊娠中。
// 該当カテゴリのスコアを底上げするだけで、上位の顔ぶれが
// 「その家庭にいま必要なもの」に変わる。
const AGE_STAGES = [
  { maxM: 0,   label: '妊娠中',   boost: { 'マタニティ': 1.6, '寝具・ベッド': 1.2, 'ウェア': 1.15, 'ミルク・授乳': 1.1 } },
  { maxM: 4,   label: '0〜3ヶ月', boost: { 'おむつ': 1.3, 'ミルク・授乳': 1.3, 'お風呂用品': 1.25, '寝具・ベッド': 1.2, '抱っこ紐': 1.15 } },
  { maxM: 7,   label: '4〜6ヶ月', boost: { 'おむつ': 1.25, '離乳食・食器': 1.35, 'おもちゃ': 1.2, '抱っこ紐': 1.15, 'ベビーカー': 1.1 } },
  { maxM: 13,  label: '7〜12ヶ月', boost: { 'おむつ': 1.25, '離乳食・食器': 1.3, '安全グッズ': 1.3, 'おもちゃ': 1.2, '絵本': 1.15 } },
  { maxM: 25,  label: '1歳〜',    boost: { 'おむつ': 1.2, 'トイレ用品': 1.25, 'おもちゃ': 1.2, '絵本': 1.2, 'ウェア': 1.15 } },
  { maxM: 999, label: '2歳〜',    boost: { 'トイレ用品': 1.35, '絵本': 1.25, 'おもちゃ': 1.15, '車用品': 1.2, 'ウェア': 1.1 } },
];

// 月齢に応じたカテゴリ係数。ageMonths が null なら 1（全員向けの並び）。
export const ageStageBoost = (category, ageMonths) => {
  if (ageMonths == null || !isFinite(ageMonths)) return 1;
  const stage = AGE_STAGES.find((s) => ageMonths < s.maxM) || AGE_STAGES[AGE_STAGES.length - 1];
  return stage.boost[category] ?? 1;
};

// 現在の月齢がどの段階かを返す（UIの説明文用）
export const ageStageLabel = (ageMonths) => {
  if (ageMonths == null || !isFinite(ageMonths)) return null;
  const stage = AGE_STAGES.find((s) => ageMonths < s.maxM) || AGE_STAGES[AGE_STAGES.length - 1];
  return stage.label;
};

const num = (v) => {
  const n = Number(v);
  return isFinite(n) ? n : 0;
};

const reviewsOf = (p) => num(p?.reviewsCount ?? p?.reviews_count);

// ベイズ平均: レビューが少ないほど全体平均へ引き戻す
export const bayesianRating = (p) => {
  const n = reviewsOf(p);
  const r = num(p?.rating);
  if (r <= 0) return RATING_PRIOR_MEAN;
  return (n * r + RATING_PRIOR_WEIGHT * RATING_PRIOR_MEAN) / (n + RATING_PRIOR_WEIGHT);
};

// 需要スコア（L1）。0〜1程度に収まるが、順序だけが意味を持つ。
//   0.45 満足度（ベイズ平均）
//   0.35 売れている量の代理（レビュー数の対数）
//   0.20 モールでの人気順（popularity_rank）
const KNOWN_BRAND_BOOST = 1.3;
const PROMO_NAME_PENALTY = 0.75;
const PROMO_HEAVY_NAME_RE = /楽天\s*\d*\s*位|ランキング\s*\d*\s*位|\d+冠|芸能人|口コミ\s*\d+|高評価|TVで紹介|[＼\\].{0,24}[／\/]|SALE|セール|クーポン|ポッキリ|最安値挑戦/i;

export const demandScore = (p) => {
  const bayes = bayesianRating(p);
  const satisfaction = (bayes - 4.3) / 0.7;          // 4.3〜5.0 を 0〜1 へ
  const volume = Math.log(1 + reviewsOf(p)) / REVIEWS_SCALE;
  const rank = num(p?.popularity_rank) || 999;
  const rankScore = 1 / (1 + rank / 30);             // rank30位で0.5

  const base = 0.45 * satisfaction + 0.35 * volume + 0.20 * rankScore;
  const weight = CATEGORY_DEMAND_WEIGHT[p?.category] ?? DEFAULT_CATEGORY_WEIGHT;
  const accessory = ACCESSORY_SUBS.has(p?.subCategory ?? p?.sub_category) ? ACCESSORY_PENALTY : 1;
  // 指名買いされる定番ブランドを優先し、販促文句を商品名に詰め込んだ出品は下げる。
  // レビュー数だけで並べると、ブランド不明の雑貨が上位を占めてしまうため。
  const brand = KNOWN_BRANDS.has(String(p?.brand || '')) ? KNOWN_BRAND_BOOST : 1;
  const promo = PROMO_HEAVY_NAME_RE.test(String(p?.name || '')) ? PROMO_NAME_PENALTY : 1;
  return base * weight * accessory * brand * promo;
};

// 出場資格（L0）。画像・価格・レビュー数の最低線。
// 「すべて」のホームでのみ使う。カテゴリを選んでいるときに適用すると
// ニッチなサブカテゴリが空になるため。
export const passesPickupGate = (p) => {
  if (!p) return false;
  // ホームの上位は指名買いされる定番品に絞る。ブランド不明の雑貨は
  // 「落とす」のではなく後ろに回す（rankForPickup 参照）。
  if (!KNOWN_BRANDS.has(String(p.brand || ''))) return false;
  if (reviewsOf(p) < PICKUP_MIN_REVIEWS) return false;
  if (num(p.rating) <= 0) return false;
  if (!p.image && !p.image_url) return false;
  if (getLowestPrice(p.shops) <= 0) return false;
  return true;
};

// ブランドのキー。brand が空の商品が多いため、
// 空なら商品名の先頭2語で代用する（「はぐくみ太郎 鶏レバー」→「はぐくみ太郎 鶏レバー」）。
// 完全ではないが、同一シリーズが上位を占領するのは防げる。
// 先頭語が商品ジャンルを指す一般名詞のときは、それをブランド扱いすると
// 無関係な商品まで1つに束ねて不当に抑制してしまうため、2語目まで見る。
const GENERIC_HEAD_WORDS = new Set([
  'ベビー', '赤ちゃん', '赤ちゃん用品', 'ベビー用品', 'キッズ', '子供', 'こども',
  'おむつ', 'オムツ', 'おしりふき', 'ミルク', '哺乳瓶', '抱っこ紐', 'ベビーカー',
  '離乳食', 'マタニティ', '出産祝い', '新生児', '日本製', '国産', '送料無料',
  '名入れ', 'セット', '大容量', 'まとめ買い', '高評価',
]);

const brandKey = (p) => {
  const b = String(p?.brand || '').trim();
  if (b) return b.toLowerCase();
  const words = String(p?.name || '')
    .replace(/^[【\[(（][^】\])）]*[】\])）]\s*/, '')  // 先頭の【送料無料】等を落とす
    .split(/[\s　]+/)
    .filter(Boolean);
  if (words.length === 0) return String(p?.id || '');
  const head = words[0];
  // 「はぐくみ太郎 鶏レバー」と「はぐくみ太郎 鉄分きなこ」を同じブランドと
  // みなせるよう、固有名詞らしい先頭語はそれ単体をキーにする。
  if (head.length >= 3 && !GENERIC_HEAD_WORDS.has(head)) return head.toLowerCase();
  return words.slice(0, 2).join(' ').toLowerCase();
};

// 並べ方（L3）: 同一カテゴリ・同一ブランドが上位を占領しないようにする。
// スコア順に走査し、枠が埋まっているものは後ろへ回す（捨てない）。
export const diversify = (list, { categoryMax = 2, brandMax = 1, window = 12 } = {}) => {
  const picked = [];
  const deferred = [];
  const catCount = new Map();
  const brandCount = new Map();

  for (const p of list) {
    // window 件ごとに枠をリセットし、ページ全体で同じ偏りが出ないようにする
    if (picked.length > 0 && picked.length % window === 0) {
      catCount.clear();
      brandCount.clear();
    }
    const c = p?.category || '-';
    const b = brandKey(p);
    if ((catCount.get(c) || 0) >= categoryMax || (brandCount.get(b) || 0) >= brandMax) {
      deferred.push(p);
      continue;
    }
    catCount.set(c, (catCount.get(c) || 0) + 1);
    brandCount.set(b, (brandCount.get(b) || 0) + 1);
    picked.push(p);
  }
  return [...picked, ...deferred];
};

/**
 * ホームの並び順を決める。
 * @param {Array} products 表示候補
 * @param {{ isHome:boolean, minResults?:number }} opts
 *   isHome=false（カテゴリ選択中）のときは足切りも多様性も行わず、
 *   需要スコアの降順にするだけ。タブが空になるのを防ぐため。
 */
// 並び替えに使う値。DB側で計算済みの home_score があればそれを使う。
// home_score には価格由来の加点（値下がり・底値圏）が含まれており、
// これはブラウザ側では価格履歴が無いため計算できない。
// 未計算（cron未実行・新規商品）のときは demandScore にフォールバックする。
const sortScore = (p, ageMonths) => {
  const s = Number(p?.home_score);
  const base = isFinite(s) ? s : demandScore(p);
  // 月齢のパーソナライズは端末側でだけ掛ける。DBに月齢別のスコアは持てないし、
  // プロフィールをサーバーへ送らずに済む。
  return base * ageStageBoost(p?.category, ageMonths);
};

/**
 * @param {{ isHome?:boolean, ageMonths?:number|null }} opts
 *   ageMonths: 赤ちゃんの月齢。負の値は出産予定日が未来＝妊娠中を表す。
 *   null なら全員向けの並びになる。
 */
export const rankForPickup = (products, { isHome = true, ageMonths = null } = {}) => {
  const scored = [...(products || [])]
    .sort((a, b) => sortScore(b, ageMonths) - sortScore(a, ageMonths));
  if (!isHome) return scored;

  // 足切りは「落とす」のではなく「後ろに回す」。実データでは3,348件中1,499件が
  // 足切り対象で、除外してしまうとその1,499件が「もっと見る」でも辿れなくなる。
  // 上位の質だけを上げ、一覧としての網羅性は保つ。
  const passed = [];
  const rest = [];
  for (const p of scored) (passesPickupGate(p) ? passed : rest).push(p);

  return [...diversify(passed), ...rest];
};

// ランキング・月齢ページの「この時期の人気アイテム」から外す商品（外部の評価で
// 「おむつランキング1位がゴミ箱」「月齢ページにおむつケーキ・豆乳メーカー」と指摘された）。
// 商品ページ・カテゴリ一覧には残す。おむつの「ゴミ箱・袋」「おしりふき」は、おむつ本体のランキングとは別物として扱う。
const LIST_NOISE_RE = /おむつケ.{0,3}キ|オムツケ.{0,3}キ|豆乳メーカー|スープメーカー|自動調理|ミキサー|ブレンダー|業務用|ゴミ箱|ごみ箱|ダストボックス|ペール|処理ポット|おむつポット|防臭袋|消臭袋|におわなくてポイ/;
// カテゴリごとの「ランキング・人気一覧の趣旨と違うもの」（docs/site-quality.md）。
// カテゴリのページ（/category）では付属品も探せるように残し、ランキング・ホーム・月齢の一覧からだけ外す。
//   subs: 外すサブカテゴリ / re: 外す商品名 / need: 商品名にこれが無ければ外す（本体だけを並べたいカテゴリ）
const CATEGORY_NOISE = {
  'おむつ': { subs: ['ゴミ箱・袋', 'おしりふき'], re: /おしりふき|おむつカバー|オムツカバー|布おむつ|トレーニングパッド|とれっぴ/ },
  // 付属品（シート・ファン・ドリンクホルダー・フック等）と、抱っこ紐の付属品の誤分類
  'ベビーカー': { subs: ['周辺グッズ'], need: /ベビーカー|バギー|ストローラー|stroller|バガブー|bugaboo|ベビーゼン|babyzen|yoyo|サイベックス|cybex|コンビ|combi|アップリカ|aprica|ジョイー|joie|グレコ|graco|マキシコシ|maxi-cosi|ストッケ|stokke/i, re: /バーカバー|ハンドスピナー|おむつ替え|おもちゃ|ベビーカーカバー|ベビーカーステップ|バギーボード|ステップボード|ボード|サドル|オプション|チャイルドシート|カーシート|i-Size|ISOFIX|isofix|ベースT|よだれカバー|よだれパッド|ドリンクホルダー|カップホルダー|フック|ベビーカーシート|ベビーカーマット|扇風機|レインカバー|ブランケット|クリップ|オーガナイザー/ },
  '抱っこ紐': { subs: ['周辺グッズ'], re: /よだれカバー|よだれパッド|収納カバー|抱っこ紐カバー|ケープ|ウォーマー/ },
  // チャイルドシート本体以外（日よけ・カバー・ミラー・保護マット）
  '車用品': { need: /チャイルドシート|ジュニアシート|ベビーシート|カーシート|isofix|i-size/i, re: /ベビーカー|防水シート|インナーパッド|背もたれ|扇風機|ファン付|保冷|エアラブ|遮熱|サンシェード|日除け|日よけ|ミラー|保護マット|シートプロテクター|ネックピロー|キックガード/ },
  // おしりふきはトイレ用品としても扱う。おむつポーチ・バッグ・ウェットシートのフタは外す
  'トイレ用品': { re: /バッグ|ポーチ|フタポン|ウェットシート用フタ/ },
  // 哺乳びん・マグの入れ物
  'ミルク・授乳': { re: /マグポーチ|哺乳瓶ポーチ|哺乳びんポーチ|ボトルホルダー|哺乳瓶ホルダー|哺乳びんホルダー/ },
  // 絵本そのものではない（棚・アルバム・写真立て・メッセージカード）
  '絵本': { re: /絵本棚|本棚|ラック|収納|アルバム|フォトフレーム|写真立て|メッセージカード|スマホ|ケース|生地|レッスンバッグ|巾着|バッグ/ },
  'ウェア': { re: /扇風機|ハンディファン/ },
  // 調理家電・大人向けの食材
  '離乳食・食器': { re: /トマトペースト|ケチャップ|フードプロセッサー|チョッパー/ },
  'お風呂用品': { re: /ポンチョ|今治タオル|手ぬぐい/ },
};
export const isListNoise = (p, category) => {
  const name = String(p?.name || '');
  const sub = p?.sub_category ?? p?.subCategory;
  const rule = CATEGORY_NOISE[category];
  if (rule && ((rule.subs && rule.subs.includes(sub)) || (rule.re && rule.re.test(name)) || (rule.need && !rule.need.test(name)))) return true;
  return LIST_NOISE_RE.test(name);
};
