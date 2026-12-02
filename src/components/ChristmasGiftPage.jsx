import Link from 'next/link';
import SiteHeader from './SiteHeader';
import SpaBottomNav from './SpaBottomNav';
import GiftFilter from './GiftFilter';
import { GIFT_AGES, GIFT_THEMES, GIFT_BUDGETS, giftTheme } from '../lib/giftItems';
import { getAmazonUrl, getYahooSearchUrl } from '../lib/affiliate';
import { getProxiedImage } from '../lib/products';
import { fmtDateJa, MALL_LABEL } from '../lib/staplesFormat';

// クリスマスプレゼント特設ページの本体（/christmas と /christmas/[age] で共用するサーバーコンポーネント）。
// 価格は楽天・Yahoo!の実データ。Amazon は価格を載せず検索リンクだけ（アソシエイト規約 参加要件2(b)）。
export const SITE_URL = 'https://honestbaby-care.com';

const AGE_START = { 0: '0ヶ月', '6m': '6ヶ月', 1: '1', 2: '2', 3: '3', 4: '4', 6: '6' };
const AGE_END = { 0: '6ヶ月', '6m': '1歳', 1: '1歳', 2: '2歳', 3: '3歳', 4: '5歳', 6: '8歳' };
export function ageRangeLabel(keys) {
  const order = GIFT_AGES.map((a) => a.key);
  const ks = [...keys].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const s = AGE_START[ks[0]];
  const e = AGE_END[ks[ks.length - 1]];
  if (ks.length === 1) return GIFT_AGES.find((a) => a.key === ks[0])?.label || '';
  return /歳|ヶ月/.test(s) ? `${s}〜${e}` : `${s}〜${e}`;
}

export function christmasDaysLeft(now = Date.now()) {
  const jst = new Date(now + 9 * 3600000);
  const y = jst.getUTCFullYear();
  const xmas = Date.UTC(y, 11, 25) - 9 * 3600000; // 12/25 0:00 JST
  return Math.ceil((xmas - now) / 86400000);
}

const fmtYen = (v) => `¥${Number(v).toLocaleString()}`;

const TREND = {
  up: { label: 'いつもより高い', cls: 'bg-[#FFF1EE] text-[#A23B2E]' },
  flat: { label: 'いつも通り', cls: 'bg-[#EEF3EC] text-[#2F4A2B]' },
  down: { label: 'いつもより安い', cls: 'bg-[#E8F1F8] text-[#245A86]' },
};

