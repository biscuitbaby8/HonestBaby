import Link from 'next/link';
import { ChevronRight, Baby, Hand, Milk, CupSoda, Heart, Trash2, ShieldCheck, Bath, Droplet } from 'lucide-react';
// ページ表示の読み込みはキャッシュつき（1時間。docs/staples.md「出品データの読み込みとキャッシュ」）
import { supabaseStaples as supabaseServer } from '@/src/lib/supabaseServer';
import { STAPLES, GROUPS } from '@/src/lib/staples';
import { bestOffer } from '@/src/lib/staplesServer';
import { fmtUnit, perLabel } from '@/src/lib/staplesFormat';
import SiteHeader from '@/src/components/SiteHeader';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import { groupColor } from '@/src/lib/palette';
import { jsonLdHtml } from '@/src/lib/jsonLd';

// 「単価で比べる」の入口（下ナビの中央ボタン・ホームの見出しから来る）。docs/site-quality.md
// 品目ごとに、比べている銘柄の数と、いまの最安単価（銘柄どうしで比べられる品目だけ）を出して各ページへつなぐ。
const SITE_URL = 'https://honestbaby-care.com';
const URL = `${SITE_URL}/tanka`;
const TITLE = '単価で比べる｜おむつ・おしりふき・ミルクの1枚・100gあたり最安値';
const DESC = 'おむつ・おしりふき・粉ミルク・液体ミルク・母乳パッド・おむつ防臭袋・ミルトンを、1枚・100g・1錠あたりの単価で比較。楽天市場とYahoo!ショッピングの価格を毎日集めて、いま一番安い出品がわかります。';

// 定番の出品表だけを読むページ。価格同期（1日2回）の最後に作り直されるので、時間での作り直しは12時間にする（docs/staples.md）。
export const revalidate = 43200;

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESC, url: URL, type: 'website', images: [`${SITE_URL}/logo.png`] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
};

// 件数は「比べている銘柄（おむつ・防臭袋は銘柄×サイズ）」の数で、価格が取れていない銘柄も数える（記事の「7銘柄」と合わせる）。
// sizes: サイズで単価が違う品目。最安は「〜」付きの下限として出す
const MAIN = [
  { group: 'omutsu', label: 'おむつ', note: 'テープ・パンツをサイズ別に', unit: 'タイプ（銘柄×サイズ）', Icon: Baby, sizes: true },
  { group: 'oshirifuki', unit: '銘柄', label: 'おしりふき', note: '1枚あたり', Icon: Hand },
  { group: 'milk', unit: '銘柄', label: '粉ミルク', note: '100gあたり・1缶の値段も', Icon: Milk },
  { group: 'ekitai', unit: '銘柄', label: '液体ミルク', note: '100mlあたり', Icon: CupSoda },
  { group: 'bonyupad', unit: '銘柄', label: '母乳パッド', note: '1枚あたり', Icon: Heart },
  { group: 'boshu', label: 'おむつ防臭袋', note: 'BOS をサイズ別に', unit: 'サイズ', Icon: Trash2, sizes: true },
  { group: 'shodoku', label: 'ミルトン', note: '1錠あたり・36錠/60錠/まとめ買いを比較', unit: null, Icon: ShieldCheck },
];
const OTHER = [
  { group: 'soap', label: 'ベビーソープ（詰め替え）', Icon: Bath },
  { group: 'hoshitsu', label: 'ベビーローション', Icon: Droplet },
];

async function fetchSummary() {
  try {
    const { data } = await supabaseServer
      .from('staple_offers')
      .select('staple_id, unit_price, shipping')
      .in('staple_id', STAPLES.map((s) => s.id))
      .limit(5000);
    const by = {};
    for (const o of data || []) (by[o.staple_id] ||= []).push(o);
    const out = {};
    for (const s of STAPLES) {
      const best = bestOffer(by[s.id] || []);
      if (!best) continue;
      const g = (out[s.group] ||= { count: 0, low: null });
      if (!g.low || best.unit_price < g.low.unit) g.low = { unit: best.unit_price, s };
    }
    return out;
  } catch {
    return {};
  }
}

export default async function TankaPage() {
  const sum = await fetchSummary();
  const defined = (group) => STAPLES.filter((x) => x.group === group).length;
  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: '単価で比べる', item: URL },
      ],
    },
    {
      '@context': 'https://schema.org', '@type': 'ItemList', name: '単価で比べる',
      itemListElement: MAIN.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: GROUPS[m.group].hub, url: `${SITE_URL}${GROUPS[m.group].path}` })),
    },
  ];
  return (
    <div className="min-h-screen bg-[#FBF9F7] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-4 pb-32">
        <nav aria-label="パンくず" className="text-[11px] text-[#6F6363] font-bold">
          <Link href="/" className="hover:text-[#5E7259]">ホーム</Link><span className="mx-1.5">›</span><span>単価で比べる</span>
        </nav>
        <h1 className="mt-4 text-xl font-black text-[#2F3A2D]">単価で比べる</h1>
        <p className="mt-1 text-xs font-bold text-[#8A7F7F] leading-relaxed">
          入数や袋の数がばらばらな消耗品を、1枚・100gあたりの値段にそろえて比べています。楽天市場とYahoo!ショッピングの価格を毎日集計。
        </p>

        <ul className="mt-5 space-y-2.5">
          {MAIN.map(({ group, label, note, unit, Icon, sizes }) => {
            const g = sum[group];
            return (
              <li key={group}>
                <Link href={GROUPS[group].path} className="flex items-center gap-3 bg-white border border-[#EFE8E2] rounded-2xl p-3.5 active:scale-[0.99] transition-transform">
                  <span className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: groupColor(group).bg }}>
                    <Icon className="w-5 h-5" style={{ color: groupColor(group).fg }} aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-black text-[#2F3A2D]">{label}</span>
                    <span className="block text-[11px] font-bold text-[#8A7F7F]">{note}{unit ? ` ・ ${defined(group)}${unit}を比較` : ''}</span>
                    {g?.low && (
                      <span className="block mt-1.5 text-[11px] font-bold text-[#5A4C4C] leading-snug">
                        <span className="block">いまの最安 <b className="text-[15px] font-black text-[#2F3A2D]">{fmtUnit(g.low.unit, group)}</b>/{perLabel(group)}{sizes ? '〜' : ''}</span>
                        <span className="block text-[#8A7F7F] line-clamp-2">{g.low.s.name}{sizes ? '（サイズにより異なります）' : ''}</span>
                      </span>
                    )}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C9BFB8] flex-shrink-0" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>

        <section className="mt-8">
          <h2 className="text-[13px] font-black text-[#6F6363] mb-2">そのほか（成分や肌に合うかで選ぶもの）</h2>
          <ul className="flex flex-wrap gap-1.5">
            {OTHER.map(({ group, label }) => (
              <li key={group}><Link href={GROUPS[group].path} className="inline-flex px-3.5 py-2 rounded-full text-xs font-bold bg-white border border-[#EFE8E2]">{label}</Link></li>
            ))}
          </ul>
        </section>

        <section className="mt-8 bg-white border border-[#F4EFEB] rounded-2xl p-4 text-[12px] leading-relaxed space-y-1.5">
          <h2 className="text-[13px] font-black text-[#3F3434]">Amazonと比べたいとき</h2>
          <p>Amazonの価格はここには載せていません。<Link href="/sale/amazon" className="underline text-[#3F5A3A] font-bold">買いライン早見表</Link>で「Amazonでこの金額以下なら買い」の目安を確認できます。</p>
        </section>
      </main>
      <SpaBottomNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
    </div>
  );
}
