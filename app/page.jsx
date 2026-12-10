import Link from 'next/link';
import {
  Baby, Hand, Milk, CupSoda, Heart, Trash2, ShieldCheck, LayoutGrid, TrendingDown, ChevronRight, Gift, Flame, BadgeCheck,
} from 'lucide-react';
import HomeClient from './HomeClient';
import SiteHeader from '@/src/components/SiteHeader';
import { dedupeSameModel } from '@/src/lib/bigItems';
import SiteSearchBar from '@/src/components/SiteSearchBar';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import MyStaples from '@/src/components/MyStaples';
import StoreScan from '@/src/components/StoreScan';
import { groupColor } from '@/src/lib/palette';
import { supabaseServer } from '@/src/lib/supabaseServer';
import {
  CATEGORY_TREE,
  formatDbProduct,
  getLowestPrice,
  getProxiedImage,
  cleanProductName,
  isListNoise,
} from '@/src/lib/products';
import { fetchBrandCounts } from '@/src/lib/brands';
import { AGE_GUIDES } from '@/src/lib/ageGuides';
import { fetchActiveSale } from '@/src/lib/salesServer';
import { isChristmasSeason } from '@/src/components/ChristmasBanner';
import { STAPLES, GROUPS } from '@/src/lib/staples';
import { bestOffer } from '@/src/lib/staplesServer';
import { fmtUnit, perLabel, fmtDateJa } from '@/src/lib/staplesFormat';

// ホーム（底値チェッカー）。アプリは起動せず、このSSRページをそのまま表示する（app/HomeClient.jsx、docs/site-quality.md）。
// 一番上に「今日の底値」（楽天・Yahoo!の実データ）を出し、HonestBaby が何をしてくれるサイトかを一目で伝える。
export const revalidate = 3600;

export const metadata = {
  alternates: { canonical: '/' },
};

const CATEGORY_NAMES = CATEGORY_TREE.map((c) => c.name).filter((n) => n !== 'すべて');

// 「今日の底値」に出す定番。先頭から順に、価格が取れているものを使う（規格変更や品切れで欠けたときの代わりを並べる）
const TODAY_PICKS = [
  { label: 'おむつ', ids: ['pampers-sarasara-pants-l', 'merries-airthrough-pants-l', 'moony-moonyman-pants-l'] },
  { label: '粉ミルク', ids: ['milk-hohoemi', 'milk-hagukumi', 'milk-icreo'] },
  { label: 'おしりふき', ids: ['wipes-moony-soft', 'wipes-pigeon-thick', 'wipes-goon'] },
  { label: '液体ミルク', ids: ['ekitai-hohoemi', 'ekitai-icreo', 'ekitai-sukoyaka'] },
];

// 単価で比べられるもの（定番のグループ）とアイコン
const UNIT_LINKS = [
  { group: 'omutsu', label: 'おむつ', Icon: Baby },
  { group: 'oshirifuki', label: 'おしりふき', Icon: Hand },
  { group: 'milk', label: '粉ミルク', Icon: Milk },
  { group: 'ekitai', label: '液体ミルク', Icon: CupSoda },
  { group: 'bonyupad', label: '母乳パッド', Icon: Heart },
  { group: 'boshu', label: '防臭袋', Icon: Trash2 },
  { group: 'shodoku', label: 'ミルトン', Icon: ShieldCheck },
];

async function fetchTodayPicks() {
  try {
    const ids = TODAY_PICKS.flatMap((p) => p.ids);
    const { data } = await supabaseServer
      .from('staple_offers')
      .select('staple_id, mall, unit_price, price, qty, shipping, fetched_at')
      .in('staple_id', ids)
      .limit(1000);
    const by = {};
    for (const o of data || []) (by[o.staple_id] ||= []).push(o);
    let updated = null;
    const picks = TODAY_PICKS.map((p) => {
      for (const id of p.ids) {
        const best = bestOffer(by[id] || []);
        const s = STAPLES.find((x) => x.id === id);
        if (best && s) {
          if (!updated || best.fetched_at > updated) updated = best.fetched_at;
          return { label: p.label, s, best };
        }
      }
      return null;
    }).filter(Boolean);
    return { picks, updated };
  } catch {
    return { picks: [], updated: null };
  }
}

async function fetchLatestArticles() {
  try {
    const { data } = await supabaseServer
      .from('articles')
      .select('slug, title, meta_description')
      .eq('published', true)
      .order('created_at', { ascending: false })
      .limit(4);
    return data || [];
  } catch {
    return [];
  }
}

async function fetchTopProducts() {
  try {
    const { data } = await supabaseServer
      .from('products')
      .select('*, shops:shops_prices(*)')
      .or('is_blocked.is.null,is_blocked.eq.false')
      // 重複商品（非代表）は 301 で代表ページへ飛ぶため、内部リンクには出さない
      .is('canonical_id', null)
      .not('category', 'in', '("ギフトセット","レンタル")')
      // home_rank は /api/cron/rebuild-home-score が日次で更新する需要スコア順
      .order('home_rank', { ascending: true, nullsFirst: false })
      .order('popularity_rank', { ascending: true })
      .limit(36);
    return dedupeSameModel((data || []).filter((p) => !isListNoise(p, p.category))).slice(0, 12).map(formatDbProduct);
  } catch {
    return [];
  }
}

const SectionTitle = ({ children, href, more = 'すべて見る' }) => (
  <div className="flex items-end justify-between mb-3">
    <h2 className="text-[19px] font-black tracking-tight text-[#2F3A2D]">{children}</h2>
    {href && (
      <Link href={href} className="text-[11px] font-black text-[#5E7259] flex items-center gap-0.5">
        {more}<ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
      </Link>
    )}
  </div>
);

const chip = 'inline-flex items-center px-3.5 py-2 rounded-full text-xs font-bold bg-white border border-[#EFE8E2] text-[#5A4C4C] hover:border-[#7B8E76] whitespace-nowrap';

// 2段の横スクロールのチップ。前半・後半をそれぞれ1段の flex にして、語の長さに関係なく同じ間隔で詰める
const ChipRows = ({ items }) => {
  const half = Math.ceil(items.length / 2);
  const rows = [items.slice(0, half), items.slice(half)];
  return (
    <div className="overflow-x-auto -mx-4 px-4 pb-1 [scrollbar-width:none]">
      <div className="flex flex-col gap-1.5 w-max">
        {rows.map((row, i) => (
          <ul key={i} className="flex gap-1.5">
            {row.map((it) => <li key={it.key}><Link href={it.href} className={chip}>{it.label}</Link></li>)}
          </ul>
        ))}
      </div>
    </div>
  );
};

