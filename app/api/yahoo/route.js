import { checkRateLimit } from '@/lib/rateLimit';
import { signListing } from '@/lib/listingSignature';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query');
  const noFilter = searchParams.get('noFilter');

  const clientId = process.env.YAHOO_CLIENT_ID || process.env.VITE_YAHOO_CLIENT_ID;
  const vcSid = process.env.VITE_VC_SID || process.env.NEXT_PUBLIC_VC_SID || '3768537';

  const headers = {
    'Cache-Control': 's-maxage=120, stale-while-revalidate=300',
  };

  const limited = checkRateLimit(request, { limit: 30, windowMs: 60 * 1000, prefix: 'yahoo', headers });
  if (limited) return limited;

  if (!clientId) {
    return Response.json({ error: 'Missing Yahoo Client ID (YAHOO_CLIENT_ID)' }, { status: 500, headers });
  }

  // noFilter=1 のときはジャンル/価格フィルタを外す（クロスプラットフォーム比較用）
  // noGenre=1 のときはカテゴリ制限だけ外し価格下限は維持（ジャンル絞りで0件だった時の再検索用）
  const noGenre = searchParams.get('noGenre');
  const filterParams = noFilter === '1'
    ? ''
    : noGenre === '1'
      ? '&price_from=500'
      : '&category_id=13457&price_from=500';
  const url = `https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch?appid=${clientId}&query=${encodeURIComponent(query || '')}&results=30&condition=new${filterParams}`;

  // Yahoo Shopping URL に ValueCommerce アフィリエイトパラメータを付与
  const addAffiliate = (rawUrl) => {
    if (!rawUrl) return rawUrl;
    try {
      if (!/yahoo\.co\.jp/.test(rawUrl)) return rawUrl;
      const sep = rawUrl.includes('?') ? '&' : '?';
      return `${rawUrl}${sep}sc_e=afvc_shp_${vcSid}`;
    } catch {
      return rawUrl;
    }
  };

  try {
    const response = await fetch(url);
    if (!response.ok) {
      const errorText = await response.text();
      return Response.json({ error: errorText }, { status: response.status, headers });
    }
    const data = await response.json();

    const products = (data.hits || []).map((item) => ({
      id: `yahoo-${item.code || Math.random()}`,
      name: item.name,
      price: item.price,
      image: item.image?.large || item.image?.medium || item.image?.small || '',
      url: addAffiliate(item.url),
      brand: item.seller?.name || item.brand?.name || 'Yahoo!ショッピング',
      // 評価が無い商品は 0（画面では「評価なし」）。架空の点数で埋めない
      rating: Number(item.review?.rate) || 0,
      reviews_count: parseInt(item.review?.count, 10) || 0,
      source: 'yahoo',
      shops: [{
        name: 'Yahoo!ショッピング',
        price: item.price,
        url: addAffiliate(item.url),
        shipping: item.shipping?.code === 0 ? 0 : (item.shipping?.name || ''),
        points: item.point?.amount || 0,
      }],
      // コードの無い出品は同じ商品だと確かめられないので署名しない（取り込まない）
    })).map((p, i) => ({ ...p, sig: data.hits[i].code ? signListing({ ...p, code: p.id }) : null }));

    return Response.json({ products }, { status: 200, headers });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500, headers });
  }
}
