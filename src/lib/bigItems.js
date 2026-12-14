// 買いライン早見表の「ベビーカー・大物・定番グッズ」用のモデル辞書。手順は docs/staples.md。
//
// 価格は2通りで取る：
// 1) 主：モデルごとに楽天・Yahoo!を直接検索し（sync-staples、staple_id = `model-<id>`）、
//    商品名をこの辞書で照合して staple_offers / staple_history に保存する。サイトの商品DBに
//    無いモデル（ストッケ・大和屋など）もこれで載せられる。
// 2) 予備：同期データがまだ無いモデルは、サイトの商品DB（products）から照合する。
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
  { key: 'highchair', label: 'ハイチェア・テーブルチェア', dbCategory: '離乳食・食器' },
  { key: 'hilow', label: 'ハイローチェア', dbCategory: '寝具・ベッド' },
  { key: 'bath', label: 'ベビーバス', dbCategory: 'お風呂用品' },
  { key: 'aspirator', label: '鼻水吸引器', dbCategory: '安全グッズ' },
  { key: 'pump', label: '搾乳器', dbCategory: 'ミルク・授乳' },
  { key: 'formula', label: '調乳ポット・哺乳びん除菌', dbCategory: 'ミルク・授乳' },
];

// 楽天・Yahoo!の出品名には products.brand が無いので、ブランドは名前に含まれる語で確かめる
const BRAND_KW = {
  サイベックス: ['サイベックス', 'cybex'], アップリカ: ['アップリカ', 'aprica'], バガブー: ['バガブー', 'bugaboo'],
  コンビ: ['コンビ', 'combi'], エルゴベビー: ['エルゴ', 'ergo'], ベビービョルン: ['ベビービョルン', 'ビョルン', 'babybjorn', 'babybjörn', 'baby bjorn'],
  ヌナ: ['ヌナ', 'nuna'], ドクターベッタ: ['ベッタ', 'betta'], ジョイー: ['ジョイー', 'joie'], ファルスカ: ['ファルスカ', 'farska'],
  キューボアイ: ['キューボ', 'cuboai'], センスユー: ['センスユー', 'sense-u'], 'TP-Link': ['tp-link', 'tapo'], ピジョン: ['ピジョン', 'pigeon'],
  ストッケ: ['ストッケ', 'stokke'], 大和屋: ['大和屋', 'yamatoya'], リッチェル: ['リッチェル', 'richell'],
  イングリッシーナ: ['イングリッシーナ', 'inglesina'], メデラ: ['メデラ', 'medela'], ベビースマイル: ['メルシーポット', 'ベビースマイル', 'babysmile', 'シースター'],
};

