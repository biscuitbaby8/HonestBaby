import StapleListHub from '@/src/components/StapleListHub';

const SITE_URL = 'https://honestbaby-care.com';
const PAGE_URL = `${SITE_URL}/ekitai-milk`;
const TITLE = '液体ミルク100mlあたりの最安値ランキング｜ほほえみ らくらくミルク・アイクレオ・すこやかM1を毎日比較';
const DESC = '明治ほほえみ らくらくミルク、アイクレオ 赤ちゃんミルク、ビーンスターク すこやかM1の液体ミルクを100mlあたりの単価で比較。楽天市場とYahoo!ショッピングの最安を毎日更新しています。';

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
  { q: '100mlあたりの単価はどう計算していますか？', a: '販売価格（税込）を、1本の容量×本数の合計ml数で割り、100ml分に直しています。「240ml×24本」は5,760mlとして計算します。' },
  { q: '液体ミルクと粉ミルクはどちらが安い？', a: '粉ミルクの方が大幅に安くなります。液体ミルクは調乳がいらない手軽さと、常温で長く保存できる点が強みなので、外出・夜間・防災用に使い分けるのがおすすめです。' },
  { q: '賞味期限は？', a: '銘柄によって異なり、常温で半年〜1年程度です。防災用に買う場合は、ローリングストック（使いながら買い足す）にすると無駄がありません。' },
];

export default function Page() {
  return (
    <StapleListHub
      group="ekitai"
      title="液体ミルク100mlあたりの最安値ランキング"
      lead="液体ミルクは1本の容量（125ml・200ml・240ml）も箱の本数も銘柄ごとに違います。楽天市場とYahoo!ショッピングの出品を毎日チェックし、100mlあたりの単価が安い順に並べました。"
      faq={FAQ}
      links={[{ href: '/omutsu', label: 'おむつの最安値' }, { href: '/milk', label: '粉ミルクの最安値' }, { href: '/sale/amazon', label: 'Amazonセールの買いライン' }]}
    />
  );
}
