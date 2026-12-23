import { diagnoseAmazonApi } from '@/lib/amazonApi';
import { checkRateLimit } from '@/lib/rateLimit';

// Amazon Creators API の利用資格の確認。商品や価格は返さない（docs/staples.md「Amazon の扱い」）。
//   GET /api/amazon           … { eligible } だけ（週次点検用。6時間は同じ答えを使い回す）
//   GET /api/amazon?diag=1    … くわしい診断（管理者。パスワードは x-admin-pass ヘッダーで送る）
let last = { at: 0, eligible: false };

export async function GET(request) {
  const limited = checkRateLimit(request, { limit: 30, windowMs: 5 * 60 * 1000, prefix: 'amazon-eligible' });
  if (limited) return limited;

  if (new URL(request.url).searchParams.get('diag') === '1') {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected || request.headers.get('x-admin-pass') !== expected) {
      return Response.json({ error: 'unauthorized' }, { status: 401 });
    }
    return Response.json(await diagnoseAmazonApi(), { headers: { 'Cache-Control': 'no-store' } });
  }

  if (Date.now() - last.at > 6 * 60 * 60 * 1000) {
    last = { at: Date.now(), eligible: (await diagnoseAmazonApi()).eligible };
  }
  return Response.json({ eligible: last.eligible }, { headers: { 'Cache-Control': 's-maxage=21600' } });
}