function GiftCard({ x, position, saleOn }) {
  const { g, best, image, trend } = x;
  const themes = g.themes.map(giftTheme).filter(Boolean);
  const q = [g.name, g.brand, ...themes.map((t) => t.label)].join(' ').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const btn = 'min-h-[44px] flex items-center justify-center rounded-xl text-xs font-black text-center px-1';
  return (
    <article
      data-gift-item
      data-q={q}
      data-themes={g.themes.join(' ')}
      data-ages={g.ages.join(' ')}
      data-gender={g.gender}
      data-price={best ? best.price : ''}
      className="bg-white border border-[#F4EFEB] rounded-[1.25rem] p-3.5 space-y-2.5"
    >
      <div className="flex gap-3">
        {image ? (
          <img src={getProxiedImage(image, 'card')} alt={g.name} width={96} height={96} loading="lazy" className="w-24 h-24 rounded-xl object-contain bg-[#F9F6F3] flex-shrink-0" />
        ) : (
          <div className="w-24 h-24 rounded-xl bg-[#F4EFEB] flex-shrink-0" aria-hidden="true" />
        )}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap gap-1">
            <span className="text-[10px] font-black bg-[#EEF3EC] text-[#2F4A2B] px-2 py-0.5 rounded-full">{ageRangeLabel(g.ages)}</span>
            {themes.slice(0, 2).map((t) => (
              <span key={t.key} className="inline-flex items-center gap-1 text-[10px] font-black bg-[#F4EFEB] text-[#5A4C4C] px-2 py-0.5 rounded-full">
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full" style={{ background: t.color }} />{t.label}
              </span>
            ))}
            {g.gender !== 'all' && <span className="text-[10px] font-black bg-[#FBF3E8] text-[#7A5A2E] px-2 py-0.5 rounded-full">{g.gender === 'boy' ? '男の子に人気' : '女の子に人気'}</span>}
          </div>
          <h3 className="text-sm font-black leading-snug text-[#3F3434]">{g.name}</h3>
          <p className="text-[11px] font-bold text-[#6F6363]">{g.brand}</p>
          <p className="text-xs leading-relaxed">{g.why}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#FBF9F7] rounded-xl px-3 py-2">
          <p className="text-[10px] font-black text-[#6F6363]">{saleOn ? 'いまの最安＝Amazonの買いライン' : 'いまの最安'}</p>
          {best ? (
            <>
              <p className="text-lg font-black text-[#3F3434] leading-tight">{fmtYen(best.price)}</p>
              <p className="text-[10px] font-bold text-[#6F6363] truncate">{MALL_LABEL[best.mall]}{best.shipping === 'free' ? '・送料無料' : ''}</p>
              {saleOn && <p className="text-[10px] font-black text-[#8A4B00]">Amazonでこれ以下なら買い</p>}
            </>
          ) : (
            <p className="text-xs font-black text-[#6F6363] mt-1">価格を集計中</p>
          )}
        </div>
        <div className={`rounded-xl px-3 py-2 ${trend ? TREND[trend.key].cls : 'bg-[#FBF9F7] text-[#6F6363]'}`}>
          <p className="text-[10px] font-black text-[#6F6363]">12月の価格</p>
          {trend ? (
            <>
              <p className="text-sm font-black leading-tight mt-0.5">{TREND[trend.key].label}</p>
              <p className="text-[10px] font-bold text-[#6F6363]">記録{trend.days}日の中央値{trend.pct >= 0 ? '+' : ''}{trend.pct}%</p>
            </>
          ) : (
            <p className="text-[11px] font-bold leading-snug mt-0.5">記録をとりはじめたところ。数日で表示します</p>
          )}
        </div>
      </div>
      <p className="text-[11px] font-bold leading-relaxed bg-[#FFF6E8] rounded-lg px-2.5 py-1.5">安全メモ：{g.safety}</p>
      <div className="grid grid-cols-3 gap-1.5">
        {x.rakuten ? (
          <a href={x.rakuten.href} target="_blank" rel="noopener noreferrer sponsored" data-cta-position={`${position}-rakuten`} className={`${btn} bg-[#BF0000] text-white`}>楽天で見る</a>
        ) : <span className={`${btn} bg-[#F4EFEB] text-[#8A7F7F]`}>楽天は取得中</span>}
        <a href={x.yahoo ? x.yahoo.href : getYahooSearchUrl(g.kw)} target="_blank" rel="noopener noreferrer sponsored" data-cta-position={`${position}-yahoo`} className={`${btn} bg-[#D6002F] text-white`}>{x.yahoo ? 'Yahoo!で見る' : 'Yahoo!で探す'}</a>
        <a href={getAmazonUrl(g.kw)} target="_blank" rel="noopener noreferrer sponsored" data-cta-position={`${position}-amazon`} className={`${btn} bg-[#FF9F43] text-[#232F3E]`}>Amazonで探す</a>
      </div>
    </article>
  );
}

