import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { Trophy, Flame, Lightbulb } from 'lucide-react';
// ページ表示の読み込みはキャッシュつき（1時間。docs/staples.md「出品データの読み込みとキャッシュ」）
import { supabaseCached as supabaseServer } from '@/src/lib/supabaseServer';
import { formatDbProduct, getLowestPrice, sanitizeShops, CAT_META, getProxiedImage, cleanProductName } from '@/src/lib/products';
import { toVCUrl, getAmazonUrl, withAmazonTag, getYahooSearchUrl } from '@/src/lib/affiliate';
import { searchAmazonItems, selectAmazonItem } from '@/lib/amazonApi';
import { saleBadgeLabel, saleMatchesShop, getTodayDeals, getShopBadge } from '@/src/lib/sales';
import { NOINDEX_ROBOTS } from '@/src/lib/seo';
import { fetchActiveSale } from '@/src/lib/salesServer';
import SiteHeader from '@/src/components/SiteHeader';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import ProductCardLink from '@/src/components/ProductCardLink';
import ShareButtons from '@/src/components/ShareButtons';
import ReviewHelpfulButton from '@/src/components/ReviewHelpfulButton';
import PriceHistoryChart from '@/src/components/PriceHistoryChart';
import { jsonLdHtml } from '@/src/lib/jsonLd';

const SITE_URL = 'https://honestbaby-care.com';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 商品ページは ISR にしない（開かれるたびにその場で作る。ビルドの一覧で `ƒ`）。2026-12-18
// 約4,000ページを ISR にすると、作り直すたびに HTML と RSC で約100KB（約14単位）を書き込み、
// 検索エンジンの巡回だけで Vercel 無料枠の ISR Writes（20万単位/30日）を5日で使い切った。
// generateStaticParams を置くと ISR になるので、ここには置かない（docs/site-quality.md）。
// Supabase への問い合わせは supabaseCached（データキャッシュ、1時間）を通るので、毎回にはならない。
// revalidate はページを ISR にはしない（generateStaticParams が無いため）。読み込みの既定値として残している。
export const revalidate = 3600;

async function fetchProduct(rawId) {
  let id;
  try {
    id = decodeURIComponent(rawId);
  } catch {
    id = rawId;
  }
  const select = '*, shops:shops_prices(*), honestReviews:reviews(*), snsReviews:sns_reviews(*)';
  // 「商品が無い」と「DBから読めなかった」を区別する。読めなかったのに 404 を返すと、
  // 検索エンジンには「消えたページ」と伝わり、CDN にも残りうる。読めないときは例外にして 500 を返す。
  // 同じ商品コードの行が複数あるとき（重複）は、代表（canonical_id が空）を使う。
  const query = UUID_RE.test(id)
    ? supabaseServer.from('products').select(select).eq('id', id)
    : supabaseServer.from('products').select(select).eq('rakuten_item_code', id)
      .order('canonical_id', { ascending: true, nullsFirst: true }).limit(1);
  const { data, error } = await query.maybeSingle();
  if (error) {
    // 22xxx はURLの文字がおかしい（制御文字など）。障害ではないので 404 でよい
    if (/^22/.test(error.code || '')) return null;
    throw new Error(`product read failed: ${error.code || ''} ${error.message || ''}`);
  }
  return data ? formatDbProduct(data) : null;
}

// 指定IDの商品が公開状態か（重複リダイレクト先が生きているかの確認用）。
// DBから読めなかったときは 404 にせず例外にする（fetchProduct と同じ理由）。
async function isProductVisible(productId) {
  const { data, error } = await supabaseServer
    .from('products')
    .select('id, is_blocked')
    .eq('id', productId)
    .maybeSingle();
  if (error) throw new Error(`canonical read failed: ${error.code || ''} ${error.message || ''}`);
  return !!data && !data.is_blocked;
}

// 価格推移（過去90日）。日次cronが記録した最安値スナップショット。
async function fetchPriceHistory(productId) {
  try {
    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { data } = await supabaseServer
      .from('price_history')
      .select('shop_name, price, recorded_on')
      .eq('product_id', productId)
      .gte('recorded_on', since)
      .order('recorded_on', { ascending: true });
    return data || [];
  } catch {
    return [];
  }
}

