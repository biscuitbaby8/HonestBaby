// 買いライン早見表の「ベビーカー・大物」用のモデル辞書。
//
// 大物は同じモデルがショップ違い・色違い・限定カラーで別々の商品として登録されている
// （例：サイベックス リベルが4件）。商品名の自由文では取り違えが起きるので、
// モデルごとに「必ず含む語（AND of ORs）」「含んだら別物の語」を決めて照合し、
// 同じモデルの商品をまとめてから最安値を出す。辞書に無いモデルは載せない
// （間違った買いラインを出すより、出さない方がよい）。

export const BIG_CATEGORIES = [
  { key: 'stroller', label: 'ベビーカー', dbCategory: 'ベビーカー' },
  { key: 'carrier', label: '抱っこ紐', dbCategory: '抱っこ紐' },
  { key: 'carseat', label: 'チャイルドシート', dbCategory: '車用品' },
  { key: 'bed', label: 'ベビーベッド・寝具', dbCategory: '寝具・ベッド' },
  { key: 'bouncer', label: 'バウンサー', dbCategory: '寝具・ベッド' },
  { key: 'monitor', label: 'ベビーモニター', dbCategory: '安全グッズ' },
  { key: 'bottle', label: '哺乳瓶', dbCategory: 'ミルク・授乳' },
];

// 付属品・別売品・中古などを含む商品は、本体の買いラインを狂わせるので除外する
const COMMON_NOT = ['レンタル', '中古', 'カバー', 'ケープ', 'フットマフ', 'ライナー', 'パーツ', '交換用', '収納袋', 'よだれ', 'インナー', 'ストラップ', 'ポーチ', 'オプション', 'アダプター', '互換'];