export default function ChristmasGiftPage({ age, data, pageUrl, sale = null }) {
  // Amazon のセール（ブラックフライデー等）中は、各商品の最安を「Amazonの買いライン」として見せる
  const saleOn = sale?.shop === 'amazon';
  const saleDays = saleOn ? Math.max(0, Math.ceil((Date.parse(sale.end) - Date.now()) / 86400000)) : null;
  const list = age ? data.items.filter((x) => x.g.ages.includes(age.key)) : data.items;
  const daysLeft = christmasDaysLeft();
  const themes = GIFT_THEMES.map((t) => ({ ...t, count: list.filter((x) => x.g.themes.includes(t.key)).length })).filter((t) => t.count > 0);
  // 「まずはこの3つ」：その年齢のはじめの3品（辞書の並び＝年齢の定番順）で価格が取れているもの
  // 入口ページは 1歳・3歳・6〜8歳 から1品ずつ
  const picks = age
    ? list.filter((x) => x.best).slice(0, 3)
    : ['1', '3', '6'].reduce((acc, k) => {
      const hit = data.items.find((x) => x.best && x.g.ages[0] === k && !acc.includes(x));
      return hit ? [...acc, hit] : acc;
    }, []);
  const title = age ? `${age.title}のクリスマスプレゼント` : '年齢で選ぶクリスマスプレゼント';

  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'クリスマスプレゼント', item: `${SITE_URL}/christmas` },
        ...(age ? [{ '@type': 'ListItem', position: 3, name: age.title, item: pageUrl }] : []),
      ],
    },
    {
      '@context': 'https://schema.org', '@type': 'ItemList', name: title,
      itemListElement: list.filter((x) => x.best).map((x, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: {
          '@type': 'Product', name: x.g.name, brand: { '@type': 'Brand', name: x.g.brand },
          ...(x.image ? { image: x.image } : {}),
          offers: { '@type': 'Offer', price: x.best.price, priceCurrency: 'JPY', availability: 'https://schema.org/InStock', url: pageUrl },
        },
      })),
    },
  ];

  const faq = [
    { q: '「いまの最安」はどこの価格？', a: '楽天市場とYahoo!ショッピングで、同じ商品（セット品・中古・付属品・並行輸入品を除く）の今日の最安値です。送料無料の出品があればその中の最安を出しています。毎日更新します。' },
    { q: '「12月の価格」はどう判定している？', a: 'HonestBabyが記録している毎日の最安値（3日より前〜60日前）の中央値と比べています。5%以上高ければ「いつもより高い」、5%以上安ければ「いつもより安い」です。記録が5日分たまるまでは表示しません。' },
    { q: 'Amazonの価格は？', a: 'Amazonの価格は規約上この方法では掲載できないため、Amazonは検索リンクだけを置いています。Amazonで見た価格を「いまの最安」と見比べてください。' },
    { q: '「男の子に人気」「女の子に人気」とは？', a: '販売の傾向です。どちらにも人気の商品は両方に出ます。好きなものは子どもによって違うので、参考程度にしてください。' },
  ];

  return (
    <div className="min-h-screen bg-[#FBF9F7] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-4 pb-32">
        <nav aria-label="パンくず" className="text-[11px] text-[#6F6363] font-bold mb-3">
          <Link href="/" className="hover:text-[#5E7259]">ホーム</Link>
          <span className="mx-1.5">›</span>
          {age ? (
            <>
              <Link href="/christmas" className="hover:text-[#5E7259]">クリスマスプレゼント</Link>
              <span className="mx-1.5">›</span>
              <span>{age.title}</span>
            </>
          ) : <span>クリスマスプレゼント</span>}
        </nav>

        {saleOn && (
          <a href="/sale/amazon#xmas" data-cta-position="xmas-sale-band" className="block bg-[#232F3E] text-white rounded-2xl px-4 py-3 mb-3">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black bg-[#FF9F43] text-[#232F3E] px-2 py-0.5 rounded-full">{sale.shortName || sale.name} 開催中</span>
              {saleDays != null && <span className="text-[11px] font-black text-[#FFD7A8]">{saleDays <= 1 ? 'まもなく終了' : `あと${saleDays}日`}</span>}
            </span>
            <span className="block mt-1 text-[13px] font-black leading-snug">プレゼントもセールで。下の「いまの最安」より安ければ、Amazonで買い時です</span>
            <span className="block mt-1 text-[11px] font-bold text-[#FFD7A8]">おむつ・ミルクの買いライン早見表も見る →</span>
          </a>
        )}

        <section className="bg-[#2F4A2B] text-white rounded-3xl px-5 py-5 mb-4">
          <div className="flex flex-wrap gap-2 mb-2">
            {daysLeft > 0 && <span className="text-[11px] font-black bg-white text-[#2F4A2B] px-2.5 py-1 rounded-full">クリスマスまで あと{daysLeft}日</span>}
            <span className="text-[11px] font-bold bg-white/15 px-2.5 py-1 rounded-full">注文前に各ショップのお届け予定日を確認</span>
          </div>
          <h1 className="text-[22px] font-black leading-snug">{title}</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#EAF0E8]">
            対象年齢・安全・<b className="text-white">12月の値上がり</b>まで、楽天・Yahoo!の実データで確かめた定番・人気のおもちゃだけを集めました。
          </p>
          {data.updated && <p className="mt-2 text-[10px] font-bold text-[#C9D6C6]">価格の更新：{fmtDateJa(data.updated)}</p>}
        </section>

        <section className="mb-4" aria-labelledby="age-pick">
          <h2 id="age-pick" className="text-base font-black text-[#3F3434] mb-2">何歳の子に贈りますか？</h2>
          <div className="grid grid-cols-4 gap-1.5">
            {GIFT_AGES.map((a) => {
              const on = age?.key === a.key;
              return (
                <Link
                  key={a.key}
                  href={`/christmas/${a.slug}`}
                  aria-current={on ? 'page' : undefined}
                  data-cta-position="xmas-age"
                  className={`min-h-[56px] rounded-2xl flex flex-col items-center justify-center gap-0.5 border ${on ? 'bg-[#2F4A2B] text-white border-[#2F4A2B]' : 'bg-white text-[#3F3434] border-[#E8E1DC]'}`}
                >
                  <span className="text-[13px] font-black">{a.short}</span>
                  <span className={`text-[9px] font-bold ${on ? 'text-[#D9E4D5]' : 'text-[#6F6363]'}`}>{a.hint}</span>
                </Link>
              );
            })}
            <Link
              href="/christmas"
              aria-current={!age ? 'page' : undefined}
              className={`min-h-[56px] rounded-2xl flex flex-col items-center justify-center gap-0.5 border ${!age ? 'bg-[#2F4A2B] text-white border-[#2F4A2B]' : 'bg-white text-[#3F3434] border-[#E8E1DC]'}`}
            >
              <span className="text-[13px] font-black">すべて</span>
              <span className={`text-[9px] font-bold ${!age ? 'text-[#D9E4D5]' : 'text-[#6F6363]'}`}>年齢を問わず</span>
            </Link>
          </div>
        </section>

        {picks.length > 0 && (
          <section className="mb-4">
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-base font-black text-[#3F3434]">{age ? `${age.label}の定番 まずはこの3つ` : '迷ったらまずはこの3つ'}</h2>
              <span className="text-[11px] font-bold text-[#6F6363]">迷ったらここから</span>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-4 px-4 [scrollbar-width:none]">
              {picks.map((x) => (
                <a
                  key={x.g.id}
                  href={(x.rakuten || x.yahoo || { href: getAmazonUrl(x.g.kw) }).href}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  data-cta-position="xmas-pick"
                  className="flex-shrink-0 w-40 bg-white border border-[#F4EFEB] rounded-2xl p-2.5 space-y-1.5"
                >
                  {x.image ? (
                    <img src={getProxiedImage(x.image, 'card')} alt={x.g.name} width={140} height={110} loading="lazy" className="w-full h-28 rounded-xl object-contain bg-[#F9F6F3]" />
                  ) : <div className="w-full h-28 rounded-xl bg-[#F4EFEB]" aria-hidden="true" />}
                  <span className="block text-[10px] font-black text-[#2F4A2B]">{giftTheme(x.g.themes[0])?.label}</span>
                  <span className="block text-xs font-black leading-snug text-[#3F3434] line-clamp-2">{x.g.name}</span>
                  <span className="block text-[15px] font-black text-[#3F3434]">{fmtYen(x.best.price)}<span className="text-[10px] font-bold text-[#6F6363]"> 最安</span></span>
                </a>
              ))}
            </div>
          </section>
        )}

        <GiftFilter themes={themes} budgets={GIFT_BUDGETS} ages={age ? null : GIFT_AGES} />

        <section id="gift-list" className="mt-3 mb-10" aria-label="プレゼント一覧">
          <h2 className="text-base font-black text-[#3F3434] mb-2">{age ? `${age.label}のプレゼント` : 'すべてのプレゼント'}｜{list.length}件</h2>
          <div className="space-y-3">
            {list.map((x) => <GiftCard key={x.g.id} x={x} position="xmas-row" saleOn={saleOn} />)}
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-base font-black text-[#3F3434] mb-2">失敗しないプレゼント選び 3つのポイント</h2>
          <ul className="space-y-2 text-[13px] leading-relaxed">
            <li className="bg-white border border-[#F4EFEB] rounded-2xl p-3"><b className="text-[#2F4A2B]">対象年齢の「下限」を守る。</b>3歳未満は口に入る小さな部品に注意。STマークも目安になります。</li>
            <li className="bg-white border border-[#F4EFEB] rounded-2xl p-3"><b className="text-[#2F4A2B]">12月は値上がりしやすい。</b>「いつもより高い」の商品は、楽天・Yahoo!・Amazonを見比べてから。</li>
            <li className="bg-white border border-[#F4EFEB] rounded-2xl p-3"><b className="text-[#2F4A2B]">届く日を先に確認。</b>人気の商品は品切れや発送遅れが出やすいので、各ショップのお届け予定日を見て早めに。</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-base font-black text-[#3F3434] mb-2">ほかの年齢も見る</h2>
          <div className="grid grid-cols-2 gap-2">
            {GIFT_AGES.filter((a) => a.key !== age?.key).map((a) => (
              <Link key={a.key} href={`/christmas/${a.slug}`} className="min-h-[48px] flex items-center justify-center rounded-2xl bg-white border border-[#E8E1DC] text-[13px] font-black text-[#3F3434]">
                {a.title}のプレゼント
              </Link>
            ))}
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-base font-black text-[#3F3434] mb-2">よくある質問</h2>
          <div className="space-y-2">
            {faq.map((f) => (
              <details key={f.q} className="bg-white border border-[#F4EFEB] rounded-2xl p-4">
                <summary className="text-[13px] font-black cursor-pointer">{f.q}</summary>
                <p className="mt-2 text-xs leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="text-[10px] leading-relaxed text-[#6F6363]">
          価格は楽天市場・Yahoo!ショッピングの更新時点のもので、変わることがあります。Amazonの価格は掲載していません。対象年齢はメーカー表示を確認してください。当サイトはアフィリエイトプログラムに参加しています。
        </p>
      </main>
      <SpaBottomNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </div>
  );
}
