import { request as httpsRequest } from 'node:https';
import { checkRateLimit } from '@/lib/rateLimit';
import { signListing } from '@/lib/listingSignature';
import { searchUrl, rankingUrl, withVersionFallback, rakutenSafeKeyword } from '@/src/lib/rakutenApi';

// 新・楽天API(openapi.rakuten.co.jp)は Referer と Origin の両方が
// アプリ登録時の「許可するWebサイト」と一致しないと
// REQUEST_CONTEXT_BODY_HTTP_REFERRER_MISSING (403) になる。
// fetch() は Referer/Origin を「禁止ヘッダー」として実際には送信しないため、
// node:https を直接使ってヘッダーを確実に送る。
const RAKUTEN_REFERER = process.env.RAKUTEN_REFERER || 'https://honestbaby-care.com';

function nodeHttpsGet(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = httpsRequest({
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Referer': RAKUTEN_REFERER,
        'Origin': RAKUTEN_REFERER,
      },
    }, (res) => {
      let data = '';
      // 細切れの受信データを1つずつ文字にすると、切れ目にかかった日本語が「���」に化ける。UTF-8 として受け取る
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ statusCode: res.statusCode, text: data }));
    });
    req.on('error', reject);
    req.end();
  });
}

function getCreds() {
  return {
    appId: process.env.RAKUTEN_APP_ID || process.env.VITE_RAKUTEN_APP_ID,
    accessKey: process.env.RAKUTEN_ACCESS_KEY || process.env.VITE_RAKUTEN_ACCESS_KEY || '',
    affiliateId: process.env.RAKUTEN_AFFILIATE_ID || process.env.VITE_RAKUTEN_AFFILIATE_ID || '',
  };
}

// 市場網羅型ランキング取得エンジン用: 複数ソート×複数ページをサーバー側で
// 並列取得しマージ（APIキーをクライアントに渡さないため）
async function fetchBatchItems({ appId, accessKey, affiliateId, keyword, genreId, skipGenreId }) {
  const SORTS = ['-reviewCount', 'standard', '-reviewAverage'];
  const fetches = SORTS.flatMap(sort =>
    [1, 2, 3].map(async (page) => {
      const genreParam = (genreId && !skipGenreId) ? `&genreId=${genreId}` : '';
      const params = `applicationId=${appId}&accessKey=${accessKey}&keyword=${encodeURIComponent(rakutenSafeKeyword(keyword))}&sort=${sort}&hits=30&page=${page}&availability=1${genreParam}&affiliateId=${affiliateId}`;
      try {
        const { statusCode, text } = await withVersionFallback((v) => nodeHttpsGet(searchUrl(v, params)));
        if (statusCode !== 200) return [];
        const data = JSON.parse(text);
        return data.Items || [];
      } catch {
        return [];
      }
    })
  );
  const results = await Promise.all(fetches);
  const seen = new Set();
  return results.flat().filter((item) => {
    const code = item?.Item?.itemCode;
    if (!code) return true;
    if (seen.has(code)) return false;
    seen.add(code);
    return true;
  });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('mode');
  const query = searchParams.get('query');
  const noFilter = searchParams.get('noFilter');
  const shopCode = searchParams.get('shopCode');

  const { appId, accessKey, affiliateId } = getCreds();

  const headers = {
    'Cache-Control': 's-maxage=120, stale-while-revalidate=300',
  };

  const limited = checkRateLimit(request, { limit: 30, windowMs: 60 * 1000, prefix: 'rakuten', headers });
  if (limited) return limited;

  if (!appId) {
    return Response.json(
      { error: 'Missing Rakuten App ID (RAKUTEN_APP_ID or VITE_RAKUTEN_APP_ID) in server environment variables' },
      { status: 500, headers }
    );
  }

  // ジャンル別ランキング（市場網羅エンジンの最終フォールバック・AIチャットの商品提案で使用）
  if (mode === 'ranking') {
    const genreId = searchParams.get('genreId') || '100533';
    const params = `format=json&applicationId=${appId}&accessKey=${accessKey}&genreId=${genreId}&affiliateId=${affiliateId}`;
    try {
      const { statusCode, text } = await withVersionFallback((v) => nodeHttpsGet(rankingUrl(v, params)));
      if (statusCode !== 200) return Response.json({ error: text }, { status: statusCode, headers });
      const data = JSON.parse(text);
      return Response.json({ Items: data.Items || [] }, { status: 200, headers });
    } catch (error) {
      return Response.json({ error: error.message }, { status: 500, headers });
    }
  }

  // 複数ソート×複数ページの並列検索結果をマージ（市場網羅型ランキング取得エンジンで使用）
  if (mode === 'batch') {
    const keyword = searchParams.get('keyword') || '';
    const genreId = searchParams.get('genreId') || '';
    const skipGenreId = searchParams.get('skipGenreId') === '1';
    try {
      const items = await fetchBatchItems({ appId, accessKey, affiliateId, keyword, genreId, skipGenreId });
      return Response.json({ Items: items }, { status: 200, headers });
    } catch (error) {
      return Response.json({ error: error.message }, { status: 500, headers });
    }
  }

  // 一般検索: ベビー用品ジャンル(566382)に限定 + 価格フィルタ
  // noFilter=1 (クロスプラットフォーム価格比較用): フィルタなし
  // noGenre=1 (ジャンル絞りで0件だった時の再検索用): ジャンル制限だけ外し価格下限は維持
  //  → グーン トイ・ストーリー柄のおむつ等、ジャンル登録の都合で 566382 の
  //     絞り込みから漏れる商品を拾えるようにする。
  const noGenre = searchParams.get('noGenre');
  const filterParams = noFilter === '1'
    ? ''
    : noGenre === '1'
      ? '&minPrice=500'
      : '&genreId=566382&minPrice=500';
  const shopCodeParam = shopCode ? `&shopCode=${encodeURIComponent(shopCode)}` : '';
  const params = `applicationId=${appId}&accessKey=${accessKey || ''}&keyword=${encodeURIComponent(rakutenSafeKeyword(query))}&hits=30&sort=standard&availability=1${filterParams}${shopCodeParam}&affiliateId=${affiliateId || ''}`;

  try {
    const { statusCode, text } = await withVersionFallback((v) => nodeHttpsGet(searchUrl(v, params)));
    if (statusCode !== 200) {
      return Response.json({ error: text }, { status: statusCode, headers });
    }
    const data = JSON.parse(text);

    const products = (data.Items || []).map((item) => ({
      id: `rakuten-${item.Item.itemCode}`,
      name: item.Item.itemName,
      price: item.Item.itemPrice,
      image: (item.Item.largeImageUrls?.[0]?.imageUrl || item.Item.mediumImageUrls?.[0]?.imageUrl || '').replace(/_ex=\d+x\d+/, '_ex=800x800'),
      url: item.Item.affiliateUrl || item.Item.itemUrl,
      brand: item.Item.shopName || '楽天市場',
      // 評価が無い商品は 0（画面では「評価なし」）。架空の点数で埋めない
      rating: parseFloat(item.Item.reviewAverage) || 0,
      reviews_count: parseInt(item.Item.reviewCount, 10) || 0,
      source: 'rakuten',
      shops: [{
        name: '楽天市場',
        price: item.Item.itemPrice,
        url: item.Item.affiliateUrl || item.Item.itemUrl,
        shipping: Number(item.Item.postageFlag) === 0 ? 0 : null,
        points: item.Item.pointRate || 0,
      }],
    })).map((p) => ({ ...p, sig: signListing({ ...p, code: p.id }) }));
    return Response.json({ products }, { status: 200, headers });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500, headers });
  }
}
