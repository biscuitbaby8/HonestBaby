import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
// ページ表示の読み込みはキャッシュつき（1時間。docs/staples.md「出品データの読み込みとキャッシュ」）
import { supabaseCached as supabaseServer } from '@/src/lib/supabaseServer';
import { CATEGORY_TREE, formatDbProduct, getLowestPrice, getProxiedImage, cleanProductName, isListNoise, LIST_SELECT } from '@/src/lib/products';
import SiteHeader from '@/src/components/SiteHeader';
import { dedupeSameModel } from '@/src/lib/bigItems';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import { jsonLdHtml } from '@/src/lib/jsonLd';

// カテゴリ別ランキングの入口。ホームの「人気のベビー用品 › ランキング」から来る（docs/site-quality.md）。
// カテゴリごとに上位3件を見せ、それぞれの TOP20（/ranking/[category]）へつなぐ。
const SITE_URL = 'https://honestbaby-care.com';
const URL = `${SITE_URL}/ranking`;
const CATEGORY_NAMES = CATEGORY_TREE.map((c) => c.name).filter((n) => !['すべて', 'レンタル', 'ギフトセット'].includes(n));
const TOP = 3;

export const revalidate = 3600;

const TITLE = 'ベビー用品 人気ランキング｜カテゴリ別の売れ筋と最安値';
const DESC = 'おむつ・ベビーカー・抱っこ紐・ミルクなど、ベビー用品のカテゴリ別人気ランキング。楽天市場・Yahoo!ショッピングの売れ筋とレビューをもとに毎日更新し、最安値もあわせて表示します。';

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESC, url: URL, type: 'website', images: [`${SITE_URL}/logo.png`] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
};

async function fetchTop(cat) {
  try {
    const { data } = await supabaseServer
      .from('products')
      .select(LIST_SELECT)
      .eq('category', cat)
      .or('is_blocked.is.null,is_blocked.eq.false')
      .is('canonical_id', null)
      .order('popularity_rank', { ascending: true })
      .limit(TOP * 15);
    return dedupeSameModel((data || []).filter((p) => !isListNoise(p, cat))).slice(0, TOP).map(formatDbProduct);
  } catch {
    return [];
  }
}

const medal = ['bg-[#D4AF37]', 'bg-[#A8A8A8]', 'bg-[#B08D57]'];

export default async function RankingIndex() {
  const lists = await Promise.all(CATEGORY_NAMES.map(async (cat) => ({ cat, items: await fetchTop(cat) })));
  const sections = lists.filter((l) => l.items.length > 0);
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: '人気ランキング', item: URL },
    ],
  };
  return (
    <div className="min-h-screen bg-[#FBF9F7] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-4 pb-32">
        <nav aria-label="パンくず" className="text-[11px] text-[#6F6363] font-bold">
          <Link href="/" className="hover:text-[#5E7259]">ホーム</Link><span className="mx-1.5">›</span><span>人気ランキング</span>
        </nav>
        <h1 className="mt-4 text-xl font-black text-[#2F3A2D]">ベビー用品 人気ランキング</h1>
        <p className="mt-1 text-xs font-bold text-[#8A7F7F] leading-relaxed">楽天市場・Yahoo!ショッピングの売れ筋・レビューをもとに毎日更新。カテゴリを選ぶとTOP20を見られます。</p>

        {/* カテゴリへのジャンプ */}
        <ul className="mt-4 grid grid-rows-2 grid-flow-col auto-cols-max gap-1.5 overflow-x-auto -mx-4 px-4 pb-1 [scrollbar-width:none]">
          {sections.map(({ cat }) => (
            <li key={cat}><a href={`#${encodeURIComponent(cat)}`} className="inline-flex px-3.5 py-2 rounded-full text-xs font-bold bg-white border border-[#EFE8E2] whitespace-nowrap">{cat}</a></li>
          ))}
        </ul>

        <div className="mt-6 space-y-5">
          {sections.map(({ cat, items }) => (
            <section key={cat} id={encodeURIComponent(cat)} className="bg-white border border-[#EFE8E2] rounded-2xl p-4 scroll-mt-24">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[15px] font-black text-[#2F3A2D]">{cat}</h2>
                <Link href={`/ranking/${encodeURIComponent(cat)}`} className="text-[11px] font-black text-[#5E7259] flex items-center gap-0.5">
                  TOP20を見る<ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
              <ol className="space-y-2.5">
                {items.map((p, i) => {
                  const price = getLowestPrice(p.shops);
                  return (
                    <li key={p.id}>
                      <Link href={`/product/${encodeURIComponent(p.id)}`} className="flex items-center gap-3">
                        <span className={`w-6 h-6 rounded-full ${medal[i]} text-white text-[11px] font-black flex items-center justify-center flex-shrink-0`}>{i + 1}</span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={getProxiedImage(p.image, 'thumb')} alt={cleanProductName(p.name, 40)} loading="lazy" width={56} height={56} className="w-14 h-14 object-contain rounded-lg border border-[#F4EFEB] bg-white flex-shrink-0" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-[12px] font-bold leading-snug line-clamp-2 text-[#3F3434]">{cleanProductName(p.name, 50)}</span>
                          <span className="block mt-0.5 text-[13px] font-black text-[#2F3A2D]">{price > 0 ? `¥${price.toLocaleString()}〜` : '価格をチェック'}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </main>
      <SpaBottomNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
    </div>
  );
}
