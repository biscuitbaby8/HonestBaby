// クリスマスプレゼント特設ページ（/christmas）のデータ取得（サーバー専用）。
// 毎日の同期で入る staple_offers / staple_history（staple_id = gift-<id>）から、
// 各ギフトの「いまの最安」と「12月の価格（いつもより高い／いつも通り／安い）」を作る。
// ページ表示の読み込みはキャッシュつき（12時間。定番の同期のあとに捨てる）
import { supabaseStaples as supabaseServer } from './supabaseServer';
import { GIFT_ITEMS, giftStapleId } from './giftItems';
import { toVCUrl } from './affiliate';

const COLS = 'staple_id, mall, shop_name, item_name, url, image_url, price, shipping, fetched_at';

// 「いつも」とみなす比較の基準：3日より前〜60日前の、日ごとの最安（楽天・Yahoo!の安い方）の中央値。
// 記録が5日分に満たないうちは判定しない（はじまったばかりの記録で「高い／安い」と言わない）。
const BASE_MIN_DAYS = 5;
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

export const offerHref = (o) => (o.mall === 'yahoo' ? toVCUrl(o.url) : o.url);

// 送料無料の出品があればその中の最安、無ければ全体の最安
const pickBest = (list) => {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a.price - b.price);
  return sorted.find((o) => o.shipping === 'free') || sorted[0];
};

export async function fetchGiftData() {
  const ids = GIFT_ITEMS.map(giftStapleId);
  const since = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
  const [{ data: offers }, { data: hist }] = await Promise.all([
    supabaseServer.from('staple_offers').select(COLS).in('staple_id', ids).limit(1000),
    supabaseServer.from('staple_history').select('staple_id, price, recorded_on').in('staple_id', ids).gte('recorded_on', since).limit(5000),
  ]).catch(() => [{ data: [] }, { data: [] }]);

  const byId = {};
  for (const o of offers || []) (byId[o.staple_id] ||= []).push(o);
  const dayMin = {};
  for (const h of hist || []) {
    const m = (dayMin[h.staple_id] ||= {});
    const v = Number(h.price);
    if (v > 0 && (!m[h.recorded_on] || v < m[h.recorded_on])) m[h.recorded_on] = v;
  }
  const cutoff = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);

  let updated = null;
  const items = GIFT_ITEMS.map((g) => {
    const sid = giftStapleId(g);
    const list = byId[sid] || [];
    // 出品が1件だけのときは相場から外れた価格の可能性があるので「最安」にしない
    const best = list.length >= 2 ? pickBest(list) : null;
    const rakuten = pickBest(list.filter((o) => o.mall === 'rakuten'));
    const yahoo = pickBest(list.filter((o) => o.mall === 'yahoo'));
    for (const o of list) if (!updated || o.fetched_at > updated) updated = o.fetched_at;
    const image = (best?.image_url || rakuten?.image_url || yahoo?.image_url || '').replace(/^http:\/\//, 'https://');

    let trend = null;
    const days = Object.entries(dayMin[sid] || {}).filter(([d]) => d < cutoff).map(([, v]) => v);
    if (best && days.length >= BASE_MIN_DAYS) {
      const base = median(days);
      const r = best.price / base;
      trend = { key: r >= 1.05 ? 'up' : r <= 0.95 ? 'down' : 'flat', pct: Math.round((r - 1) * 100), days: days.length };
    }
    return {
      g, best, image, trend,
      rakuten: rakuten ? { href: offerHref(rakuten), price: rakuten.price } : null,
      yahoo: yahoo ? { href: offerHref(yahoo), price: yahoo.price } : null,
    };
  });
  return { items, updated };
}
