import StapleListHub from '@/src/components/StapleListHub';

const SITE_URL = 'https://honestbaby-care.com';
const PAGE_URL = `${SITE_URL}/boshu-bukuro`;
const TITLE = 'おむつの防臭袋（BOS）の最安値｜1枚あたりの単価を楽天・Yahoo!で毎日比較';
const DESC = 'おむつが臭わない袋 BOS（ベビー用 SS・S・Mサイズ）を1枚あたりの単価で比較。200枚の箱・90枚の袋・まとめ買いセットの中から、楽天市場とYahoo!ショッピングでいま一番安い出品がわかります。';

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
  { q: '1枚あたりの単価はどう計算していますか？', a: '販売価格（税込）を、合計の枚数で割っています。「200枚×3箱」は600枚として計算します。持ち歩き用の少量パックや、おむつ・圧縮袋とのセットは比較から外しています。' },
  { q: 'SS・S・Mサイズはどう選べばいいですか？', a: 'メーカーの目安では、SSは新生児〜Sサイズくらいのおむつ1枚、Sはおむつ1〜2枚、Mはパンツタイプや数枚まとめて入れるときに使いやすい大きさです。サイズが大きいほど1枚あたりは高くなるので、普段使う枚数に合わせて選ぶのがおすすめです。' },
  { q: '大人用のBOSも同じものですか？', a: '大人用は袋の大きさが違う別の商品なので、このページの比較には入れていません。' },
];

export default function Page() {
  return (
    <StapleListHub
      group="boshu"
      title="おむつの防臭袋（BOS）1枚あたりの最安値"
      lead="おむつが臭わない袋 BOS は、200枚入りの箱や90枚入りの袋、2〜10個のまとめ買いセットで売られていて、どれが本当に安いか分かりにくい消耗品です。楽天市場とYahoo!ショッピングの出品を毎日チェックし、サイズごとに1枚あたりの単価で比べました。"
      faq={FAQ}
      links={[{ href: '/omutsu', label: 'おむつの最安値' }, { href: '/oshirifuki', label: 'おしりふきの最安値' }, { href: '/sale/amazon', label: 'Amazonセールの買いライン' }]}
    />
  );
}
