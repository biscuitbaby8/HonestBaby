import { createClient } from '@supabase/supabase-js';
import { checkRateLimit } from '@/lib/rateLimit';
import { verifyListing } from '@/lib/listingSignature';
import { categorizeByName } from '@/src/lib/products';

// =============================================
// 検索でヒットした商品をDBへ取り込むAPI
// 楽天/Yahoo検索の結果（本体＋ショップURL）をproducts/shops_pricesに保存し、
// 自サイトの商品ページ(/product/[id])を持たせる。
//
// セキュリティ（docs/products.md「検索からの取り込み」）:
//  - 誰でも呼べるAPIなので、送られてきた商品名・価格・評価はそのままでは信用しない。
//    /api/rakuten・/api/yahoo が付けた署名（lib/listingSignature.js）が合う出品だけを使う。
//  - 既にある商品の価格を書き換えるのは、商品コードが同じ出品のときだけ。
//    名前が似ているだけの別サイズ・別商品の価格で上書きしない。
//  - products / shops_prices はブラウザから書けない（権限なし）。書くのはこのサービスロールだけ。
// =============================================

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const supabase = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || 'placeholder_key'
);

const MALL_NAMES = { rakuten: '楽天市場', yahoo: 'Yahoo!ショッピング' };

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
// モールの商品名に混ざるタグの記号・制御文字は落とす（表示側でも必ずエスケープする）
const cleanText = (v, n) => str(v, 1000).replace(/[<>\u0000-\u001f\u007f]/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, n);
// 取得元の安定コード（rakuten- 接頭辞は除去して同期データと揃える。yahoo- は維持）
const toCode = (v) => str(v, 120).replace(/^rakuten-/, '');
const nameKey = (name) => name.replace(/[\s　]/g, '').toLowerCase().slice(0, 30);

// ショップURLは既知の通販/アフィリエイトドメインのみ許可（公開APIなので
// 悪意あるリンク=フィッシング等の混入を防ぐ）。検索結果は楽天/Yahooの
// アフィリエイトURLのため、それらのホストを許可する。
const ALLOWED_SHOP_HOST_RE = [
  /(^|\.)rakuten\.co\.jp$/i,
  /(^|\.)rakuten\.ne\.jp$/i,
  /(^|\.)r10\.to$/i,
  /(^|\.)yahoo\.co\.jp$/i,
  /(^|\.)valuecommerce\.com$/i,
  /(^|\.)amazon\.co\.jp$/i,
];
const isAllowedShopUrl = (u) => {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && ALLOWED_SHOP_HOST_RE.some((re) => re.test(url.hostname));
  } catch {
    return false;
  }
};

export async function POST(request) {
  const headers = { 'Cache-Control': 'no-store' };
  const limited = checkRateLimit(request, { limit: 40, windowMs: 60 * 1000, prefix: 'ingest', headers });
  if (limited) return limited;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid json' }, { status: 400, headers });
  }

  const items = Array.isArray(body?.products) ? body.products.slice(0, 12) : [];
  if (items.length === 0) return Response.json({ ingested: [] }, { status: 200, headers });

  const ingested = [];

  for (const it of items) {
    try {
      // 署名の合う出品だけを残す。先頭がこの商品の本体、残りは同じ商品の別モールの出品
      const listings = (Array.isArray(it?.listings) ? it.listings.slice(0, 8) : [])
        .filter((l) => verifyListing(l) && Number(l.price) > 0 && isAllowedShopUrl(l.url));
      const main = listings[0];
      if (!main) continue;

      const name = cleanText(main.name, 200);
      if (!name) continue;

      // カテゴリは商品名からサーバー側で判定する。
      // 判定できない商品は取り込まない＝カテゴリ一致した商品だけを保存する。
      const category = categorizeByName(name);
      if (!category) continue;

      const code = toCode(main.code);
      const key = nameKey(name);

      // 既存商品を探す（コード → 完全名 → 正規化名キー の順）。重複作成を避ける。
      const cols = 'id, rakuten_item_code, canonical_id';
      const find = async (col, value) => {
        const { data, error } = await supabase.from('products').select(cols).eq(col, value).limit(1);
        if (error) throw error; // 読めないまま進むと重複を作るので、この商品は見送る
        return data?.[0] || null;
      };
      // 別ショップの微妙に異なる名前でも、正規化名キーが一致すれば同一商品として扱う
      // （重複ページの量産を防ぐ）。key はDBの name_key と同一定義。
      const existing = await find('rakuten_item_code', code)
        || await find('name', name)
        || (key ? await find('name_key', key) : null);

      let productId;
      let accepted;
      if (existing) {
        productId = existing.id;
        // 価格を書き換えるのは、同じ商品コードの出品だけ
        accepted = listings.filter((l) => toCode(l.code) === existing.rakuten_item_code);
      } else {
        const { data, error } = await supabase
          .from('products')
          .insert({
            name, category, sub_category: '本体', brand: null,
            image_url: str(main.image, 600) || null,
            rating: Math.max(0, Math.min(5, Number(main.rating) || 0)),
            reviews_count: Math.max(0, parseInt(main.reviews_count, 10) || 0),
            rakuten_item_code: code,
            is_market_wide: true,
            last_synced_at: new Date().toISOString(),
          })
          .select('id')
          .single();
        if (error || !data) continue;
        productId = data.id;
        accepted = listings.filter((l) => nameKey(cleanText(l.name, 200)) === key);
      }

      // モールごとに一番安い出品を保存。URLは sellers(jsonb) に格納（shops_pricesにurl列は無い）。
      const byMall = new Map();
      for (const l of accepted) {
        const cur = byMall.get(l.source);
        if (MALL_NAMES[l.source] && (!cur || Number(l.price) < Number(cur.price))) byMall.set(l.source, l);
      }
      for (const [source, l] of byMall) {
        const shop_name = MALL_NAMES[source];
        const price = Math.round(Number(l.price));
        await supabase
          .from('shops_prices')
          .upsert(
            {
              product_id: productId,
              shop_name,
              shop_type: 'mall',
              lowest_price: price,
              sellers: [{ name: shop_name, price, url: l.url, shipping: 0, points: 0 }],
              source,
              last_updated: new Date().toISOString(),
            },
            { onConflict: 'product_id,shop_name' }
          );
      }

      // 重複の非代表なら、リンク先には代表のIDを返す
      ingested.push({ rakuten_item_code: code, name, id: existing?.canonical_id || productId });
    } catch {
      // 1件の失敗で全体を止めない
    }
  }

  return Response.json({ ingested }, { status: 200, headers });
}
