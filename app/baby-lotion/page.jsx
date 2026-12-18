import StapleListHub from '@/src/components/StapleListHub';

const SITE_URL = 'https://honestbaby-care.com';
const PAGE_URL = `${SITE_URL}/baby-lotion`;
const TITLE = 'ベビーローション・保湿ミルクの最安値｜アロベビー・ママ&キッズ・アトピタ・ミノンを100mlあたりで毎日比較';
const DESC = 'アロベビー ミルクローション、ママ&キッズ ベビーミルキーローション、アトピタ 保湿全身ミルキィローション、ミノン ベビー全身保湿ミルクを100mlあたりの単価で比較。楽天市場とYahoo!ショッピングの最安を毎日更新しています。';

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
  { q: '100mlあたりの単価はどう計算していますか？', a: '販売価格（税込）を、合計の容量で割って100ml分に直しています。「380ml×2本」は760mlとして計算します。容量がグラム表記の商品（クリーム・一部の詰め替え）は比較から外しています。' },
  { q: '単価が安いローションを選べばよいですか？', a: '保湿力や使用感は銘柄ごとに違います。乾燥が気になる時期や部位は保湿力の高いもの、全身にたっぷり使うものは単価の安いものと、使い分けると結果的に安く済みます。肌トラブルがある場合は小児科・皮膚科に相談してください。' },
  { q: 'お試しサイズやギフトセットは入っていますか？', a: '容量の少ないお試しサイズ、ギフトセット、日焼け止めなどの別商品は、単価を比べる対象から外しています。' },
];

export default function Page() {
  return (
    <StapleListHub
      group="hoshitsu"
      title="ベビーローション・保湿ミルク100mlあたりの最安値ランキング"
      lead="ベビーローションは120ml・150ml・300ml・380mlと容量がばらばらで、値段だけでは比べられません。楽天市場とYahoo!ショッピングの出品を毎日チェックし、100mlあたりの単価が安い順に並べました。"
      faq={FAQ}
      links={[{ href: '/baby-soap', label: 'ベビーソープ詰め替えの最安値' }, { href: '/omutsu', label: 'おむつの最安値' }, { href: '/sale/amazon', label: 'Amazonセールの買いライン' }]}
    />
  );
}
