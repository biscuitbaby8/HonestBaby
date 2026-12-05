// クリスマス・誕生日プレゼント特設ページ（/christmas）のギフト辞書。手順は docs/christmas.md。
//
// 大物モデル（bigItems.js）と同じ考え方：定番・人気の商品だけを辞書に持ち、
// 毎日の同期（sync-staples、staple_id = `gift-<id>`）で楽天・Yahoo!を直接検索して、
// 商品名をこの辞書で照合した出品の最安と価格の記録を残す。
// 似た名前の別商品・付属品・中古が混ざらないよう、必ず含む語（AND of ORs）・含んだら別物の語・
// 本体価格の範囲で照合する。辞書に無い商品は載せない（間違った最安を出すより出さない）。

// 年齢の区分（URL は /christmas/<slug>）
export const GIFT_AGES = [
  { key: '0', slug: '0-6m', label: '0〜6ヶ月', short: '0〜6ヶ月', hint: '見る・握る', title: '0歳（0〜6ヶ月）' },
  { key: '6m', slug: '6-12m', label: '6〜12ヶ月', short: '6〜12ヶ月', hint: 'つかむ・鳴らす', title: '0歳（6〜12ヶ月）' },
  { key: '1', slug: '1sai', label: '1歳', short: '1歳', hint: '押す・積む', title: '1歳' },
  { key: '2', slug: '2sai', label: '2歳', short: '2歳', hint: 'まねっこ', title: '2歳' },
  { key: '3', slug: '3sai', label: '3歳', short: '3歳', hint: 'ごっこ・組み立て', title: '3歳' },
  { key: '4', slug: '4-5sai', label: '4〜5歳', short: '4〜5歳', hint: 'ルール遊び', title: '4〜5歳' },
  { key: '6', slug: '6-8sai', label: '6〜8歳', short: '6〜8歳', hint: '作る・競う', title: '6〜8歳（小学校低学年）' },
];

export const GIFT_THEMES = [
  { key: 'chiiku', label: '知育', color: '#2F7A6B' },
  { key: 'block', label: 'ブロック・積み木', color: '#B87420' },
  { key: 'vehicle', label: '乗り物', color: '#3F6FA8' },
  { key: 'gokko', label: 'ごっこ・おままごと', color: '#A85A93' },
  { key: 'doll', label: '人形・お世話', color: '#B9506F' },
  { key: 'plush', label: 'ぬいぐるみ', color: '#C0656A' },
  { key: 'dino', label: '恐竜・生き物', color: '#667A2C' },
  { key: 'music', label: '音・楽器', color: '#6B5BA8' },
  { key: 'book', label: '絵本・図鑑', color: '#5E7259' },
  { key: 'wood', label: '木のおもちゃ', color: '#8A6545' },
  { key: 'ride', label: '乗用・外遊び', color: '#2F7095' },
  { key: 'craft', label: '工作・お絵かき', color: '#B0602A' },
  { key: 'game', label: 'パズル・ゲーム', color: '#55606E' },
  { key: 'baby', label: 'ベビートイ', color: '#8A7444' },
];

export const GIFT_BUDGETS = [
  { key: 'b3', label: '〜3千円', max: 3000 },
  { key: 'b5', label: '〜5千円', max: 5000 },
  { key: 'b10', label: '〜1万円', max: 10000 },
  { key: 'b10p', label: '1万円〜', min: 10000 },
];

