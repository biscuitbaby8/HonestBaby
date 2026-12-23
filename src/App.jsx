'use client';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  Search, Heart, ExternalLink, X, Star, MessageCircle,
  TrendingUp, ChevronRight,
  Home, User, Bell, ArrowLeft, Share2, Award,
  Settings, History, Bookmark, Sparkles, Send, Bot,
  Package, Layers, ChevronDown, ChevronUp, Calculator,
  Store, Gift, ChevronLeft, ShieldCheck, Baby, BellRing, Edit3,
  FileText, Shield, Info, Edit2, Camera, Mail,
  LayoutGrid, Shirt, Utensils, Moon, Puzzle, Waves, Car, Leaf, Wind, Trash2, Repeat,
  ShoppingBag, Calendar, Trophy,
  Tag, TrendingDown,
} from 'lucide-react';
// カテゴリ定義は src/lib/products.js を単一の真実の源とする（SSRページと共有）
import { CATEGORY_TREE, CATEGORIES, DIAPER_SIZE_BY_AGE, CATEGORY_AGE_SUGGESTIONS, getProxiedImage, getHighResImage, categorizeByName, parseQuantity, rankForPickup, bayesianRating, sanitizeShops, productMatchesSubSub } from './lib/products';

const CategoryIcon = ({ name, className = "w-4 h-4" }) => {
  const s = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round", className };
  switch (name) {
    case 'すべて': return <LayoutGrid className={className} />;
    case 'おむつ': return <svg {...s}><path d="M4 8h16v10a2 2 0 01-2 2H6a2 2 0 01-2-2V8z" /><path d="M4 11c2.5 2.5 5.5 0 8 0s5.5 2.5 8 0" /></svg>;
    case 'ベビーカー': return <svg {...s}><circle cx="8" cy="18" r="2" /><circle cx="16" cy="18" r="2" /><path d="M4 5l2 7h12V8.5A2.5 2.5 0 0015.5 6H9L7 5H4" /><path d="M18.5 4v4" /></svg>;
    case '抱っこ紐': return <svg {...s}><circle cx="12" cy="5" r="2" /><path d="M9 10c0 2 1.5 4 3 4s3-2 3-4" /><path d="M9 10c-2 0-3 1-3 3v2h12v-2c0-2-1-3-3-3" /><circle cx="12" cy="17" r="1.5" /></svg>;
    case 'ウェア': return <Shirt className={className} />;
    case 'ミルク・授乳': return <svg {...s}><path d="M10 2h4v3l2 2v13a2 2 0 01-2 2h-4a2 2 0 01-2-2V7l2-2V2z" /><path d="M10 5h4" /><path d="M10 12h4" /></svg>;
    case '離乳食・食器': return <Utensils className={className} />;
    case '寝具・ベッド': return <Moon className={className} />;
    case 'おもちゃ': return <Puzzle className={className} />;
    case '安全グッズ': return <ShieldCheck className={className} />;
    case 'お風呂用品': return <Waves className={className} />;
    case 'トイレ用品': return <Wind className={className} />;
    case '車用品': return <Car className={className} />;
    case 'マタニティ': return <Leaf className={className} />;
    case 'ゴミ箱・袋': return <Trash2 className={className} />;
    case 'ギフトセット': return <Gift className={className} />;
    case 'レンタル': return <Repeat className={className} />;
    default: return <Package className={className} />;
  }
};
import { supabase } from './lib/supabaseClient';
import { toVCUrl, getAmazonUrl, withAmazonTag } from './lib/affiliate';
import SaleHeroBanner from './components/SaleHeroBanner';
import ChristmasBanner, { isChristmasSeason } from './components/ChristmasBanner';
import { pickActiveSale, normalizeSaleRow, saleStatusLabel, getTodayDeals, getShopBadge, YAHOO_FIRST_DAY_SKIP } from './lib/sales';
import ReviewHelpfulButton from './components/ReviewHelpfulButton';
import PriceHistoryChart from './components/PriceHistoryChart';

// 30秒レビュー用の選択チップ（タグだけでも投稿可能にして投稿ハードルを下げる）
const REVIEW_TAGS = [
  '買ってよかった', 'コスパ◎', 'サイズ感ぴったり', '思ったより大きい',
  '使いやすい', '洗いやすい', '丈夫', 'デザインが好き',
  '赤ちゃんが気に入った', 'プレゼントに◎', 'リピートしたい', 'うちの子には合わなかった',
];
import ProductCard from './components/ProductCard';

// ＝＝＝＝＝ 商品データはSupabaseから取得します ＝＝＝＝＝

// 市場網羅のための詳細カテゴリツリー
// ジャンルID は ranking.rakuten.co.jp/daily/<id>/ の URL から確認した実際のID

// 月齢→おすすめカテゴリのマッピング
const AGE_CATEGORY_MAP = [
  { minM: 0,   maxM: 2,   label: '新生児期',       cats: ['おむつ', 'ミルク・授乳', '寝具・ベッド', '抱っこ紐'] },
  { minM: 2,   maxM: 6,   label: '首すわり前後',   cats: ['おむつ', 'ベビーカー', '抱っこ紐', 'おもちゃ'] },
  { minM: 5,   maxM: 9,   label: '離乳食スタート', cats: ['離乳食・食器', 'おもちゃ', 'お風呂用品', 'ベビーカー'] },
  { minM: 8,   maxM: 14,  label: 'ハイハイ・たっち', cats: ['安全グッズ', 'おもちゃ', '離乳食・食器', 'ウェア'] },
  { minM: 12,  maxM: 24,  label: 'よちよち歩き',   cats: ['ウェア', 'おもちゃ', 'トイレ用品', '安全グッズ'] },
  { minM: 24,  maxM: 999, label: '2歳〜',          cats: ['ウェア', 'トイレ用品', '車用品', 'おもちゃ'] },
];

// 誕生日・記念日マイルストーン（生年月のみ保存のため月単位の近似）。sceneはギフトタブのシーンフィルタと対応。
const BIRTHDAY_MILESTONES = [
  { months: 6,  label: 'ハーフバースデー', scene: 'ハーフバースデー' },
  { months: 12, label: '1歳のお誕生日',   scene: '1歳のお祝い' },
  { months: 24, label: '2歳のお誕生日',   scene: 'すべて' },
  { months: 36, label: '3歳のお誕生日',   scene: 'すべて' },
];

// 複数ベビー（兄弟・双子）対応：baby_profiles.id 形式の判定とローカル生成ID
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const generateId = () =>
  (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const LEGAL_PAGES = {
  terms: {
    title: "利用規約",
    content: "本利用規約は、HonestBaby（以下「本サービス」）の提供条件及び運営者とユーザーの皆様との間の権利義務関係を定めるものです。本サービスは、各ECサイトの商品情報を収集・比較するプラットフォームであり、商品の販売自体は行っておりません。ユーザーは、リンク先の各ショップの利用規約やプライバシーポリシーに同意の上、自己責任で商品を購入するものとします。"
  },
  privacy: {
    title: "プライバシーポリシー",
    content: "■ 収集する情報\n本サービスでは、以下の情報を収集・利用します。\n\n【Googleアカウント情報】\nGoogleログインを利用された場合、メールアドレス・表示名・アイコン画像を取得します。これらはお気に入り管理・価格アラート・お問い合わせ対応のために利用します。\n\n【端末内に保存する情報（localStorage）】\n・お気に入り商品リスト\n・閲覧履歴\n・赤ちゃんの月齢・名前・性別（任意入力）\n・保存した検索条件\n・価格アラート設定\nこれらはお客様の端末内にのみ保存され、ログイン時にサーバーと同期されます。\n\n■ アクセス解析・Cookie\n本サービスはGoogle Analytics 4を使用しており、アクセス状況の把握のためにCookieを利用しています。取得データはGoogleのプライバシーポリシーに従って管理されます。Cookieの使用を希望されない場合は、ブラウザの設定から無効にすることができます。\n\n■ アフィリエイト\n本サービスはAmazon、楽天、Yahoo!ショッピング、iHerb等のアフィリエイトプログラムに参加しており、バリューコマース・Partnerize等のASPを通じてトラッキングCookieを使用する場合があります。\n\n■ 第三者提供\n取得した情報は、法令に基づく場合を除き、第三者に提供することはありません。\n\n■ お問い合わせ\n個人情報の開示・訂正・削除のご請求は、アプリ内のお問い合わせフォームよりご連絡ください。"
  },
  disclaimer: {
    title: "運営者情報・免責事項",
    content: "【運営について】本サイトは、Amazon.co.jpを宣伝しリンクすることによってサイトが紹介料を獲得できる手段を提供することを目的に設定されたアフィリエイトプログラムである、Amazonアソシエイト・プログラムの参加者です。\n\nまた、楽天、Yahoo!ショッピング、iHerb（Partnerize経由）、バリューコマース、A8.net、もしもアフィリエイト、アクセストレード等の各プログラムにも参加しており、これらを通じて適格販売により紹介料を得ています。\n\n【免責事項】当サイトのコンテンツや情報につきまして、可能な限り正確な情報を掲載するよう努めておりますが、必ずしも正確性・信頼性を保証するものではありません。価格や在庫状況等は常に変動画するため、購入時は必ずリンク先のショップにて最新の情報をご確認ください。"
  },
  tokushoho: {
    title: "特定商取引法に基づく表記",
    content: "■ 販売業者\n個人運営者（請求があった場合、遅滞なく開示いたします）\n\n■ 所在地\n請求があった場合、遅滞なく開示いたします\n\n■ 連絡先\nお問い合わせはアプリ内のお問い合わせフォームよりご連絡ください\n\n■ サービスの内容\nベビー用品の価格比較・口コミ情報の提供（無料）\n\n■ 販売価格\n本サービスは無料でご利用いただけます。各商品の購入はリンク先の各ショップにて行われ、価格はリンク先のショップが定める価格となります。\n\n■ 商品代金以外の必要料金\nなし（本サービスの利用料は無料です）\n\n■ 支払方法・支払時期\n本サービス自体の料金は発生しません。商品のご購入はリンク先ショップの規定に従います。\n\n■ 商品の引き渡し時期\n本サービスは情報提供サービスです。商品の配送はリンク先ショップが行います。\n\n■ 返品・キャンセルについて\n本サービスは情報提供のみを行っており、商品の販売は行っておりません。商品の返品・キャンセルはご購入先のショップの規定に従ってください。\n\n■ アフィリエイトについて\n本サービスはAmazon.co.jpアソシエイト・プログラム、楽天アフィリエイト、Yahoo!ショッピングアフィリエイト、iHerb（Partnerize）、バリューコマース等のアフィリエイトプログラムに参加しており、リンク経由でご購入いただいた場合に紹介料を受け取ることがあります。"
  }
};

// アクセサリー除外ワード: 本体商品名に含まれない、アクセサリー専用の言葉
const ACCESSORY_EXCLUDE_WORDS = [
  // ベビーカーアクセサリー
  'ドリンクホルダー', 'カップホルダー', 'スマホホルダー', 'スマートフォンホルダー',
  'レインカバー', 'ハンドルカバー', 'フットマフ', 'バンパーバー', 'サンキャノピー',
  '延長ベルト', 'アームバー', 'ベビーカード', 'タイヤ交換', 'シート生地', '車輪のみ',
  'ペットボトルホルダー', 'スマホスタンド', 'アクセサリーセット', '収納ポーチ',
  'よだれカバー', 'サンシェード単品', 'フック単品',
  'ベビーカーシート', 'ベビーカーボード', 'ステップボード',
  'ベビーカーフック', 'ベビーカーバッグ', 'ベビーカー用バッグ',
  'ハンドルグリップ', 'グリップカバー',
  'サンシェード', 'UVカバー', '日よけカバー',
  'リュック取付', 'カバーのみ',
  // 抱っこ紐アクセサリー
  'よだれパッド', 'ヘッドサポート', 'よだれよけ',
  'ベビーキャリア用', '抱っこひも用', '抱っこ紐用',
  'ウエストポーチ', '抱っこ紐ケープ', '防寒ケープ', 'ハグウォーマー',
  'ヒップシートカバー',
  // チャイルドシートアクセサリー
  'シートベルトカバー', 'シートプロテクター', 'ミラー取付',
  'チャイルドシート用', 'カーシート用',
  'シートカバー取付', 'ヘッドレストカバー', '車用シート保護',
  // おむつ関連（おむつカテゴリ以外での混入防止）
  'おむつポーチ', 'おむつバッグ', 'おむつストッカー',
  // その他
  'シューズクリップ', 'ファンシート', '抜け出し防止',
  // ベビーカー・抱っこ紐の掛け物・周辺グッズ
  'ブランケット', 'ひざ掛け', '膝掛け', 'ひざかけ', '膝かけ', 'ひざかけ',
  'ナーシングカバー', '授乳ケープ', 'ストールケープ',
];

// 周辺グッズ検索時はカテゴリ別に "アクセサリー" を付加して精度向上
const ACCESSORY_SEARCH_KEYWORDS = {
  "ベビーカー": "ベビーカー アクセサリー",
  "抱っこ紐": "抱っこ紐 アクセサリー",
  "車用品": "チャイルドシート アクセサリー",
};

// subCat=すべて 時のソフトフィルタ: カテゴリ固有語が含まれない商品を除外
// 5件以上残る場合のみ適用（空表示防止）
const CATEGORY_CORE_WORDS = {
  "ベビーカー": ["ベビーカー", "バギー", "ストローラー"],
  "抱っこ紐": ["抱っこ紐", "抱っこひも", "だっこひも", "スリング", "ヒップシート", "キャリア", "おんぶ紐"],
  "車用品": ["チャイルドシート", "カーシート", "ジュニアシート"],
  "ウェア": ["ロンパース", "カバーオール", "肌着", "ベビー服", "アウター", "スタイ", "パジャマ", "ウェア"],
  "寝具・ベッド": ["ベビーベッド", "布団", "スリーパー", "ベビー布団"],
  "おもちゃ": ["おもちゃ", "玩具", "知育", "ガラガラ", "メリー", "ぬいぐるみ"],
  "安全グッズ": ["ゲート", "ガード", "ロック", "モニター", "転倒防止", "ベビーサークル"],
};

// ジャンル内に混入しやすい無関係商品の除外語（市場網羅エンジン・AIチャット共用）
const NG_KEYWORDS = [
  'ふるさと納税', 'ポイント消化', 'クーポン対象', 'ポイント5倍', 'ポイント10倍',
  'お試しセット', '訳あり', 'アウトレット', '中古', 'リユース',
  'おむつケーキ', 'オムツケーキ', 'おむつタワー', 'オムツタワー', 'おむつリース', 'おむつアート', 'おむつフラワー',
  // ブランド名を装飾・詰め物に使うだけのギフト品（本体の検索結果に混ざりやすい）。
  // 「出産祝い」「出産準備セット」は通常のベビー用品の宣伝文句としても頻出する
  // ため含めない（誤除外防止。実際に単品のロンパースやガラガラ等の大半が該当
  // してしまい、逆に精度を落とすことをDB調査で確認済み）。
  'ギフトセット', 'カタログギフト',
];
const CATEGORY_NG = {
  "おむつ": ["大人用", "介護用", "失禁", "尿漏れ", "介護パンツ", "大人おむつ", "成人用", "シニア用"],
  "ベビーカー": ["ペット", "犬用", "猫用", "ドッグ", "愛犬", "愛猫", "ペットカート", "ペットバギー"],
  "抱っこ紐": ["ペット", "犬用", "猫用", "ドッグ", "犬抱っこ"],
  "車用品": ["犬用", "猫用", "ペット", "ドッグ", "バイク用", "自転車用"],
  "ウェア": ["大人用", "レディース", "メンズ", "ペット", "犬服", "猫服", "犬用"],
};

// AIチャット・市場網羅検索 共用: ユーザー文章 → 楽天ジャンルID／カテゴリ／サブカテゴリの判定表
// 漢字・かな表記のゆらぎ（おしりふき／お尻拭き等）を吸収するため、CATEGORY_TREEの
// サブカテゴリ名の単純一致だけでは不十分な語をここで個別にキーワード網羅する。
const categoryGenreMap = [
  { keywords: ['ベビーカー', 'バギー', 'ストローラー'], genreId: '200833', category: 'ベビーカー' },
  { keywords: ['抱っこ紐', '抱っこひも', 'だっこ', 'スリング'], genreId: '412209', category: '抱っこ紐' },
  // おしりふきは「おむつ」ジャンルに必ずしも属さないため単独判定＋ジャンル指定なしで検索する
  { keywords: ['おしりふき', 'おしり拭き', 'お尻拭き', '尻拭き', 'お尻ふき', 'お尻ナップ'], genreId: '205197', category: 'おむつ', subCategory: 'おしりふき', skipGenre: true },
  { keywords: ['おむつ', 'オムツ', 'パンツ型', 'テープ型'], genreId: '205197', category: 'おむつ' },
  { keywords: ['ミルク', '粉ミルク', '授乳', '哺乳瓶', '搾乳'], genreId: '205208', category: 'ミルク・授乳' },
  { keywords: ['ベッド', '寝具', 'ねんね', 'スリーパー'], genreId: '200822', category: '寝具・ベッド' },
  { keywords: ['おもちゃ', 'ガラガラ', '知育', 'プレイマット', 'ぬいぐるみ'], genreId: '201591', category: 'おもちゃ' },
  { keywords: ['チャイルドシート', 'カーシート', 'ジュニアシート'], genreId: '566088', category: '車用品' },
  { keywords: ['離乳食', '食器', 'スプーン', 'マグ', 'ベビーフード'], genreId: '213980', category: '離乳食・食器' },
  { keywords: ['お風呂', 'バス', 'ベビーバス', '沐浴'], genreId: '200815', category: 'お風呂用品' },
  { keywords: ['ゲート', 'ガード', 'ベビーモニター', '安全'], genreId: '200841', category: '安全グッズ' },
  // 絵本は楽天で「本・雑誌・コミック」ジャンル配下のため、ベビー用品ジャンルIDを指定せずキーワードのみで判定する
  { keywords: ['絵本', 'えほん', 'しかけ絵本'], genreId: '', category: '絵本', skipGenre: true },
];

// おむつサイズマッピング（検索精度向上用）
const DIAPER_SIZE_MAP = {
  '新生児': '新生児', 'S': 'Sサイズ', 'M': 'Mサイズ',
  'L': 'Lサイズ', 'BIG': 'BIGサイズ', 'BIGより大きい': 'ビッグより大きい',
};

const filterAccessories = (items, getNameFn = (p) => p.name || p.itemName || '') =>
  items.filter(item => !ACCESSORY_EXCLUDE_WORDS.some(w => getNameFn(item).includes(w)));

// 商品名クリーニング: プロモ・ランキング表記・記号・括弧を除去
const CLEAN_LEADING = new Set([
  'おもちゃ', '知育玩具', '知育', '玩具', '木のおもちゃ', '積み木',
  'ベビー用品', 'ベビー', '赤ちゃん', '新生児', '乳幼児', 'キッズ',
  '子ども', '子供', '幼児', '男の子', '女の子',
  '誕生日', 'プレゼント', 'ギフト', '贈り物', '出産祝い', 'クリスマス', 'お祝い',
  'ランキング', '人気', '売れ筋', 'おすすめ',
  '一歳', '二歳', '三歳', '四歳', '五歳',
]);
const CLEAN_TRAILING = new Set([
  '誕生日', 'プレゼント', 'ギフト', '贈り物', '出産祝い', 'クリスマス', 'お祝い',
  '知育', 'ランキング', '人気', '売れ筋', 'おすすめ', '正規品', '公式', '新品',
  '一歳', '二歳', '三歳', '四歳', '五歳',
]);
const CLEAN_AGE_RE = /^[0-9０-９一二三四五六七八九十]+[歳ヶ月]児?$/;
// 「レビュー特典」「2026年最新版」等の販促文言（長い順。空白なしで結合していても全体除去できるよう部分文字列マッチで処理）
const PROMO_NOISE_PHRASES = [
  '着後レビューで特典', 'レビューを書いて', 'レビュー報告で',
  'レビュー投稿特典あり', 'レビュー投稿特典',
  'レビュープレゼントあり', 'レビュープレゼント中', 'レビュープレゼント',
  'レビューでクーポン', 'レビューでプレゼント', 'レビューで',
  'レビュー特典付き', 'レビュー特典付', 'レビュー特典あり', 'レビュー特典',
  '高レビュー', 'レビュー',
  '特典付き', '特典付', '特典あり', '特典',
  '最新作', '最新型', '最新モデル', '最新版', '最新',
  '新作', '新型',
];
// ＼／＜＞≪≫は装飾的な販促バッジにも、商品の正当な説明（＜2枚セット＞等）にも使われるため、
// 中身に販促語を含む場合のみ丸ごと除去する
const PROMO_BRACKET_RE = /レビュー|特典|最新|新作|新型|クーポン|セール|SALE|sale|ポイント|プレゼント|限定|半額|OFF|off|％|%|円/;
const stripPromoBrackets = (s) =>
  s.replace(/(＼[^／]{0,60}／|＜[^＞]{0,60}＞|≪[^≫]{0,60}≫)/g, (m) => (PROMO_BRACKET_RE.test(m) ? '' : m));

const cleanName = (name) => {
  if (!name) return '';
  let s = stripPromoBrackets(name)
    .replace(/[【［\[「『〈《][^】］\]」』〉》]{0,60}[】］\]」』〉》]/g, '')
    .replace(/[★◆▼■●▲☆◇▽□○△♪♥♡※◎◯！!✓]+/g, '')
    .replace(/^(楽天|第)?\s*[0-9０-９]+\s*位(受賞)?\s*/g, '')
    .replace(/[0-9０-９]{2,4}年?\s*(?=最新|新型|新作)/g, '');
  for (const phrase of PROMO_NOISE_PHRASES) {
    s = s.split(phrase).join(' ');
  }
  s = s
    .replace(/[\s　]*(送料無料|あす楽|即納|正規品|公式).*$/g, '')
    .replace(/[\s　]+/g, ' ')
    .trim();

  const tokens = s.split(' ');
  let start = 0;
  while (start < tokens.length - 1) {
    const t = tokens[start];
    if (CLEAN_LEADING.has(t) || CLEAN_AGE_RE.test(t)) start++;
    else break;
  }
  let end = tokens.length;
  while (end > start + 1) {
    const t = tokens[end - 1];
    if (CLEAN_TRAILING.has(t) || CLEAN_AGE_RE.test(t)) end--;
    else break;
  }
  s = tokens.slice(start, end).join(' ');

  if (s.length > 45) s = s.slice(0, 45).replace(/\s+\S*$/, '').trim();
  return s || name.slice(0, 30).trim();
};

// 商品の品質バリデーション
const validateProduct = (p) => {
  if (!p || !p.name || p.name.length < 6) return false;
  if (!p.image) return false;
  if (!p.price || p.price < 100) return false;
  if (/^[0-9\s\/／・,，\-\.]+$/.test(p.name)) return false;
  if (/^(楽天|商品|アイテム)$/.test(p.name)) return false;
  return true;
};

// 公式ショップ判定
const OFFICIAL_SHOP_RULES = [
  { match: /cybex[-_.]?(jp|store)|cybex公式|サイベックス公式/i, brand: 'CYBEX' },
  { match: /aprica[-_.]?(jp|official)|アップリカ公式/i, brand: 'Aprica' },
  { match: /combi[-_.]?(official|store)|コンビ公式/i, brand: 'Combi' },
  { match: /pigeon[-_.]?(official|store)|ピジョン公式/i, brand: 'Pigeon' },
  { match: /bugaboo[-_.]?(jp|official)/i, brand: 'Bugaboo' },
  { match: /stokke[-_.]?(jp|official)|ストッケ公式/i, brand: 'Stokke' },
  { match: /ergobaby[-_.]?(jp|official)|エルゴベビー公式/i, brand: 'Ergobaby' },
  { match: /(公式|official)(ショップ|ストア|店)?/i, brand: null },
];

// ベビー専門小売店 公式EC（ASP提携後は affiliateParam を設定）
const OFFICIAL_RETAILERS = [
  {
    name: 'アカチャンホンポ',
    shortName: 'アカチャン',
    searchUrl: (kw) => `https://shop.akachan.jp/shop/search/?keyword=${encodeURIComponent(kw)}`,
    affiliateParam: '',  // バリューコマース提携後に追加
    color: '#E85298',
    domain: 'shop.akachan.jp',
  },
  {
    name: '西松屋',
    shortName: '西松屋',
    searchUrl: (kw) => `https://www.24028-net.jp/search?keyword=${encodeURIComponent(kw)}`,
    affiliateParam: '',
    color: '#00965E',
    domain: '24028-net.jp',
  },
  {
    name: 'トイザらス・ベビーザらス',
    shortName: 'ベビザらス',
    searchUrl: (kw) => `https://www.toysrus.co.jp/search/?q=${encodeURIComponent(kw)}`,
    affiliateParam: '',  // LinkShare / A8 提携後に追加
    color: '#E31837',
    domain: 'toysrus.co.jp',
  },
  {
    name: 'ミキハウス',
    shortName: 'ミキハウス',
    searchUrl: (kw) => `https://www.mikihouse.co.jp/search?type=product&q=${encodeURIComponent(kw)}`,
    affiliateParam: '',  // LinkShare 提携後に追加
    color: '#2356A5',
    domain: 'mikihouse.co.jp',
  },
];

const SPECIALTY_SHOPS = [
  { shopCode: 'akachan',      name: 'アカチャンホンポ', source: 'akachan',      domain: 'shop.akachan.jp' },
  { shopCode: 'nishimatsuya', name: '西松屋',           source: 'nishimatsuya', domain: '24028-net.jp' },
  { shopCode: 'toysrus',      name: 'ベビーザらス',     source: 'toysrus',      domain: 'toysrus.co.jp' },
];

// カードの見出しは出店ショップ名ではなく必ずプラットフォーム名で統一する
// （同じ出店ショップが楽天・Yahoo両方にあると見出しが同名で重複して見えるため）
const PLATFORM_LABEL = {
  rakuten: '楽天市場',
  yahoo: 'Yahoo!ショッピング',
  amazon: 'Amazon.co.jp',
  akachan: 'アカチャンホンポ',
  nishimatsuya: '西松屋',
  toysrus: 'ベビーザらス',
};

const detectOfficialShop = (shop) => {
  const target = `${shop?.name || ''} ${shop?.url || ''}`;
  for (const rule of OFFICIAL_SHOP_RULES) {
    if (rule.match.test(target)) return { isOfficial: true, brand: rule.brand };
  }
  return { isOfficial: false, brand: null };
};

const normalizeShop = (shop) => {
  if (!shop) return { name: 'ショップ', type: 'mall', lowestPrice: 0, sellers: [] };
  const name = shop.name || shop.shop_name || 'ショップ';
  const lowestPrice = Number(shop.lowestPrice || shop.lowest_price || shop.price || 0);
  const { isOfficial, brand } = detectOfficialShop({ name, url: shop.url });
  const type = isOfficial ? 'official' : (shop.type || shop.shop_type || 'mall');
  let rawSellers = shop.sellers;
  if (typeof rawSellers === 'string') {
    try { rawSellers = JSON.parse(rawSellers); } catch { rawSellers = []; }
  }
  const sellers = Array.isArray(rawSellers) && rawSellers.length > 0
    ? rawSellers.filter(s => s.url && s.url !== '#')
    : (shop.url && shop.url !== '#' ? [{ name, price: lowestPrice, shipping: shop.shipping ?? 0, points: shop.points ?? 0, url: shop.url, note: shop.note || '' }] : []);
  return { ...shop, name, type, lowestPrice, sellers, brandName: brand };
};

const normalizeShops = (shops) => {
  if (!shops || shops.length === 0) return [];
  return shops.map(normalizeShop);
};

const getLowestPrice = (shops) => {
  if (!shops || shops.length === 0) return 0;
  const normalized = sanitizeShops(normalizeShops(shops));
  const prices = normalized.map(s => s.lowestPrice).filter(p => p > 0 && isFinite(p));
  return prices.length > 0 ? Math.min(...prices) : 0;
};

// Yahoo!ショッピング BONUS+優良ストア日（不定期のため毎月更新）。
// Yahoo!が数日前にしか告知しないため、確定した日付だけをここに足す。
// 未来日が1件も無い＝カレンダーにこの行が出ないだけで、他の表示には影響しない。
// 2026年8月分：8, 12, 14, 18, 21, 31日に開催予定。
const YAHOO_BONUS_PLUS_DATES = [
  '2026-08-08',
  '2026-08-12',
  '2026-08-14',
  '2026-08-18',
  '2026-08-21',
  '2026-08-31',
];

const toYMD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getYahooSaleEvents = (fromDate, count = 5) => {
  const today = toYMD(fromDate);
  const results = [];
  const seen = new Set();

  for (let i = 0; i < 90 && results.length < count; i++) {
    const d = new Date(fromDate);
    d.setDate(fromDate.getDate() + i);
    const ymd = toYMD(d);
    const day = d.getDate();
    const dow = d.getDay();

    const events = [];
    if (day === 1 && !YAHOO_FIRST_DAY_SKIP.includes(ymd)) events.push({ name: 'ファーストデイ', bonus: '+4%', color: 'orange' });
    if (day === 5 || day === 15 || day === 25) events.push({ name: '5のつく日', bonus: '+4%', color: 'orange' });
    if (day === 11 || day === 22) events.push({ name: 'ヤフショ感謝デー', bonus: '+4%', color: 'orange' });
    if (dow === 0) events.push({ name: 'プレミアムな日曜日', bonus: '+5%', color: 'yellow' });
    if (YAHOO_BONUS_PLUS_DATES.includes(ymd)) events.push({ name: 'BONUS+優良ストア', bonus: '+3%', color: 'green' });

    events.forEach(ev => {
      const key = `${ymd}-${ev.name}`;
      if (!seen.has(key) && results.length < count) {
        seen.add(key);
        results.push({ ...ev, date: ymd, isToday: ymd === today, dateObj: d });
      }
    });
  }

  return results;
};

// 楽天市場お得な日（固定ルールのため毎月更新不要）
const getRakutenSaleEvents = (fromDate, count = 5) => {
  const today = toYMD(fromDate);
  const results = [];
  const seen = new Set();

  for (let i = 0; i < 90 && results.length < count; i++) {
    const d = new Date(fromDate);
    d.setDate(fromDate.getDate() + i);
    const ymd = toYMD(d);
    const day = d.getDate();

    const events = [];
    if (day === 5 || day === 10 || day === 15 || day === 20 || day === 25 || day === 30) {
      events.push({ name: '5と0のつく日', bonus: '+3%', color: 'red' });
    }
    if (day === 18) events.push({ name: 'ご愛顧感謝デー', bonus: '+4%', color: 'red' });

    events.forEach(ev => {
      const key = `${ymd}-${ev.name}`;
      if (!seen.has(key) && results.length < count) {
        seen.add(key);
        results.push({ ...ev, date: ymd, isToday: ymd === today, dateObj: d });
      }
    });
  }

  return results;
};


// 付属品・交換部品の判定（本体より安い部品を本体として誤表示しないため）。
// クロスプラットフォーム比較・検索の両方で共用する。
const ACCESSORY_WORDS = ['交換用', '交換パーツ', '替えカバー', '替えマット', '替えシート', '替えゴム',
  'スペア', '補修用', '別売', '部品', 'パーツ', 'カバーのみ', 'マットのみ', 'シートのみ',
  '本体別売', '本体なし', '本体は付属しません', '本体は含まれません'];
const isAccessoryName = (name) => {
  const n = name || '';
  return ACCESSORY_WORDS.some((w) => n.includes(w));
};

// おむつ等の主要ブランドの表記ゆれ（日本語/英語/波ダッシュ）を吸収する同義語グループ。
// 各グループの先頭を代表形とし、検索語・商品名を正規化後に代表形へ寄せることで
// 「グーン」と「GOO.N」を同一視し、片方の表記でしか出品されていない商品の
// 取りこぼしを防ぐ。グループ内は代表(日本語)→英語→波ダッシュ の順に並べる。
const BRAND_SYNONYM_GROUPS = [
  ['グーン', 'GOON', 'GOO.N', 'グ〜ン'],
  ['ムーニー', 'moony'],
  ['ムーニーマン', 'moonyman'],
  ['メリーズ', 'merries'],
  ['パンパース', 'pampers'],
  ['マミーポコ', 'mamypoko'],
  ['ゲンキ', 'genki'],
  ['ネピア', 'nepia'],
];
// 表記ゆれ吸収の共通正規化（NFKC・中黒・長音・波ダッシュ・全半角・記号を除去）
const normJa = (s) => (s || '').normalize('NFKC').toLowerCase().replace(/[\s・･ーｰ〜～\-–—_'’"、。,.！!？?／/｜|]/g, '');
// 正規化済み文字列中のブランド別表記を代表形へ置換するための [別表記, 代表形] 対
const BRAND_CANON_PAIRS = BRAND_SYNONYM_GROUPS.flatMap((group) => {
  const canon = normJa(group[0]);
  return group.map((v) => [normJa(v), canon]).filter(([v, c]) => v && v !== c);
});
const canonicalizeBrands = (normStr) => {
  let s = normStr;
  for (const [variant, canon] of BRAND_CANON_PAIRS) s = s.split(variant).join(canon);
  return s;
};
// キーワード中のブランド語を別表記に差し替えた検索クエリ候補を作る（最大2件）。
// 例: 「グーン トイストーリー」→「GOON トイストーリー」「GOO.N トイストーリー」
const buildBrandVariantQueries = (keyword) => {
  const tokens = (keyword || '').split(/[\s　]+/).filter(Boolean);
  const queries = new Set();
  tokens.forEach((tok, i) => {
    const nt = normJa(tok);
    for (const group of BRAND_SYNONYM_GROUPS) {
      if (!group.some((v) => normJa(v) === nt)) continue;
      for (const alt of group) {
        if (normJa(alt) === nt) continue;
        const arr = [...tokens];
        arr[i] = alt;
        queries.add(arr.join(' '));
      }
    }
  });
  return [...queries].slice(0, 2);
};

// 口コミの写真を公開用に作り直す。縮小し、スマホ写真に入っている撮影場所などの情報を落とす。
const toPublicPhoto = async (file) => {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob) throw new Error('photo conversion failed');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
};

// 取り込みAPIが保存する rakuten_item_code の正規化（rakuten- 接頭辞を除去して
// 同期データと揃える。yahoo- は維持）。サーバー側の正規化と一致させること。
const siteCode = (code) =>
  typeof code === 'string' && code.startsWith('rakuten-') ? code.slice('rakuten-'.length) : code;

// 各SNSの公式ロゴ（simple-icons準拠の単一パス、currentColorで着色）。
// lucide-reactにはブランドロゴが無いためインラインSVGで用意する。
const SNS_LOGO_PATHS = {
  line: 'M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596a.627.627 0 0 1-.194.033.62.62 0 0 1-.51-.265l-2.443-3.317v2.954a.63.63 0 0 1-.628.629.629.629 0 0 1-.626-.629V8.108c0-.27.173-.51.43-.595a.609.609 0 0 1 .195-.033c.198 0 .38.092.512.265l2.444 3.319V8.108a.63.63 0 0 1 .629-.63c.346 0 .628.285.628.63v4.771zm-5.741 0a.63.63 0 0 1-.631.629.63.63 0 0 1-.626-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917a.625.625 0 0 1-.625-.629V8.108c0-.345.281-.63.63-.63.346 0 .627.285.627.63v4.141h1.756c.349 0 .63.283.63.63 0 .344-.281.629-.63.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314',
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  threads: 'M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.166 1.43 1.781 3.631 2.695 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.36-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.74-1.757-.5-.586-1.273-.883-2.298-.89h-.029c-.823 0-1.939.227-2.65 1.29L8.665 7.84c.951-1.419 2.495-2.199 4.352-2.199h.045c3.107.019 4.958 1.946 5.144 5.318.106.045.211.092.314.141 1.46.686 2.532 1.74 3.077 3.066.764 1.851.834 4.872-1.62 7.293-1.876 1.849-4.151 2.685-7.385 2.74h-.064zm1.831-9.357c-.328 0-.66.012-.994.037-1.346.097-2.222.74-2.18 1.601.043.886 1.02 1.299 1.96 1.25.864-.044 1.99-.382 2.18-2.628a8.97 8.97 0 0 0-.966-.064z',
  facebook: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
};

const SnsLogo = ({ name, className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" focusable="false">
    <path d={SNS_LOGO_PATHS[name]} />
  </svg>
);

// 検索タブの「人気の検索」チップ。検索ログ分析基盤が無いため固定リストで運用する
// （将来、検索履歴の集計に置き換え可能）。
const POPULAR_SEARCH_KEYWORDS = [
  'エルゴ アダプト', 'ニオイポイ', 'ネムリラ', '抱っこ紐 新生児', 'チャイルドシート i-Size',
];

const App = ({ onReady } = {}) => {
  const router = useRouter();
  const pathname = usePathname();

  const [dbProducts, setDbProducts] = useState([]);
  const [dbLoading, setDbLoading] = useState(true);
  // 商品データを読み終えたら知らせる（SSRホームを表示したまま待ち、読み終えてから切り替えるため。app/HomeClient.jsx）
  useEffect(() => { if (!dbLoading) onReady?.(); }, [dbLoading, onReady]);
  const [dbError, setDbError] = useState(null);

  // Auth state
  const [user, setUser] = useState(null);

  // New: Remote Search States
  const [remoteProducts, setRemoteProducts] = useState([]);
  const [isRemoteLoading, setIsRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState(null);

  // Cross-platform price comparison (product detail)
  const [crossPlatformShops, setCrossPlatformShops] = useState([]);
  const [isCrossLoading, setIsCrossLoading] = useState(false);

  // Navigation States
  const [activeTab, setActiveTab] = useState('home');
  // タブ切り替え時に前のタブのスクロール位置が引き継がれて上部が見切れるのを防ぐ
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);
  // ロゴクリック: ホームタブへ切り替え、既にホームなら最上部までスクロール
  const goHome = () => {
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Category & Filter States
  const [selectedCategory, setSelectedCategory] = useState("すべて");
  const [selectedSubCategory, setSelectedSubCategory] = useState("すべて");
  const [selectedSubSubCategory, setSelectedSubSubCategory] = useState("すべて");
  const [sortOrder, setSortOrder] = useState("standard");
  const HOME_PAGE_SIZE = 40;
  const [homeVisibleCount, setHomeVisibleCount] = useState(HOME_PAGE_SIZE);

  // カテゴリ/絞り込み/並び替えが変わったら表示件数を最初のページにリセット
  // (一覧を全件レンダリングすると数千件のカードを一度に描画してしまい重くなるため)
  useEffect(() => {
    setHomeVisibleCount(HOME_PAGE_SIZE);
  }, [selectedCategory, selectedSubCategory, selectedSubSubCategory, sortOrder]);
  const [searchTerm, setSearchTerm] = useState("");
  const [giftBudgetFilter, setGiftBudgetFilter] = useState("すべて");
  const [giftSceneFilter, setGiftSceneFilter] = useState("すべて");
  const [giftTypeFilter, setGiftTypeFilter] = useState("すべて");

  // 管理モード: URLに ?admin=1 が付いているか、セッション中に有効化した場合はON
  const isAdminMode = (() => {
    if (typeof window !== 'undefined' && window.location.search.includes('admin=1')) {
      try { sessionStorage.setItem('honestBabyAdminSession', '1'); } catch { }
      return true;
    }
    try { return sessionStorage.getItem('honestBabyAdminSession') === '1'; } catch { return false; }
  })();

  // ブロックリスト（非表示商品）
  const [blocklist, setBlocklist] = useState(new Set());
  // 直前の削除操作（アンドゥ用）
  const [lastBlocked, setLastBlocked] = useState(null);  // { product, timer }
  const [showUndoToast, setShowUndoToast] = useState(false);
  // ブロック済み商品リストモーダル
  const [showBlockedList, setShowBlockedList] = useState(false);
  const [blockedProducts, setBlockedProducts] = useState([]);
  const [isLoadingBlocked, setIsLoadingBlocked] = useState(false);

  // モーダルの「背景クリックで閉じる」を安全に行うヘルパー。
  // onClick単体だと、テキスト選択のドラッグをモーダル内で開始して枠外でマウスを
  // 離した場合もクリックのtargetが背景要素になり、誤って閉じてしまう。
  // mousedownも背景上で起きていた時だけ閉じることで、ドラッグ選択がはみ出ても
  // 閉じないようにする。
  const backdropClose = (close) => ({
    onMouseDown: (e) => { e.currentTarget._downOnBackdrop = e.target === e.currentTarget; },
    onClick: (e) => { if (e.target === e.currentTarget && e.currentTarget._downOnBackdrop) close(); },
  });

  // 記事管理モーダル
  const [showArticleAdmin, setShowArticleAdmin] = useState(false);
  const [articleAdminPassword, setArticleAdminPassword] = useState('');
  const [articleAdminAuthed, setArticleAdminAuthed] = useState(false);
  const [articleAdminError, setArticleAdminError] = useState('');
  const [articleList, setArticleList] = useState([]);
  const [articleAdminView, setArticleAdminView] = useState('list'); // 'list' | 'edit'
  const [articleForm, setArticleForm] = useState({ slug: '', title: '', meta_description: '', content: '', published: true });
  const [articleSaving, setArticleSaving] = useState(false);
  // 記事エディタ内商品検索
  const [productSearchQuery, setProductSearchQuery] = useState('');
  const [productSearchResults, setProductSearchResults] = useState([]);
  const [productSearchLoading, setProductSearchLoading] = useState(false);
  const contentTextareaRef = useRef(null);

  // User Data States
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem('honestBabyFavorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('honestBabyFavorites', JSON.stringify(favorites));
    } catch (e) {
      console.error("Failed to save favorites", e);
    }
  }, [favorites]);

  const signInWithGoogle = () => supabase.auth.signInWithOAuth({
    provider: 'google'
  });
  const signOut = () => supabase.auth.signOut().then(() => setUser(null));

  const handleContactSubmit = async () => {
    if (!contactContent.trim() || isContactSending) return;
    setIsContactSending(true);
    try {
      const { error } = await supabase.from('inquiries').insert([{
        user_id: user.id,
        user_email: user.email,
        category: contactCategory,
        content: contactContent.trim(),
      }]);
      if (error) throw error;
      setContactSent(true);
      setContactContent('');
    } catch (e) {
      console.error('Contact submit error:', e);
    } finally {
      setIsContactSending(false);
    }
  };

  const migrateLocalFavoritesToDB = async (userId) => {
    try {
      const local = JSON.parse(localStorage.getItem('honestBabyFavorites') || '[]');
      if (!local.length) return;
      await supabase.from('user_favorites').upsert(
        local.map(p => ({ user_id: userId, item_code: String(p.id), product_data: p })),
        { onConflict: 'user_id,item_code' }
      );
      localStorage.removeItem('honestBabyFavorites');
      setFavorites(local);
    } catch { }
  };

  // --- 価格アラート: DBとのsync ---
  const syncPriceAlertsWithDB = async (userId) => {
    try {
      const readAlerts = async () => (await supabase
        .from('price_alerts')
        .select('*')
        .eq('user_id', userId)).data;
      let dbAlerts = await readAlerts();
      if (!dbAlerts) return;

      // localStorageのアラートをDBに保存（未登録のもの）
      const localAlerts = JSON.parse(localStorage.getItem('honestBabyPriceAlerts') || '[]');
      const dbCodes = new Set(dbAlerts.map(a => a.product_code));
      const unsaved = localAlerts.filter((la) => !dbCodes.has(String(la.id)));
      const saved = [];
      const failed = [];
      for (const la of unsaved) (await savePriceAlertToDB(userId, la) ? saved : failed).push(la);
      if (saved.length > 0) dbAlerts = (await readAlerts()) || dbAlerts;

      // DBのアラートをstateに反映
      const merged = dbAlerts.map(a => ({
        id: a.product_code,
        dbId: a.id,
        name: a.product_name,
        image: a.image_url,
        price: a.current_price,
        targetPrice: a.target_price,
        url: a.affiliate_url,
        addedAt: a.created_at,
        triggered: !!a.triggered_at,
      }));
      // 保存できなかったものは、この端末の分として残す（消さない）
      setPriceAlerts([...merged, ...failed]);

      // トリガー済みアラートを通知
      const triggered = merged.filter(a => a.triggered);
      if (triggered.length > 0) setTriggeredAlerts(triggered);
    } catch { }
  };

  // --- 赤ちゃん情報: DBとのsync（複数ベビー対応） ---
  // この関数は mount 時に一度だけ登録される useEffect から呼ばれるため、
  // React state（babies等）ではなく localStorage を直接読んでstaleクロージャを回避する。
  const syncBabyProfileWithDB = async (userId) => {
    try {
      const { data: dbProfiles } = await supabase
        .from('baby_profiles')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (dbProfiles && dbProfiles.length > 0) {
        // DBにあれば localStorage を上書き
        const mapped = dbProfiles.map((p) => ({
          id: p.id,
          name: p.name || '',
          birthYear: p.birth_year,
          birthMonth: p.birth_month,
          gender: p.gender || '',
        }));
        setBabies(mapped);
        const primary = dbProfiles.find((p) => p.is_primary) || dbProfiles[0];
        setActiveBabyId(primary.id);
        return;
      }

      // DBに無い & localStorageにあれば DB へ push（初回ログイン時の移行）
      let localBabies = [];
      try {
        const stored = JSON.parse(localStorage.getItem('honestBabyBabies') || 'null');
        localBabies = Array.isArray(stored) ? stored : [];
        if (localBabies.length === 0) {
          const legacy = JSON.parse(localStorage.getItem('honestBabyBabyInfo') || 'null');
          if (legacy && legacy.birthYear) localBabies = [{ id: generateId(), ...legacy }];
        }
      } catch { }
      if (localBabies.length === 0) return;

      const activeId = localStorage.getItem('honestBabyActiveBabyId');
      const idMap = {};
      for (const baby of localBabies) {
        const payload = {
          user_id: userId,
          name: baby.name || null,
          birth_year: baby.birthYear,
          birth_month: baby.birthMonth,
          gender: baby.gender || null,
          is_primary: localBabies.length === 1 || baby.id === activeId,
          updated_at: new Date().toISOString(),
        };
        if (UUID_RE.test(baby.id)) payload.id = baby.id;
        const { data: saved } = await supabase
          .from('baby_profiles')
          .upsert(payload, { onConflict: 'id' })
          .select('id')
          .maybeSingle();
        if (saved && saved.id !== baby.id) idMap[baby.id] = saved.id;
      }
      if (Object.keys(idMap).length > 0) {
        setBabies(localBabies.map((b) => (idMap[b.id] ? { ...b, id: idMap[b.id] } : b)));
        if (idMap[activeId]) setActiveBabyId(idMap[activeId]);
      } else {
        setBabies(localBabies);
      }
    } catch { }
  };

  const saveBabyProfileToDB = async (userId, baby) => {
    try {
      const payload = {
        user_id: userId,
        name: baby.name || null,
        birth_year: baby.birthYear,
        birth_month: baby.birthMonth,
        gender: baby.gender || null,
        is_primary: baby.id === activeBabyId,
        updated_at: new Date().toISOString(),
      };
      if (UUID_RE.test(baby.id)) payload.id = baby.id;
      const { data: saved } = await supabase
        .from('baby_profiles')
        .upsert(payload, { onConflict: 'id' })
        .select('id')
        .maybeSingle();
      if (saved && saved.id !== baby.id) {
        setBabies((prev) => prev.map((b) => (b.id === baby.id ? { ...b, id: saved.id } : b)));
        setActiveBabyId((prev) => (prev === baby.id ? saved.id : prev));
      }
    } catch { }
  };

  const deleteBabyProfileFromDB = async (userId, babyId) => {
    try {
      if (!UUID_RE.test(babyId)) return; // ローカルのみでDB未保存のベビー
      await supabase.from('baby_profiles').delete().eq('id', babyId).eq('user_id', userId);
    } catch { }
  };

  const savePriceAlertToDB = async (userId, alert) => {
    // 戻り値: 保存できたら true（失敗を黙って捨てない）
    try {
      const { error } = await supabase.from('price_alerts').upsert({
        user_id: userId,
        product_code: String(alert.id),
        product_name: alert.name,
        image_url: alert.image || null,
        target_price: alert.targetPrice,
        current_price: alert.price || null,
        affiliate_url: /^https:/.test(alert.url || '') ? alert.url : null,
        triggered_at: null, // 設定し直したら、もう一度知らせる
      }, { onConflict: 'user_id,product_code' });
      if (error) throw error;
      return true;
    } catch (e) {
      console.error('Price alert save error:', e);
      return false;
    }
  };

  // VAPID公開鍵(base64url)を pushManager.subscribe が要求する Uint8Array へ変換
  const urlBase64ToUint8Array = (base64String) => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
  };

  // --- Web Push 通知購読 ---
  // 戻り値: { ok: true } | { ok: false, reason: 'unsupported'|'no-key'|'denied'|'db'|'error' }
  const subscribeToPushNotifications = async (userId) => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return { ok: false, reason: 'unsupported' };

      // iOSは許可ダイアログを「タップ直後」にしか出せないため、
      // fetch等のawaitを挟む前に最初に許可を要求する
      const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      if (permission !== 'granted') return { ok: false, reason: 'denied' };

      // 公開鍵: ビルド時env → サーバー配布(/api/push-key)の順で取得
      let vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) {
        try {
          const res = await fetch('/api/push-key');
          vapidPublicKey = (await res.json())?.key;
        } catch { }
      }
      if (!vapidPublicKey) return { ok: false, reason: 'no-key' };

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const subJson = subscription.toJSON();
      const { error: dbErr } = await supabase.from('push_subscriptions').upsert({
        user_id: userId,
        endpoint: subJson.endpoint,
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth,
        user_agent: navigator.userAgent,
      }, { onConflict: 'endpoint' });
      if (dbErr) return { ok: false, reason: 'db', detail: dbErr.message };
      return { ok: true };
    } catch (e) {
      console.warn('Push subscription failed:', e);
      return { ok: false, reason: 'error', detail: e?.message || String(e) };
    }
  };

  // --- 通知のオン/オフ（マイページのトグル・ホームの案内カードで使用） ---
  // 'unsupported' | 'off' | 'on'
  const [pushStatus, setPushStatus] = useState('off');
  useEffect(() => {
    (async () => {
      try {
        if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
          setPushStatus('unsupported');
          return;
        }
        if (Notification.permission !== 'granted') { setPushStatus('off'); return; }
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        setPushStatus(sub ? 'on' : 'off');
      } catch { setPushStatus('off'); }
    })();
  }, []);

  // ホームの通知案内カード（一度closeしたら出さない）
  const [pushPromptDismissed, setPushPromptDismissed] = useState(() => {
    try { return localStorage.getItem('honestBabyPushPromptDismissed') === '1'; } catch { return true; }
  });
  const dismissPushPrompt = () => {
    setPushPromptDismissed(true);
    try { localStorage.setItem('honestBabyPushPromptDismissed', '1'); } catch { }
  };

  const enablePush = async () => {
    if (!user) {
      alert('通知を受け取るにはGoogleログインが必要です。\nマイページからログインしてください。');
      setActiveTab('user');
      return;
    }
    const result = await subscribeToPushNotifications(user.id);
    if (result.ok) {
      setPushStatus('on');
      dismissPushPrompt();
      alert('通知をオンにしました！セール・お得情報をお届けします。');
      return;
    }
    if (result.reason === 'unsupported') {
      alert('この開き方では通知を利用できません。\nSafariの共有メニューから「ホーム画面に追加」し、追加されたアイコンから開いてお試しください。');
    } else if (result.reason === 'no-key') {
      alert('通知の設定がサーバー側で未完了です（VAPID鍵未設定）。管理者にご連絡ください。');
    } else if (result.reason === 'denied') {
      alert('通知が許可されませんでした。\niPhoneの「設定」→「通知」→「HonestBaby」から通知を許可した後、もう一度お試しください。');
    } else if (result.reason === 'db') {
      alert(`購読情報の保存に失敗しました。\nログインし直してからもう一度お試しください。\n(${result.detail || ''})`);
    } else {
      alert(`通知の登録に失敗しました。時間をおいて再度お試しください。\n(${result.detail || ''})`);
    }
  };

  const disablePush = async () => {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        try { await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); } catch { }
        await sub.unsubscribe();
      }
    } catch { }
    setPushStatus('off');
  };

  const deletePriceAlertFromDB = async (userId, productCode) => {
    try {
      await supabase.from('price_alerts')
        .delete()
        .eq('user_id', userId)
        .eq('product_code', String(productCode));
    } catch { }
  };

  // --- 検索キャッシュ（localStorage → カテゴリ別）---
  const [cachedProducts, setCachedProducts] = useState(() => {
    const cache = {};
    CATEGORIES.filter(c => c !== 'すべて').forEach(cat => {
      try {
        const stored = localStorage.getItem(`honestBabyCache_${cat}`);
        if (stored) cache[cat] = JSON.parse(stored);
      } catch { }
    });
    return cache;
  });

  // --- 検索専用 States（ホームのremoteProductsと分離）---
  const [searchResults, setSearchResults] = useState([]);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  // 自サイト内の即時サジェスト（外部APIより先に、入力途中から掲載商品を提示する）
  const [localSuggestions, setLocalSuggestions] = useState([]);
  const [isLocalSuggestLoading, setIsLocalSuggestLoading] = useState(false);
  // 自由入力での検索キーワード履歴（カテゴリ絞り込みの savedSearches とは別物）
  const [recentSearchTerms, setRecentSearchTerms] = useState(() => {
    try { return JSON.parse(localStorage.getItem('honestBabyRecentSearchTerms') || '[]'); } catch { return []; }
  });

  // --- ランキング・ギフト States ---
  const [giftProducts, setGiftProducts] = useState([]);
  const [isGiftLoading, setIsGiftLoading] = useState(false);


  // --- マイページ States（localStorage連動・複数ベビー対応）---
  // babies: 兄弟・双子など複数登録できるベビー情報の配列。
  // 旧形式（単一オブジェクト honestBabyBabyInfo）が残っていれば配列へ自動移行する。
  const [babies, setBabies] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('honestBabyBabies') || 'null');
      if (Array.isArray(stored) && stored.length > 0) return stored;
      const legacy = JSON.parse(localStorage.getItem('honestBabyBabyInfo') || 'null');
      return legacy && legacy.birthYear ? [{ id: generateId(), ...legacy }] : [];
    } catch { return []; }
  });
  const [activeBabyId, setActiveBabyId] = useState(() => {
    try { return localStorage.getItem('honestBabyActiveBabyId') || null; } catch { return null; }
  });
  // 選択中のベビーが存在しなければ先頭を自動選択（削除時・初回移行時のフォールバック）
  useEffect(() => {
    if (babies.length > 0 && !babies.some((b) => b.id === activeBabyId)) {
      setActiveBabyId(babies[0].id);
    }
  }, [babies, activeBabyId]);
  const babyInfo = useMemo(() => {
    if (babies.length === 0) return null;
    return babies.find((b) => b.id === activeBabyId) || babies[0];
  }, [babies, activeBabyId]);

  // 月齢・年齢計算（全画面・AI から参照できるようトップレベルで計算）
  const _now = new Date();
  const babyAgeMonths = babyInfo
    ? ((_now.getFullYear() - babyInfo.birthYear) * 12 + (_now.getMonth() + 1 - babyInfo.birthMonth))
    : null;
  const babyAgeLabel = babyAgeMonths != null
    ? babyAgeMonths < 12
      ? `${babyAgeMonths}ヶ月`
      : `${Math.floor(babyAgeMonths / 12)}歳${babyAgeMonths % 12 ? `${babyAgeMonths % 12}ヶ月` : ''}`
    : null;

  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try { return JSON.parse(localStorage.getItem('honestBabyRecentlyViewed') || '[]'); } catch { return []; }
  });
  const [priceAlerts, setPriceAlerts] = useState(() => {
    try { return JSON.parse(localStorage.getItem('honestBabyPriceAlerts') || '[]'); } catch { return []; }
  });
  const [savedSearches, setSavedSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem('honestBabySavedSearches') || '[]'); } catch { return []; }
  });
  useEffect(() => { try { localStorage.setItem('honestBabyBabyInfo', JSON.stringify(babyInfo)); } catch { } }, [babyInfo]);
  useEffect(() => { try { localStorage.setItem('honestBabyBabies', JSON.stringify(babies)); } catch { } }, [babies]);
  useEffect(() => { try { if (activeBabyId) localStorage.setItem('honestBabyActiveBabyId', activeBabyId); } catch { } }, [activeBabyId]);
  useEffect(() => { try { localStorage.setItem('honestBabyRecentlyViewed', JSON.stringify(recentlyViewed)); } catch { } }, [recentlyViewed]);
  useEffect(() => { try { localStorage.setItem('honestBabyPriceAlerts', JSON.stringify(priceAlerts)); } catch { } }, [priceAlerts]);
  useEffect(() => { try { localStorage.setItem('honestBabySavedSearches', JSON.stringify(savedSearches)); } catch { } }, [savedSearches]);
  useEffect(() => { try { localStorage.setItem('honestBabyRecentSearchTerms', JSON.stringify(recentSearchTerms)); } catch { } }, [recentSearchTerms]);

  // モーダル制御
  const [showBabyModal, setShowBabyModal] = useState(false);
  const [showPriceAlertModal, setShowPriceAlertModal] = useState(false);

  // Amazon実価格（Creators API・資格未達時はnullのまま=検索リンク表示）
  const [amazonLive, setAmazonLive] = useState(null);
  useEffect(() => {
    setAmazonLive(null);
    const name = selectedProduct?.name;
    if (!name) return;
    const keyword = name.split(/[\s　]+/).slice(0, 4).join(' ');
    // name/ref を渡すとAPI側で「本体」出品だけに絞られる（付属品のみの出品や、
    // 楽天/Yahoo最安値と乖離しすぎる誤マッチ価格は返ってこない → 検索リンク表示に落ちる）
    const refPrice = getLowestPrice(selectedProduct?.shops) || 0;
    fetch(`/api/amazon?q=${encodeURIComponent(keyword)}&name=${encodeURIComponent(name.slice(0, 200))}&ref=${refPrice}`)
      .then((r) => r.json())
      .then((d) => {
        const item = (d?.items || []).find((it) => Number(it.price) > 0);
        if (item) setAmazonLive(item);
      })
      .catch(() => { });
  }, [selectedProduct?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  // 価格推移（過去90日）: DB保存済み商品（UUID）のみ日次スナップショットを取得
  const [priceHistory, setPriceHistory] = useState([]);
  useEffect(() => {
    const id = selectedProduct?.id;
    setPriceHistory([]);
    if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return;
    (async () => {
      try {
        const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const { data } = await supabase
          .from('price_history')
          .select('shop_name, price, recorded_on')
          .eq('product_id', id)
          .gte('recorded_on', since)
          .order('recorded_on', { ascending: true });
        setPriceHistory(data || []);
      } catch { setPriceHistory([]); }
    })();
  }, [selectedProduct?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [showSaveSearchModal, setShowSaveSearchModal] = useState(false);

  // PWA ホーム追加プロンプト
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [babyForm, setBabyForm] = useState({ id: null, name: '', birthYear: new Date().getFullYear(), birthMonth: 1, gender: '' });
  const [alertTargetPrice, setAlertTargetPrice] = useState('');
  const [saveSearchLabel, setSaveSearchLabel] = useState('');

  const [showCookieBanner, setShowCookieBanner] = useState(() => {
    try { return !localStorage.getItem('honestBabyCookieConsent'); } catch { return false; }
  });

  // Modal & Expand States
  const [expandedMall, setExpandedMall] = useState(null);
  const [activeLegalPage, setActiveLegalPage] = useState(null);
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactCategory, setContactCategory] = useState('商品について');
  const [contactContent, setContactContent] = useState('');
  const [isContactSending, setIsContactSending] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  // --- 新機能: 口コミ関連 States ---

  const [isReviewFormOpen, setIsReviewFormOpen] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, content: "", tags: [] });

  // 「使ってみてどうでした？」投稿促しカード: 表示済み/投稿済みの商品ID
  const [reviewPromptDone, setReviewPromptDone] = useState(() => {
    try { return JSON.parse(localStorage.getItem('honestBabyReviewPromptDone') || '[]'); } catch { return []; }
  });
  const markReviewPromptDone = (...ids) => {
    setReviewPromptDone(prev => {
      const next = [...new Set([...prev, ...ids.filter(Boolean)])];
      try { localStorage.setItem('honestBabyReviewPromptDone', JSON.stringify(next)); } catch { }
      return next;
    });
  };
  // 不定期セール: DB(salesテーブル)から取得（?admin=1のセール管理で登録）
  const [salesList, setSalesList] = useState([]);
  const reloadSales = async () => {
    try {
      const { data } = await supabase.from('sales').select('*');
      setSalesList((data || []).map(normalizeSaleRow));
    } catch { }
  };
  useEffect(() => { reloadSales(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const activeSale = useMemo(() => pickActiveSale(salesList), [salesList]);
  // 固定ルールの「今日のお得な日」（5と0のつく日等）
  const todayDeals = useMemo(() => getTodayDeals(), []);

  // 7日以上前に見た商品のうち、まだ促していない最初の1件
  const reviewPromptItem = useMemo(() => {
    const WEEK = 7 * 24 * 60 * 60 * 1000;
    return recentlyViewed.find(p =>
      p && p.id && !reviewPromptDone.includes(p.id) &&
      (!p.viewedAt || Date.now() - p.viewedAt > WEEK)
    ) || null;
  }, [recentlyViewed, reviewPromptDone]);
  const [reviewPhotoFile, setReviewPhotoFile] = useState(null);
  const [reviewPhotoPreview, setReviewPhotoPreview] = useState(null);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const reviewPhotoInputRef = useRef(null);

  // --- 価格アラート通知 ---
  const [triggeredAlerts, setTriggeredAlerts] = useState([]);

  // AI Chat States
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', text: 'こんにちは！HonestBabyのAIコンサルタントです。ご自宅用からギフトまで、何でも相談してください。' }
  ]);
  const [userInput, setUserInput] = useState("");
  const [isAiTyping, setIsAiTyping] = useState(false);
  const chatEndRef = useRef(null);

  // 出産準備診断 States
  const [showDiagModal, setShowDiagModal] = useState(false);
  const [diagStep, setDiagStep] = useState(0);
  const [diagAnswers, setDiagAnswers] = useState({});
  const [diagResult, setDiagResult] = useState(null);
  const [isDiagLoading, setIsDiagLoading] = useState(false);
  const [savedDiagResult, setSavedDiagResult] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('honestBabyDiagResult');
      if (raw) setSavedDiagResult(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  // 公開記事一覧（記事タブ・ホーム導線カード用）
  // articlesテーブルはservice roleのみ読み取り可（RLS）のため、SSR用APIのlistモードを利用
  const [publishedArticles, setPublishedArticles] = useState([]);
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/article?list=1');
        const json = await res.json();
        if (Array.isArray(json.articles)) setPublishedArticles(json.articles);
      } catch { /* ignore */ }
    })();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  // PWA ホーム追加プロンプト
  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) return;
    if (window.navigator.standalone) return;
    const dismissed = localStorage.getItem('honestBabyInstallDismissed');
    if (dismissed && Date.now() - Number(dismissed) < 7 * 24 * 60 * 60 * 1000) return;

    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !window.MSStream;
    setIsIOS(ios);

    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
      setTimeout(() => setShowInstallBanner(true), 3000);
    };
    window.addEventListener('beforeinstallprompt', handler);
    if (ios) setTimeout(() => setShowInstallBanner(true), 3000);

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const dismissInstallBanner = () => {
    setShowInstallBanner(false);
    localStorage.setItem('honestBabyInstallDismissed', String(Date.now()));
  };

  const handleInstallClick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') setInstallPrompt(null);
    }
    dismissInstallBanner();
  };

  // Auth: Googleログイン状態の監視
  useEffect(() => {
    // detectSessionInUrl: true でSDKがコールバックURLを自動処理するため
    // ここでは onAuthStateChange を待つだけで十分
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        migrateLocalFavoritesToDB(u.id);
        syncPriceAlertsWithDB(u.id);
        syncBabyProfileWithDB(u.id);
      }
    });

    // 既存セッションの復元（ページリロード時など）
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));

    // iOS PWA対応: フォアグラウンド復帰時にセッション再確認
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      subscription.unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const formatDbProduct = (p) => ({
    ...p,
    rating: Number(p.rating),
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
    isBestSeller: p.popularity_rank && p.popularity_rank <= 3,
    isTopRated: Number(p.rating) >= 4.8,
    shops: (p.shops || []).map(s => {
      let sellers = s.sellers;
      if (typeof sellers === 'string') {
        try { sellers = JSON.parse(sellers); } catch { sellers = []; }
      }
      return { ...s, name: s.shop_name, type: s.shop_type, lowestPrice: s.lowest_price, sellers: Array.isArray(sellers) ? sellers : [] };
    }),
    honestReviews: (p.honestReviews || []).map(r => ({ ...r, user: r.user_name, date: new Date(r.created_at).toLocaleDateString() }))
  });

  // URL直アクセス対応: sessionStorage → localStorage → Supabase → home
  useEffect(() => {
    const match = pathname.match(/^\/product\/(.+)$/);
    if (!match || selectedProduct) return;
    const productId = decodeURIComponent(match[1]);

    const restore = async () => {
      // 1. sessionStorage（同タブ）
      try {
        const s = sessionStorage.getItem('honestBabyOpenProduct');
        if (s) { const p = JSON.parse(s); if (String(p.id) === productId) { setSelectedProduct(p); return; } }
      } catch { }

      // 2. localStorage キャッシュ（別タブ・URL共有）
      try {
        const cache = JSON.parse(localStorage.getItem('honestBabyProductCache') || '{}');
        if (cache[productId]) { setSelectedProduct(cache[productId]); return; }
      } catch { }

      // 3. Supabase（UUID形式のDB商品）
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(productId)) {
        try {
          const { data } = await supabase
            .from('products')
            .select('*, shops:shops_prices(*), honestReviews:reviews(*)')
            .eq('id', productId)
            .single();
          if (data) { setSelectedProduct(formatDbProduct(data)); return; }
        } catch { }
      }

      // 4. 見つからない → ホームへ
      router.replace('/');
    };

    restore();
  }, [pathname]);

  // 法的ページ直接URL対応: /privacy /terms /tokushoho /disclaimer
  useEffect(() => {
    const legalRoutes = { '/privacy': 'privacy', '/terms': 'terms', '/tokushoho': 'tokushoho', '/disclaimer': 'disclaimer' };
    const key = legalRoutes[pathname];
    if (key) { setActiveLegalPage(key); }
  }, [pathname]);

  // SSRページのボトムナビから ?tab= でタブを開く（マウント時に一度だけ読み取る）
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const validTabs = ['home', 'search', 'ai', 'gift', 'user', 'articles'];
    if (tab && validTabs.includes(tab)) setActiveTab(tab);
  }, []);

  // サイトリンク検索ボックス（schema.org SearchAction）等からの ?q= で
  // 検索タブを開き、キーワード検索を実行する。
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const term = (params.get('q') || '').trim();
    if (!term) return;
    window.history.replaceState({}, '', '/');
    setActiveTab('search');
    setSearchTerm(term);
    fetchRemoteProductsWithAI(term);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 検索タブ: 2文字以上打った時点で、外部APIを待たず自サイト掲載商品から
  // その場で候補を出す（型番・ブランド名で来た「もう決めている」層への即応）。
  useEffect(() => {
    const q = searchTerm.trim();
    if (activeTab !== 'search' || q.length < 2) { setLocalSuggestions([]); setIsLocalSuggestLoading(false); return; }
    let cancelled = false;
    setIsLocalSuggestLoading(true);
    const timer = setTimeout(async () => {
      const keywords = q.split(/[\s　]+/).filter(Boolean).slice(0, 3);
      let query = supabase
        .from('products')
        .select('id, name, image_url, category, shops:shops_prices(*)')
        .neq('is_blocked', true)
        .is('canonical_id', null)
        .limit(6);
      for (const kw of keywords) query = query.ilike('name', `%${kw}%`);
      // ブランド名を装飾に使っただけの「おむつケーキ」「出産祝いギフト」等を除外
      // （ユーザーがそのNGワード自体を検索している時は除外しない）
      for (const ng of NG_KEYWORDS) {
        if (!q.includes(ng)) query = query.not('name', 'ilike', `%${ng}%`);
      }
      const { data } = await query;
      if (!cancelled) {
        setLocalSuggestions((data || []).map(formatDbProduct));
        setIsLocalSuggestLoading(false);
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchTerm, activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // SSR商品ページ（/product/[id]）からのリダイレクト: ?product= で商品モーダルを開く
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const productParam = params.get('product');
    if (!productParam) return;
    window.history.replaceState({}, '', '/');
    const openByParam = async () => {
      try {
        const cache = JSON.parse(localStorage.getItem('honestBabyProductCache') || '{}');
        if (cache[productParam]) { setSelectedProduct(cache[productParam]); return; }
      } catch {}
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productParam)) {
        try {
          const { data } = await supabase
            .from('products')
            .select('*, shops:shops_prices(*), honestReviews:reviews(*)')
            .eq('id', productParam)
            .maybeSingle();
          if (data) { setSelectedProduct(formatDbProduct(data)); return; }
        } catch {}
      }
    };
    openByParam();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ブラウザタブのタイトルを画面状態に応じて更新（SEO用 meta は SSR ページが担当）
  useEffect(() => {
    const title = selectedProduct
      ? `${selectedProduct.name} の最安値・価格比較 | HonestBaby`
      : selectedCategory !== 'すべて'
        ? `${selectedCategory}のベビー用品 価格比較・口コミ | HonestBaby`
        : 'HonestBaby - 子育てグッズの忖度なし比較・レビュー';
    if (typeof document !== 'undefined') document.title = title;
  }, [selectedProduct, selectedCategory]);

  useEffect(() => {
    const fetchProducts = async () => {
      setDbLoading(true);
      setDbError(null);
      try {
        // Supabaseは1リクエスト最大1000件（既定 Max Rows）。商品が1000件を超えると
        // 一部しか読めずホームのサブカテゴリが空に見えるため、range でページング取得して全件読む。
        // popularity_rank 昇順で取得し、定番（rank=1〜）を先頭に揃える。
        const PAGE_SIZE = 1000;
        const { count, error: countError } = await supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .or('is_blocked.is.null,is_blocked.eq.false');

        if (countError) throw countError;

        const pageCount = Math.max(1, Math.ceil((count || 0) / PAGE_SIZE));
        const pages = await Promise.all(
          Array.from({ length: pageCount }, (_, i) => {
            const from = i * PAGE_SIZE;
            return supabase
              .from('products')
              .select(`
                *,
                shops:shops_prices(*)
              `)
              .or('is_blocked.is.null,is_blocked.eq.false')
              .order('popularity_rank', { ascending: true, nullsFirst: false })
              .range(from, from + PAGE_SIZE - 1);
          })
        );

        let data = [];
        for (const { data: page, error } of pages) {
          if (error) throw error;
          if (page) data = data.concat(page);
        }

        if (data) {
          const formatted = data.map(p => ({
            ...p,
            rating: Number(p.rating),
            subCategory: p.sub_category,
            reviewsCount: p.reviews_count,
            image: p.image_url,
            aiAnalysis: p.ai_analysis,
            giftTags: p.gift_tags || [],
            usedPrice: p.used_price_estimate,
            unitCount: p.unit_count,
            unitName: p.unit_name,
            shops: (p.shops || []).map(s => {
              let sellers = s.sellers;
              if (typeof sellers === 'string') {
                try { sellers = JSON.parse(sellers); } catch { sellers = []; }
              }
              return {
                ...s,
                name: s.shop_name,
                type: s.shop_type,
                lowestPrice: s.lowest_price,
                sellers: Array.isArray(sellers) ? sellers : []
              };
            }),
            honestReviews: (p.honestReviews || []).map(r => ({
              ...r,
              user: r.user_name,
              date: new Date(r.created_at).toLocaleDateString()
            }))
          }));
          setDbProducts(formatted);

          // プレースホルダー画像の商品に対してRakutenから実際の画像をバックグラウンド取得
          // 厳格な名前マッチング: DB商品名の全キーワードがAPI結果の名前に含まれる場合のみ更新
          const placeholders = formatted.filter(p => p.image?.includes('placehold.jp'));
          if (placeholders.length > 0) {
            (async () => {
              for (const product of placeholders.slice(0, 8)) {
                try {
                  await new Promise(r => setTimeout(r, 400));
                  const res = await fetch(`/api/rakuten?query=${encodeURIComponent(product.name)}`);
                  if (!res.ok) continue;
                  const { products: results } = await res.json();
                  // DB商品名を2文字以上のキーワードに分割し、全て一致するAPI結果のみ採用
                  const dbWords = product.name.split(/[\s　]+/).filter(w => w.length >= 2);
                  const match = results?.find(r => {
                    if (!r.image || r.image.includes('placehold')) return false;
                    const apiName = r.name.toLowerCase();
                    return dbWords.every(w => apiName.includes(w.toLowerCase()));
                  });
                  if (!match?.image) continue;
                  const realImage = getHighResImage(match.image);
                  setDbProducts(prev => prev.map(p => p.id === product.id ? { ...p, image: realImage } : p));
                } catch { }
              }
            })();
          }
        }
      } catch (err) {
        console.error("Error fetching products from Supabase:", err);
        setDbError(err.message || String(err));
      } finally {
        setDbLoading(false);
      }
    };

    fetchProducts();
  }, []);

  // ブロックリストを起動時に読み込む（localStorage のみ。DB ブロックは fetchProducts の is_blocked フィルタで処理）
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('honestBabyBlocklist') || '[]');
      if (stored.length > 0) setBlocklist(new Set(stored));
    } catch { }
  }, []);

  // 管理者パスワードを取得（セッション中はキャッシュ）
  const getAdminPassword = () => {
    try {
      const cached = sessionStorage.getItem('honestBabyAdminPassword');
      if (cached) return cached;
    } catch { }
    const input = typeof window !== 'undefined' ? window.prompt('管理者パスワードを入力してください') : null;
    if (input) {
      try { sessionStorage.setItem('honestBabyAdminPassword', input); } catch { }
    }
    return input;
  };

  // 商品の表示/非表示をサーバーサイドAPI（パスワード保護）経由で切り替える
  const adminProductsCall = async (action, params = {}) => {
    const password = getAdminPassword();
    if (!password) throw new Error('パスワードが必要です');
    const res = await fetch('/api/admin-products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, password, ...params }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401) {
        try { sessionStorage.removeItem('honestBabyAdminPassword'); } catch { }
      }
      throw new Error(data.error || 'エラー');
    }
    return data;
  };

  // 商品を非表示にする（管理者モード専用）
  const blockProduct = async (product) => {
    const code = String(product.id).replace(/^(ranking|product)-/, '');
    setBlocklist(prev => {
      const next = new Set([...prev, code]);
      try { localStorage.setItem('honestBabyBlocklist', JSON.stringify([...next])); } catch { }
      return next;
    });
    setRemoteProducts(prev => prev.filter(p => p.id !== product.id));
    setDbProducts(prev => prev.filter(p => p.id !== product.id));
    setCachedProducts(prev => {
      const updated = { ...prev };
      for (const cat of Object.keys(updated)) {
        updated[cat] = (updated[cat] || []).filter(p => p.id !== product.id);
      }
      return updated;
    });

    // アンドゥトーストを表示（5秒間）
    if (lastBlocked?.timer) clearTimeout(lastBlocked.timer);
    const timer = setTimeout(() => setShowUndoToast(false), 5000);
    setLastBlocked({ product, code });
    setShowUndoToast(true);

    // DB: is_blocked フラグを立てる
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(product.id));
    try {
      await adminProductsCall('block', { id: isUuid ? product.id : undefined, rakuten_item_code: code });
    } catch (e) {
      console.error('Block failed:', e.message);
    }
  };

  // 誤って削除した商品を復元する
  const unblockProduct = async () => {
    if (!lastBlocked) return;
    const { product, code } = lastBlocked;
    setShowUndoToast(false);
    setLastBlocked(null);

    setBlocklist(prev => {
      const next = new Set([...prev]);
      next.delete(code);
      try { localStorage.setItem('honestBabyBlocklist', JSON.stringify([...next])); } catch { }
      return next;
    });
    setDbProducts(prev => [...prev, product].sort((a, b) => (a.popularity_rank || 9999) - (b.popularity_rank || 9999)));
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(product.id));
    try {
      await adminProductsCall('unblock', { id: isUuid ? product.id : undefined, rakuten_item_code: code });
    } catch (e) {
      console.error('Unblock failed:', e.message);
    }
  };

  // ブロック済み商品一覧を取得（管理者モード専用）
  const fetchBlockedProducts = async () => {
    setIsLoadingBlocked(true);
    const { data } = await supabase
      .from('products')
      .select('id, name, image_url, category, rakuten_item_code')
      .eq('is_blocked', true)
      .order('name');
    setBlockedProducts(data || []);
    setIsLoadingBlocked(false);
  };

  // ブロック済み商品を個別に復元
  const restoreBlockedProduct = async (p) => {
    try {
      await adminProductsCall('unblock', { id: p.id, rakuten_item_code: p.rakuten_item_code });
    } catch (e) {
      console.error('Restore failed:', e.message);
      return;
    }
    setBlockedProducts(prev => prev.filter(b => b.id !== p.id));
    // ローカルのブロックリストからも除去
    const code = p.rakuten_item_code || p.id;
    setBlocklist(prev => {
      const next = new Set([...prev]);
      next.delete(code);
      try { localStorage.setItem('honestBabyBlocklist', JSON.stringify([...next])); } catch { }
      return next;
    });
    // 画面の商品リストに戻す（再フェッチで確実に反映）
    const { data: restored } = await supabase
      .from('products')
      .select('*, shops:shops_prices(*)')
      .eq('id', p.id)
      .single();
    if (restored) {
      const fmt = {
        ...restored,
        rating: Number(restored.rating),
        subCategory: restored.sub_category,
        image: restored.image_url,
        shops: (restored.shops || []).map(s => ({
          ...s, name: s.shop_name, type: s.shop_type, lowestPrice: s.lowest_price, sellers: []
        })),
      };
      setDbProducts(prev => [...prev, fmt].sort((a, b) => (a.popularity_rank || 9999) - (b.popularity_rank || 9999)));
    }
  };

  // 初回ロード: DBに事前保存されたデータを表示（Cronバッチで毎晩自動更新）
  // リアルタイムAPI呼び出しは不要（カテゴリ切替時のみフォールバックとして利用）

  // 商品詳細を開いたとき楽天＋Yahoo を並列検索してクロスプラットフォーム価格比較
  useEffect(() => {
    if (!selectedProduct) { setCrossPlatformShops([]); return; }

    // --- 高速化の鍵: まずDBに保存されている既知の価格をセットする ---
    // 楽天/YahooはDBのURLが古くなりやすいため初期キャッシュから除外し、APIで上書きする
    const cachedShops = normalizeShops(
      (selectedProduct.shops || []).filter(s => {
        const n = (s.name || s.shop_name || '').toLowerCase();
        return !n.includes('楽天') && !n.includes('yahoo') && !n.includes('ヤフー');
      })
    );
    setCrossPlatformShops(cachedShops);

    const fetchCross = async () => {
      // 保存済みデータがある場合は、Loadingを表示せずに裏で更新する
      if (cachedShops.length === 0) setIsCrossLoading(true);

      try {
        const keyword = selectedProduct.name.split(/[\s　]+/).slice(0, 4).join(' ');
        // 中央値を基準価格にすることで、誤データの最安値に引っ張られないようにする
        const shopPrices = (selectedProduct.shops || []).map(s => s.lowestPrice || s.price || 0).filter(p => p > 0).sort((a, b) => a - b);
        const medianShopPrice = shopPrices.length > 0 ? shopPrices[Math.floor(shopPrices.length / 2)] : 0;
        const origPrice = medianShopPrice || selectedProduct.price || 0;
        const priceMin = origPrice > 0 ? origPrice * 0.2 : 0;
        const priceMax = origPrice > 0 ? origPrice * 5 : Infinity;
        const selectedWords = keyword.split(' ').filter(w => w.length >= 2).map(w => w.toLowerCase());
        const modelWords = selectedWords.filter(w => /[0-9０-９]/.test(w));

        // 名前一致は厳格に判定する（緩い「どれか1語一致」だと別商品・別ブランドの
        // 商品を誤って拾い、リンク先が全く違う商品になってしまうため）。
        //  - 型番(数字を含む語)があれば全て一致必須
        //  - 重要語(2文字以上)の75%以上が含まれること（最低でも該当語の過半）
        const nameMatches = (itemName) => {
          const lower = (itemName || '').toLowerCase().replace(/[\s　]/g, '');
          if (modelWords.length > 0 && !modelWords.every(w => lower.includes(w))) return false;
          if (selectedWords.length === 0) return true;
          const hits = selectedWords.filter(w => lower.includes(w)).length;
          return hits >= Math.ceil(selectedWords.length * 0.75);
        };
        const priceInRange = (p) => origPrice === 0 || (p >= priceMin && p <= priceMax);
        const USED_KEYWORDS = ['中古', 'リユース', '訳あり', 'アウトレット', '中古品', '再生品'];
        const isNewItem = (name) => !USED_KEYWORDS.some(w => (name || '').includes(w));

        // 内容量（枚数）が読み取れる商品は、同じ内容量の出品だけを候補にする。
        // 検索キーワードは再現率のため先頭数語しか使えず「200枚入り 2個セット」の
        // 数量が落ちるため、以前は1個入り（=より安い）が最安として選ばれ、
        // リンク先が別バリアントになっていた（2個セットなのに1個の商品へ飛ぶ）。
        // 表記ゆれ（"200枚×2" と "200枚入り 2個セット"）は数値化して比較すれば吸収できる。
        // 相手の内容量が読めない場合は同一と断定できないので候補から外す
        // （誤ったリンクを出すより、そのショップを出さない方が安全）。
        const selfQty = parseQuantity(selectedProduct.name);
        const qtyMatches = (itemName) => {
          if (!selfQty) return true;
          const q = parseQuantity(itemName);
          if (!q) return false;
          return q.unit === selfQty.unit && q.count === selfQty.count;
        };

        // レンタル業者の出品を除外（購入品の比較にレンタル価格/延長プランが混ざるのを防ぐ）。
        // この商品自体がレンタルカテゴリの場合は当然除外しない。
        const RENTAL_WORDS = ['レンタル', 'rental', 'レンタ', 'リース', '貸出', '貸し出し', 'サブスク'];
        const RENTAL_SHOP_WORDS = ['ナイスベビー', 'nicebaby', 'ベビレンタ', 'かして', 'ダーリング', 'darling'];
        const excludeRental = selectedProduct.category !== 'レンタル';
        const isRentalListing = (item) => {
          const blob = `${item?.name || ''} ${item?.brand || ''}`.toLowerCase();
          return RENTAL_WORDS.some(w => blob.includes(w.toLowerCase()))
            || RENTAL_SHOP_WORDS.some(w => blob.includes(w.toLowerCase()));
        };
        const passesRental = (item) => !excludeRental || !isRentalListing(item);

        // 付属品・交換部品の出品を除外（本体より安いため最安として誤採用され、
        // 「ハンドルカバー」「レインカバー」等のアクセサリーページに飛んでしまうのを防ぐ）。
        // 判定は ACCESSORY_WORDS（交換用/カバーのみ 等）に加え、ハンドルカバー・
        // フットマフ・サンシェード等の周辺グッズ名（ACCESSORY_EXCLUDE_WORDS）も対象にする。
        // 商品自体が付属品カテゴリの場合は除外しない。
        const isAccessoryForCompare = (name) =>
          isAccessoryName(name) || ACCESSORY_EXCLUDE_WORDS.some((w) => (name || '').includes(w));
        const selfIsAccessory = isAccessoryForCompare(selectedProduct.name);
        const passesAccessory = (item) => selfIsAccessory || !isAccessoryForCompare(item?.name);

        // --- 口コミ・SNSレビューの最新データをDBから取得 ---
        const fetchReviewsFromDb = async () => {
          const { data: dbProd } = await supabase
            .from('products')
            .select('id, reviews(*)')
            .or(`id.eq.${selectedProduct.id},rakuten_item_code.eq.${selectedProduct.id}`)
            .single();

          if (dbProd) {
            setSelectedProduct(prev => {
              if (!prev || (prev.id !== selectedProduct.id && prev.rakuten_item_code !== selectedProduct.id)) return prev;
              return {
                ...prev,
                id: dbProd.id, // UUIDがあればそれに差し替え
                honestReviews: (dbProd.reviews || []).map(r => ({ ...r, user: r.user_name, date: new Date(r.created_at).toLocaleDateString() }))
              };
            });
          }
        };
        fetchReviewsFromDb();

        const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const safeFetchJson = (url) => fetch(url).then(r => r.json()).catch(() => null);

        // 楽天APIはレート制限があり、同時に複数リクエストを送ると403/429で弾かれるため
        // 楽天向けのリクエストは1件ずつ間隔を空けて順番に実行する（Yahooは別APIなので並列でOK）
        const yahooPromise = safeFetchJson(`/api/yahoo?query=${encodeURIComponent(keyword)}&noFilter=1`);
        const rakutenData = await safeFetchJson(`/api/rakuten?query=${encodeURIComponent(keyword)}&noFilter=1`);
        const yahooData = await yahooPromise;

        const newShops = [...cachedShops];

        if (rakutenData?.products) {
          const items = rakutenData.products.filter(item => nameMatches(item.name) && qtyMatches(item.name) && priceInRange(item.price) && isNewItem(item.name) && passesRental(item) && passesAccessory(item));
          if (items.length > 0) {
            const best = items.sort((a, b) => a.price - b.price)[0];
            const shopName = best.brand || '楽天市場';
            // 既存の楽天データがあれば更新、なければ追加
            const idx = newShops.findIndex(s => s.source === 'rakuten');
            const shopData = {
              name: shopName, type: 'mall', lowestPrice: best.price, source: 'rakuten',
              _itemName: best.name, _qty: parseQuantity(best.name),
              sellers: [{ name: shopName, price: best.price, shipping: 0, points: 0, url: best.url, note: '' }]
            };
            if (idx >= 0) newShops[idx] = shopData; else newShops.push(shopData);
          }
        }

        if (yahooData?.products) {
          const items = yahooData.products.filter(item => nameMatches(item.name) && qtyMatches(item.name) && priceInRange(item.price) && isNewItem(item.name) && passesRental(item) && passesAccessory(item));
          if (items.length > 0) {
            const best = items.sort((a, b) => a.price - b.price)[0];
            const shopName = best.brand || 'Yahoo!ショッピング';
            const idx = newShops.findIndex(s => s.source === 'yahoo');
            const shopData = {
              name: shopName, type: 'mall', lowestPrice: best.price, source: 'yahoo',
              _itemName: best.name, _qty: parseQuantity(best.name),
              sellers: [{ name: shopName, price: best.price, shipping: 0, points: 0, url: best.url, note: '' }]
            };
            if (idx >= 0) newShops[idx] = shopData; else newShops.push(shopData);
          }
        }

        // ベビー専門店: shopCode 検索で在庫確認し、公式URLでカード追加
        // これも楽天APIを使うため、レート制限を避けて1件ずつ順番に実行する
        const specialtyResults = [];
        for (const sp of SPECIALTY_SHOPS) {
          await sleep(350);
          const data = await safeFetchJson(`/api/rakuten?query=${encodeURIComponent(keyword)}&noFilter=1&shopCode=${sp.shopCode}`);
          specialtyResults.push({ ...sp, data: data || { products: [] } });
        }

        for (const result of specialtyResults) {
          const { name, source, domain, data } = result;
          if (!data.products?.length) continue;
          const items = data.products.filter(item => nameMatches(item.name) && qtyMatches(item.name) && priceInRange(item.price) && passesRental(item) && passesAccessory(item));
          if (items.length === 0) continue;
          const best = items.sort((a, b) => a.price - b.price)[0];
          const retailer = OFFICIAL_RETAILERS.find(r => r.domain === domain);
          if (!retailer) continue;
          const officialUrl = retailer.searchUrl(keyword) + retailer.affiliateParam;
          const idx = newShops.findIndex(s => s.source === source);
          const shopData = {
            name, type: 'mall', lowestPrice: best.price, source,
            url: officialUrl,
            _itemName: best.name, _qty: parseQuantity(best.name),
            sellers: [{ name, price: best.price, shipping: 0, points: 0, url: officialUrl, note: '' }]
          };
          if (idx >= 0) newShops[idx] = shopData; else newShops.push(shopData);
        }

        setCrossPlatformShops(newShops);
      } catch (e) {
        console.warn('Cross-platform fetch failed:', e);
      } finally {
        setIsCrossLoading(false);
      }
    };
    fetchCross();
  }, [selectedProduct?.id]);

  const GIFT_TYPES = [
    'すべて', 'ロンパース・服', 'おもちゃ', 'スキンケア', 'タオル・スタイ', '食器・哺乳瓶', 'ブランドギフト',
  ];
  const GIFT_BUDGETS = [
    { label: 'すべて',         range: null },
    { label: '〜3,000円',     range: [0, 2999] },
    { label: '3,000〜5,000円', range: [3000, 4999] },
    { label: '5,000〜10,000円', range: [5000, 9999] },
    { label: '10,000円以上',   range: [10000, Infinity] },
  ];

  useEffect(() => {
    if (activeTab !== 'gift') return;
    const budgetObj = GIFT_BUDGETS.find(b => b.label === giftBudgetFilter) || GIFT_BUDGETS[0];

    let items = dbProducts.filter(p => p.category === 'ギフトセット');

    // カテゴリタブフィルタ（sub_category で分類済み）
    if (giftTypeFilter !== 'すべて') {
      items = items.filter(p => p.subCategory === giftTypeFilter);
    }

    // シーンフィルタ（商品名キーワードで緩やかに絞り込み）
    if (giftSceneFilter !== 'すべて') {
      const SCENE_KW = {
        '男の子向け':      ['男の子', '男児', 'ボーイ'],
        '女の子向け':      ['女の子', '女児', 'ガール'],
        'ハーフバースデー': ['ハーフバースデー', '6ヶ月', '半年'],
        '1歳のお祝い':    ['1歳', '一歳', '誕生日'],
        '双子・ふたご':    ['双子', 'ツイン', 'ふたご'],
        '出産祝い':        ['出産祝い', '出産', '新生児'],
      };
      const kws = SCENE_KW[giftSceneFilter] || [];
      if (kws.length > 0) {
        const strict = items.filter(p => kws.some(k => p.name.includes(k)));
        if (strict.length >= 3) items = strict;
      }
    }

    // 予算フィルタ
    if (budgetObj.range) {
      items = items.filter(p => {
        const price = getLowestPrice(p.shops) || p.price || 0;
        return price >= budgetObj.range[0] && price <= budgetObj.range[1];
      });
    }

    setGiftProducts(items);
    setIsGiftLoading(false);
  }, [activeTab, giftTypeFilter, giftSceneFilter, giftBudgetFilter, dbProducts]);

  useEffect(() => {
    if (!window.visualViewport) return;
    const handleResize = () => {
      const kbHeight = Math.max(0, window.innerHeight - window.visualViewport.height);
      document.documentElement.style.setProperty('--keyboard-height', `${kbHeight}px`);
    };
    window.visualViewport.addEventListener('resize', handleResize);
    handleResize();
    return () => window.visualViewport.removeEventListener('resize', handleResize);
  }, []);

  // 重複排除ヘルパー（fetchRankingsWithAI・fetchRemoteProductsWithAI 共用）
  const imageKey = (url) => (url || '').replace(/[?&]_ex=\d+x\d+/g, '').replace(/[?&].*$/, '');
  const nameKey = (name) => (name || '').replace(/[\s　]/g, '').toLowerCase().slice(0, 20);
  const dedupeAndMergeShops = (items) => {
    const map = new Map();
    for (const item of items) {
      // 同一商品が別ショップだと画像が異なり重複が残るため、正規化した名前を優先キーにする。
      const key = nameKey(item.name) || imageKey(item.image);
      if (!key) continue;
      if (!map.has(key)) {
        map.set(key, { ...item, shops: [...item.shops] });
      } else {
        const existing = map.get(key);
        const newShops = item.shops.filter(s => !existing.shops.some(es => es.url === s.url));
        existing.shops.push(...newShops);
        if (item.price < existing.price) {
          existing.price = item.price;
          existing.image = item.image;
          existing.name = item.name;
        }
      }
    }
    return Array.from(map.values());
  };

  // --- 新機能: 市場網羅型ランキング取得エンジン ---
  const fetchRankingsWithAI = async (catName, subCat = "すべて", subSubCat = "すべて") => {
    const genre = CATEGORY_TREE.find(c => c.name === catName) || CATEGORY_TREE[0];
    setIsRemoteLoading(true);
    setRemoteError(null);
    setRemoteProducts([]);

    // 内容量は products.js の parseQuantity に一本化する。
    // 以前はここに簡易実装のコピーがあり（sync-products にも同じものがあった）、
    // 「200枚入り 2個セット」を200枚と誤って保存していた。
    const parseDiaperCount = (name) => {
      const q = parseQuantity(name);
      return q ? q.count : null;
    };

    const mapItems = (items, cat) => items
      .filter(item => !NG_KEYWORDS.some(kw => item.Item.itemName.includes(kw)))
      .filter(item => {
        const ng = CATEGORY_NG[cat] || [];
        return ng.length === 0 || !ng.some(kw => item.Item.itemName.includes(kw));
      })
      .map(item => {
        const name = cleanName(item.Item.itemName);
        const rawImg = item.Item.largeImageUrls?.[0]?.imageUrl
          || item.Item.mediumImageUrls?.[0]?.imageUrl || "";
        const unitCount = cat === "おむつ" ? parseDiaperCount(item.Item.itemName) : null;
        return {
          id: `ranking-${item.Item.itemCode}`,
          name,
          price: item.Item.itemPrice,
          image: rawImg.replace(/_ex=\d+x\d+/, '_ex=640x640'),
          url: item.Item.affiliateUrl || item.Item.itemUrl,
          brand: "",
          category: cat,
          rating: parseFloat(item.Item.reviewAverage) || 4.5,
          unitCount,
          unitName: unitCount ? "枚" : null,
          shops: [{ name: item.Item.shopName || "楽天市場", price: item.Item.itemPrice, url: item.Item.affiliateUrl || item.Item.itemUrl }]
        };
      })
      .filter(validateProduct);

    try {
      // 楽天APIキーはクライアントに渡さず、/api/rakuten (サーバー側プロキシ) を経由する
      const rankingUrl = (genreId) => `/api/rakuten?mode=ranking&genreId=${genreId}`;
      const batchUrl = (keyword, genreId, skipGenreId) => `/api/rakuten?mode=batch&keyword=${encodeURIComponent(keyword)}${genreId ? `&genreId=${genreId}` : ''}${skipGenreId ? '&skipGenreId=1' : ''}`;

      // メインカテゴリー表示はRanking API（genreId指定 → ジャンル外商品が構造的に混入しない）
      // サブカテゴリー選択時のみ Search API（genreId + サブキーワードで絞り込み）
      const useSearch = !!(subCat && subCat !== "すべて");
      const genreId = genre.id || '100533';

      let rawItems;
      if (useSearch) {
        // おむつサイズの場合、「S」→「Sサイズ」に正規化して検索精度を上げる
        const normalizedSubSub = (catName === 'おむつ' && DIAPER_SIZE_MAP[subSubCat])
          ? DIAPER_SIZE_MAP[subSubCat] : subSubCat;
        // おしりふきは「おむつ」を前置するとヒットしないため単独キーワード
        // ゴミ箱・袋は中黒入りのカテゴリ名をそのまま使うとヒットしないため専用キーワード
        // ミルク(粉/液体)は授乳グッズジャンルに縛られると食品ジャンルの製品が取れないため単独キーワード+ジャンル除外
        // 母乳パッドは「ミルク 授乳」を前置すると精度が落ちるため単独キーワード
        // 周辺グッズは商品名に「周辺グッズ」が入らないためカテゴリキーワードのみで検索
        const subKeyword = (catName === 'おむつ' && subCat === 'おしりふき')
          ? 'ベビー おしりふき'
          : (catName === 'おむつ' && subCat === 'ゴミ箱・袋')
            ? (normalizedSubSub !== 'すべて' ? `おむつ ${normalizedSubSub}` : 'おむつポット 防臭袋 ゴミ箱')
            : (catName === 'ミルク・授乳' && subCat === 'ミルク')
              ? 'ベビー 粉ミルク 液体ミルク'
              : (catName === 'ミルク・授乳' && subCat === '母乳パッド')
                ? '母乳パッド 授乳パッド'
                : subCat === '周辺グッズ'
                  ? (ACCESSORY_SEARCH_KEYWORDS[catName] || genre.keyword)
                  : [genre.keyword, subCat !== "すべて" ? subCat : "", normalizedSubSub !== "すべて" ? normalizedSubSub : ""].filter(Boolean).join(" ").trim();
        const isWipes = catName === 'おむつ' && subCat === 'おしりふき';
        // ミルク(粉/液体)は食品ジャンルにあるためgenreIdを外して広範囲検索
        const skipGenreId = isWipes || (catName === 'ミルク・授乳' && subCat === 'ミルク');
        // 複数ソート×3ページの並列取得はサーバー側(mode=batch)で実行（最大270件→重複排除後150〜200件）
        const subRes = await fetch(batchUrl(subKeyword, genreId, skipGenreId))
          .then(r => r.ok ? r.json() : { Items: [] })
          .catch(() => ({ Items: [] }));
        if (!subRes?.Items) throw new Error('Search API Error');
        rawItems = dedupeAndMergeShops(mapItems(subRes.Items || [], catName));

        // おむつサイズ指定時: 対象サイズが名前に含まれる商品のみに絞り込む
        if (catName === 'おむつ' && subSubCat && subSubCat !== 'すべて' && DIAPER_SIZE_MAP[subSubCat]) {
          const sizeLabel = DIAPER_SIZE_MAP[subSubCat];
          const altLabel = subSubCat; // 元の表記("S"等)でも検索
          const sizeFiltered = rawItems.filter(p => {
            const name = p.name || '';
            if (!name.includes(sizeLabel) && !name.includes(altLabel)) return false;
            // バラエティ・まとめ買いセット（複数サイズ混在）を除外
            if (/バラエティ|お試し|各サイズ|まとめ買い|詰め合わせ|セット内容|各種サイズ/.test(name)) return false;
            return true;
          });
          if (sizeFiltered.length > 0) rawItems = sizeFiltered;
        }
      } else {
        // メインカテゴリー: 商品価格ナビAPIを優先（3ページ並列）、失敗時はRanking APIにフォールバック
        try {
          const mkProductUrl = (page) => {
            const p = new URLSearchParams({ genreId, hits: 30, page });
            if (genre.keyword) p.set('query', genre.keyword);
            return `/api/rakuten-product?${p}`;
          };
          // 商品価格ナビAPI: 3ページ並列
          const [pRes1, pRes2, pRes3] = await Promise.all([fetch(mkProductUrl(1)), fetch(mkProductUrl(2)), fetch(mkProductUrl(3))]);
          if (pRes1.ok) {
            const pData1 = await pRes1.json();
            const pData2 = pRes2.ok ? await pRes2.json() : { products: [] };
            const pData3 = pRes3.ok ? await pRes3.json() : { products: [] };
            const allProducts = [...(pData1.products || []), ...(pData2.products || []), ...(pData3.products || [])];
            if (allProducts.length > 0) {
              const seen = new Set();
              rawItems = allProducts
                .filter(p => { if (seen.has(p.id)) return false; seen.add(p.id); return true; })
                .map(p => ({
                  ...p,
                  category: catName,
                  unitCount: catName === "おむつ" ? parseDiaperCount(p.name) : null,
                  unitName: catName === "おむつ" ? "枚" : null,
                })).filter(p => {
                  const code = p.id.replace(/^(ranking|product)-/, '');
                  return !blocklist.has(code);
                });
            }
          }
        } catch (_) { /* フォールバックへ */ }

        // 通常商品検索APIを複数ソートで並列取得しマージ（市場網羅、サーバー側 mode=batch で実行）
        if (genre.keyword) {
          try {
            const mainRes = await fetch(batchUrl(genre.keyword, genreId))
              .then(r => r.ok ? r.json() : { Items: [] })
              .catch(() => ({ Items: [] }));
            const searchItems = dedupeAndMergeShops(mapItems(mainRes.Items || [], catName));
            if (searchItems.length > 0) {
              // 商品価格ナビ結果とマージして重複排除
              const merged = [...(rawItems || []), ...searchItems];
              rawItems = dedupeAndMergeShops(merged);
            }
          } catch (_) { /* 失敗しても既存rawItemsを維持 */ }
        }

        // 何も取れなかった場合のみ Ranking API にフォールバック
        if (!rawItems || rawItems.length === 0) {
          const rankingRes = await fetch(rankingUrl(genreId));
          if (!rankingRes.ok) throw new Error(`Ranking API Error: ${rankingRes.status}`);
          const rankingData = await rankingRes.json();
          rawItems = rankingData.Items ? mapItems(rankingData.Items, catName) : [];
        }
      }

      if (!rawItems || rawItems.length === 0) {
        setRemoteProducts([]);
        return;
      }

      // 周辺グッズ選択時はアクセサリー専用ビュー（反転フィルタ）
      if (subCat === '周辺グッズ') {
        const onlyAccessories = rawItems.filter(p => {
          const n = p.name || '';
          return ACCESSORY_EXCLUDE_WORDS.some(w => n.includes(w));
        });
        if (onlyAccessories.length > 0) rawItems = onlyAccessories;
      } else {
        const accessoryFiltered = filterAccessories(rawItems);
        if (accessoryFiltered.length > 0) rawItems = accessoryFiltered;

        // subCat=すべて の場合、カテゴリコアワードで非関連商品をソフト除去
        if (!subCat || subCat === 'すべて') {
          const coreWords = CATEGORY_CORE_WORDS[catName];
          if (coreWords?.length > 0) {
            const coreFiltered = rawItems.filter(p =>
              coreWords.some(w => (p.name || '').includes(w))
            );
            if (coreFiltered.length >= 5) rawItems = coreFiltered;
          }
        }
      }

      // Step 1: 生データをすぐに表示（ブロック済みは除外）
      const immediateProducts = rawItems
        .filter(i => {
          const code = String(i.id).replace(/^(ranking|product)-/, '');
          return !blocklist.has(code);
        })
        .map(i => ({ ...i, isMarketWide: true }));
      setRemoteProducts(immediateProducts);
      setIsRemoteLoading(false);
    } catch (e) {
      console.error("Market-Wide Fetch error:", e);
      setRemoteError(`${e.message} (API Check Required)`);
    } finally {
      setIsRemoteLoading(false);
    }
  };

  // URLからショップ名を判定するヘルパー
  const getShopNameFromUrl = (url) => {
    if (!url) return '外部ショップ';
    if (url.includes('rakuten')) return '楽天市場';
    if (url.includes('yahoo.co.jp') || url.includes('shopping.yahoo')) return 'Yahoo!ショッピング';
    if (url.includes('amazon')) return 'Amazon';
    return '外部ショップ';
  };

  // --- 既存機能の拡張: AI搭載・楽天＋Yahoo並列検索ロジック ---
  // 検索結果をDBへ取り込み、自サイトの商品ページ(/product/[code])を持たせる。
  // ショップURL・価格・安定コードごとサーバー(/api/ingest-product, サービスロール)で保存する。
  // 戻り値: rakuten_item_code → 取り込み済み商品 の対応（呼び出し側でリンク先確定に使える）。
  const autoSaveSearchResultsToDb = async (products, listingByUrl) => {
    // 取り込みは「商品名からカテゴリが確定できた商品」だけに限定する（精度確保）。
    // カテゴリ判定は商品名ベース（categorizeByName）で行うのが肝心。
    const toSave = products
      .map(p => ({ p, cat: categorizeByName(p.name) }))
      .filter(({ p, cat }) => p.name && p.image && cat)
      .slice(0, 10);
    if (toSave.length === 0) return;

    // localStorage（即時・このユーザー）。カテゴリ別にカテゴリページ用キャッシュへ追加。
    try {
      const byCat = {};
      for (const { p, cat } of toSave) (byCat[cat] = byCat[cat] || []).push({ ...p, category: cat });
      for (const [cat, list] of Object.entries(byCat)) {
        localStorage.setItem(`honestBabyCache_${cat}`, JSON.stringify(list));
        setCachedProducts(prev => ({ ...prev, [cat]: list }));
      }
    } catch { }

    // サーバー経由でproducts/shops_pricesへ取り込む（自サイト商品ページを生成）
    try {
      const res = await fetch('/api/ingest-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // 検索APIが署名した元の出品だけを送る（サーバーは署名の合うものだけ保存する）
          products: toSave.map(({ p }) => {
            const own = listingByUrl.get(p.shops?.[0]?.url);
            const rest = (p.shops || []).slice(1).map((s) => listingByUrl.get(s.url));
            return { listings: [own, ...rest].filter((l) => l?.sig) };
          }).filter((x) => x.listings.length > 0),
        }),
      });
      const data = await res.json().catch(() => null);
      const ingested = data?.ingested || [];
      if (ingested.length > 0) {
        // 取り込めた商品に自サイトの正規ページID(UUID)を紐づけ、共有/リンクに使う。
        const findHit = (p) => {
          const norm = siteCode(p.rakuten_item_code);
          return ingested.find(g => (norm && g.rakuten_item_code === norm) || g.name === p.name);
        };
        setSearchResults(prev => prev.map(p => {
          const hit = findHit(p);
          return hit ? { ...p, _siteId: hit.id } : p;
        }));
        setSelectedProduct(prev => {
          if (!prev) return prev;
          const hit = findHit(prev);
          return hit ? { ...prev, _siteId: hit.id } : prev;
        });
      }
    } catch { }
  };

  const fetchRemoteProductsWithAI = async (keyword) => {
    if (!keyword.trim()) return;

    // 検索履歴に記録（直近8件・重複排除・新しい順）
    const term = keyword.trim();
    setRecentSearchTerms(prev => [term, ...prev.filter(t => t !== term)].slice(0, 8));

    setIsSearchLoading(true);
    setSearchError(null);
    setSearchResults([]);

    try {
      // 付属品・交換部品は検索結果から除外（本体を探しているのに「交換用マットのみ」等が
      // 並ぶのを防ぐ）。ただしユーザーが付属品自体を検索している場合は除外しない。
      const keywordIsAccessory = isAccessoryName(keyword);

      // 中古・リユース・ジャンク品を除外。出品者がタイトルに人気検索語を詰め込んだ
      // 中古ぬいぐるみ等（例:「【中古】ぬいぐるみ … ベビーモニターぬいぐるみ」）が
      // 検索結果に混ざるのを防ぐ。ユーザーが明示的に中古を探している時は除外しない。
      const USED_WORDS = ['中古', 'リユース', 'ジャンク'];
      const keywordWantsUsed = USED_WORDS.some(w => keyword.includes(w));
      const isUsedListing = (name) => USED_WORDS.some(w => (name || '').includes(w));

      // 「パンパース」のようなブランド名検索で、そのブランドの商品を装飾に使った
      // 「おむつケーキ」等のギフト品が本体より先に並ぶのを防ぐ。市場網羅検索・AIチャットで
      // 既に使っているNG_KEYWORDS/CATEGORY_NGを、テキスト検索でも同じ基準で適用する。
      // ユーザーがそのNGワード自体を探している時（例:「おむつケーキ」検索）は除外しない。
      const keywordWantsNg = NG_KEYWORDS.some(w => keyword.includes(w));
      const matchedCatForNg = CATEGORY_TREE.find(cat =>
        cat.name !== "すべて" && (
          keyword.includes(cat.name) ||
          (cat.keyword && keyword.includes(cat.keyword)) ||
          cat.subs?.some(s => keyword.includes(typeof s === 'string' ? s : s.name))
        )
      );
      const ngWords = NG_KEYWORDS.concat(CATEGORY_NG[matchedCatForNg?.name] || []);
      const isNgListing = (name) => ngWords.some(w => (name || '').includes(w));

      // 表記ゆれ（中黒・長音・波ダッシュ・全半角・記号）＋ブランド別表記（グーン≡GOO.N）を
      // 吸収して関連性を判定する。ジャンル無し検索時に「トイストーリーの枕」等の無関係品
      // （＝検索語の一部しか含まない商品）が混ざるのを防ぐ。単語検索は絞りすぎない。
      const canonKey = (s) => canonicalizeBrands(normJa(s));
      const qTokens = keyword.split(/[\s　]+/).map(canonKey).filter(w => w.length >= 2);
      const relevant = (name) => {
        if (qTokens.length <= 1) return true;
        const n = canonKey(name);
        const hits = qTokens.filter(t => n.includes(t)).length;
        return hits >= Math.ceil(qTokens.length * 0.75);
      };

      // 楽天・Yahoo両方から並列取得して整形する。extraParam でジャンル絞りの有無を、
      // q で検索語（ブランド別表記での追加検索）を切り替える。
      // 取り込み用に、検索APIが返した値を署名ごとそのまま持っておく（書き換えると署名が合わなくなる）
      const toListing = (item) => ({
        code: item.id, name: item.name, price: item.price, url: item.url, image: item.image,
        source: item.source, rating: item.rating, reviews_count: item.reviews_count, sig: item.sig,
      });
      const runSearch = async (extraParam, q = keyword) => {
        const [rakutenResult, yahooResult] = await Promise.allSettled([
          fetch(`/api/rakuten?query=${encodeURIComponent(q)}${extraParam}`).then(r => r.json()),
          fetch(`/api/yahoo?query=${encodeURIComponent(q)}${extraParam}`).then(r => r.json())
        ]);

        const rakutenItems = rakutenResult.status === 'fulfilled'
          ? (rakutenResult.value.products || []).map(item => ({
            code: item.id, // 安定コード（rakuten-{itemCode}）→ DB取り込み・自サイトURLに使う
            name: item.name, price: item.price, url: item.url, image: item.image || '', source: 'rakuten',
            rating: item.rating || 0, reviews_count: item.reviews_count || 0, listing: toListing(item)
          }))
          : [];

        const yahooItems = yahooResult.status === 'fulfilled'
          ? (yahooResult.value.products || []).map(item => ({
            code: item.id, // 安定コード（yahoo-{code}）
            name: item.name, price: item.price, url: item.url, image: item.image || '', source: 'yahoo',
            rating: item.rating || 0, reviews_count: item.reviews_count || 0, listing: toListing(item)
          }))
          : [];

        const raw = [...rakutenItems, ...yahooItems];
        // 中古品を除外（ユーザーが中古を明示検索した時は除外しない）
        const afterUsed = keywordWantsUsed ? raw : raw.filter(it => !isUsedListing(it.name));
        const afterAccessory = keywordIsAccessory ? afterUsed : afterUsed.filter(it => !isAccessoryName(it.name));
        // おむつケーキ等のギフト品を除外（ユーザーがそれ自体を探している時は除外しない）
        const base = keywordWantsNg ? afterAccessory : afterAccessory.filter(it => !isNgListing(it.name));
        // 関連性フィルタで無関係品（検索語の一部しか含まない商品）を除外
        const allItems = base.filter(it => relevant(it.name));
        return { raw, allItems };
      };

      // 複数語検索は関連性フィルタが精度を担保するので、最初からジャンル無しで
      // 1往復だけ検索する（二重フェッチを避けて高速化＋ジャンル漏れも救済）。
      // 単語検索はジャンル絞りで精度を出し、0件のときだけジャンル無しで再検索する。
      const multiWord = qTokens.length >= 2;
      let { raw, allItems } = await runSearch(multiWord ? '&noGenre=1' : '');
      if (allItems.length === 0 && !multiWord) {
        ({ raw, allItems } = await runSearch('&noGenre=1'));
      }

      // 結果が少ない時だけ、ブランドの別表記（グーン→GOON/GOO.N 等）でも追加検索して
      // 取りこぼしを救済する（速度への影響を抑えるため、少ない時のみ・最大2クエリを並列）。
      if (allItems.length < 5) {
        const variantQueries = buildBrandVariantQueries(keyword);
        if (variantQueries.length > 0) {
          const seenRaw = new Set(raw.map((p) => p.url));
          const seenAll = new Set(allItems.map((p) => p.url));
          const extra = await Promise.all(variantQueries.map((q) => runSearch('&noGenre=1', q)));
          for (const r of extra) {
            for (const p of r.raw) if (p.url && !seenRaw.has(p.url)) { seenRaw.add(p.url); raw.push(p); }
            for (const p of r.allItems) if (p.url && !seenAll.has(p.url)) { seenAll.add(p.url); allItems.push(p); }
          }
        }
      }

      if (allItems.length === 0) {
        setSearchError("検索結果が見つかりませんでした。別のキーワードをお試しください。");
        return;
      }

      // URL→安定コード/source の対応表（AI厳選後の商品にコードを復元するため）
      const metaByUrl = new Map(raw.filter(p => p.url).map(p => [p.url, { code: p.code, source: p.source, rating: p.rating, reviews_count: p.reviews_count, listing: p.listing }]));

      // 生データから整形する共通関数
      const formatRawItems = (items) => items.map((p, i) => ({
        id: `remote-${i}-${Date.now()}`,
        rakuten_item_code: p.code || null,
        source: p.source,
        name: p.name,
        brand: "メーカー不明",
        category: keyword,
        image: p.image,
        rating: p.rating,
        reviews_count: p.reviews_count,
        reviewsCount: p.reviews_count,
        ai_analysis: null,
        shops: [{
          shop_name: p.source === 'rakuten' ? '楽天市場' : 'Yahoo!ショッピング',
          shop_type: 'mall',
          lowest_price: p.price,
          url: p.url,
          source: p.source
        }]
      }));

      // 整形済みリスト → 重複統合 → カテゴリ付与（生データ/AI結果で共用）
      const matchedCat = CATEGORY_TREE.find(cat =>
        cat.name !== "すべて" && (
          keyword.includes(cat.name) ||
          (cat.keyword && keyword.includes(cat.keyword)) ||
          cat.subs?.some(s => keyword.includes(typeof s === 'string' ? s : s.name))
        )
      );
      const resolvedCategory = matchedCat?.name || keyword;
      // カテゴリは「商品名」から判定するのが精度の肝。判定不能なら検索語ベースにフォールバック。
      const finalize = (list) =>
        dedupeAndMergeShops(list).map(p => ({ ...p, category: categorizeByName(p.name) || resolvedCategory }));

      // 1. まず生データを即表示して待ち時間をなくす（AI厳選は後追いで差し替える）
      const rawCategorized = finalize(formatRawItems(allItems));
      setSearchResults(rawCategorized);
      setIsSearchLoading(false);

      // 2. Gemini AI 厳選をバックグラウンド実行。成功したら差し替え、
      //    失敗/8秒タイムアウト時は生データ表示のまま（体感速度を優先）。
      let finalResults = rawCategorized;
      try {
        // マイベビー情報をコンテキストとして注入（月齢に合った商品の厳選・分析に活用）
        const babyContext = babyInfo && babyAgeLabel
          ? `【お子さま情報】${babyInfo.name ? `名前: ${babyInfo.name} / ` : ''}月齢: ${babyAgeLabel}${babyInfo.gender ? ` / 性別: ${babyInfo.gender}` : ''}\nこの月齢・状況に合った商品を優先し、AI分析にも月齢適合度を反映してください。\n\n`
          : '';

        const aiPrompt = `${babyContext}あなたはベビー用品のプロコンサルタントです。以下の楽天・Yahoo!ショッピングの検索結果（JSON）を読み込み、以下のルールで厳選してJSON形式で出力してください。
ルール：
1. 同じ商品の別店舗は1つにまとめる。ただしサイズ違い・柄違いは別商品として残す。
2. 「車輪だけ」「カバーだけ」などの付属品は除外し「本体」のみ残す。
3. 検索意図に合う商品を最大8件まで残す（無関係な商品は含めない）。
4. 商品名を分かりやすく整える。
5. AI分析として「どんな人におすすめか」を1文で作成。

出力形式 (JSONのみ、他の文字を含めない):
[{"name": "...", "price": 0, "url": "...", "image": "...", "source": "rakuten", "aiAnalysis": "...", "brand": "..."}]

検索結果データ: ${JSON.stringify(allItems.slice(0, 20).map(({ name, price, url, image, source }) => ({ name, price, url, image, source })))}`;

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        const aiRes = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: aiPrompt }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);

        const aiData = await aiRes.json();
        const aiText = aiData.text || "";
        const jsonMatch = aiText.match(/\[[\s\S]*\]/);
        const cleanedProducts = jsonMatch ? JSON.parse(jsonMatch[0]) : [];

        if (cleanedProducts.length > 0) {
          const aiFormatted = cleanedProducts.map((p, i) => {
            const meta = metaByUrl.get(p.url) || {};
            const source = meta.source || p.source || 'rakuten';
            return {
              id: `remote-${i}-${Date.now()}`,
              rakuten_item_code: meta.code || null,
              source,
              name: p.name,
              brand: p.brand || "メーカー不明",
              category: keyword,
              image: p.image,
              // 評価・件数はモールの実際の値だけを使う（無ければ 0＝表示しない）
              rating: meta.rating || 0,
              reviews_count: meta.reviews_count || 0,
              reviewsCount: meta.reviews_count || 0,
              ai_analysis: p.aiAnalysis,
              shops: [{
                shop_name: getShopNameFromUrl(p.url),
                shop_type: 'mall',
                lowest_price: p.price,
                url: p.url,
                source
              }]
            };
          });
          finalResults = finalize(aiFormatted);
          setSearchResults(finalResults);
        }
      } catch {
        // Gemini 失敗/タイムアウトでも生データ表示のまま
      }

      autoSaveSearchResultsToDb(finalResults, new Map([...metaByUrl].map(([url, m]) => [url, m.listing])));
    } catch (err) {
      console.error("Remote Search Error:", err);
      setSearchError(err.message);
    } finally {
      setIsSearchLoading(false);
    }
  };

  const handleCategoryChange = (cat, keepInSPA = false) => {
    if (cat !== 'すべて' && !keepInSPA) {
      router.push('/category/' + encodeURIComponent(cat));
      return;
    }
    setSelectedCategory(cat);
    setSelectedSubCategory("すべて");
    setSelectedSubSubCategory("すべて");
    setSortOrder("standard");
    fetchRankingsWithAI(cat, "すべて");
  };

  const handleSubCategoryChange = (sub) => {
    setSelectedSubCategory(sub);
    setSelectedSubSubCategory("すべて");
    fetchRankingsWithAI(selectedCategory, sub);
  };

  const handleSubSubCategoryChange = (subsub) => {
    setSelectedSubSubCategory(subsub);
    fetchRankingsWithAI(selectedCategory, selectedSubCategory, subsub);
  };

  const toggleFavorite = (e, product) => {
    e.stopPropagation();
    if (favorites.find(f => f.id === product.id)) {
      setFavorites(favorites.filter(f => f.id !== product.id));
    } else {
      setFavorites([...favorites, product]);
    }
  };

  const isFavorite = (id) => favorites.some(f => f.id === id);
  const favoriteSet = useMemo(() => new Set(favorites.map(f => f.id)), [favorites]);

  // 口コミは「自分の子と同じくらいの月齢」のレビューを優先表示（月齢データがない口コミは元の順序のまま末尾へ）
  const sortedHonestReviews = useMemo(() => {
    const reviews = selectedProduct?.honestReviews || [];
    if (babyAgeMonths == null) return reviews;
    return [...reviews].sort((a, b) => {
      const da = a.baby_age_months != null ? Math.abs(a.baby_age_months - babyAgeMonths) : Infinity;
      const db = b.baby_age_months != null ? Math.abs(b.baby_age_months - babyAgeMonths) : Infinity;
      return da - db;
    });
  }, [selectedProduct, babyAgeMonths]);
  // AI応答の残留Markdown（### / ** / *箇条書き）をアプリの表示形式（■/・）へ変換する。
  // プロンプトで禁止していても混入することがあるため、描画前の保険として通す。
  const formatAiText = (raw) => String(raw || '')
    .replace(/^#{1,6}\s*/gm, '■ ')          // 見出し → ■
    .replace(/^\s*[*-]\s+/gm, '・')          // 箇条書き記号 → ・
    .replace(/\*\*(.+?)\*\*/g, '$1')         // **太字** → 素のテキスト
    .replace(/\*\*/g, '')                    // 対になっていない ** の残骸を除去
    .replace(/■\s*(\d+)[.．]\s*/g, '■ ');   // 「■ 1. タイトル」の番号を除去

  const handleSendMessage = async () => {
    if (!userInput.trim()) return;
    const userText = userInput;
    const newMessages = [...chatMessages, { role: 'user', text: userText }];
    setChatMessages(newMessages);
    setUserInput("");
    setIsAiTyping(true);

    try {
      // 既存の検索結果があればそれを使う、なければユーザーの質問で検索する
      let contextProducts = searchResults.length > 0 ? searchResults : [];

      // ユーザー文章からカテゴリ／サブカテゴリを判定する。まずcategoryGenreMap（漢字・かな
      // 表記ゆらぎを網羅した手動キーワード表）を試し、ヒットしなければCATEGORY_TREE全体
      // （カテゴリ名・サブカテゴリ名の単純一致）にフォールバックする。
      const matched = categoryGenreMap.find(m => m.keywords.some(k => userText.includes(k)));
      const matchedTreeCat = !matched && CATEGORY_TREE.find(cat =>
        cat.name !== "すべて" && (
          userText.includes(cat.name) ||
          (cat.keyword && userText.includes(cat.keyword)) ||
          cat.subs?.some(s => userText.includes(typeof s === 'string' ? s : s.name))
        )
      );

      if (contextProducts.length === 0) {
        // まず自社キュレーションDB（dbProducts、起動時にロード済みで追加通信不要）を
        // カテゴリ／サブカテゴリ判定で検索する。ライブ楽天検索はユーザーの自然文を
        // そのままキーワードにするため失敗しやすく、ヒットしないと「商品データなし」の
        // 汎用回答に落ちてしまう。dbProductsは画像・評価も整備済みで信頼性が高いため、
        // ここでヒットすればライブ検索は行わない。
        let catName = matched?.category || matchedTreeCat?.name || null;
        let subName = matched?.subCategory || null;
        if (!subName && matchedTreeCat) {
          const subNode = matchedTreeCat.subs?.find(s => userText.includes(typeof s === 'string' ? s : s.name));
          subName = subNode ? (typeof subNode === 'string' ? subNode : subNode.name) : null;
        }

        if (catName) {
          let dbFiltered = dbProducts.filter(p =>
            p.category === catName || (catName === 'おむつ' && p.category === 'ゴミ箱・袋')
          );

          if (subName) {
            const strictSub = dbFiltered.filter(p => (p.subCategory || '').trim() === subName);
            if (strictSub.length >= 2) dbFiltered = strictSub;
          }

          const ng = NG_KEYWORDS.concat(CATEGORY_NG[catName] || []);
          dbFiltered = dbFiltered.filter(p => !ng.some(kw => (p.name || '').includes(kw)));

          const coreWords = CATEGORY_CORE_WORDS[catName] || [];
          if (coreWords.length > 0 && !subName) {
            const strictCore = dbFiltered.filter(p => coreWords.some(w => (p.name || '').includes(w)));
            if (strictCore.length >= 2) dbFiltered = strictCore;
          }

          contextProducts = dbFiltered
            .slice()
            .sort((a, b) => (b.rating || 0) - (a.rating || 0))
            .slice(0, 6);
        }
      }

      if (contextProducts.length === 0) {
        try {
          // 人気ランキング（ジャンル内の売れ筋）だけでは「厚手のおしり拭き」のような
          // 具体的な要望に応えられず無関係な商品が混ざるため、まずユーザーの文章その
          // ものでキーワード実検索（mode=batch）を行い、ヒットしない場合のみ
          // ジャンル別人気ランキングにフォールバックする。
          // 楽天APIキーはクライアントに渡さず、/api/rakuten (サーバー側プロキシ) を経由する
          const genreParam = (matched && !matched.skipGenre) ? `&genreId=${matched.genreId}` : '';
          const searchData = await fetch(`/api/rakuten?mode=batch&keyword=${encodeURIComponent(userText)}${genreParam}`)
            .then(r => r.json()).catch(() => ({ Items: [] }));
          let allItems = (searchData.Items || []).map(i => i.Item).filter(Boolean);

          if (allItems.length === 0) {
            const genreId = matched?.genreId ?? '100533';
            const res = await fetch(`/api/rakuten?mode=ranking&genreId=${genreId}`);
            const resData = await res.json();
            allItems = (resData.Items || []).map(i => i.Item).filter(Boolean);
          }

          let filtered = filterAccessories(allItems, item => item.itemName || '')
            .filter(item => !NG_KEYWORDS.some(kw => (item.itemName || '').includes(kw)));
          // カテゴリ固有語でさらに絞り込み（例: ベビーカー → ひざ掛け・ブランケットを除外）
          if (matched?.category) {
            const ng = CATEGORY_NG[matched.category] || [];
            if (ng.length > 0) filtered = filtered.filter(item => !ng.some(kw => (item.itemName || '').includes(kw)));
            const coreWords = CATEGORY_CORE_WORDS[matched.category] || [];
            if (coreWords.length > 0) {
              const strict = filtered.filter(item => coreWords.some(w => (item.itemName || '').includes(w)));
              if (strict.length >= 2) filtered = strict;
            }
          }
          contextProducts = (filtered.length > 0 ? filtered : allItems)
            .slice(0, 6)
            .map((item, i) => ({
              id: `chat-${i}-${Date.now()}`,
              name: cleanName(item.itemName),
              price: item.itemPrice,
              brand: item.shopName || '楽天市場',
              category: matched ? userText : 'ベビー用品',
              image: (item.mediumImageUrls?.[0]?.imageUrl || '').replace(/_ex=\d+x\d+/, '_ex=640x640'),
              rating: parseFloat(item.reviewAverage) || 4.0,
              reviews_count: 0,
              ai_analysis: null,
              shops: [{ shop_name: '楽天市場', shop_type: 'mall', lowest_price: item.itemPrice, url: item.affiliateUrl || item.itemUrl }]
            }))
            .filter(validateProduct);
        } catch (e) {
          console.error('Search/Ranking chat fetch failed:', e);
        }
      }

      let prompt;
      const isDiagnosis = userText.includes('診断');
      const isExpert = userText.includes('[商品詳細データ]');

      // マイベビー情報をコンテキストとして注入
      const babyContext = babyInfo && babyAgeLabel
        ? `【お子さま情報】${babyInfo.name ? `名前: ${babyInfo.name} / ` : ''}月齢: ${babyAgeLabel}${babyInfo.gender ? ` / 性別: ${babyInfo.gender}` : ''}\nこの月齢・状況に合った提案を心がけてください。\n\n`
        : '';

      if (isExpert) {
        prompt = `${babyContext}あなたはベビー用品のプロ購買コンサルタントです。提供された【商品詳細データ】を元に、以下の点に重点を置いて回答してください。
1. その商品の市場価値（他店と比較して安いか、買い時か）
2. 専門家から見たメリット・デメリット
3. どんなユーザーにおすすめか
決して嘘をつかず、具体的な数値（価格など）に言及して、ユーザーの決断を助けてください。

【回答フォーマット（厳守）】
- マークダウン記法は使用禁止（#の見出し、**太字**、*や-の箇条書きを出力しない）
- セクションの見出しは「■ タイトル：本文」の形式だけを使う
- 細かい列挙が必要なときは「・」で始める
- 全体で400字以内に簡潔にまとめる

【ユーザーからの相談】
${userText}`;
      } else if (isDiagnosis) {
        prompt = `${babyContext}あなたはベビー用品比較アプリ「HonestBaby」のAIコンサルタントです。
ユーザーは「5秒診断」を希望しています。以下の手順で厳格に進めてください。
1. まず明るく挨拶し、「どんなアイテム（ベビーカー、抱っこ紐など）をお探しですか？」と1つだけ質問してください。
2. その後、ライフスタイルや予算について1つずつ質問を投げてください。
3. 合計3つ程度の対話のあと、データベース ${JSON.stringify(dbProducts.slice(0, 10).map(p => p.name))} の中から最適なものを提案してください。
4. 回答は親しみやすく、かつプレミアムな印象を与えてください。

【ユーザーの入力】
${userText}`;
      } else if (contextProducts.length > 0) {
        const productList = contextProducts.slice(0, 6).map((p, i) => {
          const price = p.shops?.[0]?.lowest_price ?? p.price;
          return `${i + 1}. ${p.name}（${price ? price.toLocaleString() + '円' : '価格不明'}）`;
        }).join('\n');
        prompt = `${babyContext}あなたはベビー用品比較アプリ「HonestBaby」のAIコンサルタントです。

【絶対ルール】
- 必ず以下の【商品リスト】にある商品名だけを使ってください
- リストに存在しない商品名は絶対に作ってはいけません
- 2〜3個の商品を選び、各商品を「■ 商品名：おすすめ理由（1〜2文）」の形式で答えてください
- 「1番」「2番」のような番号参照は使わず、必ず商品名そのものを書いてください
- 絵文字は使わず、簡潔に友人のように温かく答えてください

【商品リスト】
${productList}

【ユーザーの質問】
${userText}

【回答例】
お探しですね。おすすめはこちらです。

■ ベビーカー〇〇：軽量で扱いやすく、人気の一台です。
■ 抱っこ紐△△：コスパが良く初心者にもおすすめです。

上記フォーマットで答えてください。リスト外の商品名は絶対に使わないでください。`;
      } else {
        prompt = `あなたはベビー用品アドバイザーです。
【絶対ルール】今回は商品データが取得できていません。以下を厳守してください：
- Aprica、Combi、Ergobaby、コンビ、西松屋など、いかなるブランド名・商品名も絶対に出さないこと
- 「〜がおすすめです」「〜を選ぶといいです」など具体的な推薦は禁止
- 選び方の一般的なポイントを2〜3文で、絵文字を使い友人のように答えること
ユーザーの質問: ${userText}`;
      }

      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });

      const data = await response.json();
      if (data.error) {
        setChatMessages([...newMessages, { role: 'assistant', text: `⚠️ エラー: ${data.error}` }]);
        return;
      }
      const aiText = data.text || "すみません、一時的にエラーが発生しました。もう一度お試しください。";

      // 商品カードは「AIが実際に言及した商品」だけに限定する。
      // 以前は言及ゼロでも検索結果を3件出すフォールバックがあり、
      // 商品詳細の質問（さらに聞く）に無関係なカードが付く原因になっていた。
      const mentionedProducts = isExpert ? [] : contextProducts.filter(p =>
        aiText.includes(p.name) || aiText.includes(p.name.slice(0, 15))
      );

      setChatMessages([...newMessages, { role: 'assistant', text: aiText, products: mentionedProducts.slice(0, 3) }]);
    } catch (e) {
      console.error("AI Chat Error:", e);
      setChatMessages([...newMessages, { role: 'assistant', text: `⚠️ ${e.message}` }]);
    } finally {
      setIsAiTyping(false);
    }
  };

  // --- 出産準備診断ハンドラ ---
  const DIAG_QUESTIONS = [
    {
      key: 'timing',
      question: 'お子さまはいつ頃生まれる予定ですか？',
      options: ['妊娠中（〜3ヶ月）', '妊娠中（3〜6ヶ月）', '妊娠中（6ヶ月〜）', 'すでに生まれた（0〜6ヶ月）', 'すでに生まれた（6ヶ月〜）']
    },
    {
      key: 'siblings',
      question: '上のお子さまはいますか？',
      options: ['いない（第1子）', 'いる（第2子以降）']
    },
    {
      key: 'home',
      question: 'ご自宅の環境はどちらですか？',
      options: ['マンション・アパート（エレベーターあり）', 'マンション・アパート（階段のみ）', '一戸建て', '実家に帰省予定']
    },
    {
      key: 'budget',
      question: 'ベビー用品の総予算感はどのくらいですか？',
      options: ['〜10万円（最小限で揃えたい）', '10〜20万円（標準的に揃えたい）', '20万円以上（しっかり揃えたい）']
    }
  ];

  const buildDiagCategories = (answers) => {
    const { timing, siblings, home, budget } = answers;
    const isPrenatalEarly = timing === '妊娠中（〜3ヶ月）' || timing === '妊娠中（3〜6ヶ月）';
    const isPrenatalLate = timing === '妊娠中（6ヶ月〜）';
    const isPrenatal = isPrenatalEarly || isPrenatalLate;
    const isNewborn = timing === 'すでに生まれた（0〜6ヶ月）';
    const isOlderBaby = timing === 'すでに生まれた（6ヶ月〜）';
    const isSecondChild = !!(siblings && siblings.includes('第2子'));
    const isHouse = !!(home && home.includes('一戸建て'));
    const isApartmentNoElevator = home === 'マンション・アパート（階段のみ）';
    const isParentsHome = home === '実家に帰省予定';
    const tightBudget = budget === '〜10万円（最小限で揃えたい）';
    const richBudget = budget === '20万円以上（しっかり揃えたい）';

    const items = [];
    const add = (category, priority, reason, details, timingLabel) =>
      items.push({ category, priority, reason, details, timingLabel });

    // --- おむつ ---
    add('おむつ', '必須',
      '退院直後から1日10回以上交換することも',
      tightBudget
        ? ['新生児用は1パックだけ（すぐサイズアウトするため買いすぎ注意）', 'お尻拭きを2〜3個']
        : ['新生児用1〜2パック＋Sサイズも少量試す', 'お尻拭き多めにストック', 'おむつ用ゴミ箱もあると匂い対策に◎'],
      isPrenatal ? '出産前に少量だけ準備' : '今すぐ必要');

    // --- ウェア ---
    add('ウェア', '必須',
      '汗をかきやすく1日に何度も着替えるため多めに',
      ['短肌着・コンビ肌着を3〜5枚ずつ', 'season（季節）に合わせたカバーオール', isSecondChild ? '上の子のお下がりが使えるかも確認を' : '退院時用のセレモニードレスも検討'],
      isPrenatal ? '出産前に準備' : '今すぐ必要');

    // --- お風呂用品 ---
    add('お風呂用品', '必須',
      '退院翌日から沐浴がスタート',
      ['ベビーバス（折りたたみ式が場所を取らずおすすめ）', '沐浴布・ベビー用ソープ・温度計', '保湿剤・綿棒'],
      '出産前に必ず準備');

    // --- 寝具・ベッド ---
    add('寝具・ベッド', '必須',
      '安全な睡眠環境づくりは最優先事項',
      isHouse || richBudget
        ? ['ベビーベッド or 添い寝用ベッドガード', '硬め・通気性のよいマットレス', '季節に合わせたスリーパー（掛け布団は窒息リスクで非推奨）']
        : ['コンパクトな添い寝用ベッドやベッドインベッド', '硬めのマットレス', 'スリーパー（掛け布団は避ける）'],
      isPrenatal ? '出産前に準備' : '早急に準備');

    // --- ミルク・授乳 ---
    add('ミルク・授乳', '必須',
      '母乳のみの予定でも哺乳瓶は備えておくと安心',
      ['哺乳瓶2〜3本＋洗浄ブラシ', '哺乳瓶の消毒グッズ（電子レンジ式が手軽）', '授乳クッション', isSecondChild ? '上の子の世話と両立しやすい授乳服も便利' : '母乳パッド・搾乳機（必要に応じて）'],
      isPrenatal ? '出産前に準備' : '今すぐ必要');

    // --- マタニティ（妊娠中のみ） ---
    if (isPrenatal) {
      add('マタニティ', '必須',
        isPrenatalEarly ? '体型の変化に備えて早めにチェックを' : '出産が近づく時期。入院準備も忘れずに',
        isPrenatalEarly
          ? ['マタニティウェア・下着', 'つわり対策グッズ', '母子手帳ケース']
          : ['産褥ショーツ・授乳しやすい服', '入院バッグの中身チェックリスト', '骨盤ベルト'],
        isPrenatalEarly ? '体調が落ち着いたら' : '臨月までに準備');
    }

    // --- 抱っこ紐 ---
    add('抱っこ紐', '必須',
      '新生児期から使える抱っこ紐があると外出も家事もぐっと楽に',
      isSecondChild
        ? ['上の子と手を繋ぎながら使える前向き抱っこタイプ', '新生児対応のインサート付きモデル']
        : ['新生児期から使えるインサート付きモデル', '腰ベルト付きで肩への負担が少ないもの'],
      isNewborn || isPrenatal ? '出産前後に準備' : '今すぐ必要');

    // --- ベビーカー ---
    if (isParentsHome) {
      add('ベビーカー', 'あると便利',
        '実家帰省中はレンタルサービスの利用も賢い選択',
        ['里帰り中は短期レンタルでコストを抑える', '帰宅後の生活動線に合わせて購入を検討'],
        '帰宅後に検討でOK');
    } else if (isApartmentNoElevator) {
      add('ベビーカー', '必須',
        '階段の昇り降りが多いため軽量タイプが必須',
        ['軽量・片手で畳めるB型タイプがおすすめ', '対面式が必要なら新生児期はA型も検討'],
        isPrenatal ? '出産前に準備' : '外出が増える前に');
    } else {
      add('ベビーカー', '必須',
        '生後1ヶ月健診以降の外出に向けて準備を',
        isHouse
          ? ['新生児期から使えるA型（対面式）', '将来的に使うB型（軽量型）も視野に']
          : ['コンパクトに収納できるB型タイプ', '新生児期はA型 or 抱っこ紐で代用も可'],
        isPrenatal ? '出産前に準備' : '1ヶ月健診までに');
    }

    // --- 安全グッズ ---
    if (isSecondChild || isHouse) {
      add('安全グッズ', '必須',
        isSecondChild ? '上の子のいたずら・誤飲対策も同時に必要' : '一戸建ては階段・段差の対策が特に重要',
        ['コンセントカバー・コーナーガード', '階段ゲート・ベビーフェンス', '上の子がいるなら誤飲しやすい小物の管理を見直し'],
        isOlderBaby ? '今すぐ必要' : '寝返り・ハイハイが始まる前に');
    } else {
      add('安全グッズ', 'あると便利',
        '動き始める生後5〜6ヶ月頃までに準備しておくと安心',
        ['コンセントカバー', '家具の角を保護するコーナーガード', 'ベビーモニター（見守りカメラ）'],
        '生後5ヶ月頃までに');
    }

    // --- 車用品 ---
    if (isHouse || home === 'マンション・アパート（エレベーターあり）' || isParentsHome) {
      add('車用品', '必須',
        'チャイルドシートの装着は法律上の義務（退院時から必要）',
        ['新生児から使えるチャイルドシート（回転式は乗せ降ろしが楽）', '車用サンシェード', isParentsHome ? '帰省の移動手段が車なら退院前に取り付け確認を' : null].filter(Boolean),
        '退院前に必ず準備');
    }

    // --- 離乳食・食器 ---
    if (isOlderBaby || richBudget) {
      add('離乳食・食器', '必須',
        '生後5〜6ヶ月頃から離乳食デビューの時期',
        ['ベビーチェア・ハイチェア', '離乳食用の食器・スプーン', 'ブレンダー・調理セット（手作り派の場合）'],
        '今すぐ準備して問題なし');
    } else if (isNewborn) {
      add('離乳食・食器', 'あると便利',
        'まだ先だが、ベビーチェアは早めに見ておくと選びやすい',
        ['ベビーチェア（テーブル取り付け式は場所を取らない）', '離乳食用の食器セット'],
        '生後5ヶ月頃を目安に');
    }

    // --- おもちゃ ---
    if (!tightBudget) {
      add('おもちゃ', 'あると便利',
        isNewborn || isOlderBaby ? '月齢に合わせて視覚・聴覚を刺激するおもちゃを' : '新生児期はガラガラ・メリーなどシンプルなものから',
        richBudget
          ? ['メリー・ジム（プレイマット一体型も人気）', '歯がため・ガラガラ', '月齢に応じた知育玩具を段階的に']
          : ['ガラガラ・布絵本などシンプルなものから', 'プレイマット'],
        isOlderBaby ? '今すぐ取り入れてOK' : '生後2〜3ヶ月頃から');
    }

    return items;
  };

  const runDiagnosis = async (answers) => {
    setIsDiagLoading(true);
    setDiagResult(null);
    try {
      const categories = buildDiagCategories(answers);

      const results = await Promise.all(
        categories.map(async (item) => {
          const { data: products } = await supabase
            .from('products')
            .select('id, name, image, price, rating, shops')
            .eq('category', item.category)
            .or('is_blocked.is.null,is_blocked.eq.false')
            .order('popularity_rank', { ascending: true })
            .limit(3);
          return { ...item, products: products || [] };
        })
      );
      setDiagResult(results);
      try {
        const saved = { answers, result: results, savedAt: Date.now() };
        localStorage.setItem('honestBabyDiagResult', JSON.stringify(saved));
        setSavedDiagResult(saved);
      } catch { /* localStorage unavailable */ }
    } catch (e) {
      console.error('Diagnosis error:', e);
      setDiagResult([]);
    } finally {
      setIsDiagLoading(false);
    }
  };

  // --- 記事エディタ商品検索 ---
  const searchProductsForArticle = async (q) => {
    if (!q.trim()) { setProductSearchResults([]); return; }
    setProductSearchLoading(true);
    const keywords = q.trim().split(/\s+/).filter(Boolean);
    let query = supabase
      .from('products')
      .select('id, name, category')
      .neq('is_blocked', true)
      .limit(8);
    for (const kw of keywords) {
      query = query.ilike('name', `%${kw}%`);
    }
    const { data } = await query;
    setProductSearchResults(data || []);
    setProductSearchLoading(false);
  };

  const insertProductLink = (product) => {
    const link = `[${product.name}](/product/${product.id})`;
    const el = contentTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const scrollTop = el.scrollTop;
    const current = articleForm.content;
    const next = current.slice(0, start) + link + current.slice(end);
    setArticleForm(prev => ({ ...prev, content: next }));
    setProductSearchQuery('');
    setProductSearchResults([]);
    setTimeout(() => {
      el.focus();
      const pos = start + link.length;
      el.setSelectionRange(pos, pos);
      el.scrollTop = scrollTop;
    }, 0);
  };

  // 管理者: 全購読者へのPush一斉配信（セール告知等）。
  // 開催中セールがあればその告知文をデフォルトとして提案する。
  const sendBroadcastPush = async () => {
    const password = getAdminPassword();
    if (!password) return;
    const sale = activeSale;
    const title = window.prompt(
      '通知タイトル',
      sale ? `${sale.name}が${saleStatusLabel(sale)}です🔥` : 'HonestBabyからのお知らせ'
    );
    if (!title) return;
    const message = window.prompt(
      '通知本文',
      sale ? 'おむつ・ミルクの買いだめ時。セール価格が本当に安いか、買い時ガイドでチェック！' : ''
    );
    if (!message) return;
    const url = window.prompt('タップ時に開くURL（パス）', sale ? '/sale' : '/');
    if (url === null) return;
    if (!window.confirm(`全購読者に送信します。よろしいですか？\n\n${title}\n${message}\n→ ${url}`)) return;
    try {
      const res = await fetch('/api/admin-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, title, message, url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.status);
      alert(`送信完了: ${data.sent}件成功 / ${data.failed}件失敗（購読切れ${data.cleaned}件を削除）`);
    } catch (e) {
      alert('送信に失敗しました: ' + e.message);
    }
  };

  // Amazon Creators API のキー設定・開通状況を診断（?admin=1 → 🔍 Amazon診断）。
  // パスワードは x-admin-pass ヘッダで送るためURLの特殊文字問題が起きない。
  const diagnoseAmazon = async () => {
    const password = getAdminPassword();
    if (!password) return;
    try {
      const res = await fetch('/api/amazon?diag=1', { headers: { 'x-admin-pass': password } });
      if (res.status === 401) {
        alert('管理者パスワードが一致しませんでした。\nVercelの ADMIN_PASSWORD と同じ値か確認してください。');
        try { sessionStorage.removeItem('honestBabyAdminPassword'); } catch { }
        return;
      }
      const d = await res.json();
      let verdict;
      if (!d.configured) {
        verdict = '❌ キー未反映\nVercelに AMZ_CREATORS_CLIENT_ID / AMZ_CREATORS_CLIENT_SECRET が設定されていないか、再デプロイがまだです。';
      } else if (!d.tokenOk) {
        verdict = `⚠️ キーの値が誤り（token ${d.tokenStatus}）\nシークレットを再作成して設定し直してください。`;
      } else if (d.eligible) {
        verdict = `🎉 開通済み！実価格表示が有効です（取得 ${d.itemCount} 件）`;
      } else {
        verdict = `✅ キー設定は成功。\nあとは「売上10件/30日」の条件待ちです（正常な休眠状態）。\nsearchItems: ${d.itemsStatus}`;
      }
      alert(`Amazon Creators API 診断\n\n${verdict}\n\n[詳細] ${JSON.stringify(d)}`);
    } catch (e) {
      alert('診断に失敗しました: ' + e.message);
    }
  };

  // --- セール管理（?admin=1 → 🛍 セール管理） ---
  const EMPTY_SALE_FORM = { id: null, shop: 'rakuten', name: '', short_name: '', start_at: '', main_start_at: '', end_at: '', period_label: '' };
  const [showSaleAdmin, setShowSaleAdmin] = useState(false);
  const [saleAdminList, setSaleAdminList] = useState([]);
  const [saleForm, setSaleForm] = useState(EMPTY_SALE_FORM);

  // --- セール特集「注目商品」(sale_picks) 管理 ---
  // Amazonは価格を自動取得できないため、既存の自サイト商品を検索して選び、
  // Amazonの現在価格・URLだけ手入力する（楽天/Yahoo価格・90日推移は既存データを使う）。
  const [picksList, setPicksList] = useState([]);
  const [pickSearchQuery, setPickSearchQuery] = useState('');
  const [pickSearchResults, setPickSearchResults] = useState([]);
  const [pickSearchLoading, setPickSearchLoading] = useState(false);
  const [pickSelectedProduct, setPickSelectedProduct] = useState(null);
  const [pickAmazonUrl, setPickAmazonUrl] = useState('');
  const [pickAmazonPrice, setPickAmazonPrice] = useState('');
  const [pickEditingId, setPickEditingId] = useState(null);

  const callSalePicksApi = async (payload) => {
    const res = await fetch('/api/admin-sale-picks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: getAdminPassword(), ...payload }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || res.status);
    return data;
  };

  const loadPicks = async (saleId) => {
    if (!saleId) { setPicksList([]); return; }
    try {
      const data = await callSalePicksApi({ action: 'list', sale_id: saleId });
      setPicksList(data.picks || []);
    } catch (e) { alert('注目商品の取得に失敗: ' + e.message); }
  };

  const resetPickForm = () => {
    setPickEditingId(null);
    setPickSelectedProduct(null);
    setPickSearchQuery('');
    setPickSearchResults([]);
    setPickAmazonUrl('');
    setPickAmazonPrice('');
  };

  // 商品名のあいまい検索（記事エディタの商品検索と同じ ilike パターン）
  const searchPickProducts = async (q) => {
    if (!q.trim()) { setPickSearchResults([]); return; }
    setPickSearchLoading(true);
    const keywords = q.trim().split(/\s+/).filter(Boolean);
    let query = supabase
      .from('products')
      .select('id, name, category, image_url')
      .neq('is_blocked', true)
      .is('canonical_id', null)
      .limit(8);
    for (const kw of keywords) query = query.ilike('name', `%${kw}%`);
    const { data } = await query;
    setPickSearchResults(data || []);
    setPickSearchLoading(false);
  };

  const savePick = async () => {
    if (!saleForm.id) { alert('先にセールを登録・選択してください'); return; }
    if (!pickSelectedProduct) { alert('商品を選択してください'); return; }
    if (!pickAmazonUrl.trim()) { alert('AmazonのURLを入力してください'); return; }
    if (!(Number(pickAmazonPrice) > 0)) { alert('Amazonの現在価格を入力してください'); return; }
    try {
      await callSalePicksApi({
        action: 'save',
        id: pickEditingId || undefined,
        sale_id: saleForm.id,
        product_id: pickSelectedProduct.id,
        amazon_url: pickAmazonUrl.trim(),
        amazon_price: Number(pickAmazonPrice),
      });
      resetPickForm();
      await loadPicks(saleForm.id);
    } catch (e) { alert('保存に失敗: ' + e.message); }
  };

  const deletePick = async (id) => {
    if (!window.confirm('この注目商品を削除しますか？')) return;
    try {
      await callSalePicksApi({ action: 'delete', id });
      await loadPicks(saleForm.id);
    } catch (e) { alert('削除に失敗: ' + e.message); }
  };

  const callSaleAdminApi = async (payload) => {
    const res = await fetch('/api/admin-sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: getAdminPassword(), ...payload }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || res.status);
    return data;
  };

  const openSaleAdmin = async () => {
    if (!getAdminPassword()) return;
    setShowSaleAdmin(true);
    try {
      const data = await callSaleAdminApi({ action: 'list' });
      setSaleAdminList(data.sales || []);
    } catch (e) { alert('一覧の取得に失敗: ' + e.message); }
  };

  // ISO ⇄ datetime-local（端末ローカル時刻）変換
  const isoToLocalInput = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  const saveSaleForm = async () => {
    if (!saleForm.name || !saleForm.start_at || !saleForm.end_at) { alert('セール名・開始・終了は必須です'); return; }
    const toIso = (v) => (v ? new Date(v).toISOString() : null);
    try {
      await callSaleAdminApi({
        action: 'save',
        id: saleForm.id || undefined,
        shop: saleForm.shop,
        name: saleForm.name,
        short_name: saleForm.short_name,
        start_at: toIso(saleForm.start_at),
        main_start_at: toIso(saleForm.main_start_at),
        end_at: toIso(saleForm.end_at),
        period_label: saleForm.period_label,
      });
      setSaleForm(EMPTY_SALE_FORM);
      const data = await callSaleAdminApi({ action: 'list' });
      setSaleAdminList(data.sales || []);
      await reloadSales();
      alert('保存しました。バナー・バッジ・/sale ページに反映されます。');
    } catch (e) { alert('保存に失敗: ' + e.message); }
  };

  const deleteSaleRow = async (id) => {
    if (!window.confirm('このセールを削除しますか？')) return;
    try {
      await callSaleAdminApi({ action: 'delete', id });
      const data = await callSaleAdminApi({ action: 'list' });
      setSaleAdminList(data.sales || []);
      await reloadSales();
    } catch (e) { alert('削除に失敗: ' + e.message); }
  };

  // --- 記事管理ハンドラ ---
  const articleAdminCall = async (action, params = {}) => {
    const res = await fetch('/api/admin-article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, password: articleAdminPassword, ...params })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'エラー');
    return data;
  };

  const openArticleAdmin = async () => {
    setShowArticleAdmin(true);
    setArticleAdminAuthed(false);
    setArticleAdminPassword('');
    setArticleAdminError('');
    setArticleAdminView('list');
  };

  const handleArticleAuth = async () => {
    try {
      const data = await articleAdminCall('list');
      setArticleList(data.articles || []);
      setArticleAdminAuthed(true);
      setArticleAdminError('');
    } catch (e) {
      setArticleAdminError(e.message);
    }
  };

  const handleArticleSave = async (published) => {
    setArticleSaving(true);
    try {
      await articleAdminCall('save', { ...articleForm, published });
      const data = await articleAdminCall('list');
      setArticleList(data.articles || []);
      setArticleAdminView('list');
      setArticleForm({ slug: '', title: '', meta_description: '', content: '', published: true });
    } catch (e) {
      alert(e.message);
    } finally {
      setArticleSaving(false);
    }
  };

  const handleArticleToggle = async (id, published) => {
    try {
      await articleAdminCall('toggle', { id, published });
      setArticleList(prev => prev.map(a => a.id === id ? { ...a, published } : a));
    } catch (e) {
      alert(e.message);
    }
  };

  const handleArticleDelete = async (id) => {
    if (!window.confirm('この記事を削除しますか？')) return;
    try {
      await articleAdminCall('delete', { id });
      setArticleList(prev => prev.filter(a => a.id !== id));
    } catch (e) {
      alert(e.message);
    }
  };

  const handleArticleEdit = async (a) => {
    try {
      const res = await articleAdminCall('get', { id: a.id });
      const full = res.article;
      setArticleForm({
        slug: full.slug || '',
        title: full.title || '',
        meta_description: full.meta_description || '',
        content: full.content || '',
        published: full.published ?? true,
      });
      setArticleAdminView('edit');
    } catch (e) {
      alert('記事の読み込みに失敗しました: ' + e.message);
    }
  };

  // --- 新機能: レビュー投稿ハンドラ ---
  const submitReview = async () => {
    // タグだけでも投稿可能（30秒レビュー）
    if ((!reviewForm.content.trim() && reviewForm.tags.length === 0) || !selectedProduct) return;
    if (!user) {
      alert("口コミを投稿するにはGoogleアカウントでログインしてください。\nマイページからログインできます。");
      return;
    }
    setIsSubmittingReview(true);

    try {
      // 口コミはDBの商品に付ける。検索から取り込んだ商品は _siteId がDBのID。
      // （商品の追加はサーバーの取り込みAPIだけが行う。ブラウザからは書けない）
      let productId = selectedProduct._siteId || selectedProduct.id;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId);
      if (!isUuid) {
        const code = siteCode(selectedProduct.rakuten_item_code
          || String(selectedProduct.id).replace(/^ranking-/, ''));
        const { data: found } = await supabase
          .from('products').select('id').eq('rakuten_item_code', code).limit(1);
        productId = found?.[0]?.id;
        if (!productId) {
          alert("この商品はまだ登録中のため、口コミを投稿できません。別の商品でお試しください。");
          return;
        }
      }

      // Googleアカウントの本名やメールアドレスを公開しない
      const displayName = 'HonestBabyユーザー';

      // 写真アップロード（あれば）
      let uploadedImageUrl = null;
      if (reviewPhotoFile) {
        const path = `${user.id}/${Date.now()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from('review-photos')
          .upload(path, await toPublicPhoto(reviewPhotoFile), { cacheControl: '3600', upsert: false, contentType: 'image/jpeg' });
        if (!uploadError) {
          const { data: urlData } = supabase.storage.from('review-photos').getPublicUrl(path);
          uploadedImageUrl = urlData.publicUrl;
        }
      }

      // SupabaseにINSERT
      const { data, error } = await supabase
        .from('reviews')
        .insert([{
          product_id: productId,
          rating: reviewForm.rating,
          comment: reviewForm.content,
          tags: reviewForm.tags,
          user_id: user.id, // 「役に立った」Push通知の宛先に使う
          user_name: displayName,
          image_url: uploadedImageUrl,
          baby_age_months: babyAgeMonths,
        }])
        .select();

      if (error) throw error;

      if (data && data.length > 0) {
        const newReview = {
          ...data[0],
          user: data[0].user_name,
          date: new Date(data[0].created_at).toLocaleDateString()
        };

        const updatedProduct = {
          ...selectedProduct,
          id: productId, // UUIDに更新
          honestReviews: [newReview, ...(selectedProduct.honestReviews || [])]
        };

        setSelectedProduct(updatedProduct);
        setDbProducts(prev => prev.map(p => p.id === updatedProduct.id || p.id === selectedProduct.id ? updatedProduct : p));

        setIsReviewFormOpen(false);
        setReviewForm({ rating: 5, content: "", tags: [] });
        setReviewPhotoFile(null);
        setReviewPhotoPreview(null);
        markReviewPromptDone(productId, selectedProduct.id); // 投稿済み商品は促しカードに出さない
        alert("口コミを投稿しました！ありがとうございます。");
      }
    } catch (e) {
      console.error("レビュー投稿エラー:", e);
      alert(e?.code === '23505'
        ? "この商品にはすでに口コミを投稿済みです。"
        : "投稿に失敗しました。時間をおいて再度お試しください。");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // --- 共通コンポーネント ---

  const openProduct = async (product) => {
    // 1. 画面遷移を最優先で実行（もっさり感を解消）
    setSelectedProduct(product);
    // SPA内ではモーダル表示を維持しつつURLだけ更新（直リンク・共有用）。
    // /product/[id] への実遷移はSSRページ（Google・直アクセス向け）が担う。
    // ただしremote-始まりのIDはDB未登録の一時商品（AIフォールバック検索結果）のため、
    // SSRページが存在せず404になる。URL書き換え・共有リンクの対象から除外する。
    // 取り込み済み(検索商品)は自サイトの正規ページID(UUID)を使う。
    const persistedId = product._siteId
      || (!String(product.id).startsWith('remote-') ? product.id : null);
    if (persistedId && typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/product/${encodeURIComponent(persistedId)}`);
    }

    setRecentlyViewed(prev => {
      const filtered = prev.filter(p => p.id !== product.id);
      return [{ id: product.id, name: product.name, image: product.image, price: product.price, rating: product.rating, viewedAt: Date.now() }, ...filtered].slice(0, 10);
    });

    // 2. 口コミデータなどはバックグラウンドで非同期に取得
    try {
      // 2単語でより正確に検索
      const nameParts = product.name.split(/[\s　]+/);
      const query = nameParts.length > 1 ? `${nameParts[0]} ${nameParts[1]}` : nameParts[0];
      const { data } = await supabase
        .from('products')
        .select('*, honestReviews:reviews(*)')
        .ilike('name', `%${query}%`)
        .limit(1)
        .single();
      
      if (data) {
        setSelectedProduct(prev => {
          if (!prev || prev.id !== product.id) return prev;
          return {
            ...prev,
            honestReviews: (data.honestReviews || []).map(r => ({ ...r, user: r.user_name, date: new Date(r.created_at).toLocaleDateString() }))
          };
        });
      }
    } catch (e) {
      console.warn('Background fetch error:', e);
    }
  };

  // 共有先URLを決定する。
  //  - DB商品: 自サイトの正規商品ページ（SEO・ブランド面で有利）
  //  - remote(検索の一時商品): DBに無く /product/[id] が404になるため、実際の出品URLを共有
  const getShareUrl = () => {
    if (!selectedProduct) return 'https://honestbaby-care.com/';
    // 取り込み済み(検索商品)は自サイトの正規ページ(UUID)を使う。
    if (selectedProduct._siteId) {
      return `https://honestbaby-care.com/product/${selectedProduct._siteId}`;
    }
    if (!String(selectedProduct.id).startsWith('remote-')) {
      return `https://honestbaby-care.com/product/${encodeURIComponent(selectedProduct.id)}`;
    }
    // 未取り込みのremote商品は404を避け、実際の出品URLを共有する。
    const listingUrl = (selectedProduct.shops || [])
      .map(s => s.url || (s.sellers || [])[0]?.url)
      .find(Boolean);
    return listingUrl || 'https://honestbaby-care.com/';
  };

  // --- 新機能: URL共有ハンドラ ---
  const handleShare = async () => {
    if (!selectedProduct) return;
    const shareUrl = getShareUrl();
    const shareData = {
      title: `HonestBaby | ${selectedProduct.name}`,
      text: `${selectedProduct.name}をHonestBabyでチェック！`,
      url: shareUrl
    };

    if (navigator.share) {
      try { await navigator.share(shareData); } catch (e) { console.warn('Share failed:', e); }
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
        alert('リンクをコピーしました！');
      } catch (e) {
        alert('共有に失敗しました。');
      }
    }
  };

  const closeProduct = () => {
    setSelectedProduct(null);
    setExpandedMall(null);
    setReviewTab('honest');
    try { sessionStorage.removeItem('honestBabyOpenProduct'); } catch { }
    if (typeof window !== 'undefined') window.history.replaceState(null, '', '/');
    // アプリのホーム画面は使っていない（ホームはSSRの「底値チェッカー」）。ホームの上で商品を閉じたら新しいホームへ
    if (activeTab === 'home' && typeof window !== 'undefined') window.location.href = '/';
  };

  // --- 各画面レンダリング ---

  const renderHome = () => {
    if (dbError) {
      return (
        <div className="bg-[#FFF5F5] border border-[#F2ABAC] p-10 rounded-[3rem] text-center my-10 animate-in fade-in zoom-in duration-500">
          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm border border-[#FFEBEB]">
            <Info className="w-8 h-8 text-[#F2ABAC]" />
          </div>
          <h3 className="font-serif font-black text-[#5A4C4C] text-xl mb-3">接続エラー</h3>
          <p className="text-xs text-[#8E8282] mb-8 leading-relaxed font-bold px-4">
            データベースとの接続に失敗しました。<br />
            Vercelの環境変数（URLとKey）に間違いがないか、<br />
            末尾に不要なスラッシュがないか再確認してください。
          </p>
          <div className="bg-white/50 p-4 rounded-2xl mb-8 text-left border border-[#F4EFEB]">
            <p className="text-[10px] font-black text-[#A5A19E] uppercase tracking-tighter mb-1">Error Detail:</p>
            <code className="text-[10px] text-[#F2ABAC] break-all leading-tight font-mono">{dbError}</code>
          </div>
          <button onClick={() => window.location.reload()} className="bg-[#7B8E76] px-10 py-4 rounded-full text-xs font-black text-white shadow-lg active:scale-95 transition-all">
            再読み込みして確認
          </button>
        </div>
      );
    }

    if (dbLoading) {
      return (
        <div className="flex flex-col items-center py-32 text-[#A5A19E] animate-in fade-in duration-700">
          <div className="w-10 h-10 border-4 border-[#F2ABAC]/20 border-t-[#F2ABAC] rounded-full animate-spin mb-6"></div>
          <div className="space-y-2 text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#F2ABAC]/60">Loading</p>
            <p className="text-xs font-bold text-[#A5A19E]">データを読み込んでいます...</p>
          </div>
        </div>
      );
    }

    let filtered = dbProducts
      .filter(p => {
        const code = p.id.replace(/^(ranking|product)-/, '');
        if (blocklist.has(code)) return false;
        // ギフトセットはギフトページ専用。「すべて」ホームには表示しない
        if (selectedCategory === "すべて" && p.category === "ギフトセット") return false;
        // レンタルは専用コーナーで表示するため、「すべて」の通常ランキングには重複表示しない
        if (selectedCategory === "すべて" && p.category === "レンタル") return false;
        // ゴミ箱・袋はDBではカテゴリ"ゴミ箱・袋"で保存されるが、UIではおむつのサブカテゴリとして扱う
        const matchCat = selectedCategory === "すべて"
          || p.category === selectedCategory
          || (selectedCategory === "おむつ" && p.category === "ゴミ箱・袋");
        const matchSub = selectedSubCategory === "すべて"
          || (p.subCategory || '').trim() === selectedSubCategory.trim();
        // おむつのサイズは商品名から判定して絞り込む（DBに sub_sub_category 列が無いため）
        const matchSubSub = productMatchesSubSub(p, selectedSubSubCategory, selectedCategory);
        return matchCat && matchSub && matchSubSub;
      });

    // 並び順（標準）。以前は rating の降順だけだったため、レビュー3件の★5.00が
    // ホーム1位に立ち、トマトペーストのような商品が上位に並んでいた。
    // 需要スコア（満足度＋レビュー数＋モール人気順）で並べ、
    // 「すべて」のホームでは足切りとカテゴリ/ブランドの偏り解消も行う。
    // カテゴリ選択中は足切りを行わない（ニッチなサブカテゴリが空になるため）。
    // 月齢を渡すと、その時期に必要なカテゴリが上位に来る（Phase 3）。
    // プロフィール未登録なら null で、全員向けの並びのまま。
    filtered = rankForPickup(filtered, {
      isHome: selectedCategory === "すべて",
      ageMonths: babyAgeMonths,
    });

    // カテゴリ選択中でDBにデータがない、またはリモート検索結果がある場合
    const showRemote = remoteProducts.length > 0 || isRemoteLoading;

    const applySortOrder = (arr) => {
      // 「評価順」もベイズ平均で並べる。生の rating だとレビュー1〜3件の
      // ★5.00が常に上に来てしまい、評価順として役に立たないため。
      if (sortOrder === "popular")
        return [...arr].sort((a, b) => bayesianRating(b) - bayesianRating(a));
      if (sortOrder === "price_asc")
        return [...arr].sort((a, b) => (a.price || getLowestPrice(a.shops) || 0) - (b.price || getLowestPrice(b.shops) || 0));
      if (sortOrder === "price_desc")
        return [...arr].sort((a, b) => (b.price || getLowestPrice(b.shops) || 0) - (a.price || getLowestPrice(a.shops) || 0));
      return arr;
    };

    return (
      <div className="animate-in fade-in duration-500">
        {/* ─── 検索ショートカット（すでに欲しい商品が決まっている人向けの最短動線） ─── */}
        <button
          type="button"
          onClick={() => setActiveTab('search')}
          className="w-full flex items-center gap-2.5 bg-white border border-[#F4EFEB] rounded-full px-4 py-3.5 mb-5 shadow-[0_4px_14px_rgba(90,76,76,0.05)] active:scale-[0.98] transition-transform text-left"
        >
          <Search className="w-4 h-4 text-[#A5A19E] flex-shrink-0" />
          <span className="text-xs font-bold text-[#A5A19E] flex-1">ブランド・型番・商品名で検索</span>
        </button>

        {/* ─── 開催中のセールバナー（Amazonのセール中は買いライン早見表へ直接） ─── */}
        <SaleHeroBanner sale={activeSale} className="mb-4" />
        <ChristmasBanner className="mb-4" />

        {/* ─── 消耗品の単価比較（このサイトの主力。最初の画面で見せる） ─── */}
        <div className="bg-gradient-to-br from-[#F3F7F1] to-[#EAF1E8] border border-[#CFDDCC] rounded-[1.75rem] p-4 mb-4">
          <p className="text-sm font-black text-[#5A4C4C] mb-1">
            <span className="bg-[#7B8E76] text-white text-[10px] font-black px-2 py-0.5 rounded-full mr-2">毎日更新</span>
            いま一番安いショップがわかる
          </p>
          <p className="text-[11px] font-bold text-[#8E8282] mb-3">楽天とYahoo!の出品を、1枚・100gあたりの単価で比較</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { href: '/omutsu', label: 'おむつ', sub: '1枚あたり' },
              { href: '/oshirifuki', label: 'おしりふき', sub: '1枚あたり' },
              { href: '/milk', label: '粉ミルク', sub: '100gあたり' },
            ].map((c) => (
              <a
                key={c.href}
                href={c.href}
                className="bg-white border border-[#CFDDCC] rounded-2xl px-2 py-3 text-center active:scale-95 transition-transform"
              >
                <span className="block text-xs font-black text-[#5F7359]">{c.label}</span>
                <span className="block text-[9.5px] font-bold text-[#A5A19E] mt-0.5 whitespace-nowrap">{c.sub} →</span>
              </a>
            ))}
          </div>
        </div>

        {/* ─── 値下げ速報バナー（/deals へ・回遊/再訪の起点） ─── */}
        <a
          href="/deals"
          className="flex items-center justify-between bg-gradient-to-br from-[#FFF3E8] to-[#FFE9D6] border border-[#F5D5B8] rounded-[1.75rem] px-5 py-4 mb-4 active:scale-[0.99] transition-transform"
        >
          <span className="text-sm font-black text-[#5A4C4C]">
            <span className="bg-[#E8894A] text-white text-[10px] font-black px-2 py-0.5 rounded-full mr-2">値下げ速報</span>
            価格推移から「今が買い時」の商品
          </span>
          <span className="text-xs font-black text-[#E8894A] whitespace-nowrap ml-2">見る →</span>
        </a>

        {/* ─── 通知オプトインの案内カード（未購読・未却下のときだけ） ─── */}
        {pushStatus === 'off' && !pushPromptDismissed && (
          <div className="flex items-center gap-3 bg-[#FFF9E6] border border-[#F2E3AE] rounded-[1.75rem] p-4 mb-4">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-[#D4AF37] flex-shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-[#5A4C4C] leading-snug">セール・値下げ情報を通知で受け取る</p>
              <p className="text-[10px] font-bold text-[#A5A19E] mt-0.5">プライムデーなどの買い時を見逃しません</p>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={enablePush}
                  className="bg-[#D4AF37] text-white text-[11px] font-black px-4 py-1.5 rounded-full active:scale-95 transition-transform"
                >
                  受け取る
                </button>
                <button onClick={dismissPushPrompt} className="text-[11px] font-bold text-[#A5A19E] px-2">
                  今はしない
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─── 口コミ投稿の促しカード（7日以上前に見た商品・1件だけ） ─── */}
        {reviewPromptItem && (
          <div className="flex items-center gap-3 bg-[#FFF9E6] border border-[#F2E3AE] rounded-[1.75rem] p-4 mb-6">
            <img
              src={getProxiedImage(reviewPromptItem.image, 'card')}
              alt={reviewPromptItem.name}
              className="w-14 h-14 object-cover rounded-xl flex-shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-[#5A4C4C] leading-snug line-clamp-1">{reviewPromptItem.name}</p>
              <p className="text-[11px] font-bold text-[#B8933D] mt-0.5">使ってみてどうでしたか？30秒で口コミを書けます</p>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => {
                    openProduct(reviewPromptItem);
                    setIsReviewFormOpen(true);
                  }}
                  className="bg-[#7B8E76] text-white text-[11px] font-black px-4 py-1.5 rounded-full active:scale-95 transition-transform"
                >
                  口コミを書く
                </button>
                <button
                  onClick={() => markReviewPromptDone(reviewPromptItem.id)}
                  className="text-[11px] font-bold text-[#A5A19E] px-2"
                >
                  あとで
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─── クイックアクセスタイル（モバイル専用・AIコンサル / 出産準備診断 / Yahoo!お得情報 / 記事・コラム） ─── */}
        <div className="grid grid-cols-2 gap-3 mb-6 lg:hidden">
          <div
            className="bg-[#FFF5F5] rounded-[1.75rem] p-4 relative overflow-hidden shadow-sm active:scale-[0.98] transition-transform border border-[#FFEBEB] cursor-pointer flex flex-col justify-between min-h-[8.5rem]"
            onClick={() => setActiveTab('ai')}
          >
            <div className="bg-white p-1.5 rounded-full shadow-sm w-fit"><Sparkles className="w-4 h-4 text-[#F2ABAC]" /></div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-[#F2ABAC] mb-1">AI Concierge</p>
              <p className="text-sm font-black text-[#5A4C4C] leading-tight">AIに相談する</p>
            </div>
            <Bot className="absolute right-2 bottom-2 w-14 h-14 text-[#F2ABAC] opacity-10 rotate-12" />
          </div>

          <div
            className="bg-[#EBF0EA] rounded-[1.75rem] p-4 relative overflow-hidden shadow-sm active:scale-[0.98] transition-transform border border-[#D4DDD2] cursor-pointer flex flex-col justify-between min-h-[8.5rem]"
            onClick={() => {
              if (savedDiagResult) {
                setDiagAnswers(savedDiagResult.answers || {});
                setDiagResult(savedDiagResult.result || []);
                setDiagStep(DIAG_QUESTIONS.length);
              } else {
                setDiagStep(0);
                setDiagAnswers({});
                setDiagResult(null);
              }
              setShowDiagModal(true);
            }}
          >
            <div className="bg-white p-1.5 rounded-full shadow-sm w-fit"><Baby className="w-4 h-4 text-[#7B8E76]" /></div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-[#7B8E76] mb-1">診断機能</p>
              <p className="text-sm font-black text-[#5A4C4C] leading-tight">
                {savedDiagResult ? 'あなたの準備リスト' : '出産準備リスト診断'}
              </p>
            </div>
            <Baby className="absolute right-2 bottom-2 w-14 h-14 text-[#7B8E76] opacity-10 rotate-12" />
          </div>

          {(() => {
            const todayEvents = getYahooSaleEvents(new Date(), 3).filter(e => e.isToday);
            if (!todayEvents.length) return null;
            const ev = todayEvents[0];
            return (
              <div className="bg-[#FFF3E8] border border-[#FFD9B5] rounded-[1.75rem] p-4 relative overflow-hidden shadow-sm flex flex-col justify-between min-h-[8.5rem]">
                <ShoppingBag className="w-6 h-6 text-[#E07A30]" strokeWidth={2.5} />
                <div>
                  <p className="text-[9px] font-black text-[#E07A30] uppercase tracking-wider mb-1">Yahoo!お得情報</p>
                  <p className="text-sm font-black text-[#5A4C4C] leading-tight truncate">{ev.name}</p>
                  <p className="text-[10px] text-[#A5A19E] font-bold mt-0.5">ポイント{ev.bonus}還元</p>
                </div>
              </div>
            );
          })()}

          <div
            className="bg-[#FFF9E6] rounded-[1.75rem] p-4 relative overflow-hidden shadow-sm active:scale-[0.98] transition-transform border border-[#F9DC5C]/40 cursor-pointer flex flex-col justify-between min-h-[8.5rem]"
            onClick={() => setActiveTab('articles')}
          >
            <div className="bg-white p-1.5 rounded-full shadow-sm w-fit"><FileText className="w-4 h-4 text-[#D4AF37]" /></div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-[#B8860B] mb-1">Articles</p>
              <p className="text-sm font-black text-[#5A4C4C] leading-tight">記事・コラムを読む</p>
            </div>
            <FileText className="absolute right-2 bottom-2 w-14 h-14 text-[#D4AF37] opacity-10 rotate-12" />
          </div>
        </div>

        {/* ─── PC専用バナー群（元のレイアウトを維持） ─── */}
        <div className="hidden lg:block">
          <div className="w-full bg-[#FFF5F5] rounded-[2.5rem] p-8 mb-8 relative overflow-hidden shadow-sm active:scale-[0.98] transition-transform border border-[#FFEBEB] cursor-pointer" onClick={() => setActiveTab('ai')}>
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2">
                <div className="bg-white p-1.5 rounded-full shadow-sm"><Sparkles className="w-4 h-4 text-[#F2ABAC]" /></div>
                <span className="text-[10px] font-black uppercase tracking-widest text-[#F2ABAC]">AI Concierge</span>
              </div>
              <h4 className="text-2xl font-black mb-2 text-[#5A4C4C] leading-tight">AIに育児アイテムを<br />相談してみる</h4>
              <p className="text-[11px] text-[#8E8282] max-w-[200px] font-bold">ぴったりのベビー用品をAIが比較・提案します</p>
            </div>
            <div className="absolute right-[-10%] bottom-[-20%] w-48 h-48 bg-[#FFE6E6] rounded-full opacity-50 blur-2xl"></div>
            <Bot className="absolute right-4 bottom-2 w-24 h-24 text-[#F2ABAC] opacity-20 rotate-12" />
          </div>

          <div
            className="w-full bg-[#EBF0EA] rounded-[2.5rem] p-6 mb-6 flex items-center gap-4 cursor-pointer active:scale-[0.98] transition-transform border border-[#D4DDD2]"
            onClick={() => {
              if (savedDiagResult) {
                setDiagAnswers(savedDiagResult.answers || {});
                setDiagResult(savedDiagResult.result || []);
                setDiagStep(DIAG_QUESTIONS.length);
              } else {
                setDiagStep(0);
                setDiagAnswers({});
                setDiagResult(null);
              }
              setShowDiagModal(true);
            }}
          >
            <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center shadow-sm flex-shrink-0">
              <Baby className="w-7 h-7 text-[#7B8E76]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-black uppercase tracking-widest text-[#7B8E76] mb-0.5">診断機能</div>
              <div className="text-base font-black text-[#5A4C4C] leading-tight">
                {savedDiagResult ? 'あなたの出産準備リスト' : '出産準備リストを自動生成'}
              </div>
              <div className="text-[11px] text-[#8E8282] font-bold mt-0.5">
                {savedDiagResult ? '保存済みのリストを見る・編集する →' : '4つの質問に答えるだけ · あなたに合った持ち物リストを作成'}
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#A5A19E] flex-shrink-0" />
          </div>

          {(() => {
            const todayEvents = getYahooSaleEvents(new Date(), 3).filter(e => e.isToday);
            if (!todayEvents.length) return null;
            const ev = todayEvents[0];
            return (
              <div className="mb-6 bg-[#FFF3E8] border border-[#FFD9B5] rounded-[2rem] p-5 flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[10px] font-black text-[#E07A30] uppercase tracking-wider mb-1">Yahoo!ショッピング 今日のお得</p>
                  <p className="text-base font-black text-[#5A4C4C]">{ev.name}</p>
                  <p className="text-xs text-[#A5A19E] font-bold mt-0.5">ポイント{ev.bonus}還元</p>
                </div>
                <ShoppingBag className="w-8 h-8 text-[#E07A30]" strokeWidth={2.5} />
              </div>
            );
          })()}
        </div>

        {/* ─── レンタル特集バナー（楽天市場のレンタル商品一覧ページへの導線。DB連動でホームと同じ仕組み） ─── */}
        {(() => {
          const hasRentalItems = dbProducts.some(p => p.category === 'レンタル');
          if (!hasRentalItems) return null;
          return (
            <button
              onClick={() => handleCategoryChange('レンタル')}
              className="w-full bg-[#EBF0EA] rounded-[1.75rem] p-4 mb-6 flex items-center gap-3 shadow-sm active:scale-[0.98] transition-transform border border-[#D4DDD2]"
            >
              <div className="bg-white p-2 rounded-full shadow-sm flex-shrink-0">
                <Repeat className="w-4 h-4 text-[#7B8E76]" />
              </div>
              <div className="flex-1 text-left">
                <p className="text-[9px] font-black uppercase tracking-widest text-[#7B8E76] mb-0.5">Rental</p>
                <p className="text-sm font-black text-[#5A4C4C] leading-tight">楽天市場のレンタル特集を見る</p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#7B8E76] flex-shrink-0" />
            </button>
          );
        })()}

        {/* ─── iHerb特集バナー（海外の人気ベビーサプリ・オーガニックケアへの導線） ─── */}
        <a
          href="/iherb"
          data-cta-position="home-banner"
          className="w-full bg-[#EAF4F2] rounded-[1.75rem] p-4 mb-6 flex items-center gap-3 shadow-sm active:scale-[0.98] transition-transform border border-[#CDE6E0]"
        >
          <div className="bg-white p-2 rounded-full shadow-sm flex-shrink-0">
            <Leaf className="w-4 h-4 text-[#4C9A87]" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-[9px] font-black uppercase tracking-widest text-[#4C9A87] mb-0.5">iHerb</p>
            <p className="text-sm font-black text-[#5A4C4C] leading-tight">海外の人気ビタミンD・オーガニックケアをチェック</p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#4C9A87] flex-shrink-0" />
        </a>

        {/* ─── マイベビー月齢別おすすめカテゴリ ─── */}
        {babyInfo && babyAgeMonths != null && (() => {
          const stage = AGE_CATEGORY_MAP.find(s => babyAgeMonths >= s.minM && babyAgeMonths < s.maxM);
          if (!stage) return null;
          return (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3 px-1">
                <span className="text-[10px] font-black text-[#F2ABAC] uppercase tracking-widest">My Baby</span>
                <span className="text-xs font-bold text-[#5A4C4C] truncate">
                  {babyInfo.name || 'お子さま'}（{babyAgeLabel}）に今必要なもの
                </span>
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
                {stage.cats.map(cat => (
                  <button
                    key={cat}
                    onClick={() => handleCategoryChange(cat)}
                    className="flex-shrink-0 flex items-center gap-1.5 bg-white border border-[#F4EFEB] rounded-full px-4 py-2.5 text-xs font-bold text-[#5A4C4C] shadow-sm active:scale-95 transition-transform"
                  >
                    <CategoryIcon name={cat} className="w-3.5 h-3.5 text-[#7B8E76]" />
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ─── 誕生日・記念日バナー（ギフト提案） ─── */}
        {babyInfo && babyAgeMonths != null && (() => {
          const now_ = BIRTHDAY_MILESTONES.find(m => m.months === babyAgeMonths);
          const soon = BIRTHDAY_MILESTONES.find(m => m.months === babyAgeMonths + 1);
          const milestone = now_ || soon;
          if (!milestone) return null;
          return (
            <button
              onClick={() => { setGiftSceneFilter(milestone.scene); setActiveTab('gift'); }}
              className="w-full bg-[#FFF0F5] rounded-[1.75rem] p-4 mb-6 flex items-center gap-3 shadow-sm active:scale-[0.98] transition-transform border border-[#FFD9E6]"
            >
              <div className="bg-white p-2 rounded-full shadow-sm flex-shrink-0">
                <Gift className="w-4 h-4 text-[#F2ABAC]" />
              </div>
              <div className="flex-1 text-left">
                <p className="text-[9px] font-black uppercase tracking-widest text-[#F2ABAC] mb-0.5">Anniversary</p>
                <p className="text-sm font-black text-[#5A4C4C] leading-tight">
                  {now_ ? (
                    <span className="inline-flex items-center gap-1">今月は{babyInfo.name || 'お子さま'}の{milestone.label}<Sparkles className="w-3.5 h-3.5 text-[#F2ABAC] shrink-0" strokeWidth={2.5} /></span>
                  ) : `もうすぐ${milestone.label}。ギフトを探しませんか？`}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#F2ABAC] flex-shrink-0" />
            </button>
          );
        })()}

        <div className="relative">
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-5 -mx-4 px-4 lg:flex-wrap lg:overflow-visible lg:mx-0 lg:px-0">
            {CATEGORY_TREE.map(cat => (
              <button
                key={cat.name}
                onClick={() => handleCategoryChange(cat.name)}
                className={`flex-shrink-0 whitespace-nowrap px-5 py-2.5 rounded-full text-xs font-bold transition-all duration-200 active:scale-95 ${selectedCategory === cat.name
                    ? 'bg-[#7B8E76] text-white shadow-md'
                    : 'bg-[#F0EBE6] text-[#7B8E76]'
                  }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
          <div className="pointer-events-none absolute right-0 top-0 bottom-5 w-16 bg-gradient-to-l from-[#FFFDFB] to-transparent flex items-center justify-end pr-2">
            <ChevronRight className="w-4 h-4 text-[#7B8E76] opacity-60" />
          </div>
        </div>

        {selectedCategory !== "すべて" && (() => {
          const currentSubs = CATEGORY_TREE.find(c => c.name === selectedCategory)?.subs || [];
          if (currentSubs.length === 0) return null;
          const getSubName = (sub) => typeof sub === 'string' ? sub : sub.name;
          const currentSubObj = currentSubs.find(s => getSubName(s) === selectedSubCategory);
          const currentSubsubs = currentSubObj?.subsubs || [];
          return (
            <>
              <div className="mb-3 relative">
                <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1 lg:flex-wrap lg:overflow-visible lg:mx-0 lg:px-0">
                  {["すべて", ...currentSubs].map(sub => {
                    const subName = getSubName(sub);
                    return (
                      <button
                        key={subName}
                        onClick={() => handleSubCategoryChange(subName)}
                        className={`flex-shrink-0 px-4 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all duration-150 active:scale-95 ${selectedSubCategory === subName
                            ? 'bg-[#5A4C4C] text-white shadow-sm'
                            : 'bg-[#F0EBE6] text-[#7B8E76]'
                          }`}
                      >
                        {subName}
                      </button>
                    );
                  })}
                </div>
              </div>
              {currentSubsubs.length > 0 && (
                <div className="mb-5 relative">
                  <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1 lg:flex-wrap lg:overflow-visible lg:mx-0 lg:px-0">
                    {["すべて", ...currentSubsubs].map(subsub => (
                      <button
                        key={subsub}
                        onClick={() => handleSubSubCategoryChange(subsub)}
                        className={`flex-shrink-0 px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-all duration-150 active:scale-95 ${selectedSubSubCategory === subsub
                            ? 'bg-[#7B8E76] text-white shadow-sm'
                            : 'bg-[#EBF0EA] text-[#5A4C4C]'
                          }`}
                      >
                        {subsub}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          );
        })()}

        {/* ─── おむつカテゴリ：月齢別サイズ提案バナー ─── */}
        {selectedCategory === 'おむつ' && babyInfo && babyAgeMonths != null && (() => {
          const entry = DIAPER_SIZE_BY_AGE.find(e => babyAgeMonths < e.maxM);
          if (!entry) return null;
          return (
            <div className="flex items-center justify-between bg-[#FFF5F5] border border-[#FFEBEB] rounded-2xl px-4 py-3 mb-4">
              <p className="text-xs font-bold text-[#5A4C4C] leading-snug">
                {babyInfo.name || 'お子さま'}（{babyAgeLabel}）は<br />
                <span className="text-[#F2ABAC] font-black">{entry.label}頃</span>が目安です
              </p>
              <button
                onClick={() => {
                  if (entry.sub) setSelectedSubCategory(entry.sub);
                  if (entry.subsub) setSelectedSubSubCategory(entry.subsub);
                }}
                className="bg-[#F2ABAC] text-white text-xs font-black px-4 py-2 rounded-full active:scale-95 transition-transform whitespace-nowrap ml-3"
              >
                {entry.label}を見る
              </button>
            </div>
          );
        })()}

        <div className="flex items-center justify-between mb-5 px-1 mt-4">
          <div className="min-w-0">
            <h3 className="font-black text-[#5A4C4C] text-xl">
              {selectedCategory === "すべて" ? "おすすめピックアップ" : `${selectedCategory}の検索結果`}
            </h3>
            {/* 並び順が月齢で変わっていることを明示する。理由が見えないと
                「なぜこれが出るのか」が伝わらず、プロフィール登録の動機にもならない。 */}
            {selectedCategory === "すべて" && babyAgeMonths != null && (
              <p className="text-[10px] font-bold text-[#7B8E76] mt-0.5">
                {babyInfo?.name || 'お子さま'}（{babyAgeLabel}）に合わせて並べています
              </p>
            )}
          </div>
          {selectedCategory !== "すべて" && (
            <button
              onClick={() => { setSaveSearchLabel(selectedCategory); setShowSaveSearchModal(true); }}
              className="text-[10px] text-[#7B8E76] font-bold bg-[#EBF0EA] px-3 py-1.5 rounded-full active:scale-95 transition-transform flex items-center gap-1"
            >
              <Bookmark className="w-3 h-3" /> 保存
            </button>
          )}
        </div>

        {isRemoteLoading && (
          <div className="col-span-2 bg-white rounded-[2.5rem] p-12 text-center border-2 border-dashed border-[#F2ABAC]/30 my-4 animate-pulse">
            <div className="w-12 h-12 bg-[#FFF5F5] rounded-full flex items-center justify-center mx-auto mb-4 text-[#F2ABAC]"><Sparkles className="w-6 h-6 animate-spin-slow" /></div>
            <p className="text-[10px] font-black text-[#F2ABAC] uppercase tracking-[0.2em] mb-2">AI Analyzing Web Results...</p>
            <p className="text-sm font-bold text-[#5A4C4C]">最新の{selectedCategory}を厳選中...</p>
          </div>
        )}

        {remoteError && (
          <div className="col-span-2 bg-rose-50 border border-rose-100 p-6 rounded-[2rem] text-center my-4">
            <p className="text-xs text-rose-400 font-bold mb-2">通信に失敗しました</p>
            <p className="text-[10px] text-rose-300 font-mono break-all mb-4">{remoteError}</p>
            <button
              onClick={() => fetchRankingsWithAI(selectedCategory)}
              className="bg-[#7B8E76] text-white px-6 py-2.5 rounded-full text-xs font-black shadow-sm active:scale-95 transition-all"
            >
              もう一度試す
            </button>
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3 -mx-4 px-4 mb-4 lg:flex-wrap lg:overflow-visible lg:mx-0 lg:px-0">
          {[
            { key: 'standard', label: '標準' },
            { key: 'popular', label: '評価順' },
            { key: 'price_asc', label: '価格↑' },
            { key: 'price_desc', label: '価格↓' },
          ].map(s => (
            <button key={s.key} onClick={() => setSortOrder(s.key)}
              className={`flex-shrink-0 px-4 py-1.5 rounded-full text-[11px] font-bold transition-all ${sortOrder === s.key ? 'bg-[#5A4C4C] text-white shadow-sm' : 'bg-[#F0EBE6] text-[#7B8E76]'
                }`}>{s.label}</button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8 lg:grid-cols-4 xl:grid-cols-5">
          {/* DB商品を優先表示（Cronバッチで毎晩自動更新） */}
          {/* 一覧が数千件になる場合があるため、一度に描画する件数を絞り「もっと見る」で追加表示する */}
          {filtered.length > 0 && applySortOrder(filtered).slice(0, homeVisibleCount).map((p, i) => (
            <ProductCard key={p.id} product={p} onOpen={openProduct} onToggleFavorite={toggleFavorite} favoriteIds={favoriteSet} isAdminMode={isAdminMode} onBlock={blockProduct}
              surface={selectedCategory === "すべて" ? 'home' : 'category'} position={i + 1} />
          ))}

          {/* DB商品がないカテゴリではリモート検索結果をフォールバック表示（ブロック済み除外） */}
          {filtered.length === 0 && remoteProducts.length > 0 && applySortOrder(
            remoteProducts.filter(p => !blocklist.has(String(p.id).replace(/^(ranking|product)-/, '')))
          ).map((p) => (
            <ProductCard key={p.id} product={p} onOpen={openProduct} onToggleFavorite={toggleFavorite} favoriteIds={favoriteSet} isAdminMode={isAdminMode} onBlock={blockProduct} />
          ))}

          {filtered.length === 0 && remoteProducts.length === 0 && cachedProducts[selectedCategory]?.length > 0 && (
            applySortOrder(
              cachedProducts[selectedCategory].filter(p => !blocklist.has(String(p.id).replace(/^(ranking|product)-/, '')))
            ).map((p) => <ProductCard key={p.id} product={p} onOpen={openProduct} onToggleFavorite={toggleFavorite} favoriteIds={favoriteSet} isAdminMode={isAdminMode} onBlock={blockProduct} />)
          )}

          {/* Empty State */}
          {!isRemoteLoading && filtered.length === 0 && remoteProducts.length === 0 && !cachedProducts[selectedCategory]?.length && (
            <div className="col-span-2 py-20 text-center text-[#A5A19E] text-xs font-bold uppercase tracking-widest leading-loose">該当する商品は見つかりませんでした</div>
          )}
        </div>

        {filtered.length > homeVisibleCount && (
          <div className="flex justify-center mb-8">
            <button
              onClick={() => setHomeVisibleCount(c => c + HOME_PAGE_SIZE)}
              className="bg-white border border-[#F4EFEB] text-[#5A4C4C] px-8 py-3 rounded-full text-xs font-black shadow-sm active:scale-95 transition-all"
            >
              もっと見る（残り{filtered.length - homeVisibleCount}件）
            </button>
          </div>
        )}

        {/* 自律成長型プラットフォーム・フッター */}
        <div className="text-center py-10 opacity-30">
          <p className="text-[9px] font-black tracking-widest text-[#A5A19E]">HONEST BABY PLATFORM v2.0.0 (AUTONOMOUS)</p>
          <div className="flex justify-center gap-4 mt-2">
            <span className="text-[7px] px-2 py-0.5 rounded-full bg-green-100 text-green-600 animate-pulse">DISCOVERY ENGINE: RUNNING</span>
            <span className={`text-[7px] px-2 py-0.5 rounded-full ${remoteError ? 'bg-red-100 text-red-500' : 'bg-green-100 text-green-600'}`}>API:{remoteError ? 'ERR' : 'OK'}</span>
          </div>
          <p className="text-[8px] text-[#A5A19E] mt-2 uppercase">Self-Growing Market Indexing Active</p>
        </div>
      </div>
    );
  };

  const renderArticles = () => {
    return (
      <div className="animate-in slide-in-from-right duration-300">
        <div className="bg-[#FFF9E6] -mx-6 px-6 pt-4 pb-10 rounded-b-[3rem] mb-8 relative overflow-hidden">
          <div className="absolute right-0 top-0 w-40 h-40 bg-[#F9DC5C] rounded-full opacity-20 blur-3xl translate-x-1/2 -translate-y-1/2"></div>
          <div className="flex items-center gap-3 mb-4 relative z-10">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-[#D4AF37] shadow-sm -rotate-6"><FileText className="w-6 h-6" /></div>
            <div>
              <h2 className="text-2xl font-black text-[#5A4C4C]">記事・コラム</h2>
              <p className="text-[10px] text-[#B8860B] font-bold mt-1 tracking-widest">CHILDCARE GUIDES &amp; TIPS</p>
            </div>
          </div>
          <p className="text-xs text-[#8E8282] font-bold leading-relaxed relative z-10">育児の悩みに役立つ比較ガイドやチェックリストをお届けします。</p>
        </div>

        {publishedArticles.length === 0 ? (
          <div className="py-16 text-center text-[#A5A19E] text-xs font-bold">記事は準備中です。少々お待ちください。</div>
        ) : (
          <div className="flex flex-col gap-3 mb-8">
            {publishedArticles.map(a => (
              <a
                key={a.slug}
                href={`/article/${a.slug}`}
                className="flex items-center gap-4 bg-white border border-[#F4EFEB] rounded-[1.75rem] p-5 shadow-sm active:scale-[0.98] transition-transform"
              >
                <div className="w-12 h-12 bg-[#FFF9E6] rounded-2xl flex items-center justify-center flex-shrink-0">
                  <FileText className="w-6 h-6 text-[#D4AF37]" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-black text-[#5A4C4C] leading-snug truncate">{a.title}</h3>
                  {a.meta_description && (
                    <p className="text-[11px] text-[#A5A19E] font-bold mt-1 line-clamp-2">{a.meta_description}</p>
                  )}
                </div>
                <ChevronRight className="w-5 h-5 text-[#A5A19E] flex-shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderGift = () => {
    const giftTypeLabels = GIFT_TYPES;
    const giftSceneLabels = ['すべて', '出産祝い', 'ハーフバースデー', '1歳のお祝い', '男の子向け', '女の子向け', '双子・ふたご'];
    const giftBudgetLabels = GIFT_BUDGETS.map(b => b.label);
    return (
      <div className="animate-in slide-in-from-right duration-300">
        {/* ヘッダー */}
        <div className="bg-[#FFF9F0] -mx-6 px-6 pt-4 pb-10 rounded-b-[3rem] mb-8 relative overflow-hidden">
          <div className="absolute right-0 top-0 w-40 h-40 bg-[#F9DC5C] rounded-full opacity-20 blur-3xl translate-x-1/2 -translate-y-1/2"></div>
          <div className="flex items-center gap-3 mb-4 relative z-10">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-[#F2ABAC] shadow-sm rotate-12"><Gift className="w-7 h-7" /></div>
            <div>
              <h2 className="text-2xl font-black text-[#5A4C4C]">ギフトを探す</h2>
              <p className="text-[10px] text-[#A5A19E] font-bold mt-1 tracking-widest">FOR SPECIAL SOMEONE</p>
            </div>
          </div>
          <p className="text-xs text-[#8E8282] font-bold leading-relaxed relative z-10">絶対喜ばれるベビーアイテムを厳選。<br />ブランド公式ギフトセットも比較できます。</p>
        </div>

        {/* カテゴリで絞り込み */}
        <h3 className="font-black text-[#5A4C4C] mb-3 px-1 text-sm">カテゴリ</h3>
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-6 px-6 pb-1 mb-6">
          {giftTypeLabels.map(tag => (
            <button key={tag} onClick={() => setGiftTypeFilter(tag)}
              className={`flex-shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all active:scale-95 ${giftTypeFilter === tag ? 'bg-[#F2ABAC] text-white shadow-sm' : 'bg-white border border-[#F4EFEB] text-[#8E8282]'}`}>
              {tag}
            </button>
          ))}
        </div>

        {/* シーン・贈る相手 */}
        <h3 className="font-black text-[#5A4C4C] mb-3 px-1 text-sm">シーン・贈る相手</h3>
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-6 px-6 pb-1 mb-6">
          {giftSceneLabels.map(tag => (
            <button key={tag} onClick={() => setGiftSceneFilter(tag)}
              className={`flex-shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all active:scale-95 ${giftSceneFilter === tag ? 'bg-[#7B8E76] text-white shadow-sm' : 'bg-white border border-[#F4EFEB] text-[#8E8282]'}`}>
              {tag}
            </button>
          ))}
        </div>

        {/* 予算 */}
        <h3 className="font-black text-[#5A4C4C] mb-3 px-1 text-sm">予算</h3>
        <div className="flex flex-wrap gap-2 mb-8">
          {giftBudgetLabels.map(tag => (
            <button key={tag} onClick={() => setGiftBudgetFilter(tag)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all active:scale-95 ${giftBudgetFilter === tag ? 'bg-[#5A4C4C] text-white shadow-sm' : 'bg-white border border-[#F4EFEB] text-[#8E8282]'}`}>
              {tag}
            </button>
          ))}
        </div>

        {/* 商品グリッド */}
        <div className="flex items-center justify-between mb-4 px-1">
          <h3 className="font-black text-[#5A4C4C] text-lg">
            {giftTypeFilter !== 'すべて' ? giftTypeFilter : 'おすすめのギフト'}
          </h3>
          {giftProducts.length > 0 && <span className="text-[10px] text-[#A5A19E] font-bold">{giftProducts.length}件</span>}
        </div>
        <div className="grid grid-cols-2 gap-4 mb-8 lg:grid-cols-4 xl:grid-cols-5">
          {isGiftLoading
            ? <div className="col-span-2 py-10 text-center text-[#A5A19E] text-xs font-bold animate-pulse">ギフト商品を検索中...</div>
            : giftProducts.length > 0
              ? giftProducts.map((p, i) => <ProductCard key={p.id || i} product={p} onOpen={openProduct} onToggleFavorite={toggleFavorite} favoriteIds={favoriteSet} isAdminMode={isAdminMode} onBlock={blockProduct} />)
              : <div className="col-span-2 py-10 text-center text-[#A5A19E] text-xs font-bold">条件に合うギフトが見つかりません</div>}
        </div>
      </div>
    );
  };

  const renderUser = () => {
    return (
      <div className="animate-in slide-in-from-right duration-300 pb-20">
        {/* プロフィールカード */}
        <div className="bg-gradient-to-b from-[#FFF9F0] to-transparent -mx-6 px-6 pt-2 pb-8 mb-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="font-serif font-black text-[#5A4C4C] text-2xl">マイページ</h2>
            {user
              ? <button onClick={signOut} className="text-[10px] font-black text-[#A5A19E] bg-[#F9F6F3] px-3 py-1.5 rounded-full border border-[#F4EFEB] active:scale-95 transition-transform">ログアウト</button>
              : <button onClick={signInWithGoogle} className="text-[10px] font-black text-white bg-[#F2ABAC] px-3 py-1.5 rounded-full shadow-sm active:scale-95 transition-transform">Googleでログイン</button>
            }
          </div>
          {!user && (
            <div className="bg-[#FFF5F5] border border-[#FFEBEB] p-4 rounded-[1.5rem] mb-4 text-center">
              <p className="text-xs font-bold text-[#5A4C4C] mb-1">ログインでお気に入りを同期・口コミを投稿</p>
              <button onClick={signInWithGoogle} className="text-xs font-black text-[#F2ABAC] underline">Googleアカウントでログイン</button>
              {/iPhone|iPad|iPod/.test(navigator.userAgent) && window.navigator.standalone && (
                <p className="text-[10px] text-[#A5A19E] mt-2 font-bold">
                  ログインできない場合は{' '}
                  <a href={window.location.href} target="_blank" rel="noreferrer" className="underline text-[#7B8E76]">
                    Safariで開いてログイン
                  </a>
                </p>
              )}
            </div>
          )}
          <div className="bg-white p-6 rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-[#F4EFEB] flex items-center gap-5 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5"><Baby className="w-32 h-32 text-[#7B8E76]" /></div>
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#F2ABAC] to-[#F9DC5C] flex items-center justify-center text-white shadow-md relative z-10 overflow-hidden">
              {user?.user_metadata?.avatar_url
                ? <img src={user.user_metadata.avatar_url} alt="" className="w-full h-full object-cover" />
                : babyInfo ? <Baby className="w-8 h-8" /> : <User className="w-8 h-8" />
              }
            </div>
            <div className="relative z-10 flex-1">
              <h3 className="text-xl font-black text-[#5A4C4C] leading-tight">
                {user?.user_metadata?.full_name || (babyInfo?.name ? `${babyInfo.name}のママ・パパ` : 'ゲスト様')}
              </h3>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                {babyAgeLabel && (
                  <span className="text-[10px] text-white bg-[#F2ABAC] px-2 py-0.5 rounded-md font-bold">{babyAgeLabel}</span>
                )}
                {babyInfo?.gender && (
                  <span className="text-[10px] text-white bg-[#7B8E76] px-2 py-0.5 rounded-md font-bold">{babyInfo.gender}</span>
                )}
                <button onClick={() => {
                  const today = new Date();
                  setBabyForm(babyInfo ? { ...babyInfo } : { id: null, name: '', birthYear: today.getFullYear(), birthMonth: today.getMonth() + 1, gender: '' });
                  setShowBabyModal(true);
                }} className="text-[10px] text-[#A5A19E] flex items-center gap-0.5 font-bold hover:text-[#5A4C4C] transition-colors">
                  {babyInfo ? '編集' : 'プロフィール登録'} <Edit3 className="w-3 h-3" />
                </button>
              </div>
              {babies.length > 1 && (
                <div className="flex gap-1.5 mt-2.5 overflow-x-auto no-scrollbar">
                  {babies.map((b, i) => (
                    <button key={b.id} onClick={() => setActiveBabyId(b.id)}
                      className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-colors ${
                        b.id === babyInfo?.id ? 'bg-[#5A4C4C] text-white' : 'bg-[#F9F6F3] text-[#A5A19E]'
                      }`}>
                      {b.name || `お子さま${i + 1}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* お知らせ通知トグル */}
          {pushStatus !== 'unsupported' && (
            <div className="bg-white p-5 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-[#F4EFEB] mt-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-[#FFF9E6] rounded-[1rem] flex items-center justify-center text-[#D4AF37] flex-shrink-0">
                  <BellRing className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#5A4C4C]">お知らせ通知</p>
                  <p className="text-[10px] font-bold text-[#A5A19E] leading-snug">セール・値下げ・お得情報をプッシュ通知で受け取る</p>
                </div>
              </div>
              <button
                onClick={pushStatus === 'on' ? disablePush : enablePush}
                className={`flex-shrink-0 text-[11px] font-black px-4 py-2 rounded-full active:scale-95 transition-all ${
                  pushStatus === 'on' ? 'bg-[#7B8E76] text-white' : 'bg-[#F4EFEB] text-[#8E8282]'
                }`}
              >
                {pushStatus === 'on' ? 'オン' : 'オフ'}
              </button>
            </div>
          )}
        </div>

        {/* Myベビー情報 */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4 px-1">
            <h3 className="font-black text-[#5A4C4C] flex items-center gap-2">
              <Baby className="w-5 h-5 text-[#F2ABAC]" /> Myベビー情報
            </h3>
            <span className="text-[10px] text-[#A5A19E] font-bold uppercase tracking-widest bg-[#F9F6F3] px-2 py-1 rounded-md">おすすめの最適化</span>
          </div>
          <div onClick={() => {
            const today = new Date();
            setBabyForm(babyInfo ? { ...babyInfo } : { id: null, name: '', birthYear: today.getFullYear(), birthMonth: today.getMonth() + 1, gender: '' });
            setShowBabyModal(true);
          }} className="bg-[#FFF5F5] border border-[#FFEBEB] p-5 rounded-[2rem] shadow-sm flex items-center justify-between active:scale-95 transition-transform cursor-pointer relative overflow-hidden group">
            <div className="absolute left-0 top-0 bottom-0 w-2 bg-[#F2ABAC] rounded-l-[2rem]"></div>
            <div className="pl-2">
              {babyInfo ? (
                <>
                  <p className="text-[10px] font-bold text-[#8E8282] mb-1">登録済み{babies.length > 1 ? `（${babies.length}人）` : ''}</p>
                  <p className="text-sm font-black text-[#5A4C4C]">
                    {babyInfo.name || 'お子さん'} · {babyAgeLabel} · {babyInfo.gender || '性別未設定'}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[10px] font-bold text-[#8E8282] mb-1">年齢・月齢を登録すると</p>
                  <p className="text-sm font-black text-[#5A4C4C]">ぴったりのアイテムをAIが提案</p>
                </>
              )}
            </div>
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-[#F2ABAC] shadow-sm group-hover:bg-[#F2ABAC] group-hover:text-white transition-colors">
              <ChevronRight className="w-5 h-5" />
            </div>
          </div>
          {babyInfo && (
            <button onClick={() => {
              const today = new Date();
              setBabyForm({ id: null, name: '', birthYear: today.getFullYear(), birthMonth: today.getMonth() + 1, gender: '' });
              setShowBabyModal(true);
            }} className="mt-2 text-[11px] font-black text-[#7B8E76] flex items-center gap-1 px-1">
              ＋ 兄弟・双子を追加登録する
            </button>
          )}
        </div>

        {/* 最近見た商品 */}
        <div className="mb-8">
          <h3 className="font-black text-[#5A4C4C] mb-4 px-1 flex items-center gap-2">
            <History className="w-5 h-5 text-[#7B8E76]" /> 最近見た商品
          </h3>
          {recentlyViewed.length === 0 ? (
            <p className="text-xs text-[#A5A19E] font-bold text-center py-6 bg-[#F9F6F3] rounded-[2rem]">まだ見ていません</p>
          ) : (
            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1 lg:flex-wrap lg:overflow-visible lg:mx-0 lg:px-0">
              {recentlyViewed.map(p => (
                <div key={p.id} onClick={() => { const full = [...remoteProducts, ...dbProducts].find(r => r.id === p.id) || p; openProduct(full); }}
                  className="flex-shrink-0 w-28 cursor-pointer active:scale-95 transition-transform">
                  <div className="w-28 h-28 rounded-[1.5rem] overflow-hidden bg-[#F9F6F3] mb-2">
                    {p.image ? <img src={getProxiedImage(p.image, 'card')} alt={p.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-[#A5A19E]"><Package className="w-8 h-8" /></div>}
                  </div>
                  <p className="text-[10px] font-bold text-[#5A4C4C] leading-tight line-clamp-2">{p.name}</p>
                  {p.price && <p className="text-[10px] text-[#F2ABAC] font-black mt-0.5">¥{p.price.toLocaleString()}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* クイックアクション */}
        <div className="grid grid-cols-2 gap-4 mb-8 lg:grid-cols-4 xl:grid-cols-5">
          <div className="bg-white border border-[#F4EFEB] p-5 rounded-[2rem] shadow-sm flex flex-col justify-center active:scale-95 transition-transform cursor-pointer" onClick={() => setActiveTab('heart')}>
            <div className="w-12 h-12 bg-[#FFF5F5] rounded-[1.25rem] flex items-center justify-center text-[#F2ABAC] mb-3"><Heart className="w-6 h-6 fill-current" /></div>
            <p className="text-sm font-black text-[#5A4C4C]">保存リスト</p>
            <p className="text-[10px] text-[#A5A19E] font-bold mt-1">{favorites.length} items</p>
          </div>
          <div className="bg-white border border-[#F4EFEB] p-5 rounded-[2rem] shadow-sm flex flex-col justify-center active:scale-95 transition-transform cursor-pointer" onClick={() => priceAlerts.length > 0 ? document.getElementById('price-alert-list')?.scrollIntoView({ behavior: 'smooth' }) : setActiveTab('home')}>
            <div className="w-12 h-12 bg-[#FFF9E6] rounded-[1.25rem] flex items-center justify-center text-[#D4AF37] mb-3"><BellRing className="w-6 h-6" /></div>
            <p className="text-sm font-black text-[#5A4C4C]">価格アラート</p>
            <p className="text-[10px] text-[#A5A19E] font-bold mt-1">{priceAlerts.length > 0 ? `${priceAlerts.length}件設定中` : '値下がり通知を設定'}</p>
          </div>
        </div>

        {/* 価格アラート: トリガー済み通知バナー */}
        {triggeredAlerts.length > 0 && (
          <div className="mb-6 bg-[#FFF9E6] border border-[#F9DC5C]/40 rounded-[1.5rem] p-4">
            <div className="flex items-center gap-2 mb-2">
              <BellRing className="w-4 h-4 text-[#D4AF37]" />
              <p className="text-xs font-black text-[#B8860B]">価格アラート！{triggeredAlerts.length}件が目標価格に到達しました</p>
            </div>
            {triggeredAlerts.map(a => (
              <div key={a.id} className="flex items-center gap-2 mt-2">
                {a.image && <img src={a.image} className="w-8 h-8 rounded-lg object-cover" alt="" />}
                <p className="text-[11px] font-bold text-[#5A4C4C] flex-1 line-clamp-1">{a.name}</p>
                {a.url && <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-[10px] font-black text-[#D4AF37] underline">確認</a>}
              </div>
            ))}
            <button onClick={() => setTriggeredAlerts([])} className="mt-3 text-[10px] text-[#A5A19E] font-bold">閉じる</button>
          </div>
        )}

        {/* 価格アラート一覧 */}
        {priceAlerts.length > 0 && (
          <div id="price-alert-list" className="mb-8">
            <h3 className="font-black text-[#5A4C4C] mb-4 px-1 flex items-center gap-2">
              <BellRing className="w-5 h-5 text-[#D4AF37]" /> 設定中のアラート
            </h3>
            <div className="space-y-3">
              {priceAlerts.map(alert => (
                <div key={alert.id} className="bg-white border border-[#F4EFEB] p-4 rounded-[1.5rem] shadow-sm flex items-center gap-3">
                  <div className="w-14 h-14 rounded-[1rem] overflow-hidden bg-[#F9F6F3] flex-shrink-0">
                    {alert.image ? <img src={getHighResImage(alert.image)} alt={alert.name} className="w-full h-full object-cover" /> : <Package className="w-6 h-6 text-[#A5A19E] m-auto mt-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-black text-[#5A4C4C] leading-tight line-clamp-1">{alert.name}</p>
                    <p className="text-[10px] text-[#A5A19E] font-bold mt-0.5">登録価格 ¥{Number(alert.price).toLocaleString()}</p>
                    <p className="text-[10px] text-[#D4AF37] font-black">目標 ¥{Number(alert.targetPrice).toLocaleString()} 以下</p>
                  </div>
                  <div className="flex flex-col gap-1 flex-shrink-0">
                    <a href={alert.url} target="_blank" rel="noopener noreferrer" className="text-[9px] bg-[#F2ABAC] text-white px-2 py-1 rounded-full font-black text-center">確認</a>
                    <button onClick={() => { setPriceAlerts(prev => prev.filter(a => a.id !== alert.id)); if (user) deletePriceAlertFromDB(user.id, alert.id); }} className="text-[9px] bg-[#F9F6F3] text-[#A5A19E] px-2 py-1 rounded-full font-black">削除</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 保存した検索条件 */}
        <div className="mb-8">
          <h3 className="font-black text-[#5A4C4C] mb-4 px-1 flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-[#7B8E76]" /> 保存した検索条件
          </h3>
          {savedSearches.length === 0 ? (
            <p className="text-xs text-[#A5A19E] font-bold text-center py-6 bg-[#F9F6F3] rounded-[2rem]">商品一覧の「保存」ボタンから追加できます</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {savedSearches.map(s => (
                <div key={s.id} className="flex items-center gap-1 bg-[#EBF0EA] rounded-full pl-3 pr-1 py-1">
                  <button onClick={() => { handleCategoryChange(s.category, true); if (s.subCategory && s.subCategory !== 'すべて') handleSubCategoryChange(s.subCategory); setActiveTab('home'); }}
                    className="text-[11px] font-black text-[#5A4C4C]">{s.label}</button>
                  <button onClick={() => setSavedSearches(prev => prev.filter(x => x.id !== s.id))} className="w-5 h-5 bg-white rounded-full flex items-center justify-center text-[#A5A19E]">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 特集 */}
        <div className="px-2 border-t border-[#F4EFEB] pt-8 pb-6">
          <a href="/iherb" className="flex items-center text-xs font-black text-[#7B8E76] hover:text-[#5A4C4C] transition-colors"><Leaf className="w-4 h-4 mr-2" /> iHerbで買えるベビー・マタニティ用品ガイド</a>
        </div>

        {/* 法的リンク */}
        <div className="px-2 border-t border-[#F4EFEB] pt-8">
          <div className="flex flex-col gap-4">
            <button onClick={() => { setShowContactModal(true); setContactSent(false); setContactContent(''); setContactCategory('商品について'); }} className="flex items-center text-xs font-bold text-[#A5A19E] hover:text-[#5A4C4C] transition-colors"><Mail className="w-4 h-4 mr-2" /> お問い合わせ</button>
            <button onClick={() => setActiveLegalPage('terms')} className="flex items-center text-xs font-bold text-[#A5A19E] hover:text-[#5A4C4C] transition-colors"><FileText className="w-4 h-4 mr-2" /> 利用規約</button>
            <button onClick={() => setActiveLegalPage('privacy')} className="flex items-center text-xs font-bold text-[#A5A19E] hover:text-[#5A4C4C] transition-colors"><Shield className="w-4 h-4 mr-2" /> プライバシーポリシー</button>
            <a href="/about" className="flex items-center text-xs font-bold text-[#A5A19E] hover:text-[#5A4C4C] transition-colors"><Info className="w-4 h-4 mr-2" /> HonestBabyについて（価格の出し方）</a>
            <button onClick={() => setActiveLegalPage('disclaimer')} className="flex items-center text-xs font-bold text-[#A5A19E] hover:text-[#5A4C4C] transition-colors text-left leading-relaxed"><Info className="w-4 h-4 mr-2 flex-shrink-0" /> 運営者情報・免責事項<br />(アフィリエイトについて)</button>
            <button onClick={() => setActiveLegalPage('tokushoho')} className="flex items-center text-xs font-bold text-[#A5A19E] hover:text-[#5A4C4C] transition-colors"><FileText className="w-4 h-4 mr-2" /> 特定商取引法に基づく表記</button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`bg-[#FFFDFB] font-sans text-[#5A4C4C] selection:bg-[#F2ABAC] selection:text-white ${activeTab === 'ai' ? 'h-[100svh] overflow-hidden flex flex-col lg:pl-60' : 'min-h-screen pb-32 lg:pb-0 lg:pl-60'}`}>
      {/* ===== PC左サイドバー (lg以上のみ表示) ===== */}
      <aside className="hidden lg:flex flex-col fixed top-0 left-0 h-screen w-60 bg-white border-r border-[#F4EFEB] z-40">
        {/* ロゴ */}
        <div className="px-6 py-6 border-b border-[#F4EFEB]">
          <h1 className="text-xl font-black text-[#7B8E76] tracking-tight cursor-pointer font-serif" onClick={goHome}>
            Honest Baby<span className="text-[#F2ABAC] text-3xl leading-[0] relative top-1">.</span>
          </h1>
          <p className="text-[10px] text-[#A5A19E] font-bold mt-1">忖度なしのベビー用品比較</p>
        </div>

        {/* タブナビ */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {[
            { id: 'home',   label: 'ホーム',   icon: <Home className="w-5 h-5" />, href: '/' },
            { id: 'search', label: '検索',     icon: <Search className="w-5 h-5" /> },
            { id: 'unit',   label: '単価で比べる', icon: <Tag className="w-5 h-5" />, href: '/tanka' },
            { id: 'deals', label: '値下がり', icon: <TrendingDown className="w-5 h-5" />, href: '/deals' },
            { id: 'articles', label: '記事・コラム', icon: <FileText className="w-5 h-5" /> },
            { id: 'user',   label: 'マイページ', icon: <User className="w-5 h-5" /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { if (tab.href) { window.location.href = tab.href; return; } setActiveTab(tab.id); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-black transition-all ${
                activeTab === tab.id
                  ? 'bg-[#7B8E76]/10 text-[#7B8E76]'
                  : 'text-[#A5A19E] hover:bg-[#F9F6F3] hover:text-[#5A4C4C]'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </nav>

        {/* 下部: お気に入り・ログイン状態 */}
        <div className="px-4 py-4 border-t border-[#F4EFEB] space-y-2">
          {user ? (
            <div className="flex items-center gap-3 px-2 py-2">
              {user.user_metadata?.avatar_url
                ? <img src={user.user_metadata.avatar_url} className="w-8 h-8 rounded-full" alt="" />
                : <div className="w-8 h-8 rounded-full bg-[#F2ABAC]/20 flex items-center justify-center"><User className="w-4 h-4 text-[#F2ABAC]" /></div>
              }
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-[#5A4C4C] truncate">{user.user_metadata?.full_name || 'ユーザー'}</p>
                <button onClick={signOut} className="text-[10px] text-[#A5A19E] font-bold hover:text-[#F2ABAC]">ログアウト</button>
              </div>
            </div>
          ) : (
            <button onClick={signInWithGoogle} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-2xl text-[11px] font-bold text-[#A5A19E] hover:text-[#5A4C4C] hover:bg-[#F9F6F3] transition-colors" title="お気に入りや価格アラートを別の端末と同期できます">
              ログイン（お気に入りを同期）
            </button>
          )}
          {favorites.length > 0 && (
            <button onClick={() => setActiveTab('heart')} className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-[#F2ABAC] hover:bg-[#FFF5F5]">
              <Heart className="w-4 h-4 fill-current" /> {favorites.length}件お気に入り
            </button>
          )}
        </div>
      </aside>

      {/* 上部ヘッダー (スマホのみ) */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl px-6 py-4 flex items-center justify-between border-b border-[#F4EFEB] lg:hidden">
        <h1 className="text-2xl font-black text-[#7B8E76] tracking-tight cursor-pointer font-serif" onClick={goHome}>
          Honest Baby<span className="text-[#F2ABAC] text-4xl leading-[0] relative top-1">.</span>
        </h1>
        <div className="flex items-center gap-2">
          <button className="p-2.5 text-[#A5A19E] hover:text-[#5A4C4C] transition-colors" onClick={() => setActiveTab('search')}>
            <Search className="w-5 h-5" />
          </button>
          <button className="p-2.5 text-[#A5A19E] hover:text-[#F2ABAC] transition-colors relative" onClick={() => setActiveTab('heart')}>
            <Heart className={`w-5 h-5 ${favorites.length > 0 ? 'fill-current text-[#F2ABAC]' : ''}`} />
            {favorites.length > 0 && <span className="absolute top-2 right-2 w-2 h-2 bg-[#F2ABAC] rounded-full"></span>}
          </button>
          <button className="p-2.5 text-[#A5A19E] hover:text-[#5A4C4C] transition-colors relative">
            <Bell className="w-5 h-5" />
            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-[#F2ABAC] rounded-full border-2 border-white"></span>
          </button>
        </div>
      </header>

      <main className={activeTab === 'ai' ? 'px-6 pt-4 flex flex-col flex-1 min-h-0 overflow-hidden lg:flex-1 lg:overflow-auto' : 'px-6 pt-4 lg:px-10 lg:pt-8 lg:max-w-7xl lg:mx-auto'} style={activeTab === 'ai' ? { paddingBottom: 'max(calc(env(safe-area-inset-bottom) + 4.5rem), 5rem)' } : {}}>
        {activeTab === 'home' && renderHome()}
        {activeTab === 'gift' && renderGift()}
        {activeTab === 'articles' && renderArticles()}
        {activeTab === 'user' && renderUser()}

        {activeTab === 'search' && (
          <div className="animate-in slide-in-from-right duration-300">
            {/* 検索ボックス */}
            <div className="relative mb-2">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-[#A5A19E]" />
              <input
                type="text"
                placeholder="ブランドや商品名で検索..."
                className="w-full bg-white border border-[#F4EFEB] rounded-full py-4 pl-14 pr-14 text-sm shadow-[0_4px_20px_rgb(0,0,0,0.03)] focus:outline-none focus:border-[#7B8E76]"
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); if (!e.target.value) setSearchResults([]); }}
                onKeyPress={(e) => e.key === 'Enter' && fetchRemoteProductsWithAI(searchTerm)}
                autoFocus
              />
              {searchTerm && (
                <button onClick={() => { setSearchTerm(''); setSearchResults([]); }}
                  className="absolute right-5 top-1/2 -translate-y-1/2 text-[#A5A19E]">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* 自サイト内サジェスト（2文字目から。外部APIより先にその場で候補を出す） */}
            {searchTerm.trim().length >= 2 && !isSearchLoading && searchResults.length === 0 && (
              <div className="bg-white rounded-[1.75rem] border border-[#F4EFEB] shadow-[0_6px_20px_rgba(90,76,76,0.06)] overflow-hidden mb-6 mt-3">
                {isLocalSuggestLoading && localSuggestions.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-[#A5A19E]">
                    <div className="w-3.5 h-3.5 border-2 border-[#F2ABAC]/30 border-t-[#F2ABAC] rounded-full animate-spin"></div>
                    <span className="text-[11px] font-bold">候補をさがしています…</span>
                  </div>
                ) : localSuggestions.length > 0 ? (
                  localSuggestions.map(p => {
                    const prices = sanitizeShops(p.shops).map(s => Number(s.lowestPrice)).filter(n => n > 0);
                    const price = prices.length ? Math.min(...prices) : 0;
                    return (
                      <div key={p.id}
                        onClick={() => openProduct(p)}
                        className="flex items-center gap-3 px-4 py-3 border-b border-[#F9F6F3] last:border-b-0 active:bg-[#FBF9F7] cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#F9F6F3] flex-shrink-0">
                          {p.image ? <img src={getProxiedImage(p.image, 'card')} alt={p.name} className="w-full h-full object-cover" /> : <Package className="w-4 h-4 text-[#A5A19E] m-auto mt-3" />}
                        </div>
                        <p className="text-xs font-bold text-[#5A4C4C] leading-snug line-clamp-2 flex-1 min-w-0">{p.name}</p>
                        {price > 0 && <p className="text-xs font-black text-[#7B8E76] flex-shrink-0">¥{price.toLocaleString()}〜</p>}
                      </div>
                    );
                  })
                ) : (
                  <p className="text-[11px] font-bold text-[#A5A19E] text-center py-5 leading-relaxed">
                    「{searchTerm}」に一致する掲載商品はありません<br />楽天・Yahooからも検索できます
                  </p>
                )}
                <button onClick={() => fetchRemoteProductsWithAI(searchTerm)}
                  className="w-full flex items-center justify-center gap-2 bg-[#5A4C4C] text-white text-xs font-black py-3.5">
                  <Search className="w-3.5 h-3.5" /> 「{searchTerm}」で楽天・Yahooからさらに検索
                </button>
              </div>
            )}

            {/* ローディング */}
            {isSearchLoading && (
              <div className="bg-white rounded-[2.5rem] p-12 text-center border-2 border-dashed border-[#F2ABAC]/30 mb-8 animate-pulse">
                <div className="w-12 h-12 bg-[#FFF5F5] rounded-full flex items-center justify-center mx-auto mb-4 text-[#F2ABAC]"><Sparkles className="w-6 h-6 animate-spin-slow" /></div>
                <p className="text-[10px] font-black text-[#F2ABAC] uppercase tracking-[0.2em] mb-2">AI Generating Best Selection...</p>
                <p className="text-sm font-bold text-[#5A4C4C]">「{searchTerm}」を検索中...</p>
              </div>
            )}

            {/* エラー */}
            {searchError && (
              <div className="bg-rose-50 border border-rose-100 p-6 rounded-[2rem] text-center mb-8">
                <p className="text-xs text-rose-400 font-bold mb-2">{searchError}</p>
                <button onClick={() => { setSearchError(null); fetchRemoteProductsWithAI(searchTerm); }} className="text-xs text-rose-400 underline font-bold">再試行する</button>
              </div>
            )}

            {/* 未入力時: 人気の検索・カテゴリ・検索履歴・最近見た商品 */}
            {!searchTerm && (
              <div className="mt-4 space-y-7">
                <div>
                  <p className="text-xs font-black text-[#A5A19E] mb-3 px-1 uppercase tracking-widest">人気の検索</p>
                  <div className="flex gap-2 flex-wrap">
                    {POPULAR_SEARCH_KEYWORDS.map((kw, i) => (
                      <button key={kw} onClick={() => setSearchTerm(kw)}
                        className="flex items-center gap-1.5 text-xs font-bold bg-[#F9F6F3] border border-[#F4EFEB] text-[#5A4C4C] px-3.5 py-2 rounded-full active:scale-95 transition-transform">
                        <span className="text-[#F2ABAC] font-black text-[11px]">{i + 1}</span>{kw}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-black text-[#A5A19E] mb-3 px-1 uppercase tracking-widest">カテゴリからさがす</p>
                  <div className="grid grid-cols-4 gap-2">
                    {CATEGORY_TREE.filter(c => c.name !== 'すべて').slice(0, 8).map(cat => (
                      <button key={cat.name} onClick={() => handleCategoryChange(cat.name)}
                        className="flex flex-col items-center gap-1.5 bg-[#F9F6F3] rounded-2xl py-3 px-1 active:scale-95 transition-transform">
                        <CategoryIcon name={cat.name} className="w-4 h-4 text-[#7B8E76]" />
                        <span className="text-[9.5px] font-bold text-[#5A4C4C] text-center leading-tight">{cat.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {recentSearchTerms.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-3 px-1">
                      <p className="text-xs font-black text-[#A5A19E] uppercase tracking-widest">検索履歴</p>
                      <button onClick={() => setRecentSearchTerms([])} className="text-[10px] font-bold text-[#A5A19E] underline">クリア</button>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {recentSearchTerms.map(term => (
                        <button key={term} onClick={() => setSearchTerm(term)}
                          className="text-xs font-bold text-[#8E8282] border border-[#E8E1DC] px-3.5 py-2 rounded-full active:scale-95 transition-transform">
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {recentlyViewed.length > 0 && (
                  <div>
                    <p className="text-xs font-black text-[#A5A19E] mb-3 px-1 uppercase tracking-widest">最近見た商品</p>
                    <div className="flex gap-2 flex-wrap">
                      {recentlyViewed.slice(0, 5).map(p => (
                        <button key={p.id} onClick={() => { setSearchTerm(p.name.slice(0, 15)); }}
                          className="text-xs font-bold bg-[#F9F6F3] text-[#5A4C4C] px-3 py-1.5 rounded-full active:scale-95 transition-transform">
                          {p.name.slice(0, 15)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 検索結果 */}
            {searchResults.length > 0 && (
              <>
                <div className="flex items-center justify-between mb-4 px-1">
                  <p className="text-xs font-black text-[#A5A19E] uppercase tracking-widest">「{searchTerm}」の検索結果</p>
                  <p className="text-xs text-[#A5A19E] font-bold">{searchResults.length}件</p>
                </div>
                <div className="space-y-3 mb-10">
                  {searchResults.map(p => (
                    <div key={p.id} className="bg-white rounded-[2rem] border border-[#F4EFEB] shadow-sm overflow-hidden flex gap-4 p-4 active:scale-[0.98] transition-transform cursor-pointer"
                      onClick={() => openProduct(p)}>
                      <div className="w-20 h-20 rounded-[1.25rem] overflow-hidden bg-[#F9F6F3] flex-shrink-0">
                        {p.image ? <img src={getProxiedImage(p.image, 'card')} alt={p.name} className="w-full h-full object-cover" /> : <Package className="w-8 h-8 text-[#A5A19E] m-auto mt-6" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-black text-[#5A4C4C] leading-tight line-clamp-2 mb-1">{p.name}</p>
                        {p.shops?.[0]?.lowest_price && (
                          <p className="text-base font-black text-[#F2ABAC]">¥{Number(p.shops[0].lowest_price).toLocaleString()}<span className="text-xs font-bold text-[#A5A19E]"> ~</span></p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

          </div>
        )}
        {activeTab === 'heart' && (
          <div className="animate-in fade-in">
            <div className="flex items-center gap-3 mb-6 px-1 mt-2">
              <div className="w-12 h-12 bg-[#FFF5F5] rounded-[1.25rem] flex items-center justify-center text-[#F2ABAC] shadow-sm"><Heart className="w-6 h-6 fill-current" /></div>
              <div>
                <h3 className="font-serif font-black text-[#5A4C4C] text-2xl">保存リスト</h3>
                <p className="text-[10px] text-[#A5A19E] font-bold uppercase tracking-widest leading-none mt-1">Wishlist</p>
              </div>
            </div>
            {favorites.length === 0 ? <p className="text-center text-[#A5A19E] mt-20 font-bold text-xs uppercase tracking-widest leading-loose">保存されているアイテムは<br />ありません</p> :
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-5">{favorites.map(p => <ProductCard key={p.id} product={p} onOpen={openProduct} onToggleFavorite={toggleFavorite} favoriteIds={favoriteSet} isAdminMode={isAdminMode} onBlock={blockProduct} />)}</div>}
          </div>
        )}
        {activeTab === 'ai' && (
          <div className="flex flex-col bg-white rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden animate-in slide-in-from-bottom duration-300 border border-[#F4EFEB] flex-1 min-h-0">
            <div className="p-6 border-b border-[#F4EFEB] flex items-center gap-4 bg-[#FFF5F5] flex-shrink-0">
              <div className="w-12 h-12 rounded-full bg-[#F2ABAC] flex items-center justify-center text-white shadow-md"><Bot className="w-6 h-6" /></div>
              <div>
                <h3 className="font-black text-[#5A4C4C] text-lg">Honest AI</h3>
                <p className="text-[10px] text-[#A5A19E] font-bold uppercase tracking-widest mt-0.5">Baby Concierge</p>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#FFFDFB] min-h-0">
              {chatMessages.map((msg, i) => (
                <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[85%] p-4 text-sm font-medium leading-relaxed ${msg.role === 'user' ? 'bg-[#7B8E76] text-white rounded-[1.5rem] rounded-tr-sm shadow-md' : 'bg-white text-[#5A4C4C] rounded-[1.5rem] rounded-tl-sm border border-[#F4EFEB] shadow-sm'}`}>
                    {msg.role === 'assistant' ? (
                      <div className="space-y-3">
                        {formatAiText(msg.text).split(/(?=■)/).map((chunk, ci) => {
                          const trimmed = chunk.trim();
                          if (!trimmed) return null;
                          if (trimmed.startsWith('■')) {
                            const colonIdx = trimmed.indexOf('：');
                            const title = colonIdx > -1 ? trimmed.slice(1, colonIdx).trim() : trimmed.slice(1).trim();
                            const body = colonIdx > -1 ? trimmed.slice(colonIdx + 1).trim() : '';
                            return (
                              <div key={ci} className="bg-[#F9F6F3] rounded-xl px-3 py-2.5">
                                <p className="text-xs font-black text-[#5A4C4C] leading-snug mb-1">{title}</p>
                                {body && <p className="text-[11px] text-[#7A6E6E] leading-relaxed">{body}</p>}
                              </div>
                            );
                          }
                          return <p key={ci} className="text-sm leading-relaxed whitespace-pre-wrap">{trimmed}</p>;
                        })}
                      </div>
                    ) : msg.text}
                  </div>
                  {msg.products && msg.products.length > 0 && (
                    <div className="mt-2 space-y-2 w-[85%]">
                      {msg.products.map(p => (
                        <button key={p.id} onClick={() => setSelectedProduct(p)} className="w-full flex items-center gap-3 bg-white rounded-2xl p-3 text-left border border-[#F4EFEB] shadow-sm active:scale-[0.98] transition-transform">
                          <img src={getProxiedImage(p.image, 'card')} onError={e => { if (e.target.dataset.fb !== '1' && p.image) { e.target.dataset.fb = '1'; e.target.src = p.image; return; } e.target.src = "https://placehold.jp/24/7b8e76/ffffff/80x80.png?text=Baby"; }} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" alt={p.name} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-black text-[#5A4C4C] line-clamp-2 leading-snug">{p.name}</p>
                            <p className="text-xs text-[#7B8E76] font-bold mt-1">¥{(p.shops?.[0]?.lowest_price ?? p.price)?.toLocaleString()}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#A5A19E] flex-shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {isAiTyping && <div className="flex gap-1.5 p-2"><div className="w-2 h-2 bg-[#F2ABAC] rounded-full animate-bounce"></div><div className="w-2 h-2 bg-[#F2ABAC] rounded-full animate-bounce delay-75"></div><div className="w-2 h-2 bg-[#F2ABAC] rounded-full animate-bounce delay-150"></div></div>}
              <div ref={chatEndRef} />
            </div>
            <div className="p-4 bg-white border-t border-[#F4EFEB] flex gap-2 flex-shrink-0" style={{ paddingBottom: 'calc(1rem + var(--keyboard-height, 0px))' }}>
              <input type="text" placeholder="AIにメッセージ..." className="flex-1 bg-[#F9F6F3] border-none rounded-full px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#7B8E76]/20" value={userInput} onChange={(e) => setUserInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()} />
              <button onClick={handleSendMessage} className="bg-[#7B8E76] text-white w-12 h-12 rounded-full shadow-lg flex items-center justify-center flex-shrink-0 active:scale-95 transition-transform"><Send className="w-4 h-4 ml-0.5" /></button>
            </div>
          </div>
        )}
      </main>

      {/* ＝＝＝＝＝ 管理者: 削除アンドゥトースト ＝＝＝＝＝ */}
      {showUndoToast && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-3 bg-[#5A4C4C] text-white text-sm font-bold px-5 py-3.5 rounded-full shadow-xl animate-in slide-in-from-bottom duration-200">
          <span>非表示にしました</span>
          <button
            onClick={unblockProduct}
            className="bg-white text-[#5A4C4C] px-3 py-1 rounded-full text-xs font-black active:scale-95 transition-transform"
          >元に戻す</button>
        </div>
      )}

      {/* ＝＝＝＝＝ 管理者: 浮きボタン群 ＝＝＝＝＝ */}
      {isAdminMode && !showUndoToast && (
        <div className="fixed bottom-28 right-4 z-[200] flex flex-col gap-2">
          <button
            onClick={openArticleAdmin}
            className="bg-[#7B8E76] text-white text-[11px] font-black px-4 py-2.5 rounded-full shadow-lg active:scale-95 transition-transform"
          >📝 記事管理</button>
          <button
            onClick={() => { setShowBlockedList(true); fetchBlockedProducts(); }}
            className="bg-red-500 text-white text-[11px] font-black px-4 py-2.5 rounded-full shadow-lg active:scale-95 transition-transform"
          >🚫 非表示リスト</button>
          <button
            onClick={sendBroadcastPush}
            className="bg-[#E8894A] text-white text-[11px] font-black px-4 py-2.5 rounded-full shadow-lg active:scale-95 transition-transform"
          >📣 Push配信</button>
          <button
            onClick={openSaleAdmin}
            className="bg-[#D4AF37] text-white text-[11px] font-black px-4 py-2.5 rounded-full shadow-lg active:scale-95 transition-transform"
          >🛍 セール管理</button>
          <button
            onClick={diagnoseAmazon}
            className="bg-[#232F3E] text-white text-[11px] font-black px-4 py-2.5 rounded-full shadow-lg active:scale-95 transition-transform"
          >🔍 Amazon診断</button>
        </div>
      )}

      {/* ＝＝＝＝＝ 管理者: セール管理モーダル ＝＝＝＝＝ */}
      {showSaleAdmin && (
        <div className="fixed inset-0 z-[210] bg-black/50 flex items-end sm:items-center justify-center" {...backdropClose(() => setShowSaleAdmin(false))}>
          <div className="bg-[#FFFDFB] w-full max-w-lg rounded-t-[2rem] sm:rounded-[2rem] max-h-[92svh] overflow-y-auto flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-[#FFFDFB] px-6 pt-5 pb-4 flex items-center justify-between border-b border-[#F4EFEB] z-10">
              <span className="font-black text-[#5A4C4C]">🛍 セール管理</span>
              <button onClick={() => setShowSaleAdmin(false)} className="w-8 h-8 bg-[#F9F6F3] rounded-full flex items-center justify-center"><X className="w-4 h-4 text-[#A5A19E]" /></button>
            </div>
            <div className="p-6 space-y-6">
              {/* 登録フォーム */}
              <div className="bg-white border border-[#F4EFEB] rounded-2xl p-4 space-y-3">
                <p className="text-xs font-black text-[#5A4C4C]">{saleForm.id ? 'セールを編集' : '新しいセールを登録'}</p>
                <div className="flex gap-2">
                  {[['rakuten', '楽天'], ['yahoo', 'Yahoo'], ['amazon', 'Amazon']].map(([v, label]) => (
                    <button key={v} onClick={() => setSaleForm({ ...saleForm, shop: v })}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold ${saleForm.shop === v ? 'bg-[#5A4C4C] text-white' : 'bg-[#F4EFEB] text-[#8E8282]'}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <input value={saleForm.name} onChange={e => setSaleForm({ ...saleForm, name: e.target.value })} placeholder="セール名（例: 楽天スーパーセール）"
                  className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm" />
                <input value={saleForm.short_name} onChange={e => setSaleForm({ ...saleForm, short_name: e.target.value })} placeholder="バッジ用短縮名（例: スーパーセール）任意"
                  className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm" />
                <label className="block text-[10px] font-bold text-[#A5A19E]">開始（先行セール含む）
                  <input type="datetime-local" value={saleForm.start_at} onChange={e => setSaleForm({ ...saleForm, start_at: e.target.value })}
                    className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm mt-1" />
                </label>
                <label className="block text-[10px] font-bold text-[#A5A19E]">本セール開始（先行が無ければ空欄）
                  <input type="datetime-local" value={saleForm.main_start_at} onChange={e => setSaleForm({ ...saleForm, main_start_at: e.target.value })}
                    className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm mt-1" />
                </label>
                <label className="block text-[10px] font-bold text-[#A5A19E]">終了
                  <input type="datetime-local" value={saleForm.end_at} onChange={e => setSaleForm({ ...saleForm, end_at: e.target.value })}
                    className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm mt-1" />
                </label>
                <input value={saleForm.period_label} onChange={e => setSaleForm({ ...saleForm, period_label: e.target.value })} placeholder="表示用期間（例: 9/4(木)20:00〜9/11(木)）任意"
                  className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm" />
                <div className="flex gap-2">
                  <button onClick={saveSaleForm} className="flex-1 py-3 bg-[#7B8E76] text-white rounded-full text-xs font-black active:scale-95 transition-transform">
                    {saleForm.id ? '更新する' : '登録する'}
                  </button>
                  {saleForm.id && (
                    <button onClick={() => { setSaleForm(EMPTY_SALE_FORM); setPicksList([]); resetPickForm(); }} className="px-4 py-3 bg-[#F4EFEB] text-[#8E8282] rounded-full text-xs font-black">
                      新規に戻す
                    </button>
                  )}
                </div>
              </div>

              {/* 注目商品（Amazonのセールを編集中のときだけ表示） */}
              {saleForm.id && saleForm.shop === 'amazon' && (
                <div className="bg-white border border-[#F4EFEB] rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-black text-[#5A4C4C]">注目商品（Amazon vs 楽天/Yahoo比較）</p>
                  <p className="text-[10px] text-[#A5A19E] font-bold leading-relaxed">
                    自サイトの既存商品を検索して選び、Amazonの今の価格とURLだけ入力してください。
                    楽天/Yahooの現在価格・90日推移は既存データから自動で出ます。
                  </p>

                  {/* 商品検索 */}
                  <div className="relative">
                    <input
                      value={pickSelectedProduct ? pickSelectedProduct.name : pickSearchQuery}
                      onChange={(e) => {
                        setPickSelectedProduct(null);
                        setPickSearchQuery(e.target.value);
                        searchPickProducts(e.target.value);
                      }}
                      placeholder="商品名で検索（例: アップリカ ニオイポイ）"
                      className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm"
                    />
                    {!pickSelectedProduct && pickSearchQuery && (
                      <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-[#F4EFEB] rounded-xl shadow-lg max-h-56 overflow-y-auto">
                        {pickSearchLoading ? (
                          <p className="text-[11px] text-[#A5A19E] font-bold px-3 py-2.5">検索中…</p>
                        ) : pickSearchResults.length === 0 ? (
                          <p className="text-[11px] text-[#A5A19E] font-bold px-3 py-2.5">一致する商品がありません</p>
                        ) : (
                          pickSearchResults.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => { setPickSelectedProduct(p); setPickSearchResults([]); }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-[#F9F6F3]"
                            >
                              <img src={getProxiedImage(p.image_url, 'card')} alt="" className="w-8 h-8 rounded-lg object-cover flex-shrink-0 bg-[#F9F6F3]" />
                              <span className="text-xs font-bold text-[#5A4C4C] line-clamp-1">{p.name}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <input
                    value={pickAmazonUrl}
                    onChange={(e) => setPickAmazonUrl(e.target.value)}
                    placeholder="AmazonのURL（アソシエイトリンクでなくてOK）"
                    className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm"
                  />
                  <input
                    value={pickAmazonPrice}
                    onChange={(e) => setPickAmazonPrice(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Amazonの現在価格（円・数字のみ）"
                    inputMode="numeric"
                    className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-xl px-3 py-2.5 text-sm"
                  />
                  <div className="flex gap-2">
                    <button onClick={savePick} className="flex-1 py-3 bg-[#7B8E76] text-white rounded-full text-xs font-black active:scale-95 transition-transform">
                      {pickEditingId ? '更新する' : 'この商品を追加'}
                    </button>
                    {pickEditingId && (
                      <button onClick={resetPickForm} className="px-4 py-3 bg-[#F4EFEB] text-[#8E8282] rounded-full text-xs font-black">
                        キャンセル
                      </button>
                    )}
                  </div>

                  {/* 登録済みの注目商品 */}
                  {picksList.length > 0 && (
                    <ul className="space-y-2 pt-2 border-t border-[#F4EFEB]">
                      {picksList.map((pk) => (
                        <li key={pk.id} className="flex items-center gap-2 bg-[#FBF9F7] rounded-xl px-3 py-2">
                          <img src={getProxiedImage(pk.product?.image_url, 'card')} alt="" className="w-9 h-9 rounded-lg object-cover flex-shrink-0 bg-[#F9F6F3]" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#5A4C4C] line-clamp-1">{pk.product?.name || '(削除済み商品)'}</p>
                            <p className="text-[10px] text-[#A5A19E] font-bold">Amazon ¥{Number(pk.amazon_price).toLocaleString()}</p>
                          </div>
                          <button
                            onClick={() => {
                              setPickEditingId(pk.id);
                              setPickSelectedProduct(pk.product ? { id: pk.product_id, name: pk.product.name } : { id: pk.product_id, name: '(削除済み商品)' });
                              setPickAmazonUrl(pk.amazon_url);
                              setPickAmazonPrice(String(pk.amazon_price));
                            }}
                            className="text-[10px] font-black text-[#7B8E76] bg-[#EBF0EA] px-2.5 py-1.5 rounded-full flex-shrink-0"
                          >編集</button>
                          <button onClick={() => deletePick(pk.id)} className="text-[10px] font-black text-white bg-red-400 px-2.5 py-1.5 rounded-full flex-shrink-0">削除</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* 登録済み一覧 */}
              <div>
                <p className="text-xs font-black text-[#5A4C4C] mb-2">登録済みのセール</p>
                {saleAdminList.length === 0 ? (
                  <p className="text-[11px] text-[#A5A19E] font-bold">登録がありません</p>
                ) : (
                  <ul className="space-y-2">
                    {saleAdminList.map((s) => {
                      const now = Date.now();
                      const active = now >= Date.parse(s.start_at) && now < Date.parse(s.end_at);
                      return (
                        <li key={s.id} className="bg-white border border-[#F4EFEB] rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#5A4C4C] truncate">
                              {active && <span className="text-[#E8894A] mr-1">●</span>}
                              {s.name}
                              <span className="text-[#A5A19E] ml-1">({s.shop})</span>
                            </p>
                            <p className="text-[10px] text-[#A5A19E] font-bold">
                              {new Date(s.start_at).toLocaleDateString('ja-JP')} 〜 {new Date(s.end_at).toLocaleDateString('ja-JP')}
                            </p>
                          </div>
                          <div className="flex gap-1.5 flex-shrink-0">
                            <button onClick={() => {
                              setSaleForm({
                                id: s.id, shop: s.shop, name: s.name, short_name: s.short_name || '',
                                start_at: isoToLocalInput(s.start_at), main_start_at: isoToLocalInput(s.main_start_at),
                                end_at: isoToLocalInput(s.end_at), period_label: s.period_label || '',
                              });
                              resetPickForm();
                              if (s.shop === 'amazon') loadPicks(s.id); else setPicksList([]);
                            }} className="text-[10px] font-black text-[#7B8E76] bg-[#EBF0EA] px-2.5 py-1.5 rounded-full">編集</button>
                            <button onClick={() => deleteSaleRow(s.id)} className="text-[10px] font-black text-white bg-red-400 px-2.5 py-1.5 rounded-full">削除</button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ＝＝＝＝＝ 管理者: 記事管理モーダル ＝＝＝＝＝ */}
      {showArticleAdmin && (
        <div className="fixed inset-0 z-[210] bg-black/50 flex items-end sm:items-center justify-center" {...backdropClose(() => setShowArticleAdmin(false))}>
          <div className="bg-[#FFFDFB] w-full max-w-lg sm:max-w-3xl lg:max-w-5xl rounded-t-[2rem] sm:rounded-[2rem] max-h-[92svh] overflow-y-auto flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-[#FFFDFB] px-6 pt-5 pb-4 flex items-center justify-between border-b border-[#F4EFEB]">
              <span className="font-black text-[#5A4C4C]">📝 記事管理</span>
              <button onClick={() => setShowArticleAdmin(false)} className="w-8 h-8 bg-[#F9F6F3] rounded-full flex items-center justify-center"><X className="w-4 h-4 text-[#A5A19E]" /></button>
            </div>

            <div className="px-6 py-6 flex-1">
              {/* パスワード認証 */}
              {!articleAdminAuthed && (
                <div className="flex flex-col gap-4">
                  <p className="text-sm font-bold text-[#5A4C4C]">管理者パスワードを入力してください</p>
                  <input
                    type="password"
                    value={articleAdminPassword}
                    onChange={e => setArticleAdminPassword(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleArticleAuth()}
                    placeholder="パスワード"
                    className="w-full border border-[#F4EFEB] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-[#7B8E76]"
                    autoFocus
                  />
                  {articleAdminError && <p className="text-xs text-red-500 font-bold">{articleAdminError}</p>}
                  <button onClick={handleArticleAuth} className="w-full py-3 bg-[#7B8E76] text-white rounded-2xl font-black text-sm active:scale-95 transition-transform">
                    ログイン
                  </button>
                </div>
              )}

              {/* 記事一覧 */}
              {articleAdminAuthed && articleAdminView === 'list' && (
                <div>
                  <button
                    onClick={() => { setArticleForm({ slug: '', title: '', meta_description: '', content: '', published: true }); setArticleAdminView('edit'); }}
                    className="w-full py-3 border-2 border-dashed border-[#D4DDD2] rounded-2xl text-sm font-black text-[#7B8E76] mb-5 active:scale-95 transition-transform"
                  >＋ 新規記事を追加</button>
                  {articleList.length === 0 && (
                    <p className="text-xs text-center text-[#A5A19E] font-bold py-8">記事がまだありません</p>
                  )}
                  <div className="flex flex-col gap-3">
                    {articleList.map(a => (
                      <div key={a.id} className="border border-[#F4EFEB] rounded-2xl p-4">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-black text-[#5A4C4C] text-sm truncate">{a.title}</p>
                            <p className="text-[10px] text-[#A5A19E] font-bold">/article/{a.slug}</p>
                          </div>
                          <span className={`text-[9px] font-black px-2 py-1 rounded-full flex-shrink-0 ${a.published ? 'bg-[#EBF0EA] text-[#7B8E76]' : 'bg-[#F4EFEB] text-[#A5A19E]'}`}>
                            {a.published ? '公開中' : '下書き'}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleArticleEdit(a)}
                            className="flex-1 py-2 text-[11px] font-black border-2 border-[#7B8E76] rounded-xl text-[#7B8E76] active:scale-95 transition-transform"
                          >編集</button>
                          <button
                            onClick={() => handleArticleToggle(a.id, !a.published)}
                            className="flex-1 py-2 text-[11px] font-black border border-[#F4EFEB] rounded-xl text-[#A5A19E] active:scale-95 transition-transform"
                          >{a.published ? '非公開' : '公開する'}</button>
                          <button
                            onClick={() => handleArticleDelete(a.id)}
                            className="px-4 py-2 text-[11px] font-black border border-[#FFEBEB] rounded-xl text-[#F2ABAC] active:scale-95 transition-transform"
                          >削除</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 記事編集フォーム */}
              {articleAdminAuthed && articleAdminView === 'edit' && (
                <div className="flex flex-col gap-4">
                  <button onClick={() => setArticleAdminView('list')} className="flex items-center gap-1 text-xs text-[#A5A19E] font-bold mb-1">
                    <ChevronLeft className="w-4 h-4" /> 一覧に戻る
                  </button>
                  {[
                    { key: 'slug', label: 'スラッグ（URL）', placeholder: 'babycara-hikaku' },
                    { key: 'title', label: 'タイトル', placeholder: 'ベビーカーの選び方...' },
                    { key: 'meta_description', label: 'meta description（〜110文字）', placeholder: 'Google検索に表示される説明文' },
                  ].map(f => (
                    <div key={f.key}>
                      <label className="text-[10px] font-black text-[#A5A19E] uppercase tracking-widest mb-1 block">{f.label}</label>
                      <input
                        value={articleForm[f.key]}
                        onChange={e => setArticleForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        placeholder={f.placeholder}
                        className="w-full border border-[#F4EFEB] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-[#7B8E76]"
                      />
                    </div>
                  ))}
                  <div>
                    <label className="text-[10px] font-black text-[#A5A19E] uppercase tracking-widest mb-1 block">本文（Markdown）</label>
                    {/* 商品リンク挿入 */}
                    <div className="relative mb-2">
                      <div className="flex items-center gap-2 bg-[#F9F6F3] border border-[#F4EFEB] rounded-2xl px-3 py-2">
                        <Search className="w-3.5 h-3.5 text-[#A5A19E] flex-shrink-0" />
                        <input
                          value={productSearchQuery}
                          onChange={e => { setProductSearchQuery(e.target.value); searchProductsForArticle(e.target.value); }}
                          placeholder="商品を検索してリンクを挿入..."
                          className="flex-1 bg-transparent text-xs focus:outline-none text-[#5A4C4C] placeholder-[#C0B8B2]"
                        />
                        {productSearchLoading && <span className="text-[10px] text-[#A5A19E]">検索中...</span>}
                      </div>
                      {productSearchResults.length > 0 && (
                        <div className="absolute top-full left-0 right-0 z-10 bg-white border border-[#F4EFEB] rounded-2xl shadow-lg mt-1 overflow-hidden max-h-52 overflow-y-auto">
                          {productSearchResults.map(p => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => insertProductLink(p)}
                              className="w-full text-left px-4 py-2.5 hover:bg-[#F9F6F3] flex items-center justify-between gap-2 border-b border-[#F4EFEB] last:border-0"
                            >
                              <span className="text-xs font-bold text-[#5A4C4C] line-clamp-1">{p.name}</span>
                              <span className="text-[10px] text-[#A5A19E] flex-shrink-0">{p.category}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <textarea
                      ref={contentTextareaRef}
                      value={articleForm.content}
                      onChange={e => setArticleForm(prev => ({ ...prev, content: e.target.value }))}
                      placeholder="## 見出し&#10;&#10;本文をMarkdownで入力..."
                      rows={12}
                      className="w-full border border-[#F4EFEB] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-[#7B8E76] resize-y font-mono lg:min-h-[28rem]"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => handleArticleSave(false)}
                      disabled={articleSaving}
                      className="flex-1 py-3.5 border-2 border-[#D4DDD2] rounded-2xl text-sm font-black text-[#7B8E76] active:scale-95 transition-transform disabled:opacity-50"
                    >下書き保存</button>
                    <button
                      onClick={() => handleArticleSave(true)}
                      disabled={articleSaving}
                      className="flex-1 py-3.5 bg-[#7B8E76] text-white rounded-2xl text-sm font-black active:scale-95 transition-transform disabled:opacity-50"
                    >{articleSaving ? '保存中...' : '公開する'}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ＝＝＝＝＝ 管理者: ブロック済み商品モーダル ＝＝＝＝＝ */}
      {showBlockedList && (
        <div className="fixed inset-0 z-[210] bg-black/50 flex items-end" onClick={() => setShowBlockedList(false)}>
          <div className="bg-white w-full max-h-[80vh] rounded-t-[2rem] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#F4EFEB]">
              <h3 className="font-black text-[#5A4C4C] text-lg">非表示にした商品</h3>
              <button onClick={() => setShowBlockedList(false)} className="text-[#A5A19E] font-bold text-sm">閉じる</button>
            </div>
            <div className="overflow-y-auto flex-1 px-4 py-3 space-y-2">
              {isLoadingBlocked && <p className="text-center text-sm text-[#A5A19E] py-8">読み込み中...</p>}
              {!isLoadingBlocked && blockedProducts.length === 0 && (
                <p className="text-center text-sm text-[#A5A19E] py-8">非表示にした商品はありません</p>
              )}
              {blockedProducts.map(p => (
                <div key={p.id} className="flex items-center gap-3 bg-[#F9F6F3] rounded-2xl p-3">
                  {p.image_url && (
                    <img src={p.image_url} className="w-12 h-12 rounded-xl object-cover flex-shrink-0 opacity-60" alt={p.name} />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-black text-[#5A4C4C] line-clamp-2">{p.name}</p>
                    <p className="text-[10px] text-[#A5A19E]">{p.category}</p>
                  </div>
                  <button
                    onClick={() => restoreBlockedProduct(p)}
                    className="bg-[#7B8E76] text-white px-4 py-2 rounded-full text-xs font-black whitespace-nowrap active:scale-95 transition-transform"
                  >復元</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ＝＝＝＝＝ 商品詳細モーダル ＝＝＝＝＝ */}
      {selectedProduct && (
        <div className="fixed inset-0 z-[60] bg-[#FFFDFB] flex flex-col animate-in slide-in-from-bottom duration-300 lg:bg-black/50 lg:backdrop-blur-sm lg:items-center lg:justify-center" {...backdropClose(closeProduct)}>
          <div className="flex flex-col w-full h-full lg:max-w-4xl lg:max-h-[90vh] lg:rounded-3xl lg:overflow-hidden lg:shadow-2xl lg:bg-[#FFFDFB] lg:h-auto">
          <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-xl px-6 py-4 flex items-center justify-between border-b border-[#F4EFEB]">
            <button onClick={closeProduct} className="p-2 -ml-2 bg-[#F9F6F3] rounded-full text-[#5A4C4C]"><ChevronLeft className="w-6 h-6" /></button>
            <span className="text-sm font-black text-[#5A4C4C]">商品詳細</span>
            <button onClick={handleShare} className="p-2 -mr-2 text-[#A5A19E] active:scale-90 transition-transform"><Share2 className="w-5 h-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 pb-32 lg:pb-8">
            <div className="bg-[#F9F6F3] rounded-[3rem] p-6 my-6">
              <img src={getProxiedImage(selectedProduct.image, 'hero')} onError={(e) => { if (e.target.dataset.fb !== '1' && selectedProduct.image) { e.target.dataset.fb = '1'; e.target.src = selectedProduct.image; return; } e.target.onerror = null; e.target.src = "https://placehold.jp/24/7b8e76/ffffff/400x400.png?text=Baby"; }} className="w-full aspect-square object-cover rounded-[2rem] shadow-sm" alt={selectedProduct.name} />
            </div>

            <div className="flex justify-between items-start mb-8 px-1">
              <div className="flex-1 pr-4">
                <div className="flex gap-2 mb-2 flex-wrap">
                  {selectedProduct.brand && <span className="text-[10px] font-black text-[#B8860B] bg-[#FFF9E6] px-2 py-0.5 rounded-md">{selectedProduct.brand}</span>}
                  <span className="text-[10px] font-black text-[#7B8E76] bg-[#7B8E76]/10 px-2 py-0.5 rounded-md uppercase tracking-wider">{selectedProduct.category}</span>
                  {selectedProduct.giftTags && <span className="text-[10px] font-black text-[#F2ABAC] bg-[#F2ABAC]/10 px-2 py-0.5 rounded-md uppercase tracking-wider">Gift</span>}
                </div>
                <h2 className="text-2xl font-black text-[#5A4C4C] leading-tight mb-2">{selectedProduct.name}</h2>
                <div className="flex items-center gap-1 text-[#D4AF37]">
                  {[...Array(5)].map((_, i) => <Star key={i} className={`w-4 h-4 ${i < Math.floor(selectedProduct.rating) ? 'fill-current' : 'text-gray-200'}`} />)}
                  <span className="text-xs font-black text-[#A5A19E] ml-1">{selectedProduct.rating > 0 ? `(${selectedProduct.reviewsCount || 0})` : '評価なし'}</span>
                </div>
              </div>
              <button onClick={(e) => toggleFavorite(e, selectedProduct)} className="p-4 bg-white border border-[#F4EFEB] rounded-full shadow-sm">
                <Heart className={`w-6 h-6 ${isFavorite(selectedProduct.id) ? 'text-red-500 fill-current' : 'text-[#D4CDC7]'}`} />
              </button>
            </div>

            {/* サマリーは下の「ショップ比較」と同じデータを参照する。
                DBの shops をそのまま使うと、同期時に別バリアントが紛れ込んだ
                古い行まで最安値に採用され、下のショップ比較の金額と食い違う
                （例: ヘッダー¥1,035 / 比較欄の最安¥1,388）。 */}
            {(() => {
              const summaryShops = crossPlatformShops.length > 0 ? crossPlatformShops : (selectedProduct.shops || []);
              const summaryLowest = getLowestPrice(summaryShops);
              return (
                <div className="grid grid-cols-3 gap-3 mb-6 px-1">
                  <div className="bg-[#F9F6F3] rounded-[1.5rem] p-4 text-center">
                    <p className="text-[9px] font-black text-[#A5A19E] mb-1 uppercase tracking-wider">最安値</p>
                    <p className="text-sm font-black text-[#5A4C4C]">
                      {summaryLowest > 0 ? `¥${summaryLowest.toLocaleString()}` : '---'}
                    </p>
                  </div>
                  <div className="bg-[#FFF9E6] rounded-[1.5rem] p-4 text-center">
                    <p className="text-[9px] font-black text-[#A5A19E] mb-1 uppercase tracking-wider">評価</p>
                    <p className="text-sm font-black text-[#D4AF37]">{selectedProduct.rating > 0 ? `★ ${Number(selectedProduct.rating).toFixed(2)}` : '評価なし'}</p>
                  </div>
                  <div className="bg-[#F0F4EF] rounded-[1.5rem] p-4 text-center">
                    <p className="text-[9px] font-black text-[#A5A19E] mb-1 uppercase tracking-wider">取扱店舗</p>
                    <p className="text-sm font-black text-[#7B8E76]">{summaryShops.length}店</p>
                  </div>
                </div>
              );
            })()}

            {/* ─── マイベビーの月齢適合コメント（ルールベース、AIではなく即時表示） ─── */}
            {(() => {
              if (!babyInfo || babyAgeMonths == null || !selectedProduct.subCategory) return null;
              const suggestions = CATEGORY_AGE_SUGGESTIONS[selectedProduct.category];
              if (!suggestions) return null;
              const entry = suggestions.find(e => babyAgeMonths < e.maxM);
              if (!entry || !entry.sub) return null;
              const fits = selectedProduct.subCategory === entry.sub;
              return (
                <div className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 mb-6 ${fits ? 'bg-[#F0F4EF] border border-[#D4DDD2]' : 'bg-[#FFF9E6] border border-[#F4E8B8]'}`}>
                  <span className={`text-base font-black flex-shrink-0 ${fits ? 'text-[#7B8E76]' : 'text-[#D4AF37]'}`}>{fits ? '✓' : '△'}</span>
                  <p className="text-xs font-bold text-[#5A4C4C] leading-snug">
                    {fits
                      ? `${babyInfo.name || 'お子さま'}（${babyAgeLabel}）にぴったりのタイプです`
                      : `${babyInfo.name || 'お子さま'}（${babyAgeLabel}）には「${entry.sub}」タイプが一般的です`}
                  </p>
                </div>
              );
            })()}

            {/* SNSシェア: DB商品は自サイトの商品ページ、remote(検索の一時商品)は
                404を避けるため実際の出品URLを共有する。共有先が全く無い時だけ非表示。 */}
            {(() => {
              const pUrl = getShareUrl();
              if (!pUrl || pUrl === 'https://honestbaby-care.com/') return null;
              const pText = `${selectedProduct.name} | HonestBaby`;
              const snsButtons = [
                { key: 'line', label: 'LINE', bg: '#06C755',
                  href: `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(pUrl)}` },
                { key: 'x', label: 'X', bg: '#000000',
                  href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(pText)}&url=${encodeURIComponent(pUrl)}` },
                { key: 'threads', label: 'Threads', bg: '#000000',
                  href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${pText} ${pUrl}`)}` },
                { key: 'facebook', label: 'Facebook', bg: '#1877F2',
                  href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pUrl)}` },
              ];
              return (
                <div className="mb-8 px-1">
                  <p className="text-[11px] font-black text-[#A5A19E] tracking-widest uppercase mb-3">この商品をシェア</p>
                  <div className="flex items-start gap-4 flex-wrap">
                    {snsButtons.map((it) => (
                      <a key={it.key} href={it.href} target="_blank" rel="noopener noreferrer"
                         aria-label={`${it.label}でシェア`}
                         className="flex flex-col items-center gap-1.5 active:scale-90 transition-transform">
                        <span className="w-12 h-12 rounded-full flex items-center justify-center shadow-sm"
                              style={{ backgroundColor: it.bg }}>
                          <SnsLogo name={it.key} className="w-[22px] h-[22px] text-white" />
                        </span>
                        <span className="text-[10px] font-bold text-[#8E8282]">{it.label}</span>
                      </a>
                    ))}
                    <button onClick={handleShare} aria-label="その他の方法でシェア"
                            className="flex flex-col items-center gap-1.5 active:scale-90 transition-transform">
                      <span className="w-12 h-12 rounded-full flex items-center justify-center shadow-sm bg-[#F0EBE6] text-[#7B8E76]">
                        <Share2 className="w-5 h-5" />
                      </span>
                      <span className="text-[10px] font-bold text-[#8E8282]">その他</span>
                    </button>
                  </div>
                </div>
              );
            })()}

            {selectedProduct.description && (
              <section className="mb-10 bg-white border border-[#F4EFEB] p-6 rounded-[2rem] shadow-sm">
                <h3 className="font-black text-[#5A4C4C] flex items-center gap-2 mb-3">
                  <Info className="w-4 h-4 text-[#7B8E76]" /> 商品について
                </h3>
                <p className="text-sm text-[#8E8282] leading-relaxed font-medium">{selectedProduct.description}</p>
              </section>
            )}

            <section className="mb-10 bg-[#FFF5F5] border border-[#FFEBEB] p-8 rounded-[2.5rem] relative overflow-hidden">
              <div className="flex items-center gap-2 mb-4 relative z-10"><Sparkles className="w-5 h-5 text-[#F2ABAC]" /><h3 className="font-black text-[#5A4C4C] text-lg">AIによる分析</h3></div>
              <p className="text-sm text-[#8E8282] leading-relaxed font-medium mb-8 relative z-10">{selectedProduct.aiAnalysis}</p>
              <button onClick={() => {
                setActiveTab('ai');
                const shopInfo = (selectedProduct.shops || []).map(s => {
                  const price = s.lowestPrice || s.lowest_price || s.price;
                  const name = s.name || s.shop_name || 'ショップ';
                  return `${name}: ¥${price ? price.toLocaleString() : '不明'}`;
                }).join(', ');
                const context = `[商品詳細データ]
名前: ${selectedProduct.name}
ブランド: ${selectedProduct.brand}
価格帯: ${selectedProduct.price ? selectedProduct.price.toLocaleString() + '円' : '不明'}
ショップ状況: ${shopInfo}
AI分析: ${selectedProduct.aiAnalysis || ''}

この商品について、他と比較したメリット・デメリットや、今の買い得度を詳しく教えてください。`;
                setUserInput(context);
                setSelectedProduct(null);
              }} className="w-full py-4 bg-white border border-[#F2ABAC] text-[#F2ABAC] rounded-full text-xs font-black shadow-sm active:scale-95 transition-transform relative z-10">AIコンサルタントにさらに聞く</button>
              <button onClick={() => { setAlertTargetPrice(''); setShowPriceAlertModal(true); }} className="w-full mt-3 py-4 bg-[#FFF9E6] border border-[#F9DC5C]/40 text-[#B8860B] rounded-full text-xs font-black shadow-sm active:scale-95 transition-transform relative z-10 flex items-center justify-center gap-2">
                <BellRing className="w-4 h-4" /> 価格アラートを設定する
              </button>
              <Bot className="absolute right-[-10%] bottom-[-10%] w-32 h-32 text-[#F2ABAC] opacity-10 rotate-12" />
            </section>

            {selectedProduct.usedPrice && (
              <section className="mb-8 bg-white border border-[#F4EFEB] p-6 rounded-[2rem] flex items-center justify-between shadow-sm">
                <div>
                  <h4 className="text-sm font-black text-[#5A4C4C] flex items-center gap-2"><Store className="w-4 h-4 text-[#A5A19E]" /> フリマ相場</h4>
                  <p className="text-[10px] text-[#A5A19E] font-bold mt-1">新品を買うか迷った時の参考に</p>
                </div>
                <div className="text-right">
                  <span className="text-lg font-black text-[#7B8E76]">{selectedProduct.usedPrice}</span>
                </div>
              </section>
            )}

            {/* 価格推移チャート（過去90日・日次記録） */}
            {priceHistory.length > 0 && (
              <div className="mb-8">
                <PriceHistoryChart history={priceHistory} />
                <button
                  onClick={() => { setAlertTargetPrice(''); setShowPriceAlertModal(true); }}
                  className="mt-2 px-1 text-[10px] font-black text-[#B8860B] flex items-center gap-1 active:scale-95 transition-transform"
                >
                  <BellRing className="w-3 h-3" /> 目標価格になったら通知を受け取る（価格アラート）
                </button>
              </div>
            )}

            {/* お得な日カレンダー（楽天・Yahooを1カード2カラムに集約してコンパクト表示） */}
            {(() => {
              const hasYahoo =
                (selectedProduct.shops || []).some(s => (s.name || '').includes('Yahoo')) ||
                crossPlatformShops.some(s => s.source === 'yahoo');
              const hasRakuten =
                (selectedProduct.shops || []).some(s => (s.name || '').includes('楽天')) ||
                crossPlatformShops.some(s => s.source === 'rakuten');

              const cols = [];
              if (hasRakuten) {
                const events = getRakutenSaleEvents(new Date(), 3);
                if (events.length) cols.push({ key: 'rakuten', icon: Store, label: '楽天市場', accent: '#BF3F3F', softBg: '#FDEDED', softBorder: '#F7C9C9', events });
              }
              if (hasYahoo) {
                const events = getYahooSaleEvents(new Date(), 3);
                if (events.length) cols.push({ key: 'yahoo', icon: ShoppingBag, label: 'Yahoo!', accent: '#E07A30', softBg: '#FFF3E8', softBorder: '#FFD9B5', events });
              }
              if (!cols.length) return null;

              const fmt = (d) => `${d.getMonth() + 1}/${d.getDate()}(${['日', '月', '火', '水', '木', '金', '土'][d.getDay()]})`;

              return (
                <section className="mb-8 bg-white border border-[#F4EFEB] rounded-[2rem] p-5 shadow-sm">
                  <h3 className="font-black text-[#5A4C4C] text-sm flex items-center gap-1.5 mb-3">
                    <Calendar className="w-4 h-4 text-[#7B8E76]" strokeWidth={2.5} /> ポイントアップの日
                    <span className="text-[9px] text-[#A5A19E] font-bold ml-auto">この日に買うとお得</span>
                  </h3>
                  <div className={`grid gap-3 ${cols.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {cols.map((col) => (
                      <div key={col.key} className="rounded-2xl border p-3" style={{ borderColor: col.softBorder }}>
                        <p className="text-[11px] font-black mb-2 flex items-center gap-1" style={{ color: col.accent }}>
                          <col.icon className="w-3.5 h-3.5" strokeWidth={2.5} />{col.label}
                        </p>
                        <ul className="space-y-1.5">
                          {col.events.map((ev, i) => (
                            <li
                              key={i}
                              className={`rounded-lg px-2 py-1.5 ${ev.isToday ? '' : 'bg-[#F9F6F3]'}`}
                              style={ev.isToday ? { backgroundColor: col.softBg } : undefined}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className="text-[11px] font-black whitespace-nowrap"
                                  style={{ color: ev.isToday ? col.accent : '#5A4C4C' }}
                                >
                                  {ev.isToday ? '今日！' : fmt(ev.dateObj)}
                                </span>
                                <span className="text-[11px] font-black whitespace-nowrap" style={{ color: col.accent }}>
                                  {ev.bonus}
                                </span>
                              </div>
                              <p className="text-[9px] font-bold text-[#8E8282] leading-tight truncate">{ev.name}</p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}

            {/* ショップ比較 */}
            <section className="mb-12">
              <div className="flex items-center justify-between mb-6 px-1">
                <h3 className="font-black text-[#5A4C4C] text-xl flex items-center gap-2"><TrendingUp className="w-5 h-5 text-[#7B8E76]" /> ショップ比較</h3>
                {crossPlatformShops.some(s => s._qty && s._qty.count > 1) && (
                  <div className="flex items-center gap-1 bg-[#F9F6F3] px-3 py-1.5 rounded-full text-[10px] font-black text-[#8E8282]">
                    <Calculator className="w-3 h-3" /> 内容量・単価つき
                  </div>
                )}
              </div>

              {isCrossLoading && (
                <div className="text-center text-xs text-[#A5A19E] py-3 animate-pulse">各ショップの最安値を検索中...</div>
              )}

              <div className="space-y-4">
                {(() => {
                  const existingShops = selectedProduct.shops || [];
                  const allCandidates = [...existingShops, ...crossPlatformShops];

                  // 外れ値除去: 中央値の15%未満の価格は別商品の誤マッチとして除外
                  const nonZero = allCandidates
                    .map(s => s.lowestPrice || s.price || 0)
                    .filter(p => p > 0)
                    .sort((a, b) => a - b);
                  const median = nonZero.length > 0 ? nonZero[Math.floor(nonZero.length / 2)] : 0;
                  const isReasonablePrice = (s) => {
                    const p = s.lowestPrice || s.price || 0;
                    return !median || p === 0 || p >= median * 0.15;
                  };

                  const shopByKey = new Map();
                  // source を含めることで楽天とYahooの同名ショップが別エントリになる
                  const shopKey = (s) => {
                    const name = (s.name || s.shop_name || '').toLowerCase();
                    const src = s.source || '';
                    return src ? `${src}:${name}` : name;
                  };

                  // crossPlatformShops はAPIから取得した正確なURLを持つため優先
                  const hasCrossRakuten = crossPlatformShops.some(s => s.source === 'rakuten');
                  const hasCrossYahoo = crossPlatformShops.some(s => s.source === 'yahoo');

                  for (const s of crossPlatformShops.filter(isReasonablePrice)) {
                    const key = shopKey(s);
                    if (!key) continue;
                    const cur = shopByKey.get(key);
                    if (!cur || (s.lowestPrice || s.price || Infinity) < (cur.lowestPrice || cur.price || Infinity)) {
                      shopByKey.set(key, s);
                    }
                  }

                  for (const s of existingShops.filter(isReasonablePrice)) {
                    const key = shopKey(s);
                    if (!key) continue;
                    // 楽天・Yahoo はDBに古いURLが入っているため常にスキップし、APIの新鮮データのみ使う
                    if (key.includes('楽天') || key.includes('yahoo') || key.includes('ヤフー')) continue;
                    const cur = shopByKey.get(key);
                    if (!cur || (s.lowestPrice || s.price || Infinity) < (cur.lowestPrice || cur.price || Infinity)) {
                      shopByKey.set(key, s);
                    }
                  }
                  
                  // Amazonを統合
                  if (!shopByKey.has('amazon.co.jp') && !shopByKey.has('amazon')) {
                    shopByKey.set('amazon', {
                      name: 'Amazon.co.jp',
                      source: 'amazon',
                      type: 'mall',
                      // Creators APIで実価格が取れていれば直リンク+価格表示、未開通時は検索リンク
                      lowestPrice: amazonLive?.price || 0,
                      _itemName: amazonLive?.name || null,
                      _qty: amazonLive?.name ? parseQuantity(amazonLive.name) : null,
                      url: amazonLive?.url
                        ? withAmazonTag(amazonLive.url)
                        : getAmazonUrl(selectedProduct.name.split(/[\s　]+/).slice(0, 4).join(' ')),
                      sellers: []
                    });
                  }

                  const RENTAL_KW = ['レンタル', 'rental', 'レンタ', 'リース', '貸出', 'ナイスベビー', 'nicebaby', 'ベビレンタ'];
                  const checkRental = (s) => {
                    const targets = [s.name || '', s.shop_name || '', ...(s.sellers || []).flatMap(sel => [sel.name || '', sel.note || ''])];
                    return targets.some(t => RENTAL_KW.some(k => t.toLowerCase().includes(k.toLowerCase())));
                  };
                  // 購入品の比較にはレンタル出品（延長プラン等）を出さない。商品自体がレンタルなら表示する。
                  const hideRental = selectedProduct.category !== 'レンタル';
                  const mapped = Array.from(shopByKey.values())
                    .map(s => {
                      const sellerName = s.name || s.shop_name || '';
                      const platformLabel = PLATFORM_LABEL[s.source];
                      return {
                        ...s,
                        _isRental: checkRental(s),
                        _displayName: platformLabel || sellerName,
                        _sellerLabel: platformLabel && platformLabel !== sellerName ? sellerName : null,
                      };
                    })
                    .filter(s => !hideRental || !s._isRental);
                  // 比較対象（価格ありの非レンタル）が全て内容量を持つ時だけ、単価(¥/枚)で
                  // 並べ替えて「実質最安」を上に出す。1つでも数量不明なら絶対価格順（安全側）。
                  const priced = mapped.filter(s => s.lowestPrice > 0 && !s._isRental);
                  const useUnit = priced.length > 1 && priced.every(s => s._qty && s._qty.count > 1);
                  const unitOf = (s) => (s._qty && s._qty.count > 0 ? s.lowestPrice / s._qty.count : Infinity);
                  const sorted = mapped.sort((a, b) => {
                    if (a._isRental !== b._isRental) return a._isRental ? 1 : -1;
                    if (a.lowestPrice === 0) return 1;
                    if (b.lowestPrice === 0) return -1;
                    return useUnit ? unitOf(a) - unitOf(b) : (a.lowestPrice || a.price) - (b.lowestPrice || b.price);
                  });
                  if (useUnit) {
                    const top = sorted.find(s => s.lowestPrice > 0 && !s._isRental);
                    if (top) top._bestUnit = true; // 実質最安（1枚あたり）の印
                  }
                  return sorted;
                })().map((shop, idx) => {
                  // 出品が2件以上ある行だけアコーディオン展開（公式/最安/高評価の比較）。
                  // 出品が1件以下（1店舗/Amazon）の行は、行全体をリンク化して1タップで直接遷移する。
                  const canExpand = (shop.sellers?.length || 0) > 1;
                  const directUrl = toVCUrl(shop.url || shop.sellers?.[0]?.url || '#');
                  // ヘッダー行の中身（ショップ名・バッジ・価格・アイコン）。展開/直接遷移で共用。
                  const header = (
                    <>
                      <div className="flex-1 pr-4">
                        <div className="flex items-center flex-wrap gap-2 mb-1.5">
                          <div className="w-5 h-5 rounded-md flex items-center justify-center overflow-hidden border border-[#F4EFEB] bg-white">
                            {(() => {
                              // 各モールのfavicon.icoは直リンクが不安定なため、Googleのfaviconサービスに統一。
                              const domainBySource = { rakuten: 'rakuten.co.jp', yahoo: 'shopping.yahoo.co.jp', amazon: 'amazon.co.jp' };
                              const sp = SPECIALTY_SHOPS.find(s => s.source === (shop.source || ''));
                              const domain = domainBySource[shop.source] || sp?.domain;
                              // 端末のコンテンツブロッカーが外部画像を遮断するため、
                              // ロゴも同一オリジンの画像プロキシ(/api/img)経由で配信する。
                              return domain
                                ? <img src={`/api/img?url=${encodeURIComponent(`https://www.google.com/s2/favicons?domain=${domain}&sz=64`)}`} alt="" className="w-3.5 h-3.5" loading="lazy" onError={e => { e.target.style.display = 'none'; }} />
                                : <Store className="w-3.5 h-3.5 text-[#A5A19E]" />;
                            })()}
                          </div>
                          <p className="text-base font-black text-[#5A4C4C]">{shop._displayName}</p>
                          {shop.type === 'official' && (
                            <span className="bg-gradient-to-r from-[#F2ABAC] to-[#F78CA0] text-white text-[9px] font-black px-2.5 py-1 rounded-md flex items-center gap-1 shadow-sm">
                              <ShieldCheck className="w-2.5 h-2.5" /> 公式
                            </span>
                          )}
                          {(() => {
                            const b = getShopBadge(activeSale, todayDeals, shop._displayName || shop.name || '', shop.source || '');
                            if (!b) return null;
                            return (
                              <span className={`text-[9px] font-black px-2.5 py-1 rounded-full whitespace-nowrap border ${
                                b.kind === 'sale' ? 'bg-white border-[#E8894A] text-[#E8894A]' : 'bg-[#FFF9E6] border-[#F2E3AE] text-[#B8933D]'
                              }`}>
                                {b.label}
                              </span>
                            );
                          })()}
                          {shop._isRental && (
                            <span className="bg-[#7BA7CC] text-white text-[9px] font-black px-2.5 py-1 rounded-md">
                              レンタル
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-[#A5A19E] mt-2 font-bold">
                          {shop._isRental
                            ? ((shop.sellers || []).filter(sl => sl.period).length > 1
                                ? 'レンタル料金（期間により異なります・タップで詳細）'
                                : 'レンタル料金（新品購入ではありません）')
                            : shop.lowestPrice > 0 && shop._sellerLabel ? `最安ショップ: ${shop._sellerLabel}`
                            : shop.lowestPrice > 0 ? `出品者: ${Math.max(1, (shop.sellers || []).length)}店舗`
                            : "最新の価格・在庫をチェック"}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <div className="flex flex-col items-end leading-tight">
                          <span className="text-2xl font-black text-[#7B8E76]">
                            {shop.lowestPrice > 0 ? `¥${shop.lowestPrice.toLocaleString()}` : '最安値をチェック'}
                          </span>
                          {shop._qty && shop._qty.count > 1 && shop.lowestPrice > 0 && !shop._isRental && (
                            <span className="flex items-center gap-1 mt-0.5 whitespace-nowrap">
                              {shop._bestUnit && (
                                <span className="inline-flex items-center gap-0.5 text-[8px] font-black px-1.5 py-0.5 rounded-full bg-[#7B8E76] text-white">
                                  <Trophy className="w-2 h-2" strokeWidth={2.5} />1{shop._qty.unit}あたり最安
                                </span>
                              )}
                              <span className="text-[10px] font-black text-[#F2ABAC]">
                                {shop._qty.count}{shop._qty.unit} ・ 1{shop._qty.unit}あたり ¥{(shop.lowestPrice / shop._qty.count).toFixed(1)}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="text-[#A5A19E] bg-white p-1 rounded-full shadow-sm">
                          {canExpand ? (expandedMall === shop._displayName ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : <ExternalLink className="w-4 h-4" />}
                        </div>
                      </div>
                    </>
                  );
                  return (
                    <div key={idx} className={`bg-white border rounded-[2rem] overflow-hidden shadow-sm transition-all ${shop.type === 'official' ? 'border-[#F2ABAC] shadow-[#F2ABAC]/10' : 'border-[#F4EFEB]'}`}>
                      {canExpand ? (
                        <div className={`p-6 flex items-center justify-between cursor-pointer ${shop.type === 'official' ? 'bg-[#FFF5F5]' : 'active:bg-[#F9F6F3]'}`}
                          onClick={() => setExpandedMall(expandedMall === shop._displayName ? null : shop._displayName)}>
                          {header}
                        </div>
                      ) : (
                        <a href={directUrl} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="app-shoplist"
                          className={`p-6 flex items-center justify-between cursor-pointer no-underline text-inherit ${shop.type === 'official' ? 'bg-[#FFF5F5]' : 'active:bg-[#F9F6F3]'}`}>
                          {header}
                        </a>
                      )}

                    {/* 出品者アコーディオン（公式/最安値/高評価 をラベル付きで表示） */}
                    {expandedMall === shop._displayName && shop.sellers?.length > 0 && (
                      <div className="bg-[#F9F6F3] border-t border-[#F4EFEB] p-4 space-y-3">
                        {[...shop.sellers]
                          .sort((a, b) => {
                            const order = { official: 0, cheapest: 1, top_rated: 2 };
                            return (order[a.role] ?? 3) - (order[b.role] ?? 3);
                          })
                          .map((seller, sIdx) => {
                            const roleLabel = seller.role === 'official' ? { text: '公式', bg: 'bg-[#F2ABAC]' }
                              : seller.role === 'cheapest' ? { text: '最安値', bg: 'bg-[#7B8E76]' }
                              : seller.role === 'top_rated' ? { text: '高評価', bg: 'bg-[#D4AF37]' }
                              : null;
                            return (
                              <div key={sIdx} className="bg-white p-5 rounded-[1.5rem] flex items-center justify-between shadow-sm">
                                <div className="flex-1 pr-4">
                                  {(seller.period || roleLabel) && (
                                    <div className="flex items-center gap-1.5 mb-1.5">
                                      {seller.period && (
                                        <span className="inline-block text-white text-[9px] font-black px-2 py-0.5 rounded bg-[#7BA7CC]">
                                          {seller.period}
                                        </span>
                                      )}
                                      {roleLabel && (
                                        <span className={`inline-block text-white text-[9px] font-black px-2 py-0.5 rounded ${roleLabel.bg}`}>
                                          {roleLabel.text}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <p className="text-xs font-black text-[#5A4C4C] line-clamp-1">{seller.name}</p>
                                  <div className="flex flex-wrap gap-2 mt-2 text-[9px] font-bold">
                                    {seller.rating > 0 && (
                                      <span className="text-[#D4AF37] bg-[#FFF9E6] px-2 py-0.5 rounded">
                                        ★ {Number(seller.rating).toFixed(1)}{seller.reviews_count > 0 ? ` (${seller.reviews_count}件)` : ''}
                                      </span>
                                    )}
                                    {seller.shipping === 0 ? <span className="text-[#7B8E76] bg-[#7B8E76]/10 px-2 py-0.5 rounded">送料無料</span> : seller.shipping > 0 ? <span className="text-[#8E8282]">送料 {seller.shipping}円</span> : null}
                                    {seller.points > 0 && <span className="text-[#D4AF37] bg-[#FFF9E6] px-2 py-0.5 rounded">{seller.points}pt還元</span>}
                                  </div>
                                </div>
                                <div className="flex flex-col items-end gap-2 border-l border-[#F4EFEB] pl-4">
                                  <span className="text-sm font-black text-[#7B8E76]">¥{seller.price.toLocaleString()}</span>
                                  <a href={toVCUrl(seller.url) || '#'} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="app-shoplist-seller" className={`text-white px-5 py-2.5 rounded-full text-[10px] font-black shadow-sm whitespace-nowrap active:scale-95 transition-transform ${shop.type === 'official' ? 'bg-[#F2ABAC]' : 'bg-[#7B8E76]'}`}>
                                    ショップへ
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ＝＝＝＝＝ 口コミセクション ＝＝＝＝＝ */}
            <section className="mb-12">
              <div className="flex items-center gap-2 mb-6 px-1">
                <MessageCircle className="w-5 h-5 text-[#F2ABAC]" />
                <h3 className="font-black text-[#5A4C4C] text-xl">口コミ・レビュー</h3>
              </div>

              <div>
                  <div className="flex items-center justify-between mb-6 px-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-[#5A4C4C]">{selectedProduct.rating > 0 ? Number(selectedProduct.rating).toFixed(2) : '−'}</span>
                      <div className="flex items-center text-[#D4AF37]">
                        {[...Array(5)].map((_, i) => <Star key={i} className={`w-4 h-4 ${i < Math.floor(selectedProduct.rating) ? 'fill-current' : 'text-gray-200'}`} />)}
                      </div>
                    </div>
                    <button
                      onClick={() => setIsReviewFormOpen(true)}
                      className="flex items-center gap-1.5 bg-[#7B8E76] text-white px-4 py-2.5 rounded-full text-[11px] font-black shadow-sm active:scale-95 transition-transform"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> 口コミを書く
                    </button>
                  </div>

                  <div className="space-y-4">
                    {sortedHonestReviews.length > 0 ? (
                      sortedHonestReviews.map(review => (
                        review.image_url ? (
                          // Instagram風: 画像中心レイアウト
                          <div key={review.id} className="bg-white border border-[#F4EFEB] rounded-[2rem] overflow-hidden shadow-sm">
                            <div className="flex items-center justify-between px-5 pt-5 pb-3">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#F2ABAC] to-[#E5DACE] flex items-center justify-center text-white shadow-sm"><User className="w-4 h-4" /></div>
                                <div>
                                  <p className="text-sm font-black text-[#5A4C4C]">{review.user}</p>
                                  <p className="text-[10px] font-bold text-[#A5A19E]">{review.date}</p>
                                </div>
                              </div>
                              <div className="flex text-[#D4AF37]">
                                {[...Array(5)].map((_, i) => <Star key={i} className={`w-3.5 h-3.5 ${i < review.rating ? 'fill-current' : 'text-gray-200'}`} />)}
                              </div>
                            </div>
                            <img src={review.image_url} alt="レビュー写真" className="w-full aspect-square object-cover" />
                            <div className="px-5 py-4">
                              <div className="flex items-center gap-2 mb-2 text-[#F2ABAC]">
                                <Heart className="w-5 h-5 fill-current" />
                                <span className="text-xs font-black text-[#5A4C4C]">使ってよかった</span>
                              </div>
                              {(review.tags || []).length > 0 && (
                                <div className="flex flex-wrap gap-1.5 mb-2">
                                  {review.tags.map((t) => (
                                    <span key={t} className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EBF0EA] text-[#7B8E76]">{t}</span>
                                  ))}
                                </div>
                              )}
                              {review.comment && <p className="text-sm text-[#5A4C4C] leading-relaxed font-medium">{review.comment}</p>}
                              <div className="mt-3">
                                <ReviewHelpfulButton reviewId={review.id} initialCount={review.helpful_count} />
                              </div>
                            </div>
                          </div>
                        ) : (
                          // テキスト中心: 従来の白カード
                          <div key={review.id} className="bg-white border border-[#F4EFEB] p-6 rounded-[2rem] shadow-sm">
                            <div className="flex justify-between items-start mb-3">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-[#E5DACE] flex items-center justify-center text-white"><User className="w-4 h-4" /></div>
                                <div>
                                  <p className="text-xs font-black text-[#5A4C4C]">{review.user}</p>
                                  <p className="text-[9px] font-bold text-[#A5A19E]">{review.date}</p>
                                </div>
                              </div>
                              <div className="flex text-[#D4AF37]">
                                {[...Array(5)].map((_, i) => <Star key={i} className={`w-3 h-3 ${i < review.rating ? 'fill-current' : 'text-gray-200'}`} />)}
                              </div>
                            </div>
                            {(review.tags || []).length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {review.tags.map((t) => (
                                  <span key={t} className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EBF0EA] text-[#7B8E76]">{t}</span>
                                ))}
                              </div>
                            )}
                            {review.comment && <p className="text-xs text-[#5A4C4C] leading-relaxed font-medium">"{review.comment}"</p>}
                            <div className="mt-3">
                              <ReviewHelpfulButton reviewId={review.id} initialCount={review.helpful_count} />
                            </div>
                          </div>
                        )
                      ))
                    ) : (
                      <div className="py-12 bg-white border-2 border-dashed border-[#F4EFEB] rounded-[2rem] text-center">
                        <p className="text-xs text-[#A5A19E] font-bold uppercase tracking-widest leading-loose">まだ口コミがありません<br />最初のレビューを書いてみませんか？</p>
                      </div>
                    )}
                  </div>
              </div>
            </section>
          </div>
          </div>
        </div>
      )}

      {/* ＝＝＝＝＝ 口コミ投稿モーダル ＝＝＝＝＝ */}
      {isReviewFormOpen && selectedProduct && (
        <div className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm flex justify-center items-end animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-lg rounded-t-[2.5rem] p-6 pb-12 shadow-2xl animate-in slide-in-from-bottom duration-300 lg:rounded-[2rem] lg:pb-8">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-black text-[#5A4C4C] text-lg">口コミを投稿</h3>
              <button onClick={() => setIsReviewFormOpen(false)} className="p-2 bg-[#F9F6F3] rounded-full"><X className="w-5 h-5 text-[#A5A19E]" /></button>
            </div>

            <div className="flex items-center gap-3 mb-6 bg-[#F9F6F3] p-3 rounded-[1.5rem]">
              <img src={getProxiedImage(selectedProduct.image, 'card')} onError={(e) => { if (e.target.dataset.fb !== '1' && selectedProduct.image) { e.target.dataset.fb = '1'; e.target.src = selectedProduct.image; return; } e.target.onerror = null; e.target.src = "https://placehold.jp/24/7b8e76/ffffff/400x400.png?text=Baby"; }} className="w-12 h-12 object-cover rounded-xl" alt="product" />
              <p className="text-xs font-black text-[#5A4C4C] line-clamp-1 flex-1">{selectedProduct.name}</p>
            </div>

            <div className="mb-6 text-center">
              <p className="text-[10px] font-bold text-[#A5A19E] mb-2">タップして評価</p>
              <div className="flex justify-center gap-2">
                {[1, 2, 3, 4, 5].map(star => (
                  <button key={star} onClick={() => setReviewForm({ ...reviewForm, rating: star })}>
                    <Star className={`w-8 h-8 transition-colors ${star <= reviewForm.rating ? 'text-[#D4AF37] fill-current scale-110' : 'text-gray-200'}`} />
                  </button>
                ))}
              </div>
            </div>

            {/* 30秒レビュー: あてはまるタグをタップ（タグだけでも投稿OK） */}
            <div className="mb-4">
              <p className="text-[10px] font-bold text-[#A5A19E] mb-2 text-center">あてはまるものをタップ（タグだけでも投稿できます）</p>
              <div className="flex flex-wrap gap-1.5 justify-center">
                {REVIEW_TAGS.map((tag) => {
                  const on = reviewForm.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      onClick={() => setReviewForm({
                        ...reviewForm,
                        tags: on ? reviewForm.tags.filter((t) => t !== tag) : [...reviewForm.tags, tag],
                      })}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all active:scale-95 ${
                        on ? 'bg-[#7B8E76] text-white shadow-sm' : 'bg-[#F4EFEB] text-[#8E8282]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-6">
              <textarea
                className="w-full bg-[#FFFDFB] border border-[#F4EFEB] rounded-[1.5rem] p-4 text-sm focus:outline-none focus:border-[#F2ABAC] focus:ring-4 focus:ring-[#F2ABAC]/10 transition-all resize-none font-medium text-[#5A4C4C]"
                rows="3"
                maxLength={2000}
                placeholder="ひとこと感想があればぜひ！（任意）"
                value={reviewForm.content}
                onChange={(e) => setReviewForm({ ...reviewForm, content: e.target.value })}
              />
            </div>

            <div className="flex gap-3 mb-8">
              <input
                ref={reviewPhotoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setReviewPhotoFile(file);
                  setReviewPhotoPreview(URL.createObjectURL(file));
                }}
              />
              {reviewPhotoPreview ? (
                <div className="relative flex-1">
                  <img src={reviewPhotoPreview} alt="preview" className="w-full h-24 object-cover rounded-2xl" />
                  <button onClick={() => { setReviewPhotoFile(null); setReviewPhotoPreview(null); }} className="absolute top-1 right-1 bg-black/50 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">×</button>
                </div>
              ) : (
                <button onClick={() => reviewPhotoInputRef.current?.click()} className="flex-1 py-3 border-2 border-dashed border-[#F4EFEB] rounded-2xl flex flex-col items-center justify-center gap-1 text-[#A5A19E] hover:bg-[#F9F6F3] transition-colors">
                  <Camera className="w-5 h-5" />
                  <span className="text-[9px] font-bold">写真を追加</span>
                </button>
              )}
            </div>

            <p className="text-[10px] font-bold text-[#A5A19E] mb-3 text-center">お名前は公開されません（「HonestBabyユーザー」と表示されます）</p>
            <button
              onClick={submitReview}
              disabled={(!reviewForm.content.trim() && reviewForm.tags.length === 0) || isSubmittingReview}
              className="w-full py-4 bg-[#7B8E76] text-white rounded-full font-black shadow-lg disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 transition-all"
            >
              {isSubmittingReview ? "送信中..." : "投稿する"}
            </button>
          </div>
        </div>
      )}

      {/* ＝＝＝＝＝ 出産準備リスト診断モーダル ＝＝＝＝＝ */}
      {showDiagModal && (
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm" {...backdropClose(() => setShowDiagModal(false))}>
          <div className="bg-[#FFFDFB] w-full max-w-lg rounded-t-[2.5rem] sm:rounded-[2.5rem] max-h-[90svh] overflow-y-auto">
            <div className="sticky top-0 bg-[#FFFDFB] px-6 pt-6 pb-4 flex items-center justify-between border-b border-[#F4EFEB]">
              <div className="flex items-center gap-2">
                <Baby className="w-5 h-5 text-[#7B8E76]" />
                <span className="font-black text-[#5A4C4C]">出産準備リスト診断</span>
              </div>
              <button onClick={() => setShowDiagModal(false)} className="w-8 h-8 bg-[#F9F6F3] rounded-full flex items-center justify-center"><X className="w-4 h-4 text-[#A5A19E]" /></button>
            </div>

            <div className="px-6 py-6">
              {/* 質問ステップ */}
              {diagResult === null && !isDiagLoading && (
                <div>
                  <div className="flex gap-1 mb-6">
                    {DIAG_QUESTIONS.map((_, i) => (
                      <div key={i} className={`h-1 flex-1 rounded-full ${i <= diagStep ? 'bg-[#7B8E76]' : 'bg-[#F4EFEB]'}`} />
                    ))}
                  </div>
                  <p className="text-xs font-black text-[#7B8E76] uppercase tracking-widest mb-2">質問 {diagStep + 1} / {DIAG_QUESTIONS.length}</p>
                  <h3 className="text-lg font-black text-[#5A4C4C] mb-6 leading-snug">{DIAG_QUESTIONS[diagStep].question}</h3>
                  <div className="flex flex-col gap-3">
                    {DIAG_QUESTIONS[diagStep].options.map(opt => {
                      const isSelected = diagAnswers[DIAG_QUESTIONS[diagStep].key] === opt;
                      return (
                        <button
                          key={opt}
                          className={`w-full text-left px-5 py-4 rounded-[1.5rem] text-sm font-bold border-2 transition-all active:scale-95 ${isSelected ? 'border-[#7B8E76] bg-[#EBF0EA] text-[#5A4C4C]' : 'border-[#F4EFEB] bg-white text-[#5A4C4C] hover:border-[#D4DDD2]'}`}
                          onClick={() => {
                            const key = DIAG_QUESTIONS[diagStep].key;
                            const newAnswers = { ...diagAnswers, [key]: opt };
                            setDiagAnswers(newAnswers);
                            if (diagStep < DIAG_QUESTIONS.length - 1) {
                              setDiagStep(diagStep + 1);
                            } else {
                              setDiagStep(DIAG_QUESTIONS.length);
                              runDiagnosis(newAnswers);
                            }
                          }}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {diagStep > 0 && (
                    <button onClick={() => setDiagStep(diagStep - 1)} className="mt-4 text-xs text-[#A5A19E] font-bold flex items-center gap-1">
                      <ChevronLeft className="w-4 h-4" /> 前の質問に戻る
                    </button>
                  )}
                </div>
              )}

              {/* ローディング */}
              {isDiagLoading && (
                <div className="flex flex-col items-center py-16 gap-4">
                  <div className="w-10 h-10 border-4 border-[#7B8E76]/20 border-t-[#7B8E76] rounded-full animate-spin"></div>
                  <p className="text-sm font-bold text-[#A5A19E]">準備リストを作成中...</p>
                </div>
              )}

              {/* 結果 */}
              {diagResult !== null && !isDiagLoading && (
                <div>
                  {diagResult.length === 0 ? (
                    <p className="text-sm text-[#A5A19E] text-center py-8">リストの生成に失敗しました。もう一度お試しください。</p>
                  ) : (
                    <>
                      {/* パーソナライズ要約 */}
                      <div className="bg-[#EBF0EA] rounded-[1.5rem] px-5 py-4 mb-5">
                        <div className="flex items-center gap-2 mb-2">
                          <Sparkles className="w-4 h-4 text-[#7B8E76]" />
                          <span className="text-xs font-black text-[#7B8E76] uppercase tracking-widest">あなたの診断結果</span>
                        </div>
                        <p className="text-sm font-bold text-[#5A4C4C] leading-relaxed">
                          {diagAnswers.siblings?.includes('第2子') ? '2人目のご準備' : 'はじめての出産準備'}、
                          {diagAnswers.timing?.includes('妊娠中') ? '妊娠中から' : '今から'}計画的に揃えていきましょう！
                          <br />
                          <span className="text-xs text-[#8E8282] font-medium">
                            {diagResult.filter(i => i.priority === '必須').length}カテゴリが「必須」、{diagResult.filter(i => i.priority === 'あると便利').length}カテゴリが「あると便利」です。
                          </span>
                        </p>
                      </div>
                      {/* 必須リスト */}
                      <p className="text-[10px] font-black text-[#F2ABAC] uppercase tracking-widest mb-3 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#F2ABAC] inline-block"></span>必須アイテム
                      </p>
                      <div className="flex flex-col gap-4 mb-6">
                      {diagResult.filter(i => i.priority === '必須').map((item) => (
                        <div key={item.category} className="border border-[#F4EFEB] rounded-[1.5rem] overflow-hidden">
                          <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#FFF5F5' }}>
                            <div className="flex items-center gap-2">
                              <CategoryIcon name={item.category} className="w-4 h-4 text-[#5A4C4C]" />
                              <span className="font-black text-[#5A4C4C] text-sm">{item.category}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {item.timingLabel && <span className="text-[9px] font-bold px-2 py-1 rounded-full bg-white text-[#8E8282] border border-[#F4EFEB]">⏰ {item.timingLabel}</span>}
                              <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#F2ABAC] text-white">{item.priority}</span>
                            </div>
                          </div>
                          {item.reason && <p className="px-4 pt-2 text-[11px] text-[#8E8282] font-bold">{item.reason}</p>}
                          {item.details && item.details.length > 0 && (
                            <ul className="px-4 pb-3 pt-1 space-y-1 border-b border-[#F4EFEB]">
                              {item.details.map((d, idx) => (
                                <li key={idx} className="text-[11px] text-[#5A4C4C] font-medium flex items-start gap-1.5">
                                  <span className="text-[#F2ABAC] flex-shrink-0">・</span>{d}
                                </li>
                              ))}
                            </ul>
                          )}
                          {item.products && item.products.length > 0 && (
                            <div className="divide-y divide-[#F4EFEB]">
                              {item.products.map(p => (
                                <button
                                  key={p.id}
                                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[#F9F6F3] active:scale-[0.99] transition-all text-left"
                                  onClick={() => { setSelectedProduct(p); setShowDiagModal(false); }}
                                >
                                  {p.image && <img src={p.image} alt={p.name} className="w-10 h-10 object-contain rounded-xl bg-white flex-shrink-0" />}
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold text-[#5A4C4C] truncate">{cleanName(p.name)}</p>
                                    {p.price && <p className="text-[11px] text-[#F2ABAC] font-black">¥{p.price.toLocaleString()}</p>}
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-[#D4CDC7] flex-shrink-0" />
                                </button>
                              ))}
                            </div>
                          )}
                          <button
                            className="w-full py-3 text-[11px] font-black text-[#7B8E76] border-t border-[#F4EFEB] hover:bg-[#EBF0EA] transition-colors"
                            onClick={() => { handleCategoryChange(item.category); setShowDiagModal(false); setActiveTab('home'); }}
                          >
                            {item.category}をもっと見る →
                          </button>
                        </div>
                      ))}
                      </div>
                    {/* あると便利リスト */}
                    {diagResult.filter(i => i.priority === 'あると便利').length > 0 && (
                      <>
                        <p className="text-[10px] font-black text-[#7B8E76] uppercase tracking-widest mb-3 flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#7B8E76] inline-block"></span>あると便利なアイテム
                        </p>
                        <div className="flex flex-col gap-4 mb-6">
                          {diagResult.filter(i => i.priority === 'あると便利').map((item) => (
                            <div key={item.category} className="border border-[#F4EFEB] rounded-[1.5rem] overflow-hidden">
                              <div className="px-4 py-3 flex items-center justify-between bg-[#EBF0EA]">
                                <div className="flex items-center gap-2">
                                  <CategoryIcon name={item.category} className="w-4 h-4 text-[#5A4C4C]" />
                                  <span className="font-black text-[#5A4C4C] text-sm">{item.category}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {item.timingLabel && <span className="text-[9px] font-bold px-2 py-1 rounded-full bg-white text-[#8E8282] border border-[#F4EFEB]">⏰ {item.timingLabel}</span>}
                                  <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#7B8E76] text-white">{item.priority}</span>
                                </div>
                              </div>
                              {item.reason && <p className="px-4 pt-2 text-[11px] text-[#8E8282] font-bold">{item.reason}</p>}
                              {item.details && item.details.length > 0 && (
                                <ul className="px-4 pb-3 pt-1 space-y-1 border-b border-[#F4EFEB]">
                                  {item.details.map((d, idx) => (
                                    <li key={idx} className="text-[11px] text-[#5A4C4C] font-medium flex items-start gap-1.5">
                                      <span className="text-[#7B8E76] flex-shrink-0">・</span>{d}
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {item.products && item.products.length > 0 && (
                                <div className="divide-y divide-[#F4EFEB]">
                                  {item.products.map(p => (
                                    <button
                                      key={p.id}
                                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[#F9F6F3] active:scale-[0.99] transition-all text-left"
                                      onClick={() => { setSelectedProduct(p); setShowDiagModal(false); }}
                                    >
                                      {p.image && <img src={p.image} alt={p.name} className="w-10 h-10 object-contain rounded-xl bg-white flex-shrink-0" />}
                                      <div className="flex-1 min-w-0">
                                        <p className="text-xs font-bold text-[#5A4C4C] truncate">{cleanName(p.name)}</p>
                                        {p.price && <p className="text-[11px] text-[#F2ABAC] font-black">¥{p.price.toLocaleString()}</p>}
                                      </div>
                                      <ChevronRight className="w-4 h-4 text-[#D4CDC7] flex-shrink-0" />
                                    </button>
                                  ))}
                                </div>
                              )}
                              <button
                                className="w-full py-3 text-[11px] font-black text-[#7B8E76] border-t border-[#F4EFEB] hover:bg-[#EBF0EA] transition-colors"
                                onClick={() => { handleCategoryChange(item.category); setShowDiagModal(false); setActiveTab('home'); }}
                              >
                                {item.category}をもっと見る →
                              </button>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                    <button
                      className="mt-2 w-full py-4 rounded-[1.5rem] text-sm font-black bg-[#7B8E76] text-white active:scale-95 transition-transform"
                      onClick={() => { setDiagStep(0); setDiagAnswers({}); setDiagResult(null); }}
                    >
                      もう一度診断する
                    </button>
                  </>
                )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ＝＝＝＝＝ 法務・運営者情報モーダル ＝＝＝＝＝ */}
      {showCookieBanner && (
        <div className="fixed bottom-[72px] left-0 right-0 z-[70] px-4 pointer-events-none">
          <div className="bg-[#5A4C4C] text-white rounded-2xl shadow-xl px-5 py-4 flex items-center gap-3 pointer-events-auto max-w-md mx-auto">
            <p className="text-[11px] font-bold leading-relaxed flex-1">
              本サービスはGoogle Analytics等のCookieを使用しています。
              <button onClick={() => setActiveLegalPage('privacy')} className="underline ml-1">詳細</button>
            </p>
            <button onClick={() => { try { localStorage.setItem('honestBabyCookieConsent', '1'); } catch { } setShowCookieBanner(false); }}
              className="text-[11px] font-black bg-white text-[#5A4C4C] px-3 py-1.5 rounded-full flex-shrink-0 active:scale-95 transition-transform">
              同意する
            </button>
          </div>
        </div>
      )}

      {activeLegalPage && (
        <div className="fixed inset-0 z-[80] bg-[#FFFDFB] flex flex-col animate-in slide-in-from-bottom duration-300">
          <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-xl px-6 py-4 flex items-center justify-between border-b border-[#F4EFEB]">
            <button onClick={() => setActiveLegalPage(null)} className="p-2 -ml-2 bg-[#F9F6F3] rounded-full text-[#5A4C4C]"><ChevronLeft className="w-6 h-6" /></button>
            <span className="text-sm font-black text-[#5A4C4C]">{LEGAL_PAGES[activeLegalPage].title}</span>
            <div className="w-10"></div>
          </div>
          <div className="flex-1 overflow-y-auto px-8 py-8">
            <h2 className="text-2xl font-serif font-black text-[#5A4C4C] mb-8 leading-tight">
              {LEGAL_PAGES[activeLegalPage].title}
            </h2>
            <div className="prose prose-sm text-[#8E8282] leading-loose whitespace-pre-wrap font-medium">
              {LEGAL_PAGES[activeLegalPage].content}
            </div>
            {activeLegalPage === 'disclaimer' && (
              <div className="mt-12 p-6 bg-[#FFF5F5] rounded-[2rem] border border-[#FFEBEB]">
                <div className="flex items-center gap-2 mb-3">
                  <ShieldCheck className="w-5 h-5 text-[#F2ABAC]" />
                  <h4 className="font-black text-[#5A4C4C]">アフィリエイトプログラムについて</h4>
                </div>
                <p className="text-xs text-[#8E8282] leading-relaxed">
                  HonestBabyは、Amazon.co.jp、楽天市場、Yahoo!ショッピング、iHerb（Partnerize経由）、その他各公式ストア等を宣伝しリンクすることによって紹介料を獲得できるアフィリエイトプログラムの参加者です。
                  <br /><br />
                  Amazon.co.jpのアソシエイトとして、HonestBabyは適格販売により収入を得ています。
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 下部ナビゲーション */}
      {/* PWA ホーム追加バナー */}
      {showInstallBanner && (
        <div className="fixed bottom-[72px] left-0 right-0 z-50 px-4 pointer-events-none">
          <div className="bg-white border border-[#F2ABAC]/40 rounded-2xl shadow-lg px-4 py-3 flex items-center gap-3 pointer-events-auto max-w-md mx-auto">
            <div className="w-9 h-9 rounded-xl bg-[#FFF5F5] flex items-center justify-center flex-shrink-0">
              <img src="/apple-touch-icon.png" alt="" className="w-6 h-6 rounded-lg" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-black text-[#5A4C4C] leading-tight">ホーム画面に追加</p>
              {isIOS
                ? <p className="text-[10px] text-[#A5A19E] font-bold leading-tight">下の共有ボタン → 「ホーム画面に追加」</p>
                : <p className="text-[10px] text-[#A5A19E] font-bold leading-tight">アプリとして使えてさらに便利</p>
              }
            </div>
            {!isIOS && (
              <button onClick={handleInstallClick} className="text-[10px] font-black text-white bg-[#F2ABAC] px-3 py-1.5 rounded-full flex-shrink-0 active:scale-95 transition-transform">追加</button>
            )}
            <button onClick={dismissInstallBanner} className="text-[#D4CDC7] flex-shrink-0 p-1 -mr-1"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {/* 下のナビ：HonestBaby の中心（単価の比較）を真ん中に。ホーム・単価・特集はSSRのページへ移動する（docs/site-quality.md） */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-xl border-t border-[#F4EFEB] px-8 pt-4 flex justify-between items-center rounded-t-[3rem] shadow-[0_-10px_40px_rgb(0,0,0,0.03)] lg:hidden" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1rem)' }}>
        <a href="/" className="flex flex-col items-center gap-1.5 transition-all text-[#D4CDC7] hover:text-[#A5A19E]">
          <Home className="w-6 h-6" /><span className="text-[9px] font-black uppercase tracking-tighter">ホーム</span>
        </a>
        <button onClick={() => setActiveTab('search')} className={`flex flex-col items-center gap-1.5 transition-all ${activeTab === 'search' ? 'text-[#7B8E76] scale-110' : 'text-[#D4CDC7] hover:text-[#A5A19E]'}`}>
          <Search className={`w-6 h-6 ${activeTab === 'search' ? 'fill-current' : ''}`} /><span className="text-[9px] font-black uppercase tracking-tighter">検索</span>
        </button>
        <div className="relative -mt-16">
          <a href="/tanka" aria-label="単価で比べる" className="flex flex-col items-center justify-center w-[4.5rem] h-[4.5rem] rounded-full shadow-lg transition-all active:scale-90 border-[4px] border-[#FFFDFB] bg-[#7B8E76] text-white shadow-[#7B8E76]/20">
            <Tag className="w-6 h-6" /><span className="text-[9px] font-black leading-none mt-0.5">単価</span>
          </a>
        </div>
        <a href="/deals" className="flex flex-col items-center gap-1.5 transition-all text-[#D4CDC7] hover:text-[#A5A19E]">
          <TrendingDown className="w-6 h-6" /><span className="text-[9px] font-black uppercase tracking-tighter">値下がり</span>
        </a>
        <button onClick={() => setActiveTab('user')} className={`flex flex-col items-center gap-1.5 transition-all ${activeTab === 'user' ? 'text-[#7B8E76] scale-110' : 'text-[#D4CDC7] hover:text-[#A5A19E]'}`}>
          <User className={`w-6 h-6 ${activeTab === 'user' ? 'fill-current' : ''}`} /><span className="text-[9px] font-black uppercase tracking-tighter">マイ</span>
        </button>
      </nav>

      {/* ===== モーダル: 赤ちゃん情報 ===== */}
      {showBabyModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm lg:items-center" onClick={() => setShowBabyModal(false)}>
          <div className="w-full max-w-md bg-white rounded-t-[2.5rem] p-8 pb-12 animate-in slide-in-from-bottom duration-300 lg:rounded-[2rem] lg:pb-8" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-black text-[#5A4C4C] text-xl flex items-center gap-2"><Baby className="w-5 h-5 text-[#F2ABAC]" /> Myベビー情報</h3>
              <button onClick={() => setShowBabyModal(false)} className="p-2 rounded-full bg-[#F9F6F3] text-[#A5A19E]"><X className="w-5 h-5" /></button>
            </div>

            {/* 兄弟・双子の切替＋追加（複数登録時のみ表示） */}
            {babies.length > 0 && (
              <div className="flex gap-2 overflow-x-auto no-scrollbar mb-5 pb-1">
                {babies.map((b, i) => (
                  <button key={b.id} onClick={() => setBabyForm({ ...b })}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors ${
                      babyForm.id === b.id ? 'bg-[#5A4C4C] text-white' : 'bg-[#F9F6F3] text-[#A5A19E]'
                    }`}>
                    {b.name || `お子さま${i + 1}`}
                  </button>
                ))}
                <button onClick={() => {
                  const today = new Date();
                  setBabyForm({ id: null, name: '', birthYear: today.getFullYear(), birthMonth: today.getMonth() + 1, gender: '' });
                }}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-black whitespace-nowrap border border-dashed ${
                    !babyForm.id ? 'border-[#F2ABAC] text-[#F2ABAC]' : 'border-[#E5DFDA] text-[#A5A19E]'
                  }`}>
                  ＋ 追加
                </button>
              </div>
            )}

            <div className="space-y-5">
              <div>
                <label className="text-xs font-black text-[#5A4C4C] mb-2 block">赤ちゃんのお名前（任意）</label>
                <input value={babyForm.name} onChange={e => setBabyForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="例：はな" className="w-full border border-[#F4EFEB] rounded-[1rem] px-4 py-3 text-sm font-bold text-[#5A4C4C] focus:outline-none focus:border-[#F2ABAC]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-black text-[#5A4C4C] mb-2 block">生まれた年</label>
                  <select value={babyForm.birthYear} onChange={e => setBabyForm(p => ({ ...p, birthYear: Number(e.target.value) }))}
                    className="w-full border border-[#F4EFEB] rounded-[1rem] px-4 py-3 text-sm font-bold text-[#5A4C4C] focus:outline-none focus:border-[#F2ABAC] bg-white">
                    {Array.from({ length: 4 }, (_, i) => new Date().getFullYear() - i).map(y => <option key={y} value={y}>{y}年</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-black text-[#5A4C4C] mb-2 block">生まれた月</label>
                  <select value={babyForm.birthMonth} onChange={e => setBabyForm(p => ({ ...p, birthMonth: Number(e.target.value) }))}
                    className="w-full border border-[#F4EFEB] rounded-[1rem] px-4 py-3 text-sm font-bold text-[#5A4C4C] focus:outline-none focus:border-[#F2ABAC] bg-white">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}月</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-black text-[#5A4C4C] mb-2 block">性別</label>
                <div className="flex gap-3">
                  {['男の子', '女の子', 'どちらでも'].map(g => (
                    <button key={g} onClick={() => setBabyForm(p => ({ ...p, gender: g }))}
                      className={`flex-1 py-3 rounded-[1rem] text-xs font-black transition-all ${babyForm.gender === g ? 'bg-[#F2ABAC] text-white' : 'bg-[#F9F6F3] text-[#A5A19E]'}`}>{g}</button>
                  ))}
                </div>
              </div>
              <button onClick={() => {
                const id = babyForm.id || generateId();
                const info = { ...babyForm, id };
                setBabies(prev => prev.some(b => b.id === id) ? prev.map(b => b.id === id ? info : b) : [...prev, info]);
                setActiveBabyId(id);
                if (user) saveBabyProfileToDB(user.id, info);
                setShowBabyModal(false);
              }}
                className="w-full py-4 bg-[#5A4C4C] text-white rounded-full font-black text-sm active:scale-95 transition-transform mt-2">
                保存する
              </button>
              {babyForm.id && (
                <button onClick={() => {
                  const id = babyForm.id;
                  setBabies(prev => prev.filter(b => b.id !== id));
                  setActiveBabyId(prev => prev === id ? null : prev);
                  if (user) deleteBabyProfileFromDB(user.id, id);
                  setShowBabyModal(false);
                }}
                  className="w-full py-1 text-[#F2ABAC] text-xs font-black">
                  このベビー情報を削除する
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== モーダル: 価格アラート設定 ===== */}
      {showPriceAlertModal && selectedProduct && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 backdrop-blur-sm lg:items-center" onClick={() => setShowPriceAlertModal(false)}>
          <div className="w-full max-w-md bg-white rounded-t-[2.5rem] p-8 pb-12 animate-in slide-in-from-bottom duration-300 lg:rounded-[2rem] lg:pb-8" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-black text-[#5A4C4C] text-xl flex items-center gap-2"><BellRing className="w-5 h-5 text-[#D4AF37]" /> 価格アラート</h3>
              <button onClick={() => setShowPriceAlertModal(false)} className="p-2 rounded-full bg-[#F9F6F3] text-[#A5A19E]"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex items-center gap-3 mb-6 p-4 bg-[#F9F6F3] rounded-[1.5rem]">
              {selectedProduct.image && <img src={getHighResImage(selectedProduct.image)} alt="" className="w-14 h-14 rounded-[1rem] object-cover" />}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-[#5A4C4C] leading-tight line-clamp-2">{selectedProduct.name}</p>
                <p className="text-xs text-[#A5A19E] font-bold mt-1">現在 ¥{selectedProduct.price?.toLocaleString()}</p>
              </div>
            </div>
            <div className="mb-6">
              <label className="text-xs font-black text-[#5A4C4C] mb-2 block">この価格以下になったら教えてほしい</label>
              <div className="flex items-center border border-[#F4EFEB] rounded-[1rem] px-4 py-3 focus-within:border-[#D4AF37]">
                <span className="text-sm font-black text-[#5A4C4C] mr-2">¥</span>
                <input type="number" value={alertTargetPrice} onChange={e => setAlertTargetPrice(e.target.value)}
                  placeholder={String(Math.floor((selectedProduct.price || 0) * 0.9))}
                  className="flex-1 text-sm font-bold text-[#5A4C4C] focus:outline-none" />
              </div>
              <p className="text-[10px] text-[#A5A19E] font-bold mt-2">※ マイページで確認・削除できます</p>
            </div>
            <button onClick={async () => {
              const target = Number(alertTargetPrice) || Math.floor((selectedProduct.price || 0) * 0.9);
              const shop = selectedProduct.shops?.[0];
              const newAlert = {
                // 検索から取り込んだ商品は、DBの商品ID（_siteId）で保存する。一時的なIDだと値下がりを確かめられない
                id: selectedProduct._siteId || selectedProduct.id, name: selectedProduct.name, image: selectedProduct.image,
                price: selectedProduct.price, url: shop?.url || selectedProduct.url || '#',
                targetPrice: target, addedAt: new Date().toISOString()
              };
              setPriceAlerts(prev => [...prev.filter(a => a.id !== newAlert.id), newAlert]);
              setShowPriceAlertModal(false);
              if (user) {
                // 通知の許可はタップ直後でないと出せない端末があるので、先に呼ぶ
                const push = subscribeToPushNotifications(user.id);
                const saved = await savePriceAlertToDB(user.id, newAlert);
                if (!saved) alert('アラートを保存できませんでした。時間をおいてもう一度お試しください。');
                if ((await push).ok) setPushStatus('on');
              }
            }} className="w-full py-4 bg-[#D4AF37] text-white rounded-full font-black text-sm active:scale-95 transition-transform">
              アラートを設定する
            </button>
          </div>
        </div>
      )}

      {/* ===== モーダル: 検索条件を保存 ===== */}
      {showSaveSearchModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm lg:items-center" onClick={() => setShowSaveSearchModal(false)}>
          <div className="w-full max-w-md bg-white rounded-t-[2.5rem] p-8 pb-12 animate-in slide-in-from-bottom duration-300 lg:rounded-[2rem] lg:pb-8" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-black text-[#5A4C4C] text-xl flex items-center gap-2"><Bookmark className="w-5 h-5 text-[#7B8E76]" /> 検索条件を保存</h3>
              <button onClick={() => setShowSaveSearchModal(false)} className="p-2 rounded-full bg-[#F9F6F3] text-[#A5A19E]"><X className="w-5 h-5" /></button>
            </div>
            <div className="mb-4 p-4 bg-[#EBF0EA] rounded-[1.5rem] text-xs font-bold text-[#5A4C4C]">
              <p>{selectedCategory}{selectedSubCategory !== 'すべて' ? ` / ${selectedSubCategory}` : ''}{selectedSubSubCategory !== 'すべて' ? ` / ${selectedSubSubCategory}` : ''}</p>
            </div>
            <div className="mb-6">
              <label className="text-xs font-black text-[#5A4C4C] mb-2 block">ラベル名（任意）</label>
              <input value={saveSearchLabel} onChange={e => setSaveSearchLabel(e.target.value)}
                placeholder={selectedCategory}
                className="w-full border border-[#F4EFEB] rounded-[1rem] px-4 py-3 text-sm font-bold text-[#5A4C4C] focus:outline-none focus:border-[#7B8E76]" />
            </div>
            <button onClick={() => {
              const label = saveSearchLabel.trim() || selectedCategory;
              setSavedSearches(prev => [...prev, {
                id: Date.now(), label, category: selectedCategory,
                subCategory: selectedSubCategory, subSubCategory: selectedSubSubCategory,
                savedAt: new Date().toISOString()
              }]);
              setShowSaveSearchModal(false);
            }} className="w-full py-4 bg-[#7B8E76] text-white rounded-full font-black text-sm active:scale-95 transition-transform">
              保存する
            </button>
          </div>
        </div>
      )}

      {/* お問い合わせモーダル */}
      {showContactModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center"
          onClick={() => setShowContactModal(false)}>
          <div className="bg-white w-full max-w-md rounded-t-3xl p-6 pb-10"
            onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-base font-black text-[#5A4C4C]">お問い合わせ</h2>
              <button onClick={() => setShowContactModal(false)}>
                <X className="w-5 h-5 text-[#A5A19E]" />
              </button>
            </div>

            {!user ? (
              <p className="text-sm text-[#A5A19E] font-bold text-center py-8">
                お問い合わせにはログインが必要です
              </p>
            ) : contactSent ? (
              <div className="text-center py-8">
                <p className="text-sm font-black text-[#7B8E76]">送信しました</p>
                <p className="text-xs text-[#A5A19E] mt-1 font-bold">お問い合わせありがとうございます</p>
              </div>
            ) : (
              <>
                <select
                  value={contactCategory}
                  onChange={e => setContactCategory(e.target.value)}
                  className="w-full border border-[#F4EFEB] rounded-2xl px-4 py-3 text-sm text-[#5A4C4C] font-bold mb-3 bg-white">
                  {['商品について', 'バグ報告', 'ご要望', 'その他'].map(c => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <textarea
                  value={contactContent}
                  onChange={e => setContactContent(e.target.value)}
                  placeholder="お問い合わせ内容をご記入ください"
                  rows={5}
                  className="w-full border border-[#F4EFEB] rounded-2xl px-4 py-3 text-sm text-[#5A4C4C] font-bold resize-none mb-4" />
                <button
                  onClick={handleContactSubmit}
                  disabled={!contactContent.trim() || isContactSending}
                  className="w-full bg-[#7B8E76] text-white font-black text-sm py-3 rounded-2xl disabled:opacity-40 active:scale-95 transition-transform">
                  {isContactSending ? '送信中...' : '送信する'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;