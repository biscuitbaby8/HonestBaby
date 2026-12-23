import Link from 'next/link';
import { notFound } from 'next/navigation';
// ページ表示の読み込みはキャッシュつき（1時間。docs/staples.md「出品データの読み込みとキャッシュ」）
import { supabaseCached as supabaseServer } from '@/src/lib/supabaseServer';
import {
  CATEGORY_TREE,
  formatDbProduct,
  getLowestPrice,
  getProxiedImage,
  cleanProductName, isListNoise, LIST_SELECT } from '@/src/lib/products';
import SiteHeader from '@/src/components/SiteHeader';
import { dedupeSameModel } from '@/src/lib/bigItems';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import GuideContent from '@/src/components/GuideContent';
import { CATEGORY_GUIDES, buildFaqLd } from '@/src/lib/categoryGuides';
import { jsonLdHtml } from '@/src/lib/jsonLd';

const SITE_URL = 'https://honestbaby-care.com';
const CATEGORY_NAMES = CATEGORY_TREE.map((c) => c.name).filter((n) => n !== 'すべて');
const RANK_LIMIT = 20;

export function generateStaticParams() {
  return CATEGORY_NAMES.map((category) => ({ category }));
}

export const dynamicParams = false;
export const revalidate = 3600;

function resolveName(raw) {
  try { return decodeURIComponent(raw); } catch { return raw; }
}

// 「2026年7月」のような年月表記（ISR再生成のたびに更新される）
function nowLabel() {
  const d = new Date();
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}

function rankMeta(cat) {
  // カテゴリ専用の title / description があればそちらを使う（例：おむつは悩みの言葉入り）
  const guide = CATEGORY_GUIDES[cat];
  return {
    title: guide?.rankingTitle
      ? `${guide.rankingTitle}【${nowLabel()}】`
      : `【${nowLabel()}】${cat}おすすめ人気ランキングTOP${RANK_LIMIT}`,
    desc: guide?.rankingDesc
      || `${cat}の売れ筋・人気商品をランキングで紹介。楽天・Yahoo!ショッピングの最安値と購入者評価をまとめてチェック。毎日更新。`,
  };
}

export async function generateMetadata({ params }) {
  const { category } = await params;
  const cat = resolveName(category);
  const meta = rankMeta(cat);
  const url = `${SITE_URL}/ranking/${encodeURIComponent(cat)}`;
  return {
    title: meta.title,
    description: meta.desc,
    alternates: { canonical: url },
    openGraph: { title: meta.title, description: meta.desc, url, type: 'website' },
    twitter: { card: 'summary_large_image', title: meta.title, description: meta.desc },
  };
}

