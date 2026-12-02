import ChristmasGiftPage, { SITE_URL } from '@/src/components/ChristmasGiftPage';
import { fetchGiftData } from '@/src/lib/giftServer';
import { fetchActiveSale } from '@/src/lib/salesServer';

// クリスマスプレゼント特設ページ（入口）。仕組みは docs/christmas.md。
export const revalidate = 3600;

const PAGE_URL = `${SITE_URL}/christmas`;
const TITLE = 'クリスマスプレゼント 年齢別おすすめ｜0歳〜8歳の定番おもちゃを最安値で比較';
const DESC = '0歳・1歳・2歳・3歳・4〜5歳・6〜8歳のクリスマスプレゼントに、定番・人気のおもちゃを年齢・テーマ（知育・ブロック・乗り物・ごっこ遊び・恐竜など）・予算で選べます。楽天・Yahoo!の最安値と12月の値上がりを毎日チェック。';

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: TITLE, description: DESC, url: PAGE_URL, type: 'website', images: [`${SITE_URL}/logo.png`] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
};

export default async function Page() {
  const [data, sale] = await Promise.all([fetchGiftData(), fetchActiveSale()]);
  return <ChristmasGiftPage age={null} data={data} pageUrl={PAGE_URL} sale={sale} />;
}
