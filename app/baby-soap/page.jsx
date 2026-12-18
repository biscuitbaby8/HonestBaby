import StapleListHub from '@/src/components/StapleListHub';

const SITE_URL = 'https://honestbaby-care.com';
const PAGE_URL = `${SITE_URL}/baby-soap`;
const TITLE = 'ベビーソープ詰め替えの最安値｜ピジョン・アラウベビー・ミノンを100mlあたりで毎日比較';
const DESC = 'ピジョン 全身泡ソープ、アラウベビー 泡全身ソープ、ミノン ベビー全身シャンプーの詰め替え用を100mlあたりの単価で比較。楽天市場とYahoo!ショッピングの最安を毎日更新しています。';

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
  { q: '100mlあたりの単価はどう計算していますか？', a: '販売価格（税込）を、合計の容量で割って100ml分に直しています。「800ml×3個」は2,400mlとして計算します。' },
  { q: '本体（ポンプ）は比較に入っていますか？', a: '本体は容器代が入るため、詰め替え用だけを比較しています。最初の1本だけ本体を買い、あとは詰め替えにすると安く済みます。' },
  { q: 'しっとり・無香料などの種類は？', a: '同じ銘柄の詰め替えは、香りや保湿タイプの違いがあっても価格がほぼ同じなので、まとめて比較しています。' },
];

export default function Page() {
  return (
    <StapleListHub
      group="soap"
      title="ベビーソープ詰め替え100mlあたりの最安値ランキング"
      lead="ベビーソープの詰め替えは300ml・800ml・1400mlと容量がばらばらです。楽天市場とYahoo!ショッピングの出品を毎日チェックし、100mlあたりの単価が安い順に並べました。"
      faq={FAQ}
      links={[{ href: '/omutsu', label: 'おむつの最安値' }, { href: '/milk', label: '粉ミルクの最安値' }, { href: '/sale/amazon', label: 'Amazonセールの買いライン' }]}
    />
  );
}
