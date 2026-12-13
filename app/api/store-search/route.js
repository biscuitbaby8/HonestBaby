import { request as httpsRequest } from 'node:https';
import { checkRateLimit } from '@/lib/rateLimit';
import { searchUrl, withVersionFallback, rakutenSafeKeyword } from '@/src/lib/rakutenApi';
import { matchListing, matchBulk, validJan } from '@/src/lib/storeMatch';
import { getAmazonUrl } from '@/src/lib/affiliate';

// 店頭の商品と「同じ商品・同じ容量・1個売り」の楽天・Yahoo!の出品を探して最安を返す（docs/store-scan.md）。
// Amazon は価格を載せられない（アソシエイト規約 参加要件2(b)）ので、検索リンクだけを返す。
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

const REFERER = process.env.RAKUTEN_REFERER || 'https://honestbaby-care.com';
const VC_SID = process.env.VITE_VC_SID || process.env.NEXT_PUBLIC_VC_SID || '3768537';

function getText(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = httpsRequest({
      hostname: u.hostname, path: u.pathname + u.search, method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0', Referer: REFERER, Origin: REFERER },
    }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ statusCode: res.statusCode, text: data }));
    });
    req.setTimeout(8000, () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

// 楽天APIは1秒に1回まで。同時に何本も送ると 429 で空になる（まとめ買いの検索が0件になっていた）。
// 楽天への問い合わせはこの列に並べて1本ずつ送り、429 のときは1回だけ待ってやり直す。
let rakutenChain = Promise.resolve();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function rakuten(keyword) {
  const run = rakutenChain.then(() => rakutenOnce(keyword));
  rakutenChain = run.then(() => sleep(1050), () => sleep(1050));
  return run;
}

async function rakutenOnce(keyword, retried = false) {
  const appId = process.env.RAKUTEN_APP_ID || process.env.VITE_RAKUTEN_APP_ID;
  if (!appId || !keyword) return [];
  const accessKey = process.env.RAKUTEN_ACCESS_KEY || process.env.VITE_RAKUTEN_ACCESS_KEY || '';
  const aff = process.env.RAKUTEN_AFFILIATE_ID || process.env.VITE_RAKUTEN_AFFILIATE_ID || '';
  const params = `applicationId=${appId}&accessKey=${accessKey}&keyword=${encodeURIComponent(rakutenSafeKeyword(keyword))}&hits=30&sort=%2BitemPrice&availability=1&affiliateId=${aff}`;
  try {
    const { statusCode, text } = await withVersionFallback((v) => getText(searchUrl(v, params)));
    if (statusCode === 429 && !retried) { await sleep(1200); return rakutenOnce(keyword, true); }
    if (statusCode !== 200) return [];
    return (JSON.parse(text).Items || []).map(({ Item: it }) => ({
      mall: 'rakuten',
      name: it.itemName,
      price: Number(it.itemPrice),
      url: it.affiliateUrl || it.itemUrl,
      shop: it.shopName || '',
      image: it.mediumImageUrls?.[0]?.imageUrl || '',
      shipping: Number(it.postageFlag) === 0 ? 'free' : 'paid',
      points: Number(it.pointRate) || 1,
    }));
  } catch { return []; }
}

async function yahoo({ query, jan }) {
  const appid = process.env.YAHOO_CLIENT_ID || process.env.VITE_YAHOO_CLIENT_ID;
  if (!appid || (!query && !jan)) return [];
  const q = jan ? `jan_code=${jan}` : `query=${encodeURIComponent(query)}`;
  const url = `https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch?appid=${appid}&${q}&results=30&condition=new&sort=%2Bprice&in_stock=true`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return [];
    const data = await r.json();
    return (data.hits || []).map((it) => {
      const code = Number(it.shipping?.code);
      const raw = it.url || '';
      return {
        mall: 'yahoo',
        name: it.name,
        price: Number(it.price),
        url: /yahoo\.co\.jp/.test(raw) ? `${raw}${raw.includes('?') ? '&' : '?'}sc_e=afvc_shp_${VC_SID}` : raw,
        shop: it.seller?.name || '',
        image: it.image?.medium || it.image?.small || '',
        shipping: code === 2 ? 'free' : code === 3 ? 'cond' : 'paid',
        points: 1,
      };
    });
  } catch { return []; }
}

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max) : '');