// gender: 'all' | 'boy' | 'girl'（販売の傾向。ページでは「男の子に人気」「女の子に人気」と書き、決めつけない）
// themes: 1つ目が主テーマ。ages: GIFT_AGES の key。
export const GIFT_ITEMS = [
  // ---- 0歳 ----
  { id: 'fp-piano-gym', name: 'フィッシャープライス 4WAYバイリンガル・ピアノジム', brand: 'フィッシャープライス', themes: ['baby', 'music'], ages: ['0', '6m'], gender: 'all',
    why: 'ねんねの頃は足で蹴って音が鳴り、おすわりの頃はピアノ遊びに。長く使えるベビージムの定番。', safety: '対象0ヶ月〜。電池式。',
    must: [['ピアノジム'], ['フィッシャープライス', 'fisher']], not: [], range: [4500, 13000], kw: 'フィッシャープライス ピアノジム' },
  { id: 'pooh-6way-merry', name: 'えらべる回転 6WAYジムにへんしんメリー プラス くまのプーさん', brand: 'タカラトミー', themes: ['baby'], ages: ['0', '6m'], gender: 'all',
    why: '寝ている時期はメリー、その後はジムやオルゴールに。出産祝いでも人気の定番。', safety: '対象0ヶ月〜。メリーは手が届かない高さで使う。',
    must: [['6way'], ['メリー'], ['プーさん']], not: [], range: [8000, 18000], kw: '6WAYジムにへんしんメリー プラス' },
  { id: 'oball', name: 'オーボール', brand: 'Kids II', themes: ['baby'], ages: ['0', '6m'], gender: 'all',
    why: '小さな手でもつかみやすい網目のボール。にぎる・転がす・追いかけるが1つで。', safety: '対象0ヶ月〜。正規品は子どもPSC取得。',
    must: [['オーボール', 'oball', 'o-ball', 'o・ball']], not: ['ストラップ', 'ホルダーのみ', 'cyummut', 'ダディッコ', ' / '], range: [500, 2500], kw: 'オーボール ラトル' },
  { id: 'jellycat-bashful-bunny', name: 'ジェリーキャット バシュフル バニー', brand: 'Jellycat', themes: ['plush'], ages: ['0', '6m', '1', '2', '3', '4', '6'], gender: 'all',
    why: 'ふわふわの手ざわりで、ファーストトイから長く一緒にいられるぬいぐるみ。出産祝いでも人気。', safety: '対象0ヶ月〜。並行輸入品は日本の安全基準の表示を確認。',
    must: [['jellycat', 'ジェリーキャット'], ['バシュフル', 'bashful'], ['バニー', 'bunny']], not: ['キーホルダー', 'バッグ', 'チャーム', 'ブランケット'], range: [5000, 16000], kw: 'ジェリーキャット バシュフル バニー' },
  { id: 'book-inaiinaibaa', name: 'いないいないばあ（松谷みよ子・瀬川康男）', brand: '童心社', themes: ['book'], ages: ['0', '6m'], gender: 'all',
    why: '50年以上読み継がれる赤ちゃん絵本の定番。読み聞かせデビューに。', safety: '紙の絵本。角を口に入れる時期は見守りを。',
    must: [['いないいないばあ'], ['松谷']], not: ['大型', 'ビッグ', 'セット', 'ぬいぐるみ', '英語'], range: [700, 1500], kw: 'いないいないばあ 絵本 松谷みよ子' },
  { id: 'people-itazura', name: 'ピープル いたずら1歳やりたい放題', brand: 'ピープル', themes: ['chiiku', 'baby'], ages: ['6m', '1'], gender: 'all',
    why: '引っぱる・押す・回すなど、赤ちゃんの「いたずら」を思いきりできる知育玩具。', safety: '対象6ヶ月〜。電池式。',
    must: [['いたずら1歳']], not: ['カスタム'], range: [3000, 8000], kw: 'いたずら1歳やりたい放題' },
  { id: 'kumon-kurukuru-chime', name: 'くもん くるくるチャイム', brand: 'くもん出版', themes: ['chiiku'], ages: ['6m', '1'], gender: 'all',
    why: 'ボールを入れると音を鳴らして転がり出てくる。「入れる・見る・追う」の繰り返しに夢中に。', safety: '対象10ヶ月〜。ボールは口に入らない大きさ。',
    must: [['くるくるチャイム']], not: [], range: [3200, 7000], kw: 'くもん くるくるチャイム' },
  { id: 'book-darumasan', name: 'だるまさんが（かがくいひろし）', brand: 'ブロンズ新社', themes: ['book'], ages: ['6m', '1'], gender: 'all',
    why: '「どてっ」「ぷしゅーっ」の動きで大笑い。0〜1歳の読み聞かせで人気の定番。', safety: '紙の絵本。',
    must: [['だるまさんが']], not: ['大型', 'ビッグ', 'セット', '3冊', 'ぬいぐるみ'], range: [700, 1500], kw: 'だるまさんが 絵本' },
  { id: 'edinter-mori-box', name: 'エドインター 森のあそび箱', brand: 'エド・インター', themes: ['wood', 'chiiku'], ages: ['6m', '1', '2'], gender: 'all',
    why: '型はめ・ひも通し・玉落としなどが1つの木箱に。長く遊べる木のおもちゃの定番。', safety: '対象1歳半〜の遊びも含む。小さな部品は見守りを。',
    must: [['森のあそび箱']], not: ['ウォーカー', 'すくすく'], range: [11000, 22000], kw: '森のあそび箱 エドインター' },
  { id: 'anpanman-busy-car', name: 'アンパンマン 3STEPよくばりビジーカー', brand: 'アガツマ', themes: ['ride', 'vehicle'], ages: ['6m', '1', '2'], gender: 'all',
    why: 'つかまり立ちの手押し車から、またがって乗る車へ。成長に合わせて長く使える。', safety: '対象10ヶ月〜。段差や階段の近くでは使わない。',
    must: [['ビジーカー'], ['アンパンマン']], not: [], range: [7000, 18000], kw: 'アンパンマン よくばりビジーカー' },

  // ---- 1〜2歳 ----
  { id: 'tomica-drive-pit', name: 'トミカ 1才から乗れる 変形ドライブピット', brand: 'アイデス', themes: ['vehicle', 'ride'], ages: ['1', '2'], gender: 'boy',
    why: '乗って遊べて、変形するとトミカの坂道コースに。はじめてのトミカにちょうどいい。', safety: '対象1歳〜。',
    must: [['ドライブピット'], ['トミカ']], not: [], range: [5500, 14000], kw: 'トミカ 変形ドライブピット' },
  { id: 'anpanman-tsumitsumi-bus', name: 'アンパンマン かぞえてつみつみバス', brand: 'バンダイ', themes: ['block', 'chiiku'], ages: ['1', '2'], gender: 'all',
    why: '積む・入れる・数えるが1台で。好きなキャラクターで集中しやすい。', safety: '対象1歳半〜。電池式。',
    must: [['つみつみバス']], not: [], range: [3500, 7500], kw: 'かぞえてつみつみバス' },
  { id: 'anpanman-kotoba-zukan', name: 'アンパンマン ことばずかん SuperDX', brand: 'セガフェイブ', themes: ['chiiku'], ages: ['1', '2', '3'], gender: 'all',
    why: 'ペンでタッチすると、ことばや英語をアンパンマンの声で。ことばが増える時期に。', safety: '対象1歳半〜。電池式。',
    must: [['ことばずかん'], ['アンパンマン'], ['SuperDX', 'スーパーDX', 'superdx']], not: ['Premium', 'プレミアム'], range: [9000, 20000], kw: 'アンパンマン ことばずかん SuperDX' },
  { id: 'duplo-idea-box', name: 'レゴ デュプロ いろいろアイデアボックス', brand: 'レゴ', themes: ['block'], ages: ['1', '2', '3'], gender: 'all',
    why: '大きなブロックで、1歳半から自由に組み立て。レゴ クラシックへ進む前の定番。', safety: '対象1歳半〜。',
    must: [['デュプロ'], ['いろいろアイデアボックス']], not: [], range: [5500, 12000], kw: 'デュプロ いろいろアイデアボックス' },
  { id: 'kawai-mini-piano-32', name: 'カワイ ミニピアノ 32鍵（グランドピアノ）', brand: '河合楽器', themes: ['music'], ages: ['1', '2', '3', '4'], gender: 'all',
    why: '本物に近い音で、遊びながら音感が育つ。小学生まで長く使える。', safety: '対象3歳〜（メーカー表示）。小さい子は大人と一緒に。',
    must: [['カワイ', 'kawai'], ['32鍵'], ['グランドピアノ']], not: ['アップライト'], range: [12000, 26000], kw: 'カワイ ミニピアノ 32鍵' },
  { id: 'woodypuddy-salad', name: 'ウッディプッディ はじめてのおままごと サラダセット', brand: 'ウッディプッディ', themes: ['gokko', 'wood'], ages: ['1', '2', '3'], gender: 'all',
    why: 'マジックテープで「トントン」切れる木のおままごと。はじめてのおままごとに。', safety: '対象1歳半〜。',
    must: [['はじめてのおままごと'], ['サラダ']], not: [], range: [4000, 9000], kw: 'ウッディプッディ はじめてのおままごと サラダセット' },
  { id: 'book-shirokuma-hotcake', name: 'しろくまちゃんのほっとけーき', brand: 'こぐま社', themes: ['book'], ages: ['1', '2'], gender: 'all',
    why: '「ぽたあん」「ぷつぷつ」の音で楽しむ、1〜2歳の読み聞かせの定番。', safety: '紙の絵本。',
    must: [['しろくまちゃんのほっとけーき']], not: ['てんじ', '点字', '大型', 'セット', 'ぬいぐるみ'], range: [700, 1500], kw: 'しろくまちゃんのほっとけーき' },
  { id: 'people-pythagoras-basic', name: 'ピープル ピタゴラスBASIC 知育いっぱい！きほんボックス', brand: 'ピープル', themes: ['chiiku', 'block'], ages: ['1', '2', '3'], gender: 'all',
    why: 'マグネットでくっつく図形のブロック。平面から立体へ、形の感覚が育つ。', safety: '対象1歳半〜。',
    must: [['ピタゴラス'], ['きほんボックス']], not: [], range: [6000, 14000], kw: 'ピタゴラスBASIC きほんボックス' },
  { id: 'oekaki-sensei', name: 'マジカルプレイタイム おえかきせんせい', brand: 'タカラトミー', themes: ['craft'], ages: ['1', '2', '3'], gender: 'all',
    why: '何度でも描いて消せる。汚れないので、はじめてのお絵かきに。', safety: '対象1歳半〜。',
    must: [['おえかきせんせい'], ['マジカルプレイタイム']], not: [], range: [2000, 6000], kw: 'マジカルプレイタイム おえかきせんせい' },
  { id: 'book-harapeko', name: 'はらぺこあおむし（エリック・カール）', brand: '偕成社', themes: ['book'], ages: ['1', '2', '3'], gender: 'all',
    why: '穴あきのしかけと色の美しさで、長く愛される世界的な定番絵本。', safety: '紙の絵本。',
    must: [['はらぺこあおむし']], not: ['ぬいぐるみ', 'ギフトセット', '大型', 'ビッグ', 'ミニ', '英語', 'ボードブック'], range: [800, 1800], kw: 'はらぺこあおむし 絵本' },
  { id: 'gakken-newblock-variety', name: 'Gakkenニューブロック たっぷりバラエティセット', brand: '学研', themes: ['block', 'chiiku'], ages: ['2', '3', '4'], gender: 'all',
    why: 'やわらかく大きめのブロックで、2歳から組める。保育園・幼稚園でもおなじみ。', safety: '対象2歳〜。',
    must: [['ニューブロック'], ['たっぷりバラエティ']], not: [], range: [5500, 12000], kw: 'Gakkenニューブロック たっぷりバラエティセット' },

  // ---- 2〜3歳 ----
  { id: 'plarail-basic', name: 'プラレール ベーシックセット', brand: 'タカラトミー', themes: ['vehicle'], ages: ['2', '3', '4'], gender: 'boy',
    why: '線路をつないで電車を走らせる。あとからレールや車両を足していけるのも魅力。', safety: '対象3歳〜（メーカー表示）。電池は別売。',
    must: [['プラレール'], ['ベーシックセット']], not: [], range: [2000, 5000], kw: 'プラレール ベーシックセット' },
  { id: 'strider-sport', name: 'ストライダー スポーツモデル 12インチ', brand: 'ストライダー', themes: ['ride'], ages: ['2', '3', '4'], gender: 'all',
    why: 'ペダルなしで地面をけって進むバイク。バランス感覚が育ち、自転車への近道に。', safety: '対象1歳半〜5歳。ヘルメットを一緒に。',
    must: [['ストライダー', 'strider'], ['スポーツ', 'sport']], not: ['ペダルキット', 'ペダル付', 'ロッキング', 'プロテクション', 'フィルム', '14x', '14インチ', 'カスタム', 'スタンド', 'プロテクター', 'ヘルメット', 'パーツ', 'グリップ', 'シート'], range: [12000, 24000], kw: 'ストライダー スポーツモデル' },
  { id: 'anpanman-register', name: 'アンパンマン おさつスイスイ！セルフでピピッ レジスター', brand: 'セガフェイブ', themes: ['gokko'], ages: ['2', '3', '4'], gender: 'all',
    why: 'バーコードを読んでお会計。お店やさんごっこで数やお金にふれられる。', safety: '対象3歳〜（メーカー表示）。電池式。',
    must: [['アンパンマン'], ['レジスター']], not: [], range: [4500, 11000], kw: 'アンパンマン レジスター おさつスイスイ' },
  { id: 'mellchan-set', name: 'おせわだいすき メルちゃん お人形セット', brand: 'パイロットインキ', themes: ['doll'], ages: ['2', '3', '4'], gender: 'girl',
    why: 'お世話あそびの入り口に。服やお世話グッズを足して長く遊べる。', safety: '小物は3歳未満は大人と一緒に。',
    must: [['メルちゃん'], ['お人形セット'], ['おせわだいすき']], not: ['あおくん', 'ネネちゃん', 'いもうと', 'おともだち', 'ゆかちゃん', 'ポケット', 'キティ', 'kitty'], range: [2500, 6000], kw: 'おせわだいすきメルちゃん お人形セット' },
  { id: 'kumon-jigsaw-step', name: 'くもんのジグソーパズル STEP', brand: 'くもん出版', themes: ['game', 'chiiku'], ages: ['2', '3', '4'], gender: 'all',
    why: 'ピース数が段階的に増えるので、年齢に合ったSTEPから始められる。', safety: 'STEPごとに対象年齢が違う。',
    must: [['くもん'], ['ジグソーパズル'], ['step', 'ステップ']], not: [], range: [1500, 4000], kw: 'くもんのジグソーパズル STEP' },
  { id: 'sylvanian-red-roof', name: 'シルバニアファミリー 赤い屋根の大きなお家', brand: 'エポック社', themes: ['doll', 'gokko'], ages: ['3', '4', '6'], gender: 'girl',
    why: '屋根裏まであるお家に、家具や家族を少しずつ足していける。長く遊べる定番。', safety: '対象3歳〜。小さな部品あり。',
    must: [['シルバニア'], ['赤い屋根の大きなお家']], not: ['家具セット', 'w家具'], range: [5000, 13000], kw: 'シルバニアファミリー 赤い屋根の大きなお家' },
  { id: 'ania-trex', name: 'アニア ティラノサウルス', brand: 'タカラトミー', themes: ['dino'], ages: ['3', '4', '6'], gender: 'boy',
    why: '口や手足が動くリアルな恐竜フィギュア。手ごろなので兄弟やおまけにも。', safety: '対象3歳〜。',
    must: [['アニア'], ['ティラノ'], ['al-01', 'al01']], not: [], range: [500, 1800], kw: 'アニア ティラノサウルス' },
  { id: 'magformers-basic-62', name: 'ボーネルンド マグ・フォーマー ベーシック 62ピース', brand: 'ボーネルンド', themes: ['chiiku', 'block'], ages: ['3', '4', '6'], gender: 'all',
    why: '磁石でくっつく図形で、平面から立体まで。考える力と空間の感覚が育つ。', safety: '対象3歳〜。',
    must: [['マグ・フォーマー', 'マグフォーマー'], ['ボーネルンド'], ['ベーシック'], ['62']], not: ['収納', 'ケース', 'プラス'], range: [11000, 22000], kw: 'ボーネルンド マグフォーマー ベーシック 62' },
  { id: 'move-dino', name: '講談社の動く図鑑MOVE 恐竜', brand: '講談社', themes: ['book', 'dino'], ages: ['3', '4', '6'], gender: 'all',
    why: 'DVD付きで動く恐竜が見られる図鑑。恐竜好きの最初の1冊に。', safety: '紙の図鑑。',
    must: [['move'], ['恐竜']], not: ['mini', 'ミニ', 'ぬいぐるみ', 'セット', '恐竜2', 'はじめて', 'きょうりゅう', 'かるた', 'カルタ', '最強', 'パズル', 'ポスター', 'シール'], range: [1800, 3500], kw: '講談社の動く図鑑MOVE 恐竜' },

  // ---- 4〜8歳 ----
  { id: 'lego-classic-yellow', name: 'レゴ クラシック 黄色のアイデアボックス', brand: 'レゴ', themes: ['block'], ages: ['4', '6'], gender: 'all',
    why: 'たくさんの色と形のブロックで自由に作れる。レゴの最初の1箱の定番。', safety: '対象4歳〜。小さな部品あり。',
    must: [['レゴ', 'lego'], ['クラシック', 'classic'], ['黄色のアイデアボックス']], not: [], range: [3000, 9000], kw: 'レゴ クラシック 黄色のアイデアボックス' },
  { id: 'laq-basic-511', name: 'ラキュー ベーシック 511', brand: 'ヨシリツ', themes: ['block', 'chiiku'], ages: ['4', '6'], gender: 'all',
    why: '小さなパーツをつないで平面も立体も。作品の幅が広く、小学生まで長く遊べる。', safety: '対象5歳〜。小さな部品あり。',
    must: [['ラキュー', 'laq'], ['ベーシック', 'basic'], ['511']], not: [], range: [5000, 10000], kw: 'ラキュー ベーシック 511' },
  { id: 'kumon-study-shogi', name: 'くもん NEWスタディ将棋', brand: 'くもん出版', themes: ['game', 'chiiku'], ages: ['4', '6'], gender: 'all',
    why: '駒に動ける方向が書いてあるので、ルールを知らなくても始められる。', safety: '対象5歳〜。',
    must: [['スタディ将棋']], not: [], range: [5500, 11000], kw: 'くもん NEWスタディ将棋' },
  { id: 'zukan-live-dino', name: '学研の図鑑LIVE 恐竜', brand: '学研', themes: ['book', 'dino'], ages: ['4', '6'], gender: 'all',
    why: 'DVD・アプリ付きで最新研究まで。小学生の恐竜好きにも読みごたえ十分。', safety: '紙の図鑑。',
    must: [['図鑑live', '図鑑ライブ', 'live（ライブ）', 'live(ライブ)'], ['恐竜']], not: ['弁当', 'ランチ', '水着', 'パンツ', 'タオル', 'ポケット', 'ミニ', 'バッグ', 'トート', 'かばん', '傘', 'ボトル', 'カップ', 'グッズ', 'ポスター', '水筒', 'パズル', 'ジグソー', 'キューブ'], range: [1800, 3500], kw: '学研の図鑑LIVE 恐竜' },
  { id: 'robot-mouse', name: 'ラーニングリソーシズ プログラミングロボット ロボットマウス', brand: 'ラーニングリソーシズ', themes: ['chiiku'], ages: ['4', '6'], gender: 'all',
    why: 'カードで順番を決めてマウスを動かす。画面なしで、プログラミングの考え方にふれられる。', safety: '対象4歳〜。電池式。',
    must: [['ロボットマウス'], ['ラーニングリソーシズ', 'ラーニング リソーシズ', 'learning resources']], not: [], range: [8000, 20000], kw: 'ラーニングリソーシズ ロボットマウス' },
  { id: 'aquabeads-standard', name: 'アクアビーズ ディズニープリンセス キラ☆もこスタンダードセット（AQ-S85）', brand: 'エポック社', themes: ['craft'], ages: ['6'], gender: 'all',
    why: '水でくっつくビーズで、アイロンなしで作品が作れる。好きなキャラクターのセットも多い。', safety: '対象6歳〜。小さな部品あり。',
    must: [['アクアビーズ'], ['AQ-S85', 'AQS85']], not: ['別売', '補充'], range: [2000, 6000], kw: 'アクアビーズ キラもこスタンダードセット AQ-S85' },
  { id: 'beyblade-x-starter', name: 'ベイブレードX スターター', brand: 'タカラトミー', themes: ['game'], ages: ['6'], gender: 'boy',
    why: '小学生に大人気の対戦ベーゴマ。スターターはランチャー付きですぐ遊べる。', safety: '対象6歳〜。回転中のベイには触れない。',
    must: [['ベイブレード', 'beyblade'], ['スターター']], not: ['ランダム', 'ブースター', 'スタジアムのみ'], range: [1800, 5000], kw: 'ベイブレードX スターター' },
  { id: 'tamagotchi-paradise', name: 'たまごっちパラダイス', brand: 'バンダイ', themes: ['game'], ages: ['6'], gender: 'all',
    why: 'お世話して育てる、親世代にもなつかしい育成ゲームの最新作。', safety: '対象6歳〜。電池式。',
    must: [['たまごっち', 'tamagotchi'], ['パラダイス', 'paradise']], not: ['カバー', 'ケース', 'ストラップ'], range: [4000, 9000], kw: 'たまごっちパラダイス' },
  { id: 'jinsei-game', name: '人生ゲーム', brand: 'タカラトミー', themes: ['game'], ages: ['6'], gender: 'all',
    why: '家族みんなで遊べるボードゲームの定番。お金の計算も自然に覚える。', safety: '対象6歳〜。小さな部品あり。',
    must: [['人生ゲーム']], not: ['fire', 'ファイヤー', 'ミニ', 'トラベル', 'ぷち', 'ゲームソフト', 'switch', 'スイッチ', 'サンリオ', 'ディズニー', 'すみっコ', 'ポケモン', 'ドラえもん', 'ちいかわ', '鬼滅', 'ワンピース', 'マリオ'], range: [2800, 6000], kw: 'タカラトミー 人生ゲーム' },
  { id: 'jenga-classic', name: 'ジェンガ クラシック', brand: 'ハズブロ', themes: ['game'], ages: ['4', '6'], gender: 'all',
    why: '大人と子どもが同じ条件で勝負できる。手先の器用さと集中力が育つ。', safety: '対象6歳〜（メーカー表示）。',
    must: [['ジェンガ'], ['ハズブロ', 'hasbro']], not: ['ドラえもん', 'ミニ', '収納ケース', 'ケースのみ'], range: [1300, 4000], kw: 'ハズブロ ジェンガ クラシック' },
  { id: 'uno', name: 'ウノ（UNO）', brand: 'マテル', themes: ['game'], ages: ['6'], gender: 'all',
    why: '色と数字をそろえるだけで遊べるカードゲーム。家族や友だちとすぐ盛り上がる。', safety: '対象7歳〜（メーカー表示）。',
    must: [['uno', 'ウノ'], ['マテル', 'mattel']], not: ['フリップ', 'flip', 'オールワイルド', 'no mercy', 'ノーマーシー', 'ショーエム', 'ジュニア', 'ディズニー', 'プリンセス', 'パウ・パトロール', 'ポケモン', 'ミニオン', 'すみっコ', 'デラックス', 'エリート', 'ドス', 'dos', 'チーム', 'フレックス', 'flex', 'ワイルド', 'スピン', 'アタック', 'h2o', 'キャラクター', 'うそ'], range: [600, 2000], kw: 'マテル ウノ カードゲーム' },
];

