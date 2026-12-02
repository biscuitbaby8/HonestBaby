import { notFound } from 'next/navigation';
import ChristmasGiftPage, { SITE_URL } from '@/src/components/ChristmasGiftPage';
import { fetchGiftData } from '@/src/lib/giftServer';
import { fetchActiveSale } from '@/src/lib/salesServer';
import { GIFT_AGES, GIFT_ITEMS, giftAgeBySlug } from '@/src/lib/giftItems';

// 年齢別のクリスマスプレゼント（/christmas/1sai など）。仕組みは docs/christmas.md。
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return GIFT_AGES.map((a) => ({ age: a.slug }));
}

export async function generateMetadata({ params }) {
  const { age: slug } = await params;
  const age = giftAgeBySlug(slug);
  if (!age) return {};
  const url = `${SITE_URL}/christmas/${age.slug}`;
  const names = GIFT_ITEMS.filter((g) => g.ages.includes(age.key)).slice(0, 4).map((g) => g.name.split('（')[0]).join('・');
  const title = `${age.title}のクリスマスプレゼント おすすめ定番｜最安値と12月の値上がりをチェック`;
  const description = `${age.title}のクリスマスプレゼントに選ばれている定番・人気のおもちゃ（${names}など）を、テーマ・予算・男の子/女の子で絞り込めます。楽天・Yahoo!の最安値を毎日更新。`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website', images: [`${SITE_URL}/logo.png`] },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function Page({ params }) {
  const { age: slug } = await params;
  const age = giftAgeBySlug(slug);
  if (!age) notFound();
  const [data, sale] = await Promise.all([fetchGiftData(), fetchActiveSale()]);
  return <ChristmasGiftPage age={age} data={data} pageUrl={`${SITE_URL}/christmas/${age.slug}`} sale={sale} />;
}
