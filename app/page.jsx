import Link from 'next/link';
import HomeClient from './HomeClient';
import SiteHeader from '@/src/components/SiteHeader';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import { supabaseServer } from '@/src/lib/supabaseServer';
import {
  CATEGORY_TREE,
  CAT_META,
  formatDbProduct,
  getLowestPrice,
  getProxiedImage,
} from '@/src/lib/products';
import { fetchBrandCounts } from '@/src/lib/brands';
import { AGE_GUIDES } from '@/src/lib/ageGuides';
import { saleStatusLabel } from '@/src/lib/sales';
import { fetchActiveSale } from '@/src/lib/salesServer';
import SaleHeroBanner from '@/src/components/SaleHeroBanner';
import ChristmasBanner from '@/src/components/ChristmasBanner';

const SITE_URL = 'https://honestbaby-care.com';

// トップページもISRでサーバー描画（1時間ごとに再生成）。
// クローラーには下記のSSRコンテンツが届き、ユーザーには起動後アプリが表示される。
export const revalidate = 3600;

export const metadata = {
  alternates: { canonical: '/' },
};

const CATEGORY_NAMES = CATEGORY_TREE.map((c) => c.name).filter((n) => n !== 'すべて');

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
      // ギフトセット・レンタルは専用コーナーがあり、SPAのホームでも除外している。
      // SSRだけに出すとユーザーが見る画面とクローラーが読むHTMLがずれる。
      .not('category', 'in', '("ギフトセット","レンタル")')
      // home_rank は /api/cron/rebuild-home-score が日次で更新する需要スコア順。
      // 以前は popularity_rank（モールの検索順位）だけで並べていたため、
      // クローラーが最初に読むHTMLの先頭に、レビューの少ない商品が並んでいた。
      // 未計算（NULL）の商品は後ろへ回し、popularity_rank で補助的に並べる。
      .order('home_rank', { ascending: true, nullsFirst: false })
      .order('popularity_rank', { ascending: true })
      .limit(24);
    return (data || []).map(formatDbProduct);
  } catch {
    return [];
  }
}

