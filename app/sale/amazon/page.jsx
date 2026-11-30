import Link from 'next/link';
import { STAPLES, GROUPS } from '@/src/lib/staples';
import { fetchAllOffers, groupByStaple, bestOffer } from '@/src/lib/staplesServer';
import { supabaseServer } from '@/src/lib/supabaseServer';
import { fetchActiveSale } from '@/src/lib/salesServer';
import { saleStatusLabel } from '@/src/lib/sales';
import { buyPrice, commonPacks, packLabelFor } from '@/src/lib/buyline';
import { BIG_CATEGORIES, BIG_MODELS, matchesModel, robustMin, modelStapleId } from '@/src/lib/bigItems';
import { fmtUnit, fmtQty, fmtDateJa, MALL_SHORT } from '@/src/lib/staplesFormat';
import { getAmazonUrl, getAmazonDealsUrl, toVCUrl } from '@/src/lib/affiliate';
import SiteHeader from '@/src/components/SiteHeader';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import BuylineCalc from '@/src/components/BuylineCalc';

// Amazonセールの「買いライン早見表」。
// Amazonの価格はアソシエイト規約上、公式API以外では取得・表示できないため一切扱わない。
// 楽天・Yahoo!の実データ（staple_offers / staple_history）から
// 「Amazonでこの金額以下なら買い」を計算して出す。セール期間外でも使える。
const SITE_URL = 'https://honestbaby-care.com';
const PAGE_URL = `${SITE_URL}/sale/amazon`;

export const revalidate = 3600;

const TITLE = 'Amazonセールの買いライン早見表｜おむつ・ミルク・ベビーカーはいくら以下なら買い？';
const DESC = 'Amazonのセールで、おむつ・おしりふき・粉ミルク・液体ミルク・母乳パッド・ベビーソープ・ベビーカー・抱っこ紐・チャイルドシートがいくら以下なら本当にお得かを一覧に。楽天・Yahoo!の最安値から「買いライン」を毎日計算しています。';

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: TITLE, description: DESC, url: PAGE_URL, type: 'website', images: [`${SITE_URL}/logo.png`] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
};

const SECTIONS = [
  { group: 'omutsu', label: 'おむつ' },
  { group: 'oshirifuki', label: 'おしりふき' },
  { group: 'milk', label: '粉ミルク' },
  { group: 'ekitai', label: '液体ミルク' },
  { group: 'bonyupad', label: '母乳パッド' },
  { group: 'soap', label: 'ベビーソープ' },
  { group: 'hoshitsu', label: '保湿ローション' },
  { group: 'shodoku', label: 'ミルトン' },
];

// 過去90日の最安単価と記録日数（定番・モデルごと）。行数が増えるので件数を数えてから並列に読む。
async function fetchLows() {
  try {
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const { count } = await supabaseServer.from('staple_history')
      .select('staple_id', { count: 'exact', head: true }).gte('recorded_on', since);
    const pages = Math.min(Math.ceil((count || 0) / 1000), 40);
    const results = await Promise.all(
      Array.from({ length: pages }, (_, i) =>
        supabaseServer.from('staple_history').select('staple_id, unit_price, recorded_on')
          .gte('recorded_on', since)
          .order('recorded_on', { ascending: true }).order('staple_id', { ascending: true }).order('mall', { ascending: true })
          .range(i * 1000, i * 1000 + 999)
      )
    );
    const lows = {};
    for (const r of results.flatMap((p) => p.data || [])) {
      const v = Number(r.unit_price);
      if (!(v > 0)) continue;
      const cur = (lows[r.staple_id] ||= { low: v, days: new Set() });
      if (v < cur.low) cur.low = v;
      cur.days.add(r.recorded_on);
    }
    return Object.fromEntries(Object.entries(lows).map(([k, v]) => [k, { low: v.low, days: v.days.size }]));
  } catch {
    return {};
  }
}

