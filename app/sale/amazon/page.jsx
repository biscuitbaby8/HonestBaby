import Link from 'next/link';
import { STAPLES, GROUPS } from '@/src/lib/staples';
import { fetchAllOffers, groupByStaple, bestOffer } from '@/src/lib/staplesServer';
// ページ表示の読み込みはキャッシュつき（docs/site-quality.md「キャッシュの決まり」）
import { supabaseCached as supabaseServer, supabaseStaples } from '@/src/lib/supabaseServer';
import { fetchActiveSale } from '@/src/lib/salesServer';
import { saleStatusLabel } from '@/src/lib/sales';
import { buyPrice, commonPacks, packLabelFor } from '@/src/lib/buyline';
import { BIG_CATEGORIES, BIG_MODELS, matchesModel, robustMin, modelStapleId } from '@/src/lib/bigItems';
import { isAmazonShop } from '@/src/lib/products';
import { fmtUnit, fmtQty, fmtDateJa, MALL_SHORT } from '@/src/lib/staplesFormat';
import { getAmazonUrl, getAmazonDealsUrl, toVCUrl } from '@/src/lib/affiliate';
import SiteHeader from '@/src/components/SiteHeader';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import BuylineCalc from '@/src/components/BuylineCalc';
import BuylineFilter from '@/src/components/BuylineFilter';
import BuylineRebate from '@/src/components/BuylineRebate';
import { GIFT_ITEMS, giftStapleId } from '@/src/lib/giftItems';
import { ageRangeLabel } from '@/src/components/ChristmasGiftPage';
import { jsonLdHtml } from '@/src/lib/jsonLd';

// クリスマスプレゼントのコーナーに出す人気の定番（年齢がばらけるように選ぶ。全品は /christmas）
const OUTLIER_RATIO = 1.6;
const OUTLIER_GROUPS = ['omutsu', 'milk'];
const XMAS_PICKS = ['pooh-6way-merry', 'people-itazura', 'tomica-drive-pit', 'anpanman-kotoba-zukan', 'duplo-idea-box', 'plarail-basic', 'sylvanian-red-roof', 'lego-classic-yellow', 'kumon-study-shogi', 'tamagotchi-paradise'];

// Amazonセールの「買いライン早見表」。
// Amazonの価格はアソシエイト規約上、公式API以外では取得・表示できないため一切扱わない。
// 楽天・Yahoo!の実データ（staple_offers / staple_history）から
// 「Amazonでこの金額以下なら買い」を計算して出す。セール期間外でも使える。
const SITE_URL = 'https://honestbaby-care.com';
const PAGE_URL = `${SITE_URL}/sale/amazon`;

export const revalidate = 86400;

const TITLE = 'Amazonセールの買いライン早見表｜おむつ・ミルク・ベビーカーはいくら以下なら買い？';
const DESC = 'Amazonのセールで、おむつ・おしりふき・粉ミルク・液体ミルク・母乳パッド・ベビーソープ・ベビーカー・抱っこ紐・チャイルドシート、クリスマスプレゼントのおもちゃがいくら以下なら本当にお得かを一覧に。楽天・Yahoo!の最安値から「買いライン」を毎日計算しています。';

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
  { group: 'boshu', label: 'おむつ防臭袋' },
];

