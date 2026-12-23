// サーバー専用: 定番おむつの出品（staple_offers）を読む。
// 定番の同期（cron）の後は purgeStaples（src/lib/purgeCache.js）が古い結果を捨てる。
// 定番の表は価格同期のときしか変わらないので、12時間持つ supabaseStaples を使う（supabaseServer.js の説明を参照）。
import { supabaseStaples as supabaseServer } from './supabaseServer';

const COLS = 'staple_id, mall, shop_name, item_name, url, image_url, price, qty, unit_price, shipping, fetched_at';

// 同じプロセスの中では、読んだ結果を使い回す（ビルドの間は10分）（2026-12-13）。
// ビルドでは約150ページを先に作り、ページごとに出品表を丸ごと読んでいた。Vercel のデータキャッシュはビルドの間は効かず、
// デプロイ1回で約400回・約40万行（推定 数百MB）を Supabase から読んでいた。
// 失敗した結果は覚えない（次の呼び出しでやり直す）。
// 本番で動いているときは30秒だけ（長いと、同期のあとに作り直したページへ古い価格が入り、次の同期まで残る）。
const MEMO_MS = process.env.NEXT_PHASE === 'phase-production-build' ? 10 * 60 * 1000 : 30 * 1000;
const memo = new Map();
function memoize(key, fn) {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.promise;
  const promise = fn().then((v) => {
    const empty = Array.isArray(v) ? v.length === 0 : !v || Object.keys(v).length === 0;
    if (empty) memo.delete(key);
    return v;
  });
  memo.set(key, { at: Date.now(), promise });
  return promise;
}

// 全定番の出品を単価の安い順で返す。PostgREST は1回1,000行までなので、件数を数えてから並列に読む
// （大物モデル model-* も同じ表に入るため、数千行になる）。
export function fetchAllOffers() {
  return memoize('all-offers', fetchAllOffersRaw);
}

async function fetchAllOffersRaw() {
  try {
    const { count } = await supabaseServer.from('staple_offers').select('staple_id', { count: 'exact', head: true });
    const pages = Math.min(Math.max(Math.ceil((count || 0) / 1000), 1), 20);
    const results = await Promise.all(
      Array.from({ length: pages }, (_, i) =>
        supabaseServer.from('staple_offers').select(COLS)
          .order('unit_price', { ascending: true })
          .order('staple_id', { ascending: true })
          .order('mall', { ascending: true })
          .order('item_code', { ascending: true })
          .range(i * 1000, i * 1000 + 999)
      )
    );
    return results.flatMap((p) => p.data || []).map(normalize);
  } catch {
    return [];
  }
}

export async function fetchOffers(stapleId) {
  try {
    const { data } = await supabaseServer.from('staple_offers').select(COLS)
      .eq('staple_id', stapleId).order('unit_price', { ascending: true });
    return (data || []).map(normalize);
  } catch {
    return [];
  }
}

// 過去の最安単価（記録開始からの最小値と、その日付）
// 記録上の最安。見出しの「いまの最安」と同じ基準にするため、送料無料の出品の記録だけで出す
// （送料別の安値を混ぜると「いまは送料無料で¥26.8、記録上の最安は送料別の¥21.4」と食い違う）。
// 送料区分を記録し始めたのは 2026-12-05。それより前の行（shipping が null）は使わない。
export async function fetchLowestEver(stapleId) {
  try {
    const { data } = await supabaseServer.from('staple_history')
      .select('unit_price, recorded_on, mall')
      .eq('staple_id', stapleId).eq('shipping', 'free')
      .order('unit_price', { ascending: true }).limit(1);
    const { count } = await supabaseServer.from('staple_history')
      .select('recorded_on', { count: 'exact', head: true }).eq('staple_id', stapleId).eq('shipping', 'free');
    const row = data?.[0];
    return row ? { unitPrice: Number(row.unit_price), date: row.recorded_on, mall: row.mall, records: count || 0 } : null;
  } catch {
    return null;
  }
}

function normalize(o) {
  return { ...o, price: Number(o.price), qty: Number(o.qty), unit_price: Number(o.unit_price) };
}

// 見出しに出す「最安」。送料別の出品は送料を足すと逆転しうるので、
// 送料無料の出品があればその中の最安を採る（無ければ全体の最安）。
// 出品が1件しか無い定番は、転売価格など相場から外れた値である可能性が高いので
// 「最安」として出さない（比べる相手がいて初めて最安と言える）。
export function bestOffer(offers) {
  if (!offers || offers.length < 2) return null;
  const sorted = [...offers].sort((a, b) => a.unit_price - b.unit_price);
  return sorted.find((o) => o.shipping === 'free') || sorted[0];
}

export const groupByStaple = (offers) =>
  offers.reduce((acc, o) => { (acc[o.staple_id] ||= []).push(o); return acc; }, {});