export default async function Page() {
  const [products, articles, brands, activeSale] = await Promise.all([
    fetchTopProducts(),
    fetchLatestArticles(),
    fetchBrandCounts(),
    fetchActiveSale(),
  ]);
  const topBrands = brands.slice(0, 12);

  return (
    <HomeClient>
      {/* SSR(サーバー描画)コンテンツ: クローラー向けの読めるHTML。
          アプリ(SPA)起動後はクライアント側で非表示にし、従来通りの表示に切り替わる。 */}
      <div className="min-h-screen bg-[#FFFDFB] text-[#5A4C4C]">
        {/* アプリの読み込み中もこのページをそのまま使えるよう、ヘッダーと下のナビを付ける（app/HomeClient.jsx） */}
        <SiteHeader home />
        <main className="max-w-5xl mx-auto px-4 pt-6 pb-32">
          <h1 className="text-2xl font-black leading-snug mb-3">
            ベビー用品の最安値と買い時がわかる価格比較サイト HonestBaby
          </h1>
          <p className="text-sm text-[#8E8282] font-bold leading-relaxed mb-6">
            楽天・Yahoo!ショッピングの価格を毎日チェック。おむつ・おしりふきは1枚あたりの単価で、
            ベビーカー・抱っこ紐・チャイルドシートは価格推移で「今が買い時か」がわかります。
            パンパース・メリーズ・エルゴ・コンビ・アップリカなど主要ブランドを網羅。
          </p>

          {/* 開催中のセールバナー（Amazonのセール中は買いライン早見表へ直接） */}
          <SaleHeroBanner sale={activeSale} className="mb-4" />
          <ChristmasBanner className="mb-8" />

          {/* おむつ単価一覧（このサイトの主力ページへの導線） */}
          <Link
            href="/omutsu"
            className="flex items-center justify-between bg-gradient-to-br from-[#F3F7F1] to-[#EAF1E8] border border-[#CFDDCC] rounded-2xl px-5 py-4 mb-3"
          >
            <span className="text-sm font-black text-[#5A4C4C]">
              <span className="bg-[#7B8E76] text-white text-[10px] font-black px-2 py-0.5 rounded-full mr-2">毎日更新</span>
              おむつ1枚あたりの最安値を銘柄・サイズ別に比較
            </span>
            <span className="text-xs font-black text-[#5F7359] whitespace-nowrap ml-2">見る →</span>
          </Link>

          <div className="flex gap-2 mb-3">
            <Link href="/oshirifuki" className="flex-1 text-center bg-white border border-[#CFDDCC] rounded-2xl px-3 py-3 text-xs font-black text-[#5F7359]">おしりふきの最安値 →</Link>
            <Link href="/milk" className="flex-1 text-center bg-white border border-[#CFDDCC] rounded-2xl px-3 py-3 text-xs font-black text-[#5F7359]">粉ミルクの最安値 →</Link>
          </div>

          {/* 値下げ速報バナー（内部リンク・回遊/再訪の起点） */}
          <Link
            href="/deals"
            className="flex items-center justify-between bg-gradient-to-br from-[#FFF3E8] to-[#FFE9D6] border border-[#F5D5B8] rounded-2xl px-5 py-4 mb-8"
          >
            <span className="text-sm font-black text-[#5A4C4C]">
              <span className="bg-[#E8894A] text-white text-[10px] font-black px-2 py-0.5 rounded-full mr-2">値下げ速報</span>
              価格推移から「今が買い時」の商品をチェック
            </span>
            <span className="text-xs font-black text-[#E8894A] whitespace-nowrap ml-2">見る →</span>
          </Link>

          {/* カテゴリ一覧（内部リンク） */}
          <nav aria-label="カテゴリ" className="mb-8">
            <h2 className="text-lg font-black mb-3">カテゴリから探す</h2>
            <ul className="flex flex-wrap gap-2">
              {CATEGORY_NAMES.map((name) => (
                <li key={name}>
                  <Link
                    href={`/category/${encodeURIComponent(name)}`}
                    className="inline-block px-4 py-2 rounded-full text-xs font-bold bg-[#F4EFEB] text-[#5A4C4C] hover:bg-[#E8E1DC]"
                  >
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* 月齢別ガイド（内部リンク） */}
          <nav aria-label="月齢" className="mb-8">
            <h2 className="text-lg font-black mb-3">月齢から探す</h2>
            <ul className="flex flex-wrap gap-2">
              {AGE_GUIDES.map((g) => (
                <li key={g.slug}>
                  <Link
                    href={`/age/${g.slug}`}
                    className="inline-block px-4 py-2 rounded-full text-xs font-bold bg-[#F4EFEB] text-[#5A4C4C] hover:bg-[#E8E1DC]"
                  >
                    {g.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* ブランド一覧（内部リンク） */}
          {topBrands.length > 0 && (
            <nav aria-label="ブランド" className="mb-8">
              <h2 className="text-lg font-black mb-3">ブランドから探す</h2>
              <ul className="flex flex-wrap gap-2">
                {topBrands.map((b) => (
                  <li key={b.name}>
                    <Link
                      href={`/brand/${encodeURIComponent(b.name)}`}
                      className="inline-block px-4 py-2 rounded-full text-xs font-bold bg-[#F4EFEB] text-[#5A4C4C] hover:bg-[#E8E1DC]"
                    >
                      {b.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/brand"
                    className="inline-block px-4 py-2 rounded-full text-xs font-black text-[#7B8E76] border border-[#7B8E76]/30 hover:bg-[#7B8E76]/5"
                  >
                    すべてのブランドを見る →
                  </Link>
                </li>
              </ul>
            </nav>
          )}

          {/* 人気商品（内部リンク + 構造化テキスト） */}
          {products.length > 0 && (
            <section>
              <h2 className="text-lg font-black mb-4">人気のベビー用品ランキング</h2>
              <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {products.map((p) => {
                  const price = getLowestPrice(p.shops);
                  return (
                    <li key={p.id}>
                      <Link
                        href={`/product/${encodeURIComponent(p.id)}`}
                        className="block bg-white rounded-2xl border border-[#F4EFEB] overflow-hidden hover:shadow-sm"
                      >
                        <div className="aspect-square bg-[#F9F6F3] p-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getProxiedImage(p.image, 'card')}
                            alt={p.name}
                            loading="lazy"
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="p-3">
                          {p.category && (
                            <span className="text-[10px] text-[#A5A19E] font-bold">{p.category}</span>
                          )}
                          <h3 className="text-xs font-bold leading-snug line-clamp-2 mb-1">{p.name}</h3>
                          <div className="flex items-center justify-between">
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
              </ul>
            </section>
          )}

          {/* 選び方ガイド・記事（内部リンク） */}
          {articles.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-black mb-4">選び方ガイド・記事</h2>
              <ul className="space-y-3">
                {articles.map((a) => (
                  <li key={a.slug}>
                    <Link
                      href={`/article/${encodeURIComponent(a.slug)}`}
                      className="block bg-white rounded-2xl border border-[#F4EFEB] p-4 hover:shadow-sm"
                    >
                      <p className="text-sm font-bold leading-snug mb-1">{a.title}</p>
                      {a.meta_description && (
                        <p className="text-xs text-[#8E8282] leading-relaxed line-clamp-2">
                          {a.meta_description}
                        </p>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/article" className="inline-block mt-3 text-xs font-black text-[#7B8E76] hover:underline">
                記事・ガイドをすべて見る →
              </Link>
            </section>
          )}

          {/* iHerb特集（内部リンク） */}
          <Link
            href="/iherb"
            className="flex items-center justify-between bg-[#EAF4F2] border border-[#CDE6E0] rounded-2xl px-5 py-4 mt-10"
          >
            <span className="text-sm font-black text-[#4C9A87]">iHerbで買える海外の人気ベビー・マタニティ用品</span>
            <span className="text-xs font-black text-[#4C9A87]">→</span>
          </Link>

          {/* 運営者・価格の出し方（信頼の根拠） */}
          <Link href="/about" className="block text-center text-xs font-bold text-[#6F6363] underline mt-6">
            HonestBabyについて｜運営者・価格の出し方とルール
          </Link>
        </main>
        <SpaBottomNav />
      </div>
    </HomeClient>
  );
}
