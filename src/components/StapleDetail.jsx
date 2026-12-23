import { Fragment } from 'react';
import Link from 'next/link';
import { STAPLES, GROUPS, SIZE_ORDER, sizeInfo } from '@/src/lib/staples';
import { fetchOffers, fetchAllOffers, fetchLowestEver, groupByStaple, bestOffer, canSummary } from '@/src/lib/staplesServer';
import { fmtUnit, fmtYen, fmtQty, perLabel, perPhrase, fmtDateJaFull, MALL_LABEL, MALL_SHORT, SHIPPING_LABEL } from '@/src/lib/staplesFormat';
import { stapleContent } from '@/src/lib/stapleContent';
import { toVCUrl } from '@/src/lib/affiliate';
import { getProxiedImage } from '@/src/lib/products';
import { NOINDEX_ROBOTS } from '@/src/lib/seo';
import SiteHeader from '@/src/components/SiteHeader';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import MyStaplePin from '@/src/components/MyStaplePin';
import StoreCompare from '@/src/components/StoreCompare';
import { jsonLdHtml } from '@/src/lib/jsonLd';

// 定番（おむつ・おしりふき・粉ミルク）の個別ページ。3カテゴリで共通。
const SITE_URL = 'https://honestbaby-care.com';

export async function buildStapleMetadata(staple) {
  if (!staple) return { title: 'HonestBaby' };
  const g = GROUPS[staple.group];
  const perA = perPhrase(staple.group);
  const offers = await fetchOffers(staple.id);
  const best = bestOffer(offers);
  const single = best ? canSummary(staple, offers)?.single : null;
  const url = `${SITE_URL}${g.path}/${staple.id}`;
  // 粉ミルクは「800g 最安値」のように1缶の値段で探されるので、1缶の最安をタイトルに出す
  const title = single
    ? `${staple.name}の最安値｜1缶${fmtYen(single.price)}〜・楽天/Yahoo!比較`
    : best
      ? `${staple.name}の最安値 ${perA}${fmtUnit(best.unit_price, staple.group)}〜｜楽天・Yahoo!比較`
      : `${staple.name}の最安値｜楽天・Yahoo!比較`;
  const description = single
    ? `${staple.name}を1缶だけ買うときの最安は${MALL_LABEL[single.mall]}の${single.shop_name}で${fmtYen(single.price)}（${SHIPPING_LABEL[single.shipping]}）。まとめ買いなら${fmtQty(best.qty, staple.group)}${fmtYen(best.price)}で${perA}${fmtUnit(best.unit_price, staple.group)}。楽天とYahoo!の出品を毎日チェックしています。`
    : best
      ? `${staple.name}を${perA}の単価で比較。現在の最安は${MALL_LABEL[best.mall]}の${best.shop_name}で${fmtQty(best.qty, staple.group)}${fmtYen(best.price)}（${perA}${fmtUnit(best.unit_price, staple.group)}）。楽天とYahoo!の出品を毎日チェックしています。`
      : `${staple.name}を${perA}の単価で比較。楽天とYahoo!の出品を毎日チェックしています。`;
  return {
    title,
    description,
    // 出品が足りないページは中身が薄いので検索結果には出さない
    ...(best ? {} : { robots: NOINDEX_ROBOTS }),
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

const offerHref = (o) => (o.mall === 'yahoo' ? toVCUrl(o.url) : o.url);

const SHIP_RANK = { free: 0, cond: 1, paid: 2 };

export default async function StapleDetail({ staple }) {
  const id = staple.id;
  const G = staple.group;
  const g = GROUPS[G];
  const per = perLabel(G);
  const perA = perPhrase(G);
  const isDiaper = G === 'omutsu';

  const [offers, allOffers, lowestEver] = await Promise.all([
    fetchOffers(id),
    fetchAllOffers(),
    fetchLowestEver(id),
  ]);
  const best = bestOffer(offers);
  // 粉ミルクだけ：1缶の最安と缶数ごとの1缶あたり（best が無いページでは出さない）
  const cans = best ? canSummary(staple, offers) : null;
  const single = cans?.single || null;
  const content = stapleContent(id);
  const byStaple = groupByStaple(allOffers);
  const bestOf = (sid) => bestOffer(byStaple[sid]);

  const mallBest = ['rakuten', 'yahoo'].map((mall) => ({
    mall,
    offer: bestOffer(offers.filter((o) => o.mall === mall)),
  }));

  // 同じ銘柄のサイズ違い（おむつのみ）
  const siblings = !isDiaper ? [] : STAPLES
    .filter((s) => s.lineKey === staple.lineKey && (s.id === staple.id || bestOf(s.id)))
    .sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size));
  // 同じタイプ・同じサイズの他銘柄（単価の安い順）
  const rivals = STAPLES
    .filter((s) => s.group === G && s.type === staple.type && s.size === staple.size)
    .map((s) => ({ staple: s, offer: bestOf(s.id) }))
    .filter((r) => r.offer)
    .sort((a, b) => a.offer.unit_price - b.offer.unit_price);

  const latest = offers.reduce((m, o) => (o.fetched_at > m ? o.fetched_at : m), '');
  const url = `${SITE_URL}${g.path}/${staple.id}`;
  const image = offers.find((o) => o.image_url)?.image_url || null;

  // よくある質問：データから言えることと、銘柄ごとに確かめた説明
  const faq = [
    ...(single ? [{
      q: `表示の値段に送料は入っていますか？`,
      a: `送料は値段に足していません。代わりに、各出品に「送料無料」「条件付き送料無料」「送料別」の印を付けています。いまの1缶の最安（${fmtYen(single.price)}）は${SHIPPING_LABEL[single.shipping]}${single.shipping === 'paid' ? 'なので、送料を足すと複数缶のセットのほうが安くなることがあります' : 'です'}。`,
    }] : []),
    ...(content?.faq || []),
    ...(cans ? [{
      q: 'ポイント還元は計算に入っていますか？',
      a: '入っていません。税込の販売価格だけで比べています。楽天・Yahoo!のポイント倍率によっては、実際の負担額の順位が入れ替わることがあります。',
    }] : []),
  ];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: g.hub, item: `${SITE_URL}${g.path}` },
        { '@type': 'ListItem', position: 3, name: staple.name, item: url },
      ],
    },
    ...(best
      ? [{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: staple.name,
          brand: { '@type': 'Brand', name: staple.brand },
          url,
          ...(image ? { image } : {}),
          description: `${staple.name}の楽天市場・Yahoo!ショッピングでの販売価格と${perA}の単価。`,
          offers: {
            '@type': 'AggregateOffer',
            priceCurrency: 'JPY',
            lowPrice: Math.min(...offers.map((o) => o.price)),
            highPrice: Math.max(...offers.map((o) => o.price)),
            offerCount: offers.length,
            availability: 'https://schema.org/InStock',
          },
        }]
      : []),
    ...(faq.length
      ? [{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faq.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#FFFDFB] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-6 pb-32">
        <nav className="text-[11px] text-[#A5A19E] font-bold mb-4">
          <Link href="/" className="hover:text-[#7B8E76]">ホーム</Link>
          <span className="mx-1.5">›</span>
          <Link href={g.path} className="hover:text-[#7B8E76]">{g.hub}</Link>
          <span className="mx-1.5">›</span>
          <span className="text-[#5A4C4C]">{staple.name}</span>
        </nav>

        <h1 className="text-xl font-black leading-snug mb-1">{staple.name}の最安値</h1>
        <p className="text-[11px] text-[#8E8282] font-bold mb-5">
          {staple.maker}{isDiaper && <>　／　{staple.typeLabel}タイプ　／　体重のめやす {staple.weight}</>}
          {latest && <>　／　更新 {fmtDateJaFull(latest)}</>}
        </p>

        {!best && (
          <p className="text-xs text-[#A5A19E] font-bold bg-white rounded-2xl border border-[#F4EFEB] p-6 mb-8 text-center">
            いま条件に合う出品が十分に見つかっていません。内容量が商品名から確認できた出品だけを載せています。
          </p>
        )}

        {single && (
          <section className="bg-gradient-to-br from-[#F3F7F1] to-[#EAF1E8] border border-[#7B8E76] rounded-[2rem] p-5 mb-4">
            <p className="text-[11px] font-black text-[#5F7359] mb-1">{cans.canQty}g缶 1缶の最安（{SHIPPING_LABEL[single.shipping]}）</p>
            <p className="leading-none mb-2">
              <span className="text-4xl font-black text-[#5F7359]">{fmtYen(single.price)}</span>
            </p>
            <p className="text-xs font-bold text-[#5A4C4C] mb-4">
              {MALL_LABEL[single.mall]}・{single.shop_name}
            </p>
            <a
              href={offerHref(single)}
              target="_blank"
              rel="noopener noreferrer sponsored"
              data-cta-position="staple-single"
              className="block text-center text-sm font-black text-white bg-[#7B8E76] px-6 py-3.5 rounded-full active:scale-95 transition-transform"
            >
              {MALL_SHORT[single.mall]}でこの価格を見る ↗
            </a>
          </section>
        )}

        {best && single && (
          <section className="bg-white border border-[#F4EFEB] rounded-[2rem] p-5 mb-6">
            <p className="text-[11px] font-black text-[#5F7359] mb-1">まとめ買いの最安（{SHIPPING_LABEL[best.shipping]}）</p>
            <p className="leading-none mb-2">
              <span className="text-2xl font-black text-[#5F7359]">{fmtUnit(best.unit_price, G)}</span>
              <span className="text-sm font-black text-[#5F7359] ml-1">/ {per}</span>
            </p>
            <p className="text-xs font-bold text-[#5A4C4C] mb-3">
              {fmtQty(best.qty, G)}（{best.qty / cans.canQty}缶）で{fmtYen(best.price)}、1缶あたり{fmtYen(Math.round(best.price / (best.qty / cans.canQty)))}　{MALL_LABEL[best.mall]}・{best.shop_name}
            </p>
            <a
              href={offerHref(best)}
              target="_blank"
              rel="noopener noreferrer sponsored"
              data-cta-position="staple-best"
              className="inline-block text-xs font-black text-[#5F7359] underline"
            >
              {MALL_SHORT[best.mall]}でまとめ買いの価格を見る ↗
            </a>
            {lowestEver && lowestEver.records >= 14 && (
              <p className="text-[10px] font-bold text-[#8E8282] mt-3">
                記録上の最安は {fmtUnit(lowestEver.unitPrice, G)}/{per}（{fmtDateJaFull(lowestEver.date)}・{MALL_SHORT[lowestEver.mall]}）
                {best.unit_price <= lowestEver.unitPrice * 1.02 && '　いまは底値圏です'}
              </p>
            )}
          </section>
        )}

        {best && !single && (
          <section className="bg-gradient-to-br from-[#F3F7F1] to-[#EAF1E8] border border-[#7B8E76] rounded-[2rem] p-5 mb-6">
            <p className="text-[11px] font-black text-[#5F7359] mb-1">いまの最安（{SHIPPING_LABEL[best.shipping]}）</p>
            <p className="leading-none mb-2">
              <span className="text-4xl font-black text-[#5F7359]">{fmtUnit(best.unit_price, G)}</span>
              <span className="text-sm font-black text-[#5F7359] ml-1">/ {per}</span>
            </p>
            <p className="text-xs font-bold text-[#5A4C4C] mb-4">
              {fmtQty(best.qty, G)}で{fmtYen(best.price)}　{MALL_LABEL[best.mall]}・{best.shop_name}
            </p>
            <a
              href={offerHref(best)}
              target="_blank"
              rel="noopener noreferrer sponsored"
              data-cta-position="staple-best"
              className="block text-center text-sm font-black text-white bg-[#7B8E76] px-6 py-3.5 rounded-full active:scale-95 transition-transform"
            >
              {MALL_SHORT[best.mall]}でこの価格を見る ↗
            </a>
            {lowestEver && lowestEver.records >= 14 && (
              <p className="text-[10px] font-bold text-[#8E8282] mt-3">
                記録上の最安は {fmtUnit(lowestEver.unitPrice, G)}/{per}（{fmtDateJaFull(lowestEver.date)}・{MALL_SHORT[lowestEver.mall]}）
                {best.unit_price <= lowestEver.unitPrice * 1.02 && '　いまは底値圏です'}
              </p>
            )}
          </section>
        )}

        <MyStaplePin id={staple.id} />
        {best && (
          <StoreCompare unit={best.unit_price} scale={g.scale} decimals={g.decimals} per={per} qtyUnit={g.qtyUnit} />
        )}

        {best && (
          <section className="grid grid-cols-2 gap-2 mb-8">
            {mallBest.map(({ mall, offer }) => (
              <div key={mall} className="bg-white rounded-2xl border border-[#F4EFEB] p-4">
                <p className="text-[10px] font-black text-[#A5A19E] mb-1">{MALL_LABEL[mall]}の最安</p>
                {offer ? (
                  <>
                    <p className="text-lg font-black text-[#5A4C4C]">{fmtUnit(offer.unit_price, G)}<span className="text-[10px] font-bold">/{per}</span></p>
                    <p className="text-[10px] font-bold text-[#8E8282]">{fmtQty(offer.qty, G)} {fmtYen(offer.price)}</p>
                  </>
                ) : (
                  <p className="text-[11px] font-bold text-[#A5A19E]">該当する出品なし</p>
                )}
              </div>
            ))}
          </section>
        )}

        {single && (
          <section className="mb-10">
            <h2 className="text-base font-black mb-1">{cans.canQty}g缶 1缶で買うならどこが安い？</h2>
            <p className="text-[11px] text-[#8E8282] font-bold mb-3">1缶だけの出品を、税込価格の安い順に並べています。</p>
            <ul className="bg-white rounded-2xl border border-[#F4EFEB] divide-y divide-[#F4EFEB] mb-3">
              {cans.singles.slice(0, 5).map((o, i) => (
                <li key={`${o.mall}-${o.shop_name}-${i}`}>
                  <a
                    href={offerHref(o)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    data-cta-position="staple-single-list"
                    className="flex items-center justify-between px-4 py-3 text-xs hover:bg-[#FBF9F7]"
                  >
                    <span className="font-bold">
                      <span className="text-[#A5A19E] font-black mr-2">{i + 1}</span>
                      {MALL_SHORT[o.mall]}・{o.shop_name}
                      <span className="ml-2 text-[9.5px] font-black text-[#8E8282]">{SHIPPING_LABEL[o.shipping]}</span>
                    </span>
                    <span className="font-black text-[#5F7359] whitespace-nowrap">{fmtYen(o.price)} ↗</span>
                  </a>
                </li>
              ))}
            </ul>
            {(() => {
              const { freeSet } = cans;
              return freeSet && single.shipping !== 'free' && freeSet.perCan <= single.price ? (
                <p className="text-[11px] text-[#5A4C4C] font-bold leading-relaxed">
                  {freeSet.cans}缶セットなら送料無料で1缶あたり{fmtYen(freeSet.perCan)}（{MALL_SHORT[freeSet.mall]}・{freeSet.shop_name}、{fmtYen(freeSet.price)}）。
                  1缶だけの最安より1缶あたりが安く、送料もかかりません。
                </p>
              ) : null;
            })()}
          </section>
        )}

        {cans && cans.byCans.length > 1 && (
          <section className="mb-10">
            <h2 className="text-base font-black mb-1">まとめ買いのほうが得になる量</h2>
            <p className="text-[11px] text-[#8E8282] font-bold mb-3">缶数ごとに、1缶あたりがいちばん安い出品です。</p>
            <div className="bg-white rounded-2xl border border-[#F4EFEB] overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[#FBF9F7] text-[10px] text-[#8E8282]">
                  <tr>
                    <th scope="col" className="text-left font-black px-3 py-2">缶数</th>
                    <th scope="col" className="text-right font-black px-3 py-2">1缶あたり</th>
                    <th scope="col" className="text-right font-black px-3 py-2">合計</th>
                    <th scope="col" className="text-right font-black px-3 py-2">送料</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EFEB]">
                  {cans.byCans.map((r) => (
                    <tr key={r.cans}>
                      <td className="px-3 py-2.5 font-black">{r.cans}缶<span className="text-[10px] font-bold text-[#A5A19E] ml-1">{fmtQty(r.qty, G)}</span></td>
                      <td className="px-3 py-2.5 text-right font-black text-[#5F7359]">{fmtYen(r.perCan)}</td>
                      <td className="px-3 py-2.5 text-right font-bold">{fmtYen(r.price)}</td>
                      <td className="px-3 py-2.5 text-right text-[10px] font-bold text-[#8E8282]">{SHIPPING_LABEL[r.shipping]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {best && (
          <section className="mb-10">
            <h2 className="text-base font-black mb-1">ショップ別・{perA}の安い順</h2>
            <p className="text-[11px] text-[#8E8282] font-bold mb-3">入数が違っても比べられるよう、{perA}の単価で並べています。上の「いまの最安」と同じく送料無料の出品を先に、送料別・条件付きの出品はその後にまとめています（送料を足すと単価が上がります）。</p>
            <ul className="space-y-2">
              {[...offers].sort((a, b) => (SHIP_RANK[a.shipping] ?? 2) - (SHIP_RANK[b.shipping] ?? 2) || a.unit_price - b.unit_price).map((o, i, arr) => (
                <Fragment key={`${o.mall}-${i}`}>
                {i > 0 && o.shipping !== 'free' && arr[i - 1].shipping === 'free' && (
                  <li className="pt-2 text-[11px] font-black text-[#8E8282]">送料別・条件付き送料無料の出品</li>
                )}
                <li>
                  <a
                    href={offerHref(o)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    data-cta-position="staple-list"
                    className="flex items-center gap-3 bg-white rounded-2xl border border-[#F4EFEB] px-3 py-3 active:bg-[#FBF9F7]"
                  >
                    {o.image_url && (
                      <img
                        src={getProxiedImage(o.image_url, 'card')}
                        alt={`${staple.name} ${fmtQty(o.qty, G)}（${o.shop_name}）`}
                        width={56}
                        height={56}
                        loading="lazy"
                        className="w-14 h-14 rounded-xl object-cover bg-[#F9F6F3] flex-shrink-0"
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-black text-[#A5A19E]">{MALL_SHORT[o.mall]}・{o.shop_name}</span>
                      <span className="block text-xs font-bold text-[#5A4C4C]">{fmtQty(o.qty, G)}　{fmtYen(o.price)}</span>
                      <span className={`inline-block mt-0.5 text-[9.5px] font-black px-1.5 py-0.5 rounded-full ${o.shipping === 'free' ? 'bg-[#EFF4EE] text-[#5F7359]' : 'bg-[#F4EFEB] text-[#8E8282]'}`}>
                        {SHIPPING_LABEL[o.shipping]}
                      </span>
                    </span>
                    <span className="text-right flex-shrink-0">
                      <span className="block text-base font-black text-[#5F7359]">{fmtUnit(o.unit_price, G)}</span>
                      <span className="block text-[9px] font-bold text-[#A5A19E]">/ {per} ↗</span>
                    </span>
                  </a>
                </li>
                </Fragment>
              ))}
            </ul>
          </section>
        )}

        {siblings.length > 1 && (
        <section className="mb-10">
          <h2 className="text-base font-black mb-3">サイズ違いの最安</h2>
          <div className="flex flex-wrap gap-2">
            {siblings.map((s) => {
              const o = bestOf(s.id);
              const current = s.id === staple.id;
              return (
                <Link
                  key={s.id}
                  href={`${g.path}/${s.id}`}
                  aria-current={current ? 'page' : undefined}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-black border ${current ? 'bg-[#7B8E76] text-white border-[#7B8E76]' : 'bg-white text-[#5A4C4C] border-[#F4EFEB] hover:bg-[#FBF9F7]'}`}
                >
                  {sizeInfo(s.size).label}
                  <span className={`block text-[10px] font-bold ${current ? 'text-white/80' : 'text-[#A5A19E]'}`}>{o ? `${fmtUnit(o.unit_price, G)}/${per}` : '—'}</span>
                </Link>
              );
            })}
          </div>
        </section>
        )}

        {rivals.length > 1 && (
          <section className="mb-10">
            <h2 className="text-base font-black mb-3">{isDiaper ? `${staple.typeLabel}・${staple.sizeLabel}サイズを銘柄で比べる` : '他の銘柄と比べる'}</h2>
            <ul className="bg-white rounded-2xl border border-[#F4EFEB] divide-y divide-[#F4EFEB]">
              {rivals.map((r, i) => (
                <li key={r.staple.id}>
                  <Link href={`${g.path}/${r.staple.id}`} className={`flex items-center justify-between px-4 py-3 text-xs ${r.staple.id === staple.id ? 'bg-[#F3F7F1]' : 'hover:bg-[#FBF9F7]'}`}>
                    <span className="font-bold">
                      <span className="text-[#A5A19E] font-black mr-2">{i + 1}</span>
                      {!isDiaper ? r.staple.name : r.staple.line === r.staple.brand ? r.staple.brand : `${r.staple.brand} ${r.staple.line}`}
                    </span>
                    <span className="font-black text-[#5F7359] whitespace-nowrap">{fmtUnit(r.offer.unit_price, G)}<span className="text-[10px] font-bold text-[#A5A19E]"> /{per}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {content?.about && (
          <section className="mb-10">
            <h2 className="text-base font-black mb-3">{staple.brand}の特徴</h2>
            <div className="space-y-3">
              {content.about.map((p, i) => (
                <p key={i} className="text-xs text-[#5A4C4C] leading-relaxed">{p}</p>
              ))}
            </div>
          </section>
        )}

        {faq.length > 0 && (
          <section className="mb-10">
            <h2 className="text-base font-black mb-3">よくある質問</h2>
            <div className="space-y-3">
              {faq.map((f) => (
                <div key={f.q} className="bg-white rounded-2xl border border-[#F4EFEB] p-4">
                  <h3 className="text-xs font-black mb-1.5">Q. {f.q}</h3>
                  <p className="text-xs text-[#5A4C4C] leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="bg-white rounded-[2rem] border border-[#F4EFEB] p-6 mb-8">
          <h2 className="text-base font-black mb-2">単価の出し方</h2>
          <p className="text-xs text-[#8E8282] leading-relaxed">
            税込の販売価格を、商品名に書かれた合計の内容量で割っています。ポイント還元は含めていません。
            内容量が商品名からはっきり読み取れない出品、複数の種類から選ぶ形式の出品は、誤った単価を避けるため載せていません。
            そのため、ここに無いショップがさらに安い場合があります。価格と在庫は変動するので、購入前に各ショップのページでご確認ください。
          </p>
          <Link href={g.path} className="inline-block mt-4 px-4 py-2 rounded-full text-xs font-bold bg-[#F4EFEB] text-[#5A4C4C] hover:bg-[#E8E1DC]">
            ← 全銘柄の単価一覧に戻る
          </Link>
        </section>

        <p className="text-[10px] text-[#A5A19E] leading-relaxed">
          ※ 本ページのリンクにはアフィリエイトリンクが含まれます。
        </p>
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <SpaBottomNav />
    </div>
  );
}
