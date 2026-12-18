import { notFound } from 'next/navigation';
import { getStaple, staplesOf } from '@/src/lib/staples';
import StapleDetail, { buildStapleMetadata } from '@/src/components/StapleDetail';

const GROUP = 'oshirifuki';

// 定番の出品表だけを読むページ。価格同期（1日2回）の最後に作り直されるので、時間での作り直しは12時間にする（docs/staples.md）。
export const revalidate = 43200;
export const dynamicParams = false;

export function generateStaticParams() {
  return staplesOf(GROUP).map((s) => ({ id: s.id }));
}

const find = (id) => {
  const s = getStaple(id);
  return s && s.group === GROUP ? s : null;
};

export async function generateMetadata({ params }) {
  const { id } = await params;
  return buildStapleMetadata(find(id));
}

export default async function Page({ params }) {
  const { id } = await params;
  const staple = find(id);
  if (!staple) notFound();
  return <StapleDetail staple={staple} />;
}