export const BIG_MODELS = [
  // ---- ベビーカー ----
  { id: 'cybex-libelle', cat: 'stroller', brand: 'サイベックス', name: 'サイベックス リベル', must: [['リベル', 'libelle']], not: ['セット'], amazonKw: 'サイベックス リベル ベビーカー' },
  { id: 'cybex-melio-carbon', cat: 'stroller', brand: 'サイベックス', name: 'サイベックス メリオ カーボン', must: [['メリオ', 'melio'], ['カーボン', 'carbon']], not: ['セット'], amazonKw: 'サイベックス メリオ カーボン' },
  { id: 'cybex-orfeo', cat: 'stroller', brand: 'サイベックス', name: 'サイベックス オルフェオ', must: [['オルフェオ', 'orfeo']], not: ['セット'], amazonKw: 'サイベックス オルフェオ' },
  { id: 'aprica-karoon-air-ad', cat: 'stroller', brand: 'アップリカ', name: 'アップリカ カルーンエアー AD', must: [['カルーン'], ['ad']], not: ['メッシュ'], amazonKw: 'アップリカ カルーンエアー AD' },
  { id: 'aprica-karoon-air-mesh', cat: 'stroller', brand: 'アップリカ', name: 'アップリカ カルーンエアーメッシュ AC', must: [['カルーン'], ['メッシュ']], not: [], amazonKw: 'アップリカ カルーンエアーメッシュ' },
  { id: 'aprica-luce-free-ad', cat: 'stroller', brand: 'アップリカ', name: 'アップリカ ルーチェ フリー AD', must: [['ルーチェ', 'luce'], ['フリー', 'free'], ['ad']], not: ['ab', 'ac'], amazonKw: 'アップリカ ルーチェ フリー AD' },
  { id: 'aprica-viit', cat: 'stroller', brand: 'アップリカ', name: 'アップリカ Viit（ヴィット）', must: [['viit', 'ヴィット']], not: [], amazonKw: 'アップリカ Viit ベビーカー' },
  { id: 'bugaboo-butterfly2', cat: 'stroller', brand: 'バガブー', name: 'バガブー バタフライ2', must: [['バタフライ2', 'バタフライ 2', 'butterfly2', 'butterfly 2']], not: [], amazonKw: 'バガブー バタフライ2' },
  { id: 'combi-acbee-plus', cat: 'stroller', brand: 'コンビ', name: 'コンビ アクビィプラス', must: [['アクビィ', 'acbee']], not: [], amazonKw: 'コンビ アクビィプラス' },
  // ---- 抱っこ紐 ----
  { id: 'ergo-adapt-softflex', cat: 'carrier', brand: 'エルゴベビー', name: 'エルゴベビー アダプト ソフトフレックス', must: [['アダプト', 'adapt'], ['ソフトフレックス', 'softflex']], not: [], amazonKw: 'エルゴベビー アダプト ソフトフレックス' },
  { id: 'ergo-omni-classic', cat: 'carrier', brand: 'エルゴベビー', name: 'エルゴベビー オムニ クラシック', must: [['オムニ', 'omni'], ['クラシック', 'classic']], not: ['メッシュ', 'ブリーズ', 'デラックス'], amazonKw: 'エルゴベビー オムニ クラシック' },
  { id: 'ergo-omni-classic-mesh', cat: 'carrier', brand: 'エルゴベビー', name: 'エルゴベビー オムニ クラシック メッシュ', must: [['オムニ', 'omni'], ['クラシック', 'classic'], ['メッシュ', 'mesh']], not: [], amazonKw: 'エルゴベビー オムニ クラシック メッシュ' },
  { id: 'ergo-omni-deluxe', cat: 'carrier', brand: 'エルゴベビー', name: 'エルゴベビー オムニ デラックス', must: [['オムニ', 'omni'], ['デラックス', 'deluxe']], not: [], amazonKw: 'エルゴベビー オムニ デラックス' },
  { id: 'ergo-omni-breeze', cat: 'carrier', brand: 'エルゴベビー', name: 'エルゴベビー オムニ ブリーズ', must: [['オムニ', 'omni'], ['ブリーズ', 'breeze']], not: ['後継', 'クラシック'], amazonKw: 'エルゴベビー オムニ ブリーズ' },
  { id: 'bjorn-harmony', cat: 'carrier', brand: 'ベビービョルン', name: 'ベビービョルン ハーモニー', must: [['ハーモニー', 'harmony']], not: [], amazonKw: 'ベビービョルン ハーモニー' },
  { id: 'bjorn-one-kai-air', cat: 'carrier', brand: 'ベビービョルン', name: 'ベビービョルン ONE KAI Air', must: [['one kai', 'ワンカイ']], not: [], amazonKw: 'ベビービョルン ONE KAI Air' },
  { id: 'bjorn-mini', cat: 'carrier', brand: 'ベビービョルン', name: 'ベビービョルン MINI', must: [['mini', 'ミニ']], not: ['ハーモニー', 'one kai'], amazonKw: 'ベビービョルン ベビーキャリア MINI' },
  { id: 'nuna-cudl-clik', cat: 'carrier', brand: 'ヌナ', name: 'ヌナ カドル クリック', must: [['カドル', 'cudl']], not: [], amazonKw: 'nuna カドル クリック' },
  { id: 'betta-carry-me', cat: 'carrier', brand: 'ドクターベッタ', name: 'ベッタ キャリーミー', must: [['キャリーミー', 'carry me']], not: [], amazonKw: 'ベッタ キャリーミー スリング' },
  // ---- チャイルドシート ----
  { id: 'cybex-sirona-gi', cat: 'carseat', brand: 'サイベックス', name: 'サイベックス シローナ Gi i-Size', must: [['シローナ', 'sirona'], ['gi']], not: ['ベースt', 'シローナ t', 'sirona t'], amazonKw: 'サイベックス シローナ Gi i-Size' },
  { id: 'cybex-cloud-g', cat: 'carseat', brand: 'サイベックス', name: 'サイベックス クラウド G', must: [['クラウド g', 'クラウドg', 'cloud g']], not: [], amazonKw: 'サイベックス クラウド G' },
  { id: 'joie-i-arc360', cat: 'carseat', brand: 'ジョイー', name: 'ジョイー アイアーク360°', must: [['アイアーク', 'i-arc']], not: [], amazonKw: 'Joie アイアーク360' },
  { id: 'aprica-kururira-x-plus', cat: 'carseat', brand: 'アップリカ', name: 'アップリカ クルリラ エックス プラス', must: [['クルリラ'], ['エックス', ' x'], ['プラス', 'plus']], not: [], amazonKw: 'アップリカ クルリラ エックス プラス' },
  // ---- ベビーベッド・寝具 ----
  { id: 'farska-compactbed-free', cat: 'bed', brand: 'ファルスカ', name: 'ファルスカ コンパクトベッド フリー', must: [['コンパクトベッド'], ['free', 'フリー']], not: [], amazonKw: 'ファルスカ コンパクトベッド フリー' },
  { id: 'farska-compactbed-fit', cat: 'bed', brand: 'ファルスカ', name: 'ファルスカ コンパクトベッド フィット', must: [['コンパクトベッド'], ['フィット', 'fit']], not: ['フィットl', 'フィット l', 'fit l', 'fitl'], amazonKw: 'ファルスカ コンパクトベッド フィット' },
  { id: 'farska-compactbed-fit-l', cat: 'bed', brand: 'ファルスカ', name: 'ファルスカ コンパクトベッド フィットL', must: [['フィットl', 'フィット l', 'fit l', 'fitl']], not: [], amazonKw: 'ファルスカ コンパクトベッド フィットL' },
  { id: 'farska-compactbed-light', cat: 'bed', brand: 'ファルスカ', name: 'ファルスカ コンパクトベッド ライト', must: [['コンパクトベッド'], ['ライト', 'light']], not: [], amazonKw: 'ファルスカ コンパクトベッド ライト' },
  { id: 'farska-bedinbed-aid', cat: 'bed', brand: 'ファルスカ', name: 'ファルスカ ベッドインベッド エイド', must: [['ベッドインベッド'], ['エイド']], not: [], amazonKw: 'ファルスカ ベッドインベッド エイド' },
  { id: 'farska-bedinbed-flex', cat: 'bed', brand: 'ファルスカ', name: 'ファルスカ ベッドインベッド フレックス', must: [['ベッドインベッド'], ['フレックス']], not: [], amazonKw: 'ファルスカ ベッドインベッド フレックス' },
  // ---- バウンサー ----
  { id: 'bjorn-bliss-air', cat: 'bouncer', brand: 'ベビービョルン', name: 'ベビービョルン バウンサー Bliss Air', must: [['バウンサー'], ['bliss', 'ブリス'], ['air', 'エアー']], not: [], amazonKw: 'ベビービョルン バウンサー Bliss Air' },
  { id: 'bjorn-balance-soft-air', cat: 'bouncer', brand: 'ベビービョルン', name: 'ベビービョルン バウンサー バランスソフト Air', must: [['バウンサー'], ['バランスソフト', 'balance soft'], ['air', 'エアー']], not: [], amazonKw: 'ベビービョルン バウンサー バランスソフト Air' },
  // ---- ベビーモニター ----
  { id: 'cuboai-3', cat: 'monitor', brand: 'キューボアイ', name: 'CuboAi スマートベビーモニター 第3世代', must: [['cuboai', 'キューボ'], ['第3世代', '3rd']], not: ['スタンド', 'ブラケット', 'ケーブル'], amazonKw: 'CuboAi 第3世代 ベビーモニター' },
  { id: 'senseu-pro', cat: 'monitor', brand: 'センスユー', name: 'Sense-U Pro ベビーモニター', must: [['sense-u', 'センスユー'], ['pro']], not: ['長距離'], amazonKw: 'Sense-U Pro ベビーモニター' },
  { id: 'senseu-3', cat: 'monitor', brand: 'センスユー', name: 'Sense-U ベビーモニター3', must: [['sense-u', 'センスユー'], ['モニター3', 'monitor 3', 'モニター 3']], not: ['pro'], amazonKw: 'Sense-U ベビーモニター3' },
  { id: 'tapo-c200', cat: 'monitor', brand: 'TP-Link', name: 'TP-Link Tapo C200', must: [['tapo'], ['c200']], not: [], amazonKw: 'TP-Link Tapo C200' },
  { id: 'tapo-c210', cat: 'monitor', brand: 'TP-Link', name: 'TP-Link Tapo C210', must: [['tapo'], ['c210']], not: [], amazonKw: 'TP-Link Tapo C210' },
  // ---- 哺乳瓶（ピジョン 母乳実感。素材と容量で別モデル） ----
  { id: 'pigeon-bonyu-pp-160', cat: 'bottle', brand: 'ピジョン', name: 'ピジョン 母乳実感 哺乳びん プラスチック 160ml', must: [['母乳実感'], ['哺乳びん', '哺乳瓶'], ['プラスチック'], ['160']], not: ['乳首', 'ブラシ', 'my母乳', 'sheer', 'ガラス', '240'], amazonKw: 'ピジョン 母乳実感 哺乳びん プラスチック 160ml' },
  { id: 'pigeon-bonyu-pp-240', cat: 'bottle', brand: 'ピジョン', name: 'ピジョン 母乳実感 哺乳びん プラスチック 240ml', must: [['母乳実感'], ['哺乳びん', '哺乳瓶'], ['プラスチック'], ['240']], not: ['乳首', 'ブラシ', 'my母乳', 'sheer', 'ガラス', '160'], amazonKw: 'ピジョン 母乳実感 哺乳びん プラスチック 240ml' },
  { id: 'pigeon-bonyu-glass', cat: 'bottle', brand: 'ピジョン', name: 'ピジョン 母乳実感 哺乳びん ガラス', must: [['母乳実感'], ['哺乳びん', '哺乳瓶'], ['ガラス']], not: ['乳首', 'ブラシ', 'プラスチック'], amazonKw: 'ピジョン 母乳実感 哺乳びん ガラス' },
];

const norm = (s) => String(s || '').normalize('NFKC').toLowerCase();

// 商品（name, brand）がモデルに当たるか
export function matchesModel(model, product) {
  if (product.brand !== model.brand) return false;
  const n = norm(product.name);
  if ([...COMMON_NOT, ...model.not].some((w) => n.includes(norm(w)))) return false;
  return model.must.every((alts) => alts.some((w) => n.includes(norm(w))));
}

// 同じモデルにまとめた商品の価格から、外れ値（付属品・セット品の取り違え）を除いて最安を出す。
// 付属品が何件も混ざると中央値まで下がってしまうので、上位側（75パーセンタイル）を基準にし、
// その60%未満は付属品の可能性が高いとして捨てる。
export function robustMin(prices) {
  const xs = prices.filter((v) => v > 0).sort((a, b) => a - b);
  if (xs.length === 0) return null;
  const ref = xs[Math.floor(xs.length * 0.75)];
  const ok = xs.filter((v) => v >= ref * 0.6);
  return ok[0] ?? null;
}