// best＝送料無料の中の最安（値札とそのまま比べられる値段）。
// cheapest＝送料別も含めた最安（best より安いときだけ返す）。
// 「条件付き送料無料」（3,980円以上で無料など）は1個だけ買うと送料がかかるので、送料無料に数えない。
function pick(list) {
  const byPrice = (a, b) => a.price - b.price;
  const sorted = [...list].sort(byPrice);
  const best = sorted.find((o) => o.shipping === 'free') || null;
  const cheapest = sorted[0] || null;
  return { best, cheapest: cheapest && (!best || cheapest.price < best.price) ? cheapest : null };
}

export async function POST(request) {
  const limited = checkRateLimit(request, { limit: 12, windowMs: 60 * 1000, prefix: 'store-search' });
  if (limited) return limited;

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: 'bad-request' }, { status: 400 }); }
  const maker = clean(body?.maker, 40);
  const name = clean(body?.name, 60);
  const variant = clean(body?.variant, 30);
  const volume = clean(body?.volume, 20);
  const janRaw = clean(body?.jan, 20).replace(/\D/g, '');
  const jan = validJan(janRaw) ? janRaw : '';
  // まとめ買いも含める（画面の切り替え）。まとめ売りは高値順の後ろに埋もれるので「セット」でも探す
  const bulk = body?.bulk === true;
  if (name.length < 2) return Response.json({ error: 'name-required' }, { status: 400 });

  const query = [name, variant, volume].filter(Boolean).join(' ');
  const [r1, y1, y2, r2] = await Promise.all([
    rakuten(query),
    yahoo({ query }),
    jan ? yahoo({ jan }) : Promise.resolve([]),
    maker ? rakuten([maker, name, variant, volume].filter(Boolean).join(' ')) : Promise.resolve([]),
  ]);

  // 語が多いと楽天・Yahoo!とも0件になりやすい。照合に通るものが無ければ、商品名だけでもう一度探す
  const want = { name, variant, volume, maker };
  // 店頭の値段から大きく外れる出品は、別の商品（レンタル・部品・別の物）とみなして外す
  const storePrice = Number(body?.storePrice) > 0 ? Number(body.storePrice) : null;
  const sane = (v) => !storePrice || (v >= storePrice * 0.35 && v <= storePrice * 3);
  const anyHit = (list) => list.some((o) => matchListing(want, o.name).ok);
  const bulkQuery = [name, variant, volume, 'セット'].filter(Boolean).join(' ');
  const [r3, y3, r4, y4] = await Promise.all([
    anyHit([...r1, ...r2]) ? [] : rakuten(name),
    anyHit([...y1, ...y2]) ? [] : yahoo({ query: name }),
    bulk ? rakuten(bulkQuery) : [],
    bulk ? yahoo({ query: bulkQuery }) : [],
  ]);

  const seen = new Set();
  const all = [...r1, ...r2, ...r3, ...r4, ...y1, ...y2, ...y3, ...y4].filter((o) => {
    if (!(o.price > 0) || !o.url) return false;
    const k = `${o.mall}:${o.url.split('?')[0]}:${o.price}:${o.name}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const matched = all.filter((o) => matchListing(want, o.name).ok && sane(o.price));

  const out = {};
  for (const mall of ['rakuten', 'yahoo']) {
    const list = matched.filter((o) => o.mall === mall);
    out[mall] = { count: list.length, ...pick(list) };
    if (bulk) {
      // まとめ売りは1個あたりの値段（unit）で比べる。packs＝何個まとめか
      const bl = all
        .filter((o) => o.mall === mall)
        .map((o) => { const m = matchBulk(want, o.name); return m.ok ? { ...o, packs: m.packs, unit: Math.round(o.price / m.packs) } : null; })
        .filter((o) => o && sane(o.unit));
      const byUnit = (a, b) => a.unit - b.unit;
      const free = bl.filter((o) => o.shipping === 'free').sort(byUnit);
      out[mall].bulk = { count: bl.length, best: free[0] || null };
    }
  }

  return Response.json({
    query,
    // 容量が分からないまま探したときは、別の容量が混ざりうることを画面で伝える
    volumeChecked: Boolean(volume),
    bulk,
    malls: out,
    amazonUrl: getAmazonUrl([maker, name, variant, volume].filter(Boolean).join(' ')),
    checkedAt: new Date().toISOString(),
  }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
}