// 付属品・別売品・中古などを含む商品は、本体の買いラインを狂わせるので除外する
const COMMON_NOT = ['レンタル', '中古', '並行輸入', 'アウトレット', '訳あり', 'ふるさと納税', 'カバー', 'ケープ', 'フットマフ', 'ライナー', 'パーツ', '交換用', '収納袋', 'よだれ', 'インナー', 'ストラップ', 'ポーチ', 'オプション', 'アダプター', '互換', 'パッケージ不良', '箱不良', '箱潰れ', '展示品', '傷あり'];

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
  { id: 'combi-acbee-plus', cat: 'stroller', brand: 'コンビ', name: 'コンビ アクビィプラス', must: [['アクビィ', 'acbee']], not: [], amazonKw: 'コンビ アクビィプラス', kw: 'コンビ Acbee plus' },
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
  { id: 'cybex-sirona-gi', cat: 'carseat', brand: 'サイベックス', name: 'サイベックス シローナ Gi i-Size', must: [['シローナ', 'sirona'], ['gi']], not: ['ベースt', 'シローナ t', 'sirona t', 'セパレート', 'ベース別売'], amazonKw: 'サイベックス シローナ Gi i-Size' },
  // 2026-12-14 週次点検で追加（車用品の人気上位で辞書に無かった2モデル）
  { id: 'cybex-pallas-g3', cat: 'carseat', brand: 'サイベックス', name: 'サイベックス パラス G3', must: [['パラス', 'pallas'], ['g3']], not: ['g2', 'インパクトシールド'], amazonKw: 'サイベックス パラス G3' },
  { id: 'cybex-solution-g2', cat: 'carseat', brand: 'サイベックス', name: 'サイベックス ソリューション G2', must: [['ソリューション', 'solution'], ['g2']], not: ['トラベルバッグ', 'パラス'], amazonKw: 'サイベックス ソリューション G2' },
  { id: 'cybex-cloud-g', cat: 'carseat', brand: 'サイベックス', name: 'サイベックス クラウド G', must: [['クラウド g', 'クラウドg', 'cloud g']], not: [], amazonKw: 'サイベックス クラウドG' },
  { id: 'joie-i-arc360', cat: 'carseat', brand: 'ジョイー', name: 'ジョイー アイアーク360°', must: [['アイアーク', 'i-arc']], not: [], amazonKw: 'Joie アイアーク360' },
  { id: 'aprica-kururira-x-plus', cat: 'carseat', brand: 'アップリカ', name: 'アップリカ クルリラ エックス プラス', must: [['クルリラ'], ['エックス', ' x'], ['プラス', 'plus']], not: ['シェル AC', 'シェルAC', 'シェル AB', 'シェルAB', 'ベースなし', 'shellac', 'shell ac'], amazonKw: 'アップリカ クルリラ エックス プラス' },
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
  { id: 'tapo-c200', cat: 'monitor', brand: 'TP-Link', name: 'TP-Link Tapo C200', must: [['tapo'], ['c200']], not: ['マウント', 'ブラケット', '台座', 'クランプ', 'カメラ用', 'ホルダー'], amazonKw: 'TP-Link Tapo C200' },
  { id: 'tapo-c210', cat: 'monitor', brand: 'TP-Link', name: 'TP-Link Tapo C210', must: [['tapo'], ['c210']], not: ['マウント', 'ブラケット', '台座', 'クランプ', 'カメラ用', 'ホルダー'], amazonKw: 'TP-Link Tapo C210' },
  // ---- 哺乳瓶（ピジョン 母乳実感。素材と容量で別モデル） ----
  { id: 'pigeon-bonyu-pp-160', cat: 'bottle', brand: 'ピジョン', name: 'ピジョン 母乳実感 哺乳びん プラスチック 160ml', must: [['母乳実感'], ['哺乳びん', '哺乳瓶'], ['プラスチック'], ['160']], not: ['乳首', 'ブラシ', 'my母乳', 'sheer', 'ガラス', '240'], amazonKw: 'ピジョン 母乳実感 哺乳びん プラスチック 160ml' },
  { id: 'pigeon-bonyu-pp-240', cat: 'bottle', brand: 'ピジョン', name: 'ピジョン 母乳実感 哺乳びん プラスチック 240ml', must: [['母乳実感'], ['哺乳びん', '哺乳瓶'], ['プラスチック'], ['240']], not: ['乳首', 'ブラシ', 'my母乳', 'sheer', 'ガラス', '160'], amazonKw: 'ピジョン 母乳実感 哺乳びん プラスチック 240ml' },
  { id: 'pigeon-bonyu-glass', cat: 'bottle', brand: 'ピジョン', name: 'ピジョン 母乳実感 哺乳びん ガラス 160ml', must: [['母乳実感'], ['哺乳びん', '哺乳瓶'], ['ガラス'], ['160']], not: ['乳首', 'ブラシ', 'プラスチック'], amazonKw: 'ピジョン 母乳実感 哺乳びん ガラス 160ml' },
  // ---- ハイチェア（本体のみ。ベビーセット・クッション等のセット品と付属品は除く） ----
  { id: 'stokke-tripp-trapp', cat: 'highchair', brand: 'ストッケ', name: 'ストッケ トリップトラップ（チェア本体）', must: [['トリップトラップ', 'tripp trapp', 'tripptrapp']], not: ['セット', 'ベビーセット', 'クッション', 'ハーネス', 'トレイ', 'トレー', 'ニューボーン', '4in1', '5in', 'テーブル'], amazonKw: 'ストッケ トリップトラップ' },
  { id: 'yamatoya-sukusuku-slim-j', cat: 'highchair', brand: '大和屋', name: '大和屋 すくすくチェア スリムJ', must: [['すくすく'], ['スリムj', 'スリム-j', 'スリム j']], not: ['セーフティ', 'yc-05', 'ベルト付', 'クッション', 'カバー付', 'マット'], amazonKw: '大和屋 すくすくチェア スリムJ' },
  { id: 'yamatoya-affel-sorbet', cat: 'highchair', brand: '大和屋', name: '大和屋 アッフル ソルベ チェア', must: [['アッフル', 'affel'], ['ソルベ', 'sorbet']], not: ['クッション', 'カバー', 'セット', 'マット'], amazonKw: '大和屋 アッフル ソルベ チェア' },
  { id: 'inglesina-fast', cat: 'highchair', brand: 'イングリッシーナ', name: 'イングリッシーナ ファスト（テーブルチェア）', must: [['ファスト', 'fast']], not: ['ビブ', 'カバー', 'クッション'], amazonKw: 'イングリッシーナ ファスト' },
  // ---- ハイローチェア ----
  { id: 'combi-nemulila-fit-aq', cat: 'hilow', brand: 'コンビ', name: 'コンビ ネムリラ Fit AQ（手動）', must: [['ネムリラ', 'nemulila'], ['fit aq', 'fitaq']], not: [], amazonKw: 'コンビ ネムリラ Fit AQ' },
  { id: 'combi-nemulila-autoswing-bedi', cat: 'hilow', brand: 'コンビ', name: 'コンビ ネムリラ AUTO SWING BEDi Long（電動）', must: [['ネムリラ', 'nemulila'], ['auto swing', 'autoswing', 'オートスウィング'], ['bedi']], not: ['eg+', 'premium', 'プレミアム', 'コードレス'], amazonKw: 'コンビ ネムリラ AUTO SWING BEDi Long' },
  { id: 'aprica-yurarism-auto-light', cat: 'hilow', brand: 'アップリカ', name: 'アップリカ ユラリズム オート ライト（電動）', must: [['ユラリズム'], ['オート', 'auto'], ['ライト', 'light']], not: ['プレミアム'], amazonKw: 'アップリカ ユラリズム オート ライト' },
  { id: 'aprica-yurarism-auto-premium', cat: 'hilow', brand: 'アップリカ', name: 'アップリカ ユラリズム オート プレミアム AC（電動）', must: [['ユラリズム'], ['オート', 'auto'], ['プレミアム', 'premium'], ['ac']], not: [], amazonKw: 'アップリカ ユラリズム オート プレミアム AC' },
  // ---- ベビーバス ----
  { id: 'richell-fukafuka-k', cat: 'bath', brand: 'リッチェル', name: 'リッチェル ふかふかベビーバスK', must: [['ふかふか'], ['ベビーバスk', 'ベビーバス k']], not: ['プラス', 'ステップアップ'], amazonKw: 'リッチェル ふかふかベビーバスK' },
  { id: 'richell-fukafuka-plus-k', cat: 'bath', brand: 'リッチェル', name: 'リッチェル ふかふかベビーバスプラスK', must: [['ふかふか'], ['ベビーバスプラス', 'ベビーバス プラス']], not: ['ステップアップ'], amazonKw: 'リッチェル ふかふかベビーバスプラスK' },
  { id: 'richell-fukafuka-stepup', cat: 'bath', brand: 'リッチェル', name: 'リッチェル ふかふかベビーバス ステップアップ', must: [['ふかふか'], ['ステップアップ']], not: [], amazonKw: 'リッチェル ふかふかベビーバス ステップアップ' },
  { id: 'stokke-flexi-bath', cat: 'bath', brand: 'ストッケ', name: 'ストッケ フレキシバス（通常サイズ）', must: [['フレキシバス', 'flexi bath', 'flexibath']], not: ['xl', 'バンドル', 'セット', 'スタンド'], amazonKw: 'ストッケ フレキシバス' },
  // ---- 鼻水吸引器 ----
  { id: 'mercipot-s504', cat: 'aspirator', brand: 'ベビースマイル', name: 'メルシーポット S-504', must: [['メルシーポット'], ['s-504', 's504']], not: ['セット', '部品', 'チューブ', 'ノズル', 'コネクター', '交換'], amazonKw: 'メルシーポット S-504' },
  { id: 'babysmile-s303', cat: 'aspirator', brand: 'ベビースマイル', name: 'ベビースマイル S-303（ハンディ）', must: [['s-303', 's303']], not: ['セット', '部品', 'パッキン', 'カップ', 'ケース', 'ノズル', '交換'], amazonKw: 'ベビースマイル S-303 電動鼻水吸引器' },
  { id: 'mercipot-s505', cat: 'aspirator', brand: 'ベビースマイル', name: 'メルシーポット S-505', must: [['メルシーポット'], ['s-505', 's505']], not: ['セット', '部品', 'チューブ', 'ノズル', 'コネクター', '交換'], amazonKw: 'メルシーポット S-505' },
  // ---- 搾乳器 ----
  { id: 'medela-easy-electric', cat: 'pump', brand: 'メデラ', name: 'メデラ イージー電動さく乳器', must: [['イージー', 'easy'], ['電動']], not: [], amazonKw: 'メデラ イージー電動さく乳器' },
  { id: 'pigeon-handyfit-plus', cat: 'pump', brand: 'ピジョン', name: 'ピジョン 電動さく乳器 handy fit+', must: [['handy fit', 'handyfit', 'ハンディフィット']], not: ['部品', 'フラップ', 'パーツ', 'セット', '交換'], amazonKw: 'ピジョン さく乳器 電動 handy fit' },
  { id: 'pigeon-pro-personal-r', cat: 'pump', brand: 'ピジョン', name: 'ピジョン 電動さく乳器 pro personal R', must: [['pro personal', 'プロパーソナル']], not: ['延長', '部品', 'セット'], amazonKw: 'ピジョン さく乳器 pro personal' },
  // ---- 調乳ポット・哺乳びん除菌 ----
  { id: 'combi-chounyu-q', cat: 'formula', brand: 'コンビ', name: 'コンビ 調乳じょ〜ず Q', must: [['調乳じょ'], ['q']], not: ['ガラスポット', '70hw'], amazonKw: 'コンビ 調乳じょーず Q' },
  { id: 'combi-chounyu-70hw', cat: 'formula', brand: 'コンビ', name: 'コンビ 調乳じょ〜ず 70HW', must: [['調乳じょ'], ['70hw']], not: [], amazonKw: 'コンビ 調乳じょーず 70HW' },
  { id: 'combi-jokin-alpha', cat: 'formula', brand: 'コンビ', name: 'コンビ 除菌じょ〜ずα（電子レンジ除菌）', must: [['除菌じょ'], ['α', 'アルファ']], not: ['乾燥'], amazonKw: 'コンビ 除菌じょーずα' },
  { id: 'combi-jokin-steam-dryer', cat: 'formula', brand: 'コンビ', name: 'コンビ 除菌じょ〜ず スチーム除菌・乾燥器', must: [['除菌じょ'], ['乾燥']], not: [], amazonKw: 'コンビ スチーム除菌 乾燥器 除菌じょーず' },
];