// ベビーカーなど大物：モデル辞書で同じモデルの商品をまとめ、楽天・Yahoo!の最安値と
// 過去90日の最安値を出す（src/lib/bigItems.js）。
async function fetchBigItems() {
  try {
    const cats = [...new Set(BIG_CATEGORIES.map((c) => c.dbCategory))];
    const pages = await Promise.all(
      [0, 1, 2].map((i) =>
        supabaseServer.from('products')
          .select('id, name, brand, category, shops:shops_prices(lowest_price)')
          .in('category', cats)
          .or('is_blocked.is.null,is_blocked.eq.false')
          .is('canonical_id', null)
          .order('id', { ascending: true })
          .range(i * 1000, i * 1000 + 999)
      )
    );
    const products = pages.flatMap((p) => p.data || []);
    const models = BIG_MODELS.map((m) => {
      const hits = products.map((p) => {
        const prices = (p.shops || []).map((x) => Number(x.lowest_price)).filter((v) => v > 0);
        return { p, id: p.id, price: prices.length ? Math.min(...prices) : 0 };
      }).filter((h) => h.price > 0 && matchesModel(m, h.p, h.price));
      const today = robustMin(hits.map((h) => h.price));
      if (!today) return null;
      const ok = hits.filter((h) => h.price >= today);
      return { m, today, bestId: ok.find((h) => h.price === today).id, ids: ok.map((h) => h.id), count: ok.length };
    }).filter(Boolean);

    const ids = [...new Set(models.flatMap((x) => x.ids))];
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const lowById = {};
    for (let from = 0; ids.length && from < 20000; from += 1000) {
      const { data, error } = await supabaseServer.from('price_history')
        .select('product_id, price').in('product_id', ids).gte('recorded_on', since)
        .order('id', { ascending: true }).range(from, from + 999);
      if (error || !data) break;
      for (const r of data) {
        const v = Number(r.price);
        if (v > 0 && (!lowById[r.product_id] || v < lowById[r.product_id])) lowById[r.product_id] = v;
      }
      if (data.length < 1000) break;
    }
    return models.map((x) => {
      // 付属品の取り違えで極端に安い履歴が混ざるのを防ぐため、今日の最安の70%未満は使わない
      const lows = x.ids.map((id) => lowById[id]).filter((v) => v >= x.today * 0.7);
      const low = lows.length ? Math.min(...lows) : null;
      return { ...x, chance: low && low < x.today ? low : null, href: `/product/${x.bestId}`, internal: true };
    });
  } catch {
    return [];
  }
}

const lineTitle = (s) =>
  s.group === 'omutsu' ? `${s.brand}${s.line !== s.brand ? ` ${s.line}` : ''} ${s.typeLabel}` : s.name;

const offerHref = (o) => (o.mall === 'yahoo' ? toVCUrl(o.url) : o.url);