export default async function Page() {
  const [today, products, articles, brands, activeSale] = await Promise.all([
    fetchTodayPicks(),
    fetchTopProducts(),
    fetchLatestArticles(),
    fetchBrandCounts(),
    fetchActiveSale(),
  ]);
  const topBrands = brands.slice(0, 12);
  const amazonSale = activeSale?.shop === 'amazon' ? activeSale : null;
  const saleDays = activeSale ? Math.max(0, Math.ceil((Date.parse(activeSale.end) - Date.now()) / 86400000)) : null;
  const xmas = isChristmasSeason();

  return (
    <HomeClient>
      <div className="min-h-screen bg-[#FBF9F7] text-[#5A4C4C]">
        <SiteHeader home />
        <main className="max-w-3xl mx-auto pb-32">

          {/* ヒーロー：何のサイトかを一文で。検索窓をすぐ下に */}
          <section className="px-4 pt-5 pb-5 bg-[linear-gradient(160deg,#FCEFE9_0%,#F3F1E6_45%,#EAF1EA_75%,#FBF9F7_100%)]">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#3F5A3A] bg-white/80 border border-[#DCE6D8] px-2.5 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E58E90]" aria-hidden="true" />
              毎日更新・楽天とYahoo!の実データ
            </p>
            <h1 className="mt-3 text-[26px] leading-[1.3] font-black tracking-tight text-[#2F3A2D]">
              おむつもミルクも、<br /><span className="text-[#4F6A4A] bg-[linear-gradient(transparent_62%,#F9D9CC_62%)] px-0.5">底値</span>がひと目でわかる。
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed font-medium text-[#6F6363]">
              ベビー用品の最安値を、1枚・100gあたりの単価で毎日比較。「今が買い時か」もデータで確かめられます。
            </p>
            <div className="mt-4">
              <SiteSearchBar />
            </div>
          </section>

          {/* 店頭で撮って比べる（docs/store-scan.md） */}
          <section className="px-4 -mt-1 mb-5">
            <StoreScan />
          </section>

          {/* うちの定番（端末に保存したピン留め。未登録なら作り方を1行で案内） */}
          <section className="px-4 mt-1 mb-6">
            <MyStaples />
          </section>

          {/* 今日の底値（このサイトの中心） */}
          {today.picks.length > 0 && (
            <section className="px-4 mt-1">
              <div className="flex items-end justify-between mb-3">
                <h2 className="text-[19px] font-black tracking-tight text-[#2F3A2D]">今日の底値</h2>
                {today.updated && <span className="text-[10px] font-bold text-[#8A7F7F]">{fmtDateJa(today.updated)}更新</span>}
              </div>
              <ul className="grid grid-cols-2 gap-2.5">
                {today.picks.map(({ label, s, best }) => (
                  <li key={s.id}>
                    <Link href={`${GROUPS[s.group].path}/${s.id}`} data-cta-position="home-today"
                      className="block h-full bg-white rounded-2xl border border-[#EFE8E2] border-t-[3px] p-3.5 shadow-[0_2px_10px_rgba(90,76,76,0.04)] active:scale-[0.98] transition-transform" style={{ borderTopColor: groupColor(s.group).fg + '55' }}>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: groupColor(s.group).bg, color: groupColor(s.group).fg }}>{label}</span>
                      <p className="mt-2 text-[12px] font-bold leading-snug text-[#3F3434] line-clamp-2 min-h-[2.6em]">{s.name}</p>
                      <p className="mt-1.5 text-[22px] font-black leading-none text-[#2F3A2D]">
                        {fmtUnit(best.unit_price, s.group)}
                        <span className="text-[11px] font-bold text-[#8A7F7F]"> /{perLabel(s.group)}</span>
                      </p>
                      <p className="mt-1.5 text-[10px] font-bold text-[#8A7F7F]">{best.mall === 'yahoo' ? 'Yahoo!' : '楽天'}{best.shipping === 'free' ? '・送料無料' : ''}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 開催中の特集（セール・季節）：小さめのカードを横に並べる */}
          {(activeSale || xmas) && (
            <section className="px-4 mt-6">
              <div className={`grid gap-2.5 ${activeSale && xmas ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {activeSale && (
                  <Link href={amazonSale ? '/sale/amazon' : '/sale'} data-cta-position="home-sale-banner"
                    className="block rounded-2xl bg-[#232F3E] text-white p-3.5 active:scale-[0.98] transition-transform">
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-[#232F3E] bg-[#FF9F43] px-2 py-0.5 rounded-full">
                      <Flame className="w-3 h-3" aria-hidden="true" />{saleDays != null && saleDays <= 1 ? 'まもなく終了' : `あと${saleDays}日`}
                    </span>
                    <p className="mt-2 text-[13px] font-black leading-snug">{activeSale.shortName || activeSale.name}</p>
                    <p className="mt-1 text-[11px] font-bold text-[#C9D0D8] leading-snug">{amazonSale ? 'いくら以下なら買い？早見表' : 'セールの狙い目'}</p>
                  </Link>
                )}
                {xmas && (
                  <Link href="/christmas" data-cta-position="home-xmas-banner"
                    className="block rounded-2xl bg-[#2F4A2B] text-white p-3.5 active:scale-[0.98] transition-transform">
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-[#2F4A2B] bg-white px-2 py-0.5 rounded-full">
                      <Gift className="w-3 h-3" aria-hidden="true" />クリスマス
                    </span>
                    <p className="mt-2 text-[13px] font-black leading-snug">年齢で選ぶプレゼント</p>
                    <p className="mt-1 text-[11px] font-bold text-[#C9D6C6] leading-snug">0〜8歳の定番を最安値で</p>
                  </Link>
                )}
              </div>
            </section>
          )}

          {/* 単価で比べる（定番のグループ） */}
          <section className="px-4 mt-7">
            <SectionTitle href="/tanka" more="一覧">単価で比べる</SectionTitle>
            <ul className="grid grid-cols-4 gap-2">
              {UNIT_LINKS.filter((u) => GROUPS[u.group]).map(({ group, label, Icon }) => (
                <li key={group}>
                  <Link href={GROUPS[group].path} className="flex flex-col items-center gap-1.5 bg-white rounded-2xl border border-[#EFE8E2] py-3 active:scale-95 transition-transform">
                    <span className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: groupColor(group).bg }}>
                      <Icon className="w-[18px] h-[18px]" style={{ color: groupColor(group).fg }} aria-hidden="true" />
                    </span>
                    <span className="text-[11px] font-black text-[#3F3434]">{label}</span>
                  </Link>
                </li>
              ))}
              {/* 8つ目は一覧（/tanka）。4列×2段をそろえ、ソープ・ローションもここから辿れる */}
              <li>
                <Link href="/tanka" className="flex flex-col items-center gap-1.5 bg-white rounded-2xl border border-dashed border-[#D8D0C9] py-3 active:scale-95 transition-transform">
                  <span className="w-9 h-9 rounded-full bg-[#F4EFEB] flex items-center justify-center">
                    <LayoutGrid className="w-[18px] h-[18px] text-[#8A7F7F]" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-black text-[#6F6363]">すべて見る</span>
                </Link>
              </li>
            </ul>
          </section>

          {/* 値下げ速報 */}
          <section className="px-4 mt-6">
            <Link href="/deals" className="flex items-center gap-3 bg-white rounded-2xl border border-[#F5DDC8] px-4 py-3.5 active:scale-[0.99] transition-transform">
              <span className="w-10 h-10 rounded-full bg-[#FFF1E6] flex items-center justify-center flex-shrink-0">
                <TrendingDown className="w-5 h-5 text-[#D9773A]" aria-hidden="true" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[13px] font-black text-[#3F3434]">値下げ速報</span>
                <span className="block text-[11px] font-bold text-[#8A7F7F]">価格推移から「今が買い時」の商品</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#C9BFB8]" aria-hidden="true" />
            </Link>
          </section>

          {/* 人気のベビー用品 */}
          {products.length > 0 && (
            <section className="mt-8">
              <div className="px-4"><SectionTitle href="/ranking" more="ランキング">人気のベビー用品</SectionTitle></div>
              <ul className="flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
                {products.map((p) => {
                  const price = getLowestPrice(p.shops);
                  return (
                    <li key={p.id} className="flex-shrink-0 w-[148px]">
                      <Link href={`/product/${encodeURIComponent(p.id)}`} className="block bg-white rounded-2xl border border-[#EFE8E2] overflow-hidden h-full">
                        <div className="aspect-square bg-white p-2.5 border-b border-[#F4EFEB]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={getProxiedImage(p.image, 'card')} alt={cleanProductName(p.name, 40)} loading="lazy" width={140} height={140} className="w-full h-full object-contain" />
                        </div>
                        <div className="p-2.5">
                          {p.category && <span className="text-[10px] text-[#8A7F7F] font-bold">{p.category}</span>}
                          <h3 className="text-[11px] font-bold leading-snug line-clamp-2 min-h-[2.7em] text-[#3F3434]">{cleanProductName(p.name, 40)}</h3>
                          <p className="mt-1 text-[13px] font-black text-[#2F3A2D]">{price > 0 ? `¥${price.toLocaleString()}〜` : '価格をチェック'}</p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* さがす：カテゴリ・月齢・ブランド */}
          <section className="px-4 mt-8 space-y-6">
            <nav aria-label="カテゴリ">
              <SectionTitle>カテゴリから探す</SectionTitle>
              <ChipRows items={CATEGORY_NAMES.map((name) => ({ key: name, href: `/category/${encodeURIComponent(name)}`, label: name }))} />
            </nav>
            <nav aria-label="月齢">
              <SectionTitle>月齢から探す</SectionTitle>
              <ul className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-1 [scrollbar-width:none]">
                {AGE_GUIDES.map((g) => (
                  <li key={g.slug} className="flex-shrink-0"><Link href={`/age/${g.slug}`} className={chip}>{g.label}</Link></li>
                ))}
              </ul>
            </nav>
            {topBrands.length > 0 && (
              <nav aria-label="ブランド">
                <SectionTitle href="/brand">ブランドから探す</SectionTitle>
                <ChipRows items={topBrands.map((b) => ({ key: b.name, href: `/brand/${encodeURIComponent(b.name)}`, label: b.name }))} />
              </nav>
            )}
          </section>

          {/* 選び方ガイド・記事 */}
          {articles.length > 0 && (
            <section className="px-4 mt-8">
              <SectionTitle href="/article">選び方ガイド・記事</SectionTitle>
              <ul className="bg-white rounded-2xl border border-[#EFE8E2] divide-y divide-[#F4EFEB]">
                {articles.map((a) => (
                  <li key={a.slug}>
                    <Link href={`/article/${encodeURIComponent(a.slug)}`} className="flex items-center gap-3 px-4 py-3.5">
                      <span className="flex-1 min-w-0">
                        <span className="block text-[13px] font-bold leading-snug text-[#3F3434] line-clamp-2">{a.title}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#C9BFB8] flex-shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/iherb" className="flex items-center gap-3 px-4 py-3.5">
                    <span className="flex-1 min-w-0">
                      <span className="block text-[13px] font-bold leading-snug text-[#3F3434] line-clamp-2">iHerbで買えるベビー・マタニティ用品（楽天・Yahoo!との価格比較）</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#C9BFB8] flex-shrink-0" aria-hidden="true" />
                  </Link>
                </li>
              </ul>
            </section>
          )}

          {/* そのほか */}
          <section className="px-4 mt-8 space-y-2.5">
            <Link href="/about" className="flex items-center gap-3 bg-white rounded-2xl border border-[#EFE8E2] px-4 py-3.5">
              <BadgeCheck className="w-5 h-5 text-[#5E7259] flex-shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-[13px] font-black text-[#3F3434]">HonestBabyについて</span>
                <span className="block text-[11px] font-bold text-[#8A7F7F]">運営者・価格の出し方とルール</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#C9BFB8]" aria-hidden="true" />
            </Link>
            <p className="pt-2 text-[10px] leading-relaxed text-[#8A7F7F]">
              価格は楽天市場・Yahoo!ショッピングの取得時点のものです。Amazonの価格は掲載していません。当サイトはアフィリエイトプログラムに参加しています。
            </p>
          </section>
        </main>
        <SpaBottomNav />
      </div>
    </HomeClient>
  );
}