// description 用に「このページに実際に並ぶショップ名」を求める。
// Amazon は shops_prices ではなく描画時に Creators API から取得するため、
// shops_prices だけを見ると実際より少ない店舗数になる（実測で約9割の商品に
// Amazon が並ぶ）。価格履歴に記録済みのショップ名を併せて数える。
async function fetchShopNames(productId, dbShopNames) {
  const names = new Set(dbShopNames);
  try {
    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { data } = await supabaseServer
      .from('price_history')
      .select('shop_name')
      .eq('product_id', productId)
      .gte('recorded_on', since);
    for (const row of data || []) if (row.shop_name) names.add(row.shop_name);
  } catch {
    // 履歴が引けなければ shops_prices 由来の名前だけで組み立てる
  }
  return [...names];
}

// 同カテゴリの人気商品を関連商品として取得（内部リンク強化・回遊性向上）
async function fetchRelated(category, excludeId) {
  if (!category) return [];
  try {
    const { data } = await supabaseServer
      .from('products')
      .select('*, shops:shops_prices(*)')
      .eq('category', category)
      .neq('id', excludeId)
      .or('is_blocked.is.null,is_blocked.eq.false')
      // 重複商品（非代表）は 301 で代表ページへ飛ぶため、関連商品には出さない
      .is('canonical_id', null)
      .order('popularity_rank', { ascending: true })
      .limit(6);
    return (data || []).map(formatDbProduct);
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const product = await fetchProduct(id);
  if (!product) return { title: 'HonestBaby' };

  const shortName = cleanProductName(product.name);
  const price = getLowestPrice(product.shops);

  // 値下げ/底値タグ（price_drops ビュー: 価格履歴から実際に下がった/底値の商品を抽出）。
  // 検索結果での訴求に使う。取得失敗時は無タグで従来どおり。
  let deal = null;
  try {
    const { data } = await supabaseServer
      .from('price_drops')
      .select('off_pct, at_low')
      .eq('product_id', product.id)
      .maybeSingle();
    deal = data || null;
  } catch { deal = null; }
  const dealTag = deal ? (Number(deal.off_pct) > 0 ? '【値下げ中】' : deal.at_low ? '【過去最安】' : '') : '';

  // 検索結果のCTRを上げるため、タイトルに 価格・★・（該当時）値下げ を載せる（すべて事実ベース）。
  // 価格が取れない商品は従来型に落とす。要素を入れる余地を作るため名前は短縮する。
  const ratingStr = product.rating > 0 ? ` ★${product.rating}` : '';
  const title = price > 0
    ? `${dealTag}${cleanProductName(product.name, 28)} 最安¥${price.toLocaleString()}〜${ratingStr}｜価格比較`
    : `${shortName} の最安値・価格比較`;

  // description はページに実在する情報だけを書く（スニペットと中身の食い違いを避ける）。
  const pricedShops = (product.shops || []).filter((s) => Number(s.lowestPrice) > 0);
  const shopNames = await fetchShopNames(
    product.id,
    pricedShops.map((s) => s.name).filter(Boolean)
  );
  const shopCount = shopNames.length;
  const hasReviews =
    (product.honestReviews?.length || 0) + (product.snsReviews?.length || 0) > 0;
  const desc = [
    price > 0 ? `${shortName} 最安¥${price.toLocaleString()}〜。` : `${shortName}の最安値・価格比較。`,
    dealTag ? `いまが買い時${Number(deal.off_pct) > 0 ? `（${Math.round(deal.off_pct)}%OFF）` : '（過去最安）'}。` : '',
    // 1店舗しか価格が無い商品で「楽天・Yahoo!を比較」と書くと実物と食い違うため、
    // 実際に価格が並ぶショップだけに言及する。
    shopCount > 1
      ? `${shopNames.slice(0, 3).join('・')}の価格を比較。`
      : shopCount === 1
        ? `${shopNames[0]}の価格をチェック。`
        : '',
    product.rating > 0
      ? `購入者評価${product.rating}★（${product.reviewsCount || 0}件）。`
      : '',
    '過去90日の価格推移から「今が買い時か」もわかります。',
    hasReviews ? '忖度なしのリアルレビューも掲載。' : '',
  ].join('');
  // 重複商品は代表IDをcanonicalに（ページ自体もリダイレクトするが保険）
  const canonicalId = product.canonical_id && product.canonical_id !== product.id ? product.canonical_id : product.id;
  const url = `${SITE_URL}/product/${encodeURIComponent(canonicalId)}`;
  // 検索エンジンに見せる商品ページを絞る（SEO改善 02）。
  // sitemap 3,986件のうち3,863件(97%)が商品ページで、実際に検索結果へ
  // 表示されたのは55ページだけだった。薄い類似ページが大量にあると
  // クロール予算が薄く広く配られ、勝てるページまで埋もれる。
  // 基準は src/lib/seo.js、判定は毎晩 rebuild-home-score が行う。
  // ユーザーの閲覧は妨げない。follow は残すので内部リンクの評価も流れる。
  const robots = product.is_indexable ? undefined : NOINDEX_ROBOTS;

  return {
    title,
    description: desc,
    ...(robots && { robots }),
    alternates: { canonical: url },
    openGraph: {
      title,
      description: desc,
      url,
      type: 'website',
      images: [product.image || `${SITE_URL}/logo.png`],
    },
    twitter: { card: 'summary_large_image', title, description: desc, images: [product.image] },
  };
}

export default async function ProductPage({ params }) {
  const { id } = await params;
  const product = await fetchProduct(id);
  if (!product) notFound();

  // 重複商品（別IDで同一内容）は代表ページへ恒久リダイレクトし、正規URLへ統合する
  // （Search Console「重複・Googleが別の正規ページを選択」の解消）。
  // 非表示チェックより先に判定する: 重複を非表示にしても代表ページが生きていれば
  // 内容は消えておらず代表へ移っただけなので、404ではなく301が正しい応答になる。
  // 代表側も非表示/不在なら本当に無くなったページなので、下の404へ落とす。
  if (product.canonical_id && product.canonical_id !== product.id) {
    if (await isProductVisible(product.canonical_id)) {
      permanentRedirect(`/product/${product.canonical_id}`);
    }
  }

  // 非表示(is_blocked)にした商品は検索結果・直リンクからも見えないよう404にする
  if (product.is_blocked) notFound();

  const [related, activeSale, priceHistory, amazonResult] = await Promise.all([
    fetchRelated(product.category, product.id),
    fetchActiveSale(),
    fetchPriceHistory(product.id),
    // Creators API（資格未達・未設定時は eligible:false → 検索リンク表示に自動フォールバック）
    searchAmazonItems(cleanProductName(product.name, 40), 5),
  ]);
  // 検索結果から「本体」とみなせる出品だけを採用（付属品のみの出品や
  // 楽天/Yahoo最安値と乖離しすぎる価格は誤マッチとして棄却 → 検索リンク表示に落ちる）
  const amazonItem = selectAmazonItem(amazonResult.items, {
    productName: product.name,
    referencePrice: getLowestPrice(product.shops),
  });
  // Amazonの実価格が取れたら価格履歴にも記録（1日1行、ベストエフォート）
  if (amazonItem) {
    try {
      const jstDate = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
      await supabaseServer.from('price_history').upsert([{
        product_id: product.id,
        shop_name: 'Amazon',
        price: amazonItem.price,
        recorded_on: jstDate,
      }], { onConflict: 'product_id,shop_name,recorded_on' });
    } catch { /* noop */ }
  }
  const todayDeals = getTodayDeals();
  const price = getLowestPrice(product.shops);
  // sanitizeShops で無効行・不正行・安値外れ値を除外。ヒーロー価格(getLowestPrice)と
  // カード表示・この比較欄が常に同じ集合を見るため、一覧と詳細の価格が一致する。
  const shops = sanitizeShops(product.shops)
    .sort((a, b) => Number(a.lowestPrice) - Number(b.lowestPrice));
  const reviews = (product.honestReviews || []).slice(0, 5);

  // CTA用のショップ短縮名（「楽天で見る」等、押した先が明確な文言にする）
  const shopShort = (name) => {
    const n = String(name || '');
    if (n.includes('楽天')) return '楽天';
    if (/yahoo|ヤフー/i.test(n)) return 'Yahoo!';
    if (/amazon/i.test(n)) return 'Amazon';
    return n.length > 5 ? n.slice(0, 5) : n || 'ショップ';
  };
  // 楽天/Yahoo/Amazon を横断した実際の最安値（「🏆最安」バッジの判定に使う）
  const amazonPrice = amazonItem ? Number(amazonItem.price) : 0;
  const candidatePrices = [
    ...shops.map((s) => Number(s.lowestPrice)).filter((p) => p > 0),
    ...(amazonPrice > 0 ? [amazonPrice] : []),
  ];
  const lowestAll = candidatePrices.length ? Math.min(...candidatePrices) : 0;

  // レビュー件数は実数のみ採用（捏造を避ける）。評価と件数の両方がある時だけ aggregateRating を出す。
  const reviewCount = Number(product.reviewsCount) || reviews.length || 0;
  const hasRating = product.rating > 0 && reviewCount > 0;

  const pageUrl = `${SITE_URL}/product/${encodeURIComponent(product.id)}`;
  const shareText = price > 0
    ? `${cleanProductName(product.name, 24)} 最安¥${price.toLocaleString()}〜｜HonestBaby`
    : `${cleanProductName(product.name, 24)}｜HonestBaby`;
  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: cleanProductName(product.name, 100),
    image: product.image,
    url: pageUrl,
    ...(product.description
      ? { description: String(product.description).slice(0, 500) }
      : {}),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    ...(price > 0 && {
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'JPY',
        lowPrice: price,
        // shops は価格昇順ソート済み。単一ショップ時は lowPrice と同値
        // （Search Console の「highPrice がありません」推奨対応）
        highPrice: shops.length > 0 ? Number(shops[shops.length - 1].lowestPrice) : price,
        offerCount: shops.length || 1,
        availability: 'https://schema.org/InStock',
      },
    }),
    ...(hasRating && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount,
        bestRating: 5,
        worstRating: 1,
      },
      // 個別レビュー（aggregateRating がある場合のみ、上位3件）
      ...(reviews.length > 0 && {
        review: reviews.slice(0, 3).map((r) => ({
          '@type': 'Review',
          ...(r.rating && {
            reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
          }),
          author: { '@type': 'Person', name: r.user_name || 'ユーザー' },
          reviewBody: r.comment,
        })),
      }),
    }),
  };

  // パンくず構造化データ（ホーム > カテゴリ > 商品）
  const breadcrumbItems = [{ name: 'ホーム', url: `${SITE_URL}/` }];
  if (product.category && CAT_META[product.category]) {
    breadcrumbItems.push({
      name: product.category,
      url: `${SITE_URL}/category/${encodeURIComponent(product.category)}`,
    });
  }
  breadcrumbItems.push({
    name: product.name,
    url: `${SITE_URL}/product/${encodeURIComponent(product.id)}`,
  });
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };

  const jsonLd = [productLd, breadcrumbLd];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      {/* アプリ利用経験者はその場でアプリ起動（従来の商品モーダル表示）、
          検索エンジン・初訪問者にはこのSSRページをそのまま表示する。 */}
      {/* 以前はアプリを使ったことのある端末でここからアプリ（全商品の読み込み）を起動し、商品モーダルで開いていた。
          閉じると古いアプリのホームに戻ってしまうため、2026-12 から全員このSSRページで表示する（docs/site-quality.md） */}
      <>
        <div className="min-h-screen bg-[#FFFDFB] text-[#5A4C4C]">
          <SiteHeader />
          <main className="max-w-3xl mx-auto px-4 py-8">
            <nav className="text-[11px] text-[#A5A19E] font-bold mb-4">
          <Link href="/" className="hover:text-[#7B8E76]">ホーム</Link>
          {product.category && CAT_META[product.category] && (
            <>
              <span className="mx-1.5">›</span>
              <Link href={`/category/${encodeURIComponent(product.category)}`} className="hover:text-[#7B8E76]">
                {product.category}
              </Link>
            </>
          )}
        </nav>

        <div className="bg-white rounded-[2rem] border border-[#F4EFEB] overflow-hidden shadow-sm">
          <div className="aspect-square bg-[#F9F6F3] p-6">
            <img
              src={getProxiedImage(product.image, 'hero')}
              alt={product.name}
              width={1000}
              height={1000}
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-contain rounded-[1.5rem]"
            />
          </div>
          <div className="p-6">
            {product.category && (
              <span className="text-[10px] text-[#A5A19E] font-bold uppercase tracking-widest">{product.category}</span>
            )}
            <h1 className="text-xl font-black leading-snug mt-1 mb-3">{cleanProductName(product.name, 100)}</h1>
            <div className="flex items-center gap-3 mb-4">
              {product.rating > 0 && (
                <span className="bg-[#FFF9E6] text-[#D4AF37] px-2.5 py-1 rounded-full text-xs font-black">★ {product.rating}</span>
              )}
              {product.brand && (
                <Link
                  href={`/brand/${encodeURIComponent(product.brand)}`}
                  className="text-xs text-[#8E8282] font-bold hover:text-[#7B8E76] underline decoration-dotted underline-offset-2"
                >
                  {product.brand}
                </Link>
              )}
            </div>
            <p className="text-3xl font-black text-[#7B8E76] leading-none mb-6">
              <span className="text-base mr-1">¥</span>
              {price > 0 ? price.toLocaleString() : '---'}
              <span className="text-xs text-[#A5A19E] ml-1 font-normal">{price > 0 ? '〜' : ''}</span>
            </p>

            <div className="mb-6">
              <h2 className="text-sm font-black mb-3">ショップ価格比較</h2>
              <ul className="space-y-2">
                {shops.map((s, i) => {
                  const periodSellers = (s.sellers || [])
                    .filter((sl) => sl.period && Number(sl.price) > 0)
                    .sort((a, b) => Number(a.price) - Number(b.price));
                  const isCheapest = Number(s.lowestPrice) > 0 && Number(s.lowestPrice) === lowestAll;
                  const b = getShopBadge(activeSale, todayDeals, s.name || '');
                  // メイン行（バッジ・価格・CTA）。この行だけをリンク化する。
                  // 期間別価格は下に別要素で出す（<a> 内に <ul> を入れる不正ネストを避ける）
                  const mainLine = (
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        {isCheapest && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap bg-[#7B8E76] text-white"><Trophy className="w-2.5 h-2.5" strokeWidth={2.5} />最安</span>
                        )}
                        <span className="text-xs font-bold text-[#5A4C4C]">{s.name}</span>
                        {b && (
                          <span className={`text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap border ${
                            b.kind === 'sale' ? 'bg-white border-[#E8894A] text-[#E8894A]' : 'bg-[#FFF9E6] border-[#F2E3AE] text-[#B8933D]'
                          }`}>
                            {b.label}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-2.5 shrink-0">
                        <span className="text-sm font-black text-[#7B8E76]">¥{Number(s.lowestPrice).toLocaleString()}</span>
                        {s.url && (
                          <span className={`text-[11px] font-black text-white px-3 py-1.5 rounded-full whitespace-nowrap ${isCheapest ? 'bg-[#7B8E76]' : 'bg-[#F2ABAC]'}`}>
                            {shopShort(s.name)}で見る
                          </span>
                        )}
                      </span>
                    </div>
                  );
                  const rowClass = `rounded-2xl px-4 py-3 border transition-colors ${
                    isCheapest ? 'bg-[#F3F7F1] border-[#7B8E76] shadow-sm' : 'bg-[#FBF9F7] border-[#F4EFEB] active:bg-[#F4EFEB]'
                  }`;
                  return (
                    <li key={i}>
                      <div className={rowClass}>
                        {s.url ? (
                          <a
                            href={toVCUrl(s.url)}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            data-cta-position={isCheapest ? 'product-shoplist-top' : 'product-shoplist'}
                            className="block"
                          >
                            {mainLine}
                          </a>
                        ) : (
                          mainLine
                        )}
                        {periodSellers.length > 1 && (
                          <ul className="mt-2 pt-2 border-t border-[#EFE7E0] space-y-1">
                            {periodSellers.map((sl, j) => (
                              <li key={j} className="flex items-center justify-between text-[11px]">
                                <span className="text-[#8E8282] font-bold">{sl.period}</span>
                                <span className="text-[#5A4C4C] font-black">¥{Number(sl.price).toLocaleString()}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </li>
                  );
                })}
                {/* Yahoo!の価格が取れていない商品でも、比べる先がページごとにばらつかないよう検索リンクを出す（docs/site-quality.md） */}
                {!shops.some((s) => /yahoo/i.test(s.name || '')) && (
                  <li>
                    <a
                      href={getYahooSearchUrl(cleanProductName(product.name, 40))}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      data-cta-position="product-shoplist-yahoo-search"
                      className="block rounded-2xl px-4 py-3 border bg-[#FBF9F7] border-[#F4EFEB] active:bg-[#F4EFEB] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-[#5A4C4C]">Yahoo!ショッピング<span className="ml-1.5 text-[10px] text-[#8E8282]">価格は未取得</span></span>
                        <span className="text-[11px] font-black text-white px-3 py-1.5 rounded-full whitespace-nowrap bg-[#F2ABAC]">Yahoo!で探す</span>
                      </div>
                    </a>
                  </li>
                )}
                {/* Amazon: Creators APIで実価格が取れれば直リンク、未開通時はタグ付き検索リンク */}
                {(() => {
                  const amazonCheapest = amazonPrice > 0 && amazonPrice === lowestAll;
                  return (
                    <li>
                      <a
                        href={amazonItem ? withAmazonTag(amazonItem.url) : getAmazonUrl(cleanProductName(product.name, 40))}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        data-cta-position={amazonItem ? (amazonCheapest ? 'product-shoplist-top' : 'product-shoplist') : 'product-shoplist-amazon-search'}
                        className={`block rounded-2xl px-4 py-3 border transition-colors ${
                          amazonCheapest ? 'bg-[#F3F7F1] border-[#7B8E76] shadow-sm' : 'bg-[#FBF9F7] border-[#F4EFEB] active:bg-[#F4EFEB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            {amazonCheapest && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap bg-[#7B8E76] text-white"><Trophy className="w-2.5 h-2.5" strokeWidth={2.5} />最安</span>
                            )}
                            <span className="text-xs font-bold text-[#5A4C4C]">Amazon.co.jp</span>
                            {activeSale?.shop === 'amazon' && (
                              <span className="bg-white border border-[#E8894A] text-[9px] text-[#E8894A] font-black px-2 py-0.5 rounded-full whitespace-nowrap">
                                {saleBadgeLabel(activeSale)}
                              </span>
                            )}
                          </span>
                          <span className="flex items-center gap-2.5 shrink-0">
                            {amazonItem && (
                              <span className="text-sm font-black text-[#7B8E76]">¥{amazonItem.price.toLocaleString()}</span>
                            )}
                            <span className={`inline-flex items-center gap-1 text-[11px] font-black text-white px-3 py-1.5 rounded-full whitespace-nowrap ${amazonCheapest ? 'bg-[#7B8E76]' : 'bg-[#F2ABAC]'}`}>
                              {amazonItem ? 'Amazonで見る' : activeSale?.shop === 'amazon' ? (<>セール価格をチェック<Flame className="w-3 h-3" strokeWidth={2.5} /></>) : 'Amazonで最安値をチェック'}
                            </span>
                          </span>
                        </div>
                      </a>
                    </li>
                  );
                })()}
              </ul>
            </div>

          </div>
        </div>

        {/* このページをシェア（配信・回遊の起点） */}
        <div className="mt-6 flex flex-col items-start gap-2">
          <p className="text-[11px] font-black text-[#A5A19E]">このページをシェア</p>
          <ShareButtons url={pageUrl} text={shareText} />
        </div>

        {priceHistory.length > 0 && (
          <div className="mt-8">
            <PriceHistoryChart history={priceHistory} />
            <p className="text-[10px] text-[#A5A19E] font-bold mt-2 px-1 flex items-center gap-1">
              <Lightbulb className="w-3 h-3 shrink-0 text-[#D4AF37]" strokeWidth={2.5} />底値を待つなら、アプリの価格アラート（目標価格になったら通知）が便利です
            </p>
          </div>
        )}

        {product.description && (
          <section className="mt-8 bg-white rounded-[2rem] border border-[#F4EFEB] p-6">
            <h2 className="text-lg font-black mb-3">商品説明</h2>
            <p className="text-xs text-[#8E8282] leading-relaxed whitespace-pre-line">{product.description}</p>
          </section>
        )}

        {product.aiAnalysis && (
          <section className="mt-8 bg-white rounded-[2rem] border border-[#F4EFEB] p-6">
            <h2 className="text-lg font-black mb-3">HonestBaby のAI分析</h2>
            <p className="text-xs text-[#8E8282] leading-relaxed whitespace-pre-line">{product.aiAnalysis}</p>
          </section>
        )}

        {reviews.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-black mb-4">口コミ・レビュー</h2>
            <div className="space-y-3">
              {reviews.map((r, i) => (
                <div key={i} className="bg-white rounded-2xl border border-[#F4EFEB] p-4">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs font-black text-[#5A4C4C]">{r.user_name || 'ユーザー'}</span>
                    {r.rating && <span className="text-[#D4AF37] text-xs font-black">★ {r.rating}</span>}
                  </div>
                  {(r.tags || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      {r.tags.map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EBF0EA] text-[#7B8E76]">{t}</span>
                      ))}
                    </div>
                  )}
                  {r.comment && <p className="text-xs text-[#8E8282] leading-relaxed">{r.comment}</p>}
                  <div className="mt-2.5">
                    <ReviewHelpfulButton reviewId={r.id} initialCount={r.helpful_count} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-black mb-4">
              {product.category ? `${product.category}の関連商品` : '関連商品'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {related.map((p) => (
                <ProductCardLink key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
          </main>

          <SpaBottomNav />
        </div>
      </>
    </>
  );
}
