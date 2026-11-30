import { fetchActiveSale } from '@/src/lib/salesServer';

// 開催中セール（告知バー用）。公開情報のみ返し、CDN で10分キャッシュする。
export const revalidate = 600;

export async function GET() {
  const sale = await fetchActiveSale();
  const body = sale
    ? { sale: { id: sale.id, shop: sale.shop, name: sale.name, shortName: sale.shortName, end: sale.end, mainStart: sale.mainStart } }
    : { sale: null };
  return Response.json(body, { headers: { 'Cache-Control': 's-maxage=600, stale-while-revalidate=3600' } });
}
