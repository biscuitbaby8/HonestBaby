import StapleListHub from '@/src/components/StapleListHub';

const SITE_URL = 'https://honestbaby-care.com';
const PAGE_URL = `${SITE_URL}/milton`;
const TITLE = 'ミルトン CP 錠剤の最安値｜1錠あたりの単価を楽天・Yahoo!で毎日比較';
const DESC = '哺乳びんの消毒に使うミルトン CP（錠剤タイプ）を1錠あたりの単価で比較。36錠・60錠・まとめ買いセットの中から、楽天市場とYahoo!ショッピングでいま一番安い出品がわかります。';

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
  { q: '1錠あたりの単価はどう計算していますか？', a: '販売価格（税込）を、合計の錠数で割っています。「60錠×2箱」は120錠として計算します。容器つきのセットは比較から外しています。' },
  { q: '1日に何錠使いますか？', a: 'ミルトン CP は水2Lに1錠が目安で、24時間ごとに作り替えます。60錠でおよそ2か月分です。' },
];

export default function Page() {
  return (
    <StapleListHub
      group="shodoku"
      title="ミルトン（哺乳びん消毒）1錠あたりの最安値"
      lead="ミルトン CP は36錠・60錠のほか、2箱・3箱のセットでも売られています。楽天市場とYahoo!ショッピングの出品を毎日チェックし、1錠あたりの単価で比べました。"
      faq={FAQ}
      links={[{ href: '/omutsu', label: 'おむつの最安値' }, { href: '/milk', label: '粉ミルクの最安値' }, { href: '/sale/amazon', label: 'Amazonセールの買いライン' }]}
    />
  );
}