export default async function RankingPage({ params }) {
  const { category } = await params;
  const cat = resolveName(category);
  if (!CATEGORY_NAMES.includes(cat)) notFound();

  let products = [];
  try {
    const { data } = await supabaseServer
      .from('products')
      .select(LIST_SELECT)
      .eq('category', cat)
      .or('is_blocked.is.null,is_blocked.eq.false')
      // 重複商品（非代表）は 301 で代表ページへ飛ぶため、ランキングに出さない
      .is('canonical_id', null)
      .order('popularity_rank', { ascending: true })
      .limit(RANK_LIMIT * 8);
    // ゴミ箱・防臭袋・おしりふき（おむつの場合）やおむつケーキなど、ランキングの趣旨と違う商品を外してから上位を取る
    products = dedupeSameModel((data || []).filter((p) => !isListNoise(p, cat))).slice(0, RANK_LIMIT).map(formatDbProduct);
  } catch {
    // Supabase接続失敗時は空リストで表示
  }

  const meta = rankMeta(cat);
  const url = `${SITE_URL}/ranking/${encodeURIComponent(cat)}`;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: meta.title,
      url,
      itemListElement: products.map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: cleanProductName(p.name, 80),
        url: `${SITE_URL}/product/${encodeURIComponent(p.id)}`,
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: cat, item: `${SITE_URL}/category/${encodeURIComponent(cat)}` },
        { '@type': 'ListItem', position: 3, name: 'ランキング', item: url },
      ],
    },
    ...(buildFaqLd(CATEGORY_GUIDES[cat]?.faq) ? [buildFaqLd(CATEGORY_GUIDES[cat]?.faq)] : []),
  ];

  // 上位3位はメダル色で強調
  const rankColor = (i) =>
    i === 0 ? 'bg-[#D4AF37]' : i === 1 ? 'bg-[#A8A8A8]' : i === 2 ? 'bg-[#B08D57]' : 'bg-[#D4CDC7]';

  return (
    <div className="min-h-screen bg-[#FFFDFB] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-6 pb-32">
        <nav className="text-[11px] text-[#A5A19E] font-bold mb-4">
          <Link href="/" className="hover:text-[#7B8E76]">ホーム</Link>
          <span className="mx-1.5">›</span>
          <Link href={`/category/${encodeURIComponent(cat)}`} className="hover:text-[#7B8E76]">{cat}</Link>
          <span className="mx-1.5">›</span>
          <span className="text-[#5A4C4C]">ランキング</span>
        </nav>

        <h1 className="text-xl font-black mb-1 mt-4">{meta.title}</h1>
        <p className="text-xs text-[#8E8282] font-bold mb-4 leading-relaxed">{meta.desc}</p>

        {/* 選定基準（SEO本文・E-E-A-T） */}
        <div className="bg-[#FBF9F7] border border-[#F4EFEB] rounded-2xl px-4 py-3 mb-6">
          <p className="text-[11px] text-[#8E8282] font-bold leading-relaxed">
            このランキングは、楽天市場・Yahoo!ショッピングの売れ筋・レビュー評価・レビュー件数をもとに
            HonestBabyが独自に集計し、毎日更新しています。価格は各モールの最新の最安値を表示。
            忖度なしで、実際に選ばれている商品を上位に掲載しています。
          </p>
        </div>

        {products.length === 0 ? (
          <p className="text-xs text-[#A5A19E] font-bold py-10 text-center">ランキング集計中です。</p>
        ) : (
          <ol className="space-y-3">
            {products.map((p, i) => {
              const price = getLowestPrice(p.shops);
              return (
                <li key={p.id}>
                  <Link
                    href={`/product/${encodeURIComponent(p.id)}`}
                    className="flex items-center gap-3 bg-white rounded-2xl border border-[#F4EFEB] p-3 hover:shadow-sm active:scale-[0.99] transition-all"
                  >
                    <span
                      className={`flex-shrink-0 w-8 h-8 rounded-full text-white text-xs font-black flex items-center justify-center ${rankColor(i)}`}
                    >
                      {i + 1}
                    </span>
                    <div className="flex-shrink-0 w-16 h-16 bg-[#F9F6F3] rounded-xl overflow-hidden">
                      <img
                        src={getProxiedImage(p.image, 'thumb')}
                        alt={p.name}
                        width={600}
                        height={600}
                        loading={i < 3 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-snug line-clamp-2">{cleanProductName(p.name, 60)}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-sm font-black text-[#7B8E76]">
                          {price > 0 ? `¥${price.toLocaleString()}〜` : '価格をチェック'}
                        </span>
                        {p.rating > 0 && (
                          <span className="text-[10px] font-black text-[#D4AF37]">★ {p.rating}</span>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}

        {/* 関連ページへの内部リンク（例：おむつ → 1枚あたり単価） */}
        {CATEGORY_GUIDES[cat]?.relatedLinks?.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {CATEGORY_GUIDES[cat].relatedLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-block px-4 py-2 rounded-full text-xs font-bold bg-[#7B8E76] text-white hover:opacity-90"
              >
                {l.label} ›
              </Link>
            ))}
          </div>
        )}

        {/* 悩み別の選び方（検索で多い悩みの言葉を見出しにする） */}
        {CATEGORY_GUIDES[cat]?.concerns?.length > 0 && (
          <div className="mt-10 space-y-4">
            {CATEGORY_GUIDES[cat].concerns.map((c) => (
              <section key={c.heading} className="bg-white rounded-[2rem] border border-[#F4EFEB] p-6">
                <h2 className="text-base font-black mb-3">{c.heading}</h2>
                <ul className="space-y-1.5">
                  {c.points.map((pt, i) => (
                    <li key={i} className="text-xs text-[#8E8282] leading-relaxed flex gap-1.5">
                      <span className="text-[#7B8E76] font-black">・</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {CATEGORY_GUIDES[cat].concernsNote && (
              <p className="text-[10px] text-[#A5A19E] font-bold leading-relaxed px-2">{CATEGORY_GUIDES[cat].concernsNote}</p>
            )}
          </div>
        )}

        {/* 選び方ガイド（本文の厚み・FAQ。カテゴリページと共用） */}
        {CATEGORY_GUIDES[cat] && (
          <section className="mt-10 bg-white rounded-[2rem] border border-[#F4EFEB] p-6">
            <GuideContent guide={CATEGORY_GUIDES[cat]} />
          </section>
        )}

        {/* 他カテゴリのランキングへ（内部リンク） */}
        <section className="mt-10">
          <h2 className="text-base font-black mb-3">ほかのカテゴリのランキング</h2>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_NAMES.filter((n) => n !== cat).map((n) => (
              <Link
                key={n}
                href={`/ranking/${encodeURIComponent(n)}`}
                className="inline-block px-4 py-2 rounded-full text-xs font-bold bg-[#F4EFEB] text-[#5A4C4C] hover:bg-[#E8E1DC]"
              >
                {n}
              </Link>
            ))}
          </div>
        </section>
      </main>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <SpaBottomNav />
    </div>
  );
}