// 粉ミルクの「1缶あたり」の見方。検索では「800g 最安値」のように1缶の値段が探されるので、
// 単価（100gあたり）とは別に、1缶だけ買うときの最安と、缶数ごとの1缶あたりの値段を出す。
// 1缶の内容量は定番名（「… 800g缶」）から読む。読めない定番では null を返す。
export const canQtyOf = (staple) => {
  const m = staple?.group === 'milk' && staple.name.match(/(\d{3,4})g缶/);
  return m ? Number(m[1]) : null;
};

export function canSummary(staple, offers) {
  const canQty = canQtyOf(staple);
  if (!canQty || !offers?.length) return null;
  const withCans = offers
    .map((o) => ({ ...o, cans: o.qty / canQty }))
    .filter((o) => Number.isInteger(o.cans) && o.cans >= 1)
    .map((o) => ({ ...o, perCan: Math.round(o.price / o.cans) }));
  // 同じ値段なら送料無料 → 条件付き → 送料別 の順に並べる
  const SHIP_RANK = { free: 0, cond: 1, paid: 2 };
  const singles = withCans.filter((o) => o.cans === 1)
    .sort((a, b) => a.price - b.price || (SHIP_RANK[a.shipping] ?? 3) - (SHIP_RANK[b.shipping] ?? 3));
  // bestOffer と同じく、1件しかない場合は相場外れの可能性があるので「最安」として出さない
  const single = singles.length >= 2 ? singles[0] : null;
  // 缶数ごとに、1缶あたりがいちばん安い出品
  const byCans = Object.values(
    withCans.reduce((acc, o) => {
      if (!acc[o.cans] || o.perCan < acc[o.cans].perCan) acc[o.cans] = o;
      return acc;
    }, {})
  ).sort((a, b) => a.cans - b.cans);
  // 送料無料で買えるいちばん少ない缶数のセット（その缶数の中で1缶あたり最安）
  const freeSets = withCans.filter((o) => o.cans >= 2 && o.shipping === 'free');
  const minFreeCans = freeSets.length ? Math.min(...freeSets.map((o) => o.cans)) : null;
  const freeSet = freeSets
    .filter((o) => o.cans === minFreeCans)
    .sort((a, b) => a.perCan - b.perCan)[0] || null;
  return { canQty, single, singles, byCans, freeSet };
}

// 「いま買い時か」の目安。過去30日の日ごとの最安（送料無料の記録だけ）の中央値と、いまの最安を比べる。
// 記録が7日分に満たない定番は出さない（null）。送料区分の記録は 2026-12-05 から。
//   いまが中央値の97%以下 → buy（相場より安い） / 105%以上 → high（やや高め） / それ以外 → normal
export function marketBadge(current, dailyLows) {
  if (!(current > 0) || !dailyLows || dailyLows.length < 7) return null;
  const xs = [...dailyLows].sort((a, b) => a - b);
  const med = xs[Math.floor(xs.length / 2)];
  const diff = current - med;
  const kind = current <= med * 0.97 ? 'buy' : current >= med * 1.05 ? 'high' : 'normal';
  return { kind, median: med, diff };
}

// 定番ごとの過去30日の「日ごとの最安」（送料無料の記録だけ、楽天・Yahoo!の安いほう）
export function fetchDailyLows(days = 30) {
  return memoize(`daily-lows-${days}`, () => fetchDailyLowsRaw(days));
}

async function fetchDailyLowsRaw(days) {
  try {
    const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
    const rows = [];
    for (let page = 0; page < 20; page += 1) {
      const { data } = await supabaseServer.from('staple_history')
        .select('staple_id, recorded_on, unit_price')
        .eq('shipping', 'free').gte('recorded_on', since)
        .not('staple_id', 'like', 'model-%').not('staple_id', 'like', 'gift-%').not('staple_id', 'like', 'iherb-%')
        .order('staple_id').order('recorded_on').order('unit_price')
        .range(page * 1000, page * 1000 + 999);
      if (!data?.length) break;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    const byDay = {};
    for (const r of rows) {
      const k = `${r.staple_id}|${r.recorded_on}`;
      const v = Number(r.unit_price);
      if (!(k in byDay) || v < byDay[k]) byDay[k] = v;
    }
    const out = {};
    for (const [k, v] of Object.entries(byDay)) {
      const [id, day] = k.split('|');
      (out[id] ||= []).push(v);
      // 日付つきでも持つ（「昨日より」の計算用）。recorded_on の昇順で並んでいる
      ((out[id].days ||= [])).push({ day, v });
    }
    return out;
  } catch {
    return {};
  }
}

// 「昨日より」：今日（日本時間）より前の、いちばん新しい日の最安（送料無料の記録）との差。無ければ null
export function changeSincePrev(current, lows) {
  if (!(current > 0) || !lows?.days?.length) return null;
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const prev = [...lows.days].reverse().find((d) => d.day < today);
  if (!prev) return null;
  return { diff: current - prev.v, day: prev.day };
}