// 本体価格のおよその下限・上限（円）。付属品・セット品・別モデルの混入を価格でも弾く。
// 実売の5〜6割を下限、1.6倍前後を上限の目安にする。新モデルを足したら必ず決める。
const PRICE_RANGE = {
  'cybex-libelle': [15000, 50000], 'cybex-melio-carbon': [40000, 120000], 'cybex-orfeo': [25000, 80000],
  'aprica-karoon-air-ad': [15000, 50000], 'aprica-karoon-air-mesh': [15000, 50000], 'aprica-luce-free-ad': [40000, 120000],
  'aprica-viit': [16000, 55000], 'bugaboo-butterfly2': [45000, 140000], 'combi-acbee-plus': [11000, 55000],
  'ergo-adapt-softflex': [9000, 32000], 'ergo-omni-classic': [9000, 32000], 'ergo-omni-classic-mesh': [9000, 32000],
  'ergo-omni-deluxe': [18000, 55000], 'ergo-omni-breeze': [11000, 45000], 'bjorn-harmony': [13000, 45000],
  'bjorn-one-kai-air': [9000, 32000], 'bjorn-mini': [6000, 20000], 'nuna-cudl-clik': [17000, 60000], 'betta-carry-me': [4000, 15000],
  'cybex-sirona-gi': [35000, 110000], 'cybex-pallas-g3': [30000, 70000], 'cybex-solution-g2': [20000, 45000], 'cybex-cloud-g': [19000, 65000], 'joie-i-arc360': [19000, 70000], 'aprica-kururira-x-plus': [35000, 120000],
  'farska-compactbed-free': [15000, 50000], 'farska-compactbed-fit': [9000, 32000], 'farska-compactbed-fit-l': [15000, 50000],
  'farska-compactbed-light': [8000, 27000], 'farska-bedinbed-aid': [3000, 11000], 'farska-bedinbed-flex': [7000, 25000],
  'bjorn-bliss-air': [16000, 55000], 'bjorn-balance-soft-air': [13000, 45000],
  'cuboai-3': [22000, 75000], 'senseu-pro': [8000, 40000], 'senseu-3': [15000, 50000], 'tapo-c200': [2000, 8000], 'tapo-c210': [2000, 8000],
  'pigeon-bonyu-pp-160': [1500, 5000], 'pigeon-bonyu-pp-240': [1500, 5000], 'pigeon-bonyu-glass': [1500, 5000],
  'stokke-tripp-trapp': [31000, 45000], 'yamatoya-sukusuku-slim-j': [12000, 26000], 'yamatoya-affel-sorbet': [15000, 32000],
  'mercipot-s504': [6000, 14000], 'mercipot-s505': [5000, 13000], 'babysmile-s303': [2500, 6500],
  'inglesina-fast': [7000, 18000],
  'combi-nemulila-fit-aq': [15000, 45000], 'combi-nemulila-autoswing-bedi': [40000, 90000],
  'aprica-yurarism-auto-light': [28000, 65000], 'aprica-yurarism-auto-premium': [38000, 85000],
  'richell-fukafuka-k': [1800, 6500], 'richell-fukafuka-plus-k': [2500, 7500], 'richell-fukafuka-stepup': [2800, 8500], 'stokke-flexi-bath': [4500, 9500],
  'medela-easy-electric': [7000, 20000], 'pigeon-handyfit-plus': [8000, 20000], 'pigeon-pro-personal-r': [10000, 30000],
  'combi-chounyu-q': [4500, 11000], 'combi-chounyu-70hw': [2800, 7500], 'combi-jokin-alpha': [1800, 6000], 'combi-jokin-steam-dryer': [9000, 25000],
};

