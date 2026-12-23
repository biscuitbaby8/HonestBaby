import { STAPLES, GROUPS } from '@/src/lib/staples';
import { fmtUnit, perLabel } from '@/src/lib/staplesFormat';
import { fetchAllOffers, bestOffer, groupByStaple, fetchDailyLows, marketBadge, changeSincePrev } from '@/src/lib/staplesServer';

// 「うちの定番」（端末に保存したピン留め）の表示用。全定番（おむつ・ミルクなどの消耗品）の今日の最安と相場の目安を返す。
// 入力を受け取らない公開データなので、CDN で30分キャッシュする（docs/staples.md）。
// 定番の同期のあとに purgeStaples が捨てるので、期限は長くてよい（30分ごとに作り直すと ISR Writes を使う）。
export const revalidate = 43200;

export async function GET() {
  const [offers, lows] = await Promise.all([fetchAllOffers(), fetchDailyLows(30)]);
  const by = groupByStaple(offers);
  const items = STAPLES.map((s) => {
    const best = bestOffer(by[s.id]);
    const g = GROUPS[s.group];
    const badge = best ? marketBadge(best.unit_price, lows[s.id]) : null;
    // 表示用の文字はサーバーで作る（端末側で単価の桁・単位の決まりを持たなくて済むように）
    const diffText = badge ? fmtUnit(Math.abs(badge.diff), s.group) : null;
    const change = best ? changeSincePrev(best.unit_price, lows[s.id]) : null;
    // 表示の桁で0になる差は「変わらず」にする
    const changeText = change ? fmtUnit(Math.abs(change.diff), s.group) : null;
    const changeKind = !change ? null : /^¥0(\.0+)?$/.test(changeText) ? 'same' : change.diff < 0 ? 'down' : 'up';
    return {
      id: s.id,
      name: s.name,
      group: s.group,
      path: `${g.path}/${s.id}`,
      per: perLabel(s.group),
      scale: GROUPS[s.group].scale,
      decimals: GROUPS[s.group].decimals,
      qtyUnit: GROUPS[s.group].qtyUnit,
      // 楽天・Yahoo!それぞれの最安（還元率をモールごとに入れて「実質」で比べるため。送料無料を優先する基準は同じ）
      malls: Object.fromEntries(['rakuten', 'yahoo'].map((m) => {
        const o = bestOffer((by[s.id] || []).filter((x) => x.mall === m)) || (by[s.id] || []).filter((x) => x.mall === m).sort((a, b) => a.unit_price - b.unit_price)[0];
        return [m, o ? { unit: o.unit_price, shipping: o.shipping } : null];
      })),
      best: best ? {
        unit: best.unit_price, unitText: fmtUnit(best.unit_price, s.group), price: best.price, qty: best.qty, mall: best.mall, shipping: best.shipping,
      } : null,
      badge: badge ? { kind: badge.kind, diffText } : null,
      change: changeKind ? { kind: changeKind, text: changeText, day: change.day } : null,
    };
  });
  return Response.json({ items, updated: new Date().toISOString() }, {
    headers: { 'Cache-Control': 's-maxage=1800, stale-while-revalidate=3600' },
  });
}