// 過去90日の最安単価と記録日数（定番・モデルごと）。行数が増えるので件数を数えてから並列に読む。
// 消耗品（定番）は送料無料の出品の記録だけを使う（見出しの「いまの最安」と同じ基準。送料区分は 2026-12-05 から記録）。
// 以前の記録には送料別の安値や、別規格（新生児3000g用・大判おしりふき）の値が混ざっていたため使わない（docs/staples.md）。
// 大物モデル・ギフトは1台の値段なので、これまでの記録も使う。
async function fetchLows() {
  try {
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const keep = 'shipping.eq.free,staple_id.like.model-%,staple_id.like.gift-%';
    const { count } = await supabaseStaples.from('staple_history')
      .select('staple_id', { count: 'exact', head: true }).gte('recorded_on', since).or(keep);
    const pages = Math.min(Math.ceil((count || 0) / 1000), 40);
    const results = await Promise.all(
      Array.from({ length: pages }, (_, i) =>
        supabaseStaples.from('staple_history').select('staple_id, unit_price, recorded_on')
          .gte('recorded_on', since).or(keep)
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
          .select('id, name, brand, category, shops:shops_prices(shop_name, lowest_price)')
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
        const prices = (p.shops || []).filter((x) => !isAmazonShop(x)).map((x) => Number(x.lowest_price)).filter((v) => v > 0);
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
        .select('product_id, price').in('product_id', ids).neq('shop_name', 'Amazon').gte('recorded_on', since)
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
      // 予備の経路（商品DBの価格履歴）。履歴が1件も無いモデルは「記録中」にする
      const hasHist = x.ids.some((id) => lowById[id]);
      return { ...x, chance: low && low < x.today ? low : null, days: hasHist ? 90 : 0, href: `/product/${x.bestId}`, internal: true };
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
      return { m, today: best.price, chance: low, days: hist?.days || 0, href: offerHref(best), mall: best.mall, internal: false };
    }
    return dbBigItems.find((x) => x.m.id === m.id) || null;
  }).filter(Boolean);
  // クリスマスプレゼント（ギフト辞書 gift-*）。大物と同じく今日の最安がそのまま買いライン
  const xmasItems = XMAS_PICKS.map((id) => GIFT_ITEMS.find((g) => g.id === id)).filter(Boolean).map((g) => {
    const best = bestOffer(byStapleAll[giftStapleId(g)] || []);
    if (!best) return null;
    const hist = lows[giftStapleId(g)];
    const low = hist && hist.low < best.price && hist.low >= best.price * 0.7 ? hist.low : null;
    return { g, today: best.price, chance: low, days: hist?.days || 0, href: offerHref(best), mall: best.mall };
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
      days: hist?.days || 0,
    }));
    return { s, best, low, days: hist?.days || 0, packs };
  }).filter(Boolean).filter((r, _, all) => {
    // 相場外れの安全装置：同じ仲間（おむつは同じサイズ、粉ミルクは全銘柄）の他銘柄の単価の中央値より
    // 1.6倍超も高い品目は、転売・品薄・旧規格の残り在庫の価格とみなして買いラインに出さない。
    // ローションやおしりふきは銘柄ごとの価格差がもともと大きいので対象外
    if (!OUTLIER_GROUPS.includes(r.s.group)) return true;
    const peers = all.filter((x) => x !== r && x.s.group === r.s.group && (r.s.group !== 'omutsu' || x.s.size === r.s.size))
      .map((x) => x.best.unit_price).sort((a, b) => a - b);
    if (peers.length < 3) return true;
    const median = peers[Math.floor(peers.length / 2)];
    return r.best.unit_price <= median * OUTLIER_RATIO;
  });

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
  // 送料無料の記録は 2026-12-05 から。7日分そろうまでは日数ではなく「記録中」と出す
  const daysTag = maxDays >= 7 ? `記録${maxDays}日` : '記録中';
  const calcItems = rows.map((r) => ({
    id: r.s.id,
    name: r.s.name,
    unitLabel: GROUPS[r.s.group].qtyUnit,
    today: r.best.unit_price,
    low: r.low,
  }));

  const faq = [
    { q: '買いラインとは？', a: '楽天市場・Yahoo!ショッピングで今日いちばん安い単価（送料無料の出品を優先）に、パックの総数をかけた金額です。Amazonの価格がこれより安ければ、楽天・Yahoo!より安く買えます。' },
    { q: '大チャンスとは？', a: `HonestBabyが価格の記録を始めてから（最長${maxDays}日間）の最安単価で計算した金額です。おむつ・ミルクなどの消耗品は、上の「いまの最安」と同じく送料無料の出品の記録だけを使います（送料の区別を記録し始めたのは2026年12月5日）。記録が7日分そろうまでは「記録中」と表示します。これより安ければ、記録上いちばん安い水準です。「今が最安」は、楽天・Yahoo!の今日の価格がすでに記録上の最安という意味です。` },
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

  // ---- 表示用の整形 ----
  const qText = (...xs) => xs.filter(Boolean).join(' ').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const stapleSections = SECTIONS.filter((sec) => rows.some((r) => r.s.group === sec.group));
  const bigSections = BIG_CATEGORIES.map((c) => ({ ...c, items: bigItems.filter((x) => x.m.cat === c.key).sort((a, b) => a.today - b.today) }))
    .filter((c) => c.items.length > 0);
  const chips = [
    ...stapleSections.map((sec) => ({ key: sec.group, label: sec.label, count: rows.filter((r) => r.s.group === sec.group).length })),
    ...(xmasItems.length ? [{ key: 'xmas', label: 'クリスマスプレゼント', count: xmasItems.length }] : []),
    ...bigSections.map((c) => ({ key: `big-${c.key}`, label: c.label, count: c.items.length })),
  ];
  const daysLeft = amazonSale ? Math.max(0, Math.ceil((Date.parse(amazonSale.end) - Date.now()) / 86400000)) : null;

  // よく見られる定番（ページ上部の「まずはここから」）。データがあるものだけ出す
  const PICK_STAPLES = ['pampers-sarasara-pants-l', 'merries-airthrough-pants-l', 'moony-moonyman-pants-m', 'genki-pants-l', 'milk-hohoemi', 'wipes-moony-soft'];
  const PICK_MODELS = ['stokke-tripp-trapp', 'mercipot-s504', 'ergo-omni-breeze', 'cybex-libelle'];
  const picks = [
    ...PICK_STAPLES.map((id) => rows.find((r) => r.s.id === id)).filter(Boolean).map((r) => ({
      key: r.s.id, name: r.s.name, sub: r.packs[0]?.label || (r.packs[0] ? `計${fmtQty(r.packs[0].qty, r.s.group)}` : ''),
      buy: r.packs[0]?.buy, amazon: getAmazonUrl(r.s.keyword),
    })),
    ...PICK_MODELS.map((id) => bigItems.find((x) => x.m.id === id)).filter(Boolean).map((x) => ({
      key: x.m.id, name: x.m.name, sub: '本体', buy: x.today, amazon: getAmazonUrl(x.m.amazonKw),
    })),
  ].filter((p) => p.buy);

  const amazonBtn = 'flex-shrink-0 inline-flex items-center gap-1 text-xs font-black bg-[#FF9F43] text-[#232F3E] px-3.5 py-2.5 rounded-xl shadow-sm active:scale-95 transition-transform';
  // 記録が7日分に満たない品目は「今が最安」と言えないので「記録中」にする（記録が無いのに最安と出さない）
  const MIN_DAYS = 7;
  const chanceCell = (v, days) => (v
    ? <span className="text-sm font-black text-[#2F4A2B]" data-buy={v}>¥{v.toLocaleString()}</span>
    : (days || 0) < MIN_DAYS
      ? <span className="inline-block text-[10px] font-black text-[#8E8282] bg-[#F4EFEB] px-2 py-0.5 rounded-full">記録中</span>
      : <span className="inline-block text-[10px] font-black text-white bg-[#5E7259] px-2 py-0.5 rounded-full">今が最安</span>);

  return (
    <div className="min-h-screen bg-[#FBF9F7] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-4 pb-32">
        <nav aria-label="パンくず" className="text-[11px] text-[#6F6363] font-bold mb-3">
          <Link href="/" className="hover:text-[#5E7259]">ホーム</Link>
          <span className="mx-1.5">›</span>
          <Link href="/sale" className="hover:text-[#5E7259]">セール</Link>
          <span className="mx-1.5">›</span>
          <span>買いライン早見表</span>
        </nav>

        {/* ヒーロー：すぐ一覧に入れるよう短く */}
        <section className="bg-[#232F3E] text-white rounded-3xl px-5 py-4 mb-4">
          {amazonSale && (
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-[11px] font-black bg-[#FF9F43] text-[#232F3E] px-2.5 py-1 rounded-full">{saleStatusLabel(amazonSale)}</span>
              {daysLeft != null && <span className="text-[11px] font-black text-[#FFD7A8]">{daysLeft <= 1 ? 'まもなく終了' : `終了まであと${daysLeft}日`}</span>}
            </div>
          )}
          <h1 className="text-xl font-black leading-snug">
            {amazonSale ? amazonSale.name : 'Amazonセール'} 買いライン早見表
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#E6E9ED]">
            Amazonの価格が<b className="text-[#FFD7A8]">この金額以下なら買い</b>。楽天・Yahoo!の最安から毎日計算しています。
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#C4CAD2]">
            ※表示価格（送料無料の出品を優先）での計算で、ポイント還元・クーポン・Amazon定期おトク便の割引は含みません。還元が大きい日は楽天・Yahoo!の方が実質お得なこともあります。
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-[#D5DAE0]">
            <span><span className="text-[10px] font-black bg-white text-[#232F3E] px-1.5 py-0.5 rounded mr-1">買いライン</span>楽天・Yahoo!最安</span>
            <span><span className="text-[10px] font-black bg-[#5E7259] text-white px-1.5 py-0.5 rounded mr-1">大チャンス</span>{maxDays >= 7 ? `記録上の最安（${maxDays}日間）` : '記録上の最安（送料無料の記録が7日分たまると出ます）'}</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            {latest && <span className="text-[10px] text-[#C4CAD2]">{fmtDateJa(latest)}更新</span>}
            <a href={getAmazonDealsUrl()} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="buyline-hero"
              className="text-[11px] font-black text-[#FFD7A8] underline underline-offset-2">Amazonのセール会場 ›</a>
          </div>
        </section>

        {/* まずはここから：人気の定番 */}
        {picks.length > 0 && (
          <section className="mb-4" aria-labelledby="bl-picks">
            <h2 id="bl-picks" className="text-sm font-black mb-2">まずはここから｜人気の定番</h2>
            <div className="flex gap-2.5 overflow-x-auto -mx-4 px-4 pb-1 [scrollbar-width:none]">
              {picks.map((p) => (
                <div key={p.key} className="flex-shrink-0 w-[168px] bg-white border border-[#F4EFEB] rounded-2xl p-3 flex flex-col">
                  <p className="text-[11px] font-black leading-snug line-clamp-2 min-h-[2.6em]">{p.name}</p>
                  <p className="text-[10px] font-bold text-[#6F6363] mt-0.5">{p.sub}</p>
                  <p className="mt-1.5 text-[9px] font-black text-[#4D5866]">この金額以下なら買い</p>
                  <p className="text-lg font-black text-[#232F3E] leading-tight" data-buy={p.buy}>¥{p.buy.toLocaleString()}</p>
                  <a href={p.amazon} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="buyline-pick"
                    className="mt-2 text-center text-[11px] font-black bg-[#FF9F43] text-[#232F3E] rounded-xl py-2">Amazonで価格を見る</a>
                </div>
              ))}
            </div>
          </section>
        )}

        <BuylineRebate />
        <BuylineFilter chips={chips} />

        <div id="bl-list" className="pt-3">
          {stapleSections.map((sec) => (
            <section key={sec.group} id={sec.group} data-bl-section={sec.group} className="mb-8 scroll-mt-48">
              <div className="flex items-baseline justify-between mb-2">
                <h2 className="text-lg font-black">{sec.label}</h2>
                <Link href={GROUPS[sec.group].path} className="text-[11px] font-bold text-[#3F5A3A] underline">単価ランキング ›</Link>
              </div>
              <div className="space-y-3">
                {groupRows(sec.group).map((line) => (
                  <article key={line.key} data-bl-group className="bg-white border border-[#F4EFEB] rounded-2xl p-4 shadow-[0_1px_0_rgba(0,0,0,0.02)]">
                    <h3 className="text-sm font-black leading-snug mb-1">{line.title}</h3>
                    <div className="divide-y divide-[#F4EFEB]">
                      {line.items.map((r) => (
                        <div key={r.s.id} data-bl-item data-staple-id={r.s.id} data-type={r.s.type || ''} data-size={r.s.size || ''}
                          data-q={qText(r.s.name, r.s.brand, r.s.line, r.s.typeLabel, r.s.sizeLabel, r.s.size, sec.label)} className="py-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[13px] font-black">
                                {sec.group === 'omutsu' ? `${r.s.sizeLabel}${r.s.sizeLabel === '新生児' ? '' : 'サイズ'}` : '今日の最安'}
                              </p>
                              <p className="text-[10px] font-bold text-[#6F6363]">
                                {fmtUnit(r.best.unit_price, sec.group)}/{GROUPS[sec.group].perLabel}・
                                <a href={offerHref(r.best)} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="buyline-shop" className="underline">
                                  {MALL_SHORT[r.best.mall]}で見る
                                </a>
                              </p>
                            </div>
                            <a href={getAmazonUrl(r.s.keyword)} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="buyline-row" className={amazonBtn}>
                              Amazonで確認<span aria-hidden="true">›</span>
                            </a>
                          </div>
                          {r.packs.map((p) => (
                            <div key={p.qty} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 bg-[#FBF9F7] rounded-xl px-3 py-2">
                              <span className="text-[11px] font-bold leading-tight">
                                {p.label || `計${fmtQty(p.qty, sec.group)}`}
                                {p.label && <span className="block text-[9px] font-bold text-[#6F6363]">計{fmtQty(p.qty, sec.group)}</span>}
                              </span>
                              <span className="text-right">
                                <span className="block text-[9px] font-black text-[#4D5866]">買いライン</span>
                                <span className="text-base font-black text-[#232F3E]" data-buy={p.buy}>¥{p.buy.toLocaleString()}</span>
                              </span>
                              <span className="text-right min-w-[64px]">
                                <span className="block text-[9px] font-black text-[#2F4A2B]">大チャンス（{daysTag}）</span>
                                {chanceCell(p.chance, p.days)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}

          {xmasItems.length > 0 && (
            <section id="xmas" data-bl-section="xmas" className="mb-8 scroll-mt-48">
              <h2 className="text-lg font-black mb-1">クリスマスプレゼント</h2>
              <p className="text-xs font-medium text-[#6F6363] mb-2">セールでプレゼントを買うなら。人気の定番おもちゃの買いラインです。</p>
              <article data-bl-group className="bg-white border border-[#F4EFEB] rounded-2xl px-4 py-1">
                <div className="divide-y divide-[#F4EFEB]">
                  {xmasItems.map((x) => (
                    <div key={x.g.id} data-bl-item data-staple-id={`gift-${x.g.id}`} data-q={qText(x.g.name, x.g.brand, 'クリスマス プレゼント おもちゃ', x.g.kw)} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-black text-[#2F4A2B]">{ageRangeLabel(x.g.ages)}</p>
                          <p className="text-[13px] font-black leading-snug">{x.g.name}</p>
                          <a href={x.href} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="buyline-xmas-shop" className="text-[10px] font-bold text-[#3F5A3A] underline">
                            {MALL_SHORT[x.mall]}の最安を見る
                          </a>
                        </div>
                        <a href={getAmazonUrl(x.g.kw)} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="buyline-xmas" className={amazonBtn}>
                          Amazonで確認<span aria-hidden="true">›</span>
                        </a>
                      </div>
                      <div className="grid grid-cols-[1fr_auto] items-center gap-3 bg-[#FBF9F7] rounded-xl px-3 py-2">
                        <span>
                          <span className="block text-[9px] font-black text-[#4D5866]">買いライン（この金額以下なら買い）</span>
                          <span className="text-base font-black text-[#232F3E]" data-buy={x.today}>¥{x.today.toLocaleString()}</span>
                        </span>
                        <span className="text-right">
                          <span className="block text-[9px] font-black text-[#2F4A2B]">大チャンス（{x.days >= 7 ? `記録${x.days}日` : '記録中'}）</span>
                          {chanceCell(x.chance, x.days)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
              <Link href="/christmas" data-cta-position="buyline-to-xmas" className="mt-2 flex items-center justify-center gap-1 min-h-[48px] rounded-2xl bg-[#2F4A2B] text-white text-[13px] font-black">
                年齢別にもっと見る（0歳〜8歳・{GIFT_ITEMS.length}品）<span aria-hidden="true">→</span>
              </Link>
            </section>
          )}

          {bigSections.map((c) => (
            <section key={c.key} id={`big-${c.key}`} data-bl-section={`big-${c.key}`} className="mb-8 scroll-mt-48">
              <h2 className="text-lg font-black mb-2">{c.label}</h2>
              <article data-bl-group className="bg-white border border-[#F4EFEB] rounded-2xl px-4 py-1">
                <div className="divide-y divide-[#F4EFEB]">
                  {c.items.map((x) => (
                    <div key={x.m.id} data-bl-item data-staple-id={`model-${x.m.id}`} data-q={qText(x.m.name, x.m.brand, c.label, x.m.amazonKw)} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13px] font-black leading-snug">{x.m.name}</p>
                          {x.internal ? (
                            <Link href={x.href} className="text-[10px] font-bold text-[#3F5A3A] underline">楽天・Yahoo!の価格を見る</Link>
                          ) : (
                            <a href={x.href} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="buyline-shop" className="text-[10px] font-bold text-[#3F5A3A] underline">
                              {MALL_SHORT[x.mall]}の最安を見る
                            </a>
                          )}
                        </div>
                        <a href={getAmazonUrl(x.m.amazonKw)} target="_blank" rel="noopener noreferrer sponsored" data-cta-position="buyline-big" className={amazonBtn}>
                          Amazonで確認<span aria-hidden="true">›</span>
                        </a>
                      </div>
                      <div className="grid grid-cols-[1fr_auto] items-center gap-3 bg-[#FBF9F7] rounded-xl px-3 py-2">
                        <span>
                          <span className="block text-[9px] font-black text-[#4D5866]">買いライン（この金額以下なら買い）</span>
                          <span className="text-base font-black text-[#232F3E]" data-buy={x.today}>¥{x.today.toLocaleString()}</span>
                        </span>
                        <span className="text-right">
                          <span className="block text-[9px] font-black text-[#2F4A2B]">大チャンス（{x.days >= 7 ? `記録${x.days}日` : '記録中'}）</span>
                          {chanceCell(x.chance, x.days)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </section>
          ))}
        </div>

        <section id="calc" className="mb-10 scroll-mt-48">
          <h2 className="text-lg font-black mb-1">表にない入数のときは</h2>
          <p className="text-xs font-medium text-[#6F6363] mb-3">商品と総数（枚数・グラム数など）を入れると、そのパックの買いラインを計算します。</p>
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
            {Object.entries(GROUPS).filter(([key]) => rows.some((r) => r.s.group === key)).map(([key, g]) => (
              <Link key={key} href={g.path} className="text-xs font-black bg-white px-4 py-2.5 rounded-full text-[#3F5A3A]">{g.hub}</Link>
            ))}
          </div>
        </section>

        <p className="text-[10px] leading-relaxed text-[#6F6363]">
          楽天・Yahoo!の価格は更新時点のものです。Amazonの価格は各商品ページでご確認ください。買いラインは目安で、送料別の出品は送料を含みません。当サイトはアフィリエイトプログラムに参加しています。
        </p>
      </main>
      <SpaBottomNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
    </div>
  );
}