const norm = (s) => String(s || '').normalize('NFKC').toLowerCase();

const inRange = (model, price) => {
  const r = PRICE_RANGE[model.id];
  return !r || (price >= r[0] && price <= r[1]);
};
const nameMatches = (model, name) => {
  const n = norm(name);
  if ([...COMMON_NOT, ...model.not].some((w) => n.includes(norm(w)))) return false;
  return model.must.every((alts) => alts.some((w) => n.includes(norm(w))));
};

// サイトの商品DB（name, brand, 価格）がモデルに当たるか（予備の経路）
export function matchesModel(model, product, price) {
  if (product.brand !== model.brand) return false;
  if (price != null && !inRange(model, price)) return false;
  return nameMatches(model, product.name);
}

// 商品名が大物モデル辞書のどのモデルか（当たらなければ null）。価格は見ない。
// ランキングで「同じモデルの色違い・別ショップの出品」が何度も並ぶのを1つにまとめるのに使う。
export function modelIdOfName(name) {
  const n = norm(name);
  for (const m of BIG_MODELS) {
    const kws = BRAND_KW[m.brand] || [m.brand];
    if (kws.some((w) => n.includes(norm(w))) && nameMatches(m, name)) return m.id;
  }
  return null;
}

// 一覧から同じモデル（辞書で同じモデルに当たるもの、または商品名が同じもの）の2件目以降を外す
export function dedupeSameModel(list, nameOf = (p) => p.name) {
  const seen = new Set();
  return list.filter((p) => {
    const name = String(nameOf(p) || '');
    const key = modelIdOfName(name) || `name:${norm(name).replace(/\s+/g, '')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// 楽天・Yahoo!の出品名がモデルに当たれば { qty: 1, unitPrice: 価格 } を返す（sync-staples 用）
export function matchModelListing(model, name, price) {
  const p = Number(price);
  if (!(p > 0) || !inRange(model, p)) return null;
  const n = norm(name);
  const kws = BRAND_KW[model.brand] || [model.brand];
  if (!kws.some((w) => n.includes(norm(w)))) return null;
  if (!nameMatches(model, name)) return null;
  return { qty: 1, unitPrice: p };
}

// sync-staples の同期対象。検索語は楽天APIが拒否する1文字の語を含めない。
export const modelStapleId = (m) => `model-${m.id}`;
// kw があれば楽天・Yahoo!の検索はそれを使う（出品名が英字表記のモデルなど。アクビィ プラスは「Acbee plus」表記がほとんどで、
// カタカナの「アクビィプラス」では1件しか拾えていなかった。2026-12-14 週次点検）
const searchKw = (m) => (m.kw || m.amazonKw).split(/\s+/).filter((w) => w.length >= 2).join(' ');
export const MODEL_STAPLES = BIG_MODELS.map((m) => ({
  id: modelStapleId(m), group: 'model', model: m,
  keyword: searchKw(m), rakutenKeyword: searchKw(m),
}));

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
