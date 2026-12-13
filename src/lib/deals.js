// 値下げ速報（/deals）用データ取得。サーバー専用。
// 重い集計は DB ビュー price_drops（価格履歴から「実際に下がった/底値の商品」を抽出）に委譲し、
// ここでは商品本体を突き合わせて返すだけにする。
// ページ表示の読み込みはキャッシュつき（1時間。docs/staples.md「出品データの読み込みとキャッシュ」）
import { supabaseCached as supabaseServer } from '@/src/lib/supabaseServer';
import { formatDbProduct, cleanProductName } from '@/src/lib/products';

// price_drops ビュー: product_id / shop / current_price / usual_price / off_pct / at_low / is_recent_drop
// （鮮度7日・過去60日で5%以上変動・「30日中央比7%以上安い」or「60日底値」を満たす商品のみ）
// 入数・サイズを選んで買う出品（「80枚×12個 20枚×20個」のように入数が2通り以上書いてある等）。
// 価格の変化が「値下げ」ではなく「表示される選択肢が変わった」だけのことがあるので値下がり一覧に出さない。
const VARIANT_WORDS = /選べる|選択|よりどり|サイズ展開|カラー展開|バリエーション/;
export function isVariantListing(name) {
  const n = String(name || '').normalize('NFKC');
  if (VARIANT_WORDS.test(n)) return true;
  const counts = new Set([...n.matchAll(/(\d{1,4})\s*(?:枚|g|ml|個入|本入)/g)].map((m) => m[1]));
  const sets = [...n.matchAll(/(\d{1,4})\s*枚\s*[x×*]\s*(\d{1,2})/g)].map((m) => `${m[1]}x${m[2]}`);
  return new Set(sets).size >= 2 || (counts.size >= 3);
}

// 「いつもの値段の1つ」に戻っただけの商品を外す：直前30日（今日から3日より前）の記録のうち、
// 今の値段以下だった日が3割以上あれば、値下げではなく行ったり来たりしている値段とみなす（2026-12 精度点検）。
export async function filterRealDrops(drops) {
  const ids = [...new Set(drops.map((d) => d.product_id))];
  if (ids.length === 0) return drops;
  const since = new Date(Date.now() - 33 * 86400000).toISOString().slice(0, 10);
  const until = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  // PostgREST は1回1,000行まで。候補（約80商品×30日）は超えるので、並べ替えてページごとに読む
  const data = [];
  for (let page = 0; page < 10; page += 1) {
    const { data: rows } = await supabaseServer.from('price_history')
      .select('product_id, shop_name, price, recorded_on')
      .in('product_id', ids).gte('recorded_on', since).lt('recorded_on', until)
      .order('product_id').order('shop_name').order('recorded_on')
      .range(page * 1000, page * 1000 + 999);
    if (!rows?.length) break;
    data.push(...rows);
    if (rows.length < 1000) break;
  }
  const by = {};
  for (const r of data) (by[`${r.product_id}|${r.shop_name}`] ||= []).push(Number(r.price));
  return drops.filter((d) => {
    const prior = by[`${d.product_id}|${d.shop}`] || [];
    if (prior.length < 10) return true; // 記録が少ない商品は判断しない（ビューの条件に任せる）
    const cur = Number(d.current_price);
    const sameOrLower = prior.filter((v) => v <= cur * 1.02).length;
    return sameOrLower / prior.length < 0.3;
  });
}

export async function fetchPriceDrops(limit = 40) {
  try {
    const { data: rawDrops, error } = await supabaseServer
      .from('price_drops')
      .select('*')
      .order('off_pct', { ascending: false })
      .limit(limit * 2);
    if (error || !rawDrops || rawDrops.length === 0) return [];
    const drops = (await filterRealDrops(rawDrops)).slice(0, limit * 2);

    const ids = drops.map((d) => d.product_id);
    const { data: prods } = await supabaseServer
      .from('products')
      .select('*, shops:shops_prices(*)')
      .in('id', ids)
      .or('is_blocked.is.null,is_blocked.eq.false');

    const byId = new Map((prods || []).map((p) => [p.id, formatDbProduct(p)]));
    // drops の並び（値引き率順）を保ったまま商品を結合。非表示商品は除外。
    return drops
      .map((d) => {
        const product = byId.get(d.product_id);
        if (!product) return null;
        return {
          product,
          shop: d.shop,
          currentPrice: Number(d.current_price) || 0,
          usualPrice: Number(d.usual_price) || 0,
          offPct: Number(d.off_pct) || 0,
          atLow: !!d.at_low,
          isRecentDrop: !!d.is_recent_drop,
        };
      })
      .filter(Boolean)
      .filter((d) => !isVariantListing(d.product.name))
      .slice(0, limit);
  } catch {
    return [];
  }
}

// X（ツイート）用の本文を実データから生成。280字（重み付き・CJKは2）に収める。
// URL は X 上で23字換算される点を考慮。値下げが無ければ null。
function weightedLen(str) {
  let w = 0;
  for (const ch of str) {
    w += /[　-ヿ぀-ゟ一-鿿＀-￯]/.test(ch) ? 2 : 1;
  }
  return w;
}

export function buildDealsTweet(deals, siteUrl = 'https://honestbaby-care.com') {
  if (!deals || deals.length === 0) return null;
  const url = `${siteUrl}/deals`;
  const jst = new Date(Date.now() + 9 * 3600 * 1000);
  const md = `${jst.getUTCMonth() + 1}/${jst.getUTCDate()}`;
  const header = `🍼ベビー用品の値下げ速報（${md}）｜本日${deals.length}件がお得`;
  const tags = '#ベビー用品 #出産準備 #育児';
  const mkLines = (n) =>
    deals.slice(0, n).map((d, i) => {
      const nm = cleanProductName(d.product.name, 14);
      const tag = d.offPct > 0 ? `${Math.round(d.offPct)}%OFF` : '底値';
      return `${i + 1}. ${nm} ${tag} ¥${d.currentPrice.toLocaleString()}`;
    });
  for (const n of [3, 2, 1]) {
    const text = [header, ...mkLines(n), `▼${url}`, tags].join('\n');
    // URL以外の重み + URL23字換算 で280以内に収める
    if (weightedLen(text.replace(url, '')) + 23 <= 275) return text;
  }
  return [header, `▼${url}`, tags].join('\n');
}