export default async function AmazonSaleBuylinePage() {
  const [offers, lows, sale, dbBigItems] = await Promise.all([fetchAllOffers(), fetchLows(), fetchActiveSale(), fetchBigItems()]);
  const byStapleAll = groupByStaple(offers);
  // 大物：楽天・Yahoo!を直接検索した同期データ（model-*）を優先し、無いモデルだけ商品DBの照合で補う
  const bigItems = BIG_MODELS.map((m) => {
    const best = bestOffer(byStapleAll[modelStapleId(m)] || []);
    if (best) {
      const hist = lows[modelStapleId(m)];
      const low = hist && hist.low < best.price && hist.low >= best.price * 0.7 ? hist.low : null;
      return { m, today: best.price, chance: low, href: offerHref(best), mall: best.mall, internal: false };
    }
    return dbBigItems.find((x) => x.m.id === m.id) || null;
  }).filter(Boolean);
  const byStaple = groupByStaple(offers);
  const amazonSale = sale?.shop === 'amazon' ? sale : null;

  const rows = STAPLES.map((s) => {
    const list = byStaple[s.id] || [];
    const best = bestOffer(list);
    if (!best) return null;
    const hist = lows[s.id];
    // 今日より20%以上安い記録は誤突合の可能性が高いので「大チャンス」には使わない
    const low = hist && hist.low < best.unit_price && hist.low >= best.unit_price * 0.8 ? hist.low : null;
    const packs = commonPacks(list, s.group === 'omutsu' ? 1 : 2).map((q) => ({
      qty: q,
      label: packLabelFor(list, q),
      buy: buyPrice(best.unit_price, q),
      chance: low ? buyPrice(low, q) : null,
    }));
    return { s, best, low, days: hist?.days || 0, packs };
  }).filter(Boolean);

  // おむつは「銘柄×タイプ」ごとにまとめ、サイズを行にする
  const groupRows = (group) => {
    const map = new Map();
    for (const r of rows.filter((x) => x.s.group === group)) {
      const key = r.s.lineKey;
      if (!map.has(key)) map.set(key, { key, title: lineTitle(r.s), items: [] });
      map.get(key).items.push(r);
    }
    return [...map.values()];
  };
  const latest = rows.reduce((m, r) => (r.best.fetched_at > m ? r.best.fetched_at : m), '');
  const maxDays = rows.reduce((m, r) => Math.max(m, r.days), 0);
  const calcItems = rows.map((r) => ({
    id: r.s.id,
    name: r.s.name,
    unitLabel: GROUPS[r.s.group].qtyUnit,
    today: r.best.unit_price,
    low: r.low,
  }));

  const faq = [
    { q: '買いラインとは？', a: '楽天市場・Yahoo!ショッピングで今日いちばん安い単価（送料無料の出品を優先）に、パックの総数をかけた金額です。Amazonの価格がこれより安ければ、楽天・Yahoo!より安く買えます。' },
    { q: '大チャンスとは？', a: `HonestBabyが価格の記録を始めてから（最長${maxDays}日間）の最安単価で計算した金額です。これより安ければ、記録上いちばん安い水準です。「今が最安」は、楽天・Yahoo!の今日の価格がすでに記録上の最安という意味です。` },
    { q: 'Amazonの価格は載っていないの？', a: 'Amazonの価格は各商品ページでご確認ください。このページは楽天・Yahoo!の価格から目安を計算しています。' },
  ];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'セール・買い時カレンダー', item: `${SITE_URL}/sale` },
        { '@type': 'ListItem', position: 3, name: 'Amazonセールの買いライン早見表', item: PAGE_URL },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];

  return (
    <div className="min-h-screen bg-[#FBF9F7] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-5 pb-32">
        <nav aria-label="パンくず" className="text-[11px] text-[#6F6363] font-bold mb-4">
          <Link href="/" className="hover:text-[#5E7259]">ホーム</Link>
          <span className="mx-1.5">›</span>
          <Link href="/sale" className="hover:text-[#5E7259]">セール</Link>
          <span className="mx-1.5">›</span>
          <span>買いライン早見表</span>
        </nav>

        <section className="bg-[#232F3E] text-white rounded-3xl p-5 mb-6 space-y-3">
          {amazonSale && (
            <div className="flex flex-wrap gap-2">
              <span className="text-[11px] font-black bg-[#FF9F43] text-[#232F3E] px-2.5 py-1 rounded-full">{saleStatusLabel(amazonSale)}</span>
              {amazonSale.periodLabel && (
                <span className="text-[11px] font-bold bg-white/15 px-2.5 py-1 rounded-full">{amazonSale.periodLabel}</span>
              )}
            </div>
          )}
          <h1 className="text-2xl font-black leading-snug">
            {amazonSale ? amazonSale.name : 'Amazonセール'}<br />買いライン早見表
          </h1>
          <p className="text-[13px] leading-relaxed font-medium text-[#E6E9ED]">
            Amazonの価格が<b className="text-white">この金額以下なら買い</b>。楽天・Yahoo!の最安単価から計算した、パックごとの目安です。
          </p>
          <div className="bg-white/10 rounded-xl p-3 space-y-1.5 text-xs font-bold">
            <p className="flex items-center gap-2"><span className="text-[10px] font-black bg-white text-[#232F3E] px-2 py-0.5 rounded-full">買いライン</span>楽天・Yahoo!の今日の最安より安い</p>
            <p className="flex items-center gap-2"><span className="text-[10px] font-black bg-[#EEF3EC] text-[#2F4A2B] px-2 py-0.5 rounded-full">大チャンス</span>記録上いちばん安い水準（{maxDays}日間）</p>
          </div>
          {latest && <p className="text-[10px] font-medium text-[#C4CAD2]">楽天・Yahoo!の価格：{fmtDateJa(latest)}更新（毎日2回）</p>}
          <a
            href={getAmazonDealsUrl()}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="block text-center text-sm font-black bg-[#FF9F43] text-[#232F3E] rounded-full py-3"
          >
            Amazonのセール会場を見る
          </a>
        </section>

        <nav aria-label="カテゴリ" className="flex flex-wrap gap-2 mb-6">
          {SECTIONS.filter((sec) => rows.some((r) => r.s.group === sec.group)).map((sec) => (
            <a key={sec.group} href={`#${sec.group}`} className="text-xs font-black bg-white border border-[#E8E1DC] px-4 py-2.5 rounded-full">
              {sec.label} {rows.filter((r) => r.s.group === sec.group).length}
            </a>
          ))}
          <a href="#big" className="text-xs font-black bg-white border border-[#E8E1DC] px-4 py-2.5 rounded-full">ベビーカー・定番グッズ {bigItems.length}</a>
          <a href="#calc" className="text-xs font-black bg-white border border-[#E8E1DC] px-4 py-2.5 rounded-full">入数で計算</a>
        </nav>

        {SECTIONS.filter((sec) => rows.some((r) => r.s.group === sec.group)).map((sec) => (
          <section key={sec.group} id={sec.group} className="mb-10 scroll-mt-20">
            <h2 className="text-lg font-black mb-3">{sec.label}</h2>
            <div className="space-y-3">
              {groupRows(sec.group).map((line) => (
                <article key={line.key} className="bg-white border border-[#F4EFEB] rounded-2xl p-4">
                  <h3 className="text-sm font-black leading-snug mb-2">{line.title}</h3>
                  <div className="divide-y divide-[#F4EFEB]">
                    {line.items.map((r) => (
                      <div key={r.s.id} className="py-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-black">
                              {sec.group === 'omutsu' ? `${r.s.sizeLabel}${r.s.sizeLabel === '新生児' ? '' : 'サイズ'}` : '今日の最安'}
                            </p>
                            <p className="text-[10px] font-bold text-[#6F6363]">
                              {fmtUnit(r.best.unit_price, sec.group)}/{GROUPS[sec.group].perLabel}・
                              <a href={offerHref(r.best)} target="_blank" rel="noopener noreferrer sponsored" className="underline">
                                {MALL_SHORT[r.best.mall]}
                              </a>
                            </p>
                          </div>
                          <a
                            href={getAmazonUrl(r.s.keyword)}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            className="flex-shrink-0 text-[11px] font-black bg-[#232F3E] text-white px-3 py-2.5 rounded-xl"
                          >
                            Amazonで見る
                          </a>
                        </div>
                        {r.packs.map((p) => (
                          <div key={p.qty} className="grid grid-cols-3 items-center gap-2 bg-[#FBF9F7] rounded-xl px-3 py-2">
                            <span className="text-[11px] font-bold leading-tight">
                              {p.label || `計${fmtQty(p.qty, sec.group)}`}
                              {p.label && <span className="block text-[9px] font-bold text-[#6F6363]">計{fmtQty(p.qty, sec.group)}</span>}
                            </span>
                            <span className="text-right">
                              <span className="block text-[9px] font-black text-[#4D5866]">買いライン</span>
                              <span className="text-sm font-black text-[#232F3E]">¥{p.buy.toLocaleString()}</span>
                            </span>
                            <span className="text-right">
                              <span className="block text-[9px] font-black text-[#2F4A2B]">大チャンス</span>
                              {p.chance
                                ? <span className="text-sm font-black text-[#2F4A2B]">¥{p.chance.toLocaleString()}</span>
                                : <span className="text-[11px] font-black text-[#2F4A2B]">今が最安</span>}
                            </span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                  <Link href={`${GROUPS[sec.group].path}/${line.items[0].s.id}`} className="inline-block mt-2 text-[11px] font-bold text-[#3F5A3A] underline">
                    楽天・Yahoo!の出品をすべて見る
                  </Link>
                </article>
              ))}
            </div>
          </section>
        ))}

        {bigItems.length > 0 && (
          <section id="big" className="mb-10 scroll-mt-20">
            <h2 className="text-lg font-black mb-1">ベビーカー・大物・定番グッズ</h2>
            <p className="text-xs font-medium text-[#6F6363] mb-3">同じモデルの出品をまとめ、楽天・Yahoo!の最安値を買いラインにしています。色や限定モデルで価格が違うことがあります。</p>
            <div className="space-y-3">
              {BIG_CATEGORIES.map((c) => {
                const items = bigItems.filter((x) => x.m.cat === c.key).sort((a, b) => a.today - b.today);
                if (items.length === 0) return null;
                return (
                  <article key={c.key} className="bg-white border border-[#F4EFEB] rounded-2xl p-4">
                    <h3 className="text-sm font-black mb-2">{c.label}</h3>
                    <div className="divide-y divide-[#F4EFEB]">
                      {items.map((x) => (
                        <div key={x.m.id} className="py-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-black leading-snug">{x.m.name}</p>
                              {x.internal ? (
                                <Link href={x.href} className="text-[10px] font-bold text-[#3F5A3A] underline">楽天・Yahoo!の価格を見る</Link>
                              ) : (
                                <a href={x.href} target="_blank" rel="noopener noreferrer sponsored" className="text-[10px] font-bold text-[#3F5A3A] underline">
                                  {MALL_SHORT[x.mall]}の最安を見る
                                </a>
                              )}
                            </div>
                            <a
                              href={getAmazonUrl(x.m.amazonKw)}
                              target="_blank"
                              rel="noopener noreferrer sponsored"
                              className="flex-shrink-0 text-[11px] font-black bg-[#232F3E] text-white px-3 py-2.5 rounded-xl"
                            >
                              Amazonで見る
                            </a>
                          </div>
                          <div className="grid grid-cols-2 gap-2 bg-[#FBF9F7] rounded-xl px-3 py-2">
                            <span>
                              <span className="block text-[9px] font-black text-[#4D5866]">買いライン</span>
                              <span className="text-sm font-black text-[#232F3E]">¥{x.today.toLocaleString()}</span>
                            </span>
                            <span className="text-right">
                              <span className="block text-[9px] font-black text-[#2F4A2B]">大チャンス（90日の最安）</span>
                              {x.chance
                                ? <span className="text-sm font-black text-[#2F4A2B]">¥{x.chance.toLocaleString()}</span>
                                : <span className="text-[11px] font-black text-[#2F4A2B]">今が最安</span>}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <section id="calc" className="mb-10 scroll-mt-20">
          <h2 className="text-lg font-black mb-1">表にない入数のときは</h2>
          <p className="text-xs font-medium text-[#6F6363] mb-3">商品と総数（枚数・グラム数）を入れると、そのパックの買いラインを計算します。</p>
          <BuylineCalc items={calcItems} />
        </section>

        <section className="mb-10">
          <h2 className="text-lg font-black mb-3">セールで損しないために</h2>
          <ul className="space-y-2 text-[13px] leading-relaxed">
            <li className="bg-white border border-[#F4EFEB] rounded-2xl p-3"><b>「◯%OFF」より買いライン。</b>割引率は参考価格からの値引きなので、大きく見えても楽天・Yahoo!の方が安いことがあります。</li>
            <li className="bg-white border border-[#F4EFEB] rounded-2xl p-3"><b>おむつは1〜2か月分まで。</b>サイズアウトすると使えません。</li>
            <li className="bg-white border border-[#F4EFEB] rounded-2xl p-3"><b>出品者を確認。</b>「Amazon.co.jp が販売・発送」かメーカー公式ストアを選ぶと安心です。</li>
            <li className="bg-white border border-[#F4EFEB] rounded-2xl p-3"><b>定期おトク便とも比べる。</b>普段から割引されていることがあります。</li>
          </ul>
        </section>

        <section className="mb-10">
          <h2 className="text-lg font-black mb-3">よくある質問</h2>
          <div className="space-y-2">
            {faq.map((f) => (
              <details key={f.q} className="bg-white border border-[#F4EFEB] rounded-2xl p-4">
                <summary className="text-[13px] font-black cursor-pointer">{f.q}</summary>
                <p className="mt-2 text-xs leading-relaxed text-[#5A4C4C]">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-[#EEF3EC] rounded-3xl p-5 mb-6 space-y-3">
          <h2 className="text-base font-black text-[#2F4A2B]">セールが終わっても、毎日の最安を</h2>
          <p className="text-xs leading-relaxed text-[#2F4A2B]">単価は楽天・Yahoo!から毎日更新しています。</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/omutsu" className="text-xs font-black bg-white px-4 py-2.5 rounded-full text-[#3F5A3A]">おむつの単価比較</Link>
            <Link href="/oshirifuki" className="text-xs font-black bg-white px-4 py-2.5 rounded-full text-[#3F5A3A]">おしりふきの単価比較</Link>
            <Link href="/milk" className="text-xs font-black bg-white px-4 py-2.5 rounded-full text-[#3F5A3A]">粉ミルクの単価比較</Link>
          </div>
        </section>

        <p className="text-[10px] leading-relaxed text-[#6F6363]">
          楽天・Yahoo!の価格は更新時点のものです。Amazonの価格は各商品ページでご確認ください。買いラインは目安で、送料別の出品は送料を含みません。当サイトはアフィリエイトプログラムに参加しています。
        </p>
      </main>
      <SpaBottomNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  );
}