// 照合で共通して除外する語（中古・付属品・セット崩しなど）
const GIFT_NOT = ['中古', 'レンタル', '並行輸入', '訳あり', 'ジャンク', '互換', '型紙', 'ふるさと納税', '展示品', '箱潰れ', '箱不良', 'パッケージ不良', '交換用', '部品のみ', 'パーツのみ'];

const norm = (s) => String(s || '').normalize('NFKC').toLowerCase();

// 出品名・価格がこのギフトの本体に当たるか。当たれば { qty: 1, unitPrice } を返す。
export function matchGiftListing(item, name, price) {
  const p = Number(price);
  if (!(p > 0)) return null;
  const [lo, hi] = item.range || [0, Infinity];
  if (p < lo || p > hi) return null;
  const n = norm(name);
  if (!item.must.every((alts) => alts.some((w) => n.includes(norm(w))))) return null;
  if ([...GIFT_NOT, ...(item.not || [])].some((w) => n.includes(norm(w)))) return null;
  return { qty: 1, unitPrice: p };
}

export const giftStapleId = (g) => `gift-${g.id}`;
const searchKw = (g) => g.kw.split(/\s+/).filter((w) => w.length >= 2).join(' ');
export const GIFT_STAPLES = GIFT_ITEMS.map((g) => ({
  id: giftStapleId(g), group: 'gift', gift: g,
  keyword: searchKw(g), rakutenKeyword: searchKw(g),
}));

export const giftAgeBySlug = (slug) => GIFT_AGES.find((a) => a.slug === slug) || null;
export const giftTheme = (key) => GIFT_THEMES.find((t) => t.key === key) || null;
