// 記事本文の「その日の価格」の差し込み（サーバー専用）。docs/site-quality.md
// 記事に価格を固定で書くと日がたつにつれ実際とずれる（2026-12-05 点検：ほほえみ 800g の終売前の値段が残っていた）。
// 本文に目印を書いておき、表示のたびに定番の最新データ（送料無料を優先した最安＝各比較ページと同じ基準）で埋める。
//   {{asof}}                 … 今日の日付（例：2026年12月5日）
//   {{u:定番ID}}             … 最安単価（例：21.6円 / 100gあたりは 229円）。出品が足りなければ「−」
//   {{min:グループ[:type:size]}} … そのグループ（とタイプ・サイズ）で最安の銘柄名と単価（例：ゲンキ パンツ Mサイズ（1枚21.6円））
//   {{ratio:グループ}}       … 最安と最高の単価の倍率（例：2.0）
//   {{month:定番ID:量}}      … 1か月に「量」（g・枚）使うときの目安（100円単位、例：約8,000円）
//   {{mrange:グループ[:type:size]:量}} … その範囲の銘柄すべてで「量」使ったときの安い〜高い（例：約4,300〜7,400円）
//   {{x:定番ID:倍数}}        … 単価×倍数の円（粉ミルク1gの単価×13＝出来上がり100mlあたり、など。10円未満は小数1桁）
//   {{xmin:グループ:倍数}} / {{xmax:グループ:倍数}} … そのグループで最安／最高の単価×倍数
//   {{xratio:定番A:倍数A:定番B:倍数B}} … (A×倍数A)÷(B×倍数B) の倍率（例：2.4）
import { STAPLES, GROUPS } from './staples';
import { fetchAllOffers, bestOffer, groupByStaple } from './staplesServer';

const unitText = (v, group) => {
  const g = GROUPS[group];
  return `${(v * g.scale).toFixed(g.decimals)}円`;
};

const yenOf = (v) => (v < 10 ? `${v.toFixed(1)}円` : `${Math.round(v).toLocaleString()}円`);

export async function fillLiveData(md) {
  const text = String(md || '');
  if (!text.includes('{{')) return text;
  const offers = await fetchAllOffers();
  const by = groupByStaple(offers);
  const best = (id) => bestOffer(by[id] || []);
  const jst = new Date(Date.now() + 9 * 3600000);
  const asof = `${jst.getUTCFullYear()}年${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日`;

  const pick = (group, type, size) => STAPLES
    .filter((s) => s.group === group && (!type || s.type === type) && (!size || s.size === size))
    .map((s) => ({ s, b: best(s.id) }))
    .filter((x) => x.b);

  return text
    .replace(/\{\{asof\}\}/g, asof)
    .replace(/\{\{u:([a-z0-9-]+)\}\}/g, (_, id) => {
      const s = STAPLES.find((x) => x.id === id);
      const b = s && best(id);
      return b ? unitText(b.unit_price, s.group) : '−';
    })
    .replace(/\{\{min:([a-z]+)(?::([a-z]+):([a-z]+))?\}\}/g, (_, group, type, size) => {
      const list = pick(group, type, size).sort((a, b) => a.b.unit_price - b.b.unit_price);
      if (!list.length) return '−';
      const { s, b } = list[0];
      return `${s.name}（${GROUPS[group].perLabel === '枚' ? '1枚' : `${GROUPS[group].perLabel}あたり`}${unitText(b.unit_price, group)}）`;
    })
    .replace(/\{\{ratio:([a-z]+)\}\}/g, (_, group) => {
      const list = pick(group).map((x) => x.b.unit_price);
      if (list.length < 2) return '−';
      return (Math.max(...list) / Math.min(...list)).toFixed(1);
    })
    .replace(/\{\{mrange:([a-z]+)(?::([a-z]+):([a-z]+))?:(\d+)\}\}/g, (_, group, type, size, amount) => {
      const list = pick(group, type, size).map((x) => x.b.unit_price * Number(amount));
      if (list.length < 2) return '−';
      const r = (v) => (Math.round(v / 100) * 100).toLocaleString();
      return `約${r(Math.min(...list))}〜${r(Math.max(...list))}円`;
    })
    .replace(/\{\{x:([a-z0-9-]+):(\d+(?:\.\d+)?)\}\}/g, (_, id, f) => {
      const b = best(id);
      return b ? yenOf(b.unit_price * Number(f)) : '−';
    })
    .replace(/\{\{x(min|max):([a-z]+):(\d+(?:\.\d+)?)\}\}/g, (_, mm, group, f) => {
      const list = pick(group).map((x) => x.b.unit_price);
      if (!list.length) return '−';
      return yenOf((mm === 'min' ? Math.min(...list) : Math.max(...list)) * Number(f));
    })
    .replace(/\{\{xratio:([a-z0-9-]+):(\d+(?:\.\d+)?):([a-z0-9-]+):(\d+(?:\.\d+)?)\}\}/g, (_, a, fa, b2, fb) => {
      const A = best(a); const B = best(b2);
      if (!A || !B) return '−';
      return ((A.unit_price * Number(fa)) / (B.unit_price * Number(fb))).toFixed(1);
    })
    .replace(/\{\{month:([a-z0-9-]+):(\d+)\}\}/g, (_, id, amount) => {
      const b = best(id);
      if (!b) return '−';
      return `約${(Math.round((b.unit_price * Number(amount)) / 100) * 100).toLocaleString()}円`;
    });
}
