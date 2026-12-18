import StapleListHub from '@/src/components/StapleListHub';

const SITE_URL = 'https://honestbaby-care.com';
const PAGE_URL = `${SITE_URL}/bonyu-pad`;
const TITLE = '母乳パッド1枚あたりの最安値ランキング｜ピジョン・ムーニー・ダッコを楽天・Yahoo!で毎日比較';
const DESC = 'ピジョン フィットアップ・プレミアムケア、ムーニー、ダッコ マミーパットの母乳パッドを1枚あたりの単価で比較。楽天市場とYahoo!ショッピングの出品を毎日チェックし、いま一番安いショップがわかります。';

// 定番の出品表だけを読むページ。価格同期（1日2回）の最後に作り直されるので、時間での作り直しは12時間にする（docs/staples.md）。
export const revalidate = 43200;

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: TITLE, description: DESC, url: PAGE_URL, type: 'website' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
};

const FAQ = [
  { q: '1枚あたりの単価はどう計算していますか？', a: '各ショップの販売価格（税込）を、商品名に書かれた合計枚数で割っています。「126枚×3個」は378枚として計算します。枚数が読み取れない出品は対象から外しています。' },
  { q: '安い母乳パッドでも大丈夫？', a: '吸収量や肌ざわり、厚みは銘柄ごとに違います。母乳の量が多い時期は吸収量の多いタイプ、落ち着いてきたら薄手で安いタイプと使い分けると、結果的に安く済みます。' },
  { q: '布の母乳パッドは比較に入っていますか？', a: '洗って繰り返し使う布タイプは1枚あたりの比較が当てはまらないため、使い捨てタイプだけを比較しています。' },
];

export default function Page() {
  return (
    <StapleListHub
      group="bonyupad"
      title="母乳パッド1枚あたりの最安値ランキング"
      lead="母乳パッドは入数（102枚・126枚・152枚など）とまとめ買いの単位がばらばらで、値段だけでは比べられません。楽天市場とYahoo!ショッピングの出品を毎日チェックし、1枚あたりの単価が安い順に並べました。"
      faq={FAQ}
      links={[{ href: '/omutsu', label: 'おむつの最安値' }, { href: '/milk', label: '粉ミルクの最安値' }, { href: '/sale/amazon', label: 'Amazonセールの買いライン' }]}
    />
  );
}
