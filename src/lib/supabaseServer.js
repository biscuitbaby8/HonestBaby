import { createClient } from '@supabase/supabase-js';

// サーバー専用 Supabase クライアント（読み取り用）。
// SSR ページ（app/category, app/product）から商品データを取得する。
// service key が無ければ anon key にフォールバック。

const url =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://placeholder.supabase.co';

const key =
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'placeholder_key';

// Vercelの関数タイムアウト（10s）より短い8sでフェッチを打ち切る
const fetchWithTimeout = (input, init = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  return fetch(input, { ...init, signal: controller.signal }).finally(() =>
    clearTimeout(timer)
  );
};

export const supabaseServer = createClient(url, key, {
  auth: { persistSession: false },
  global: { fetch: fetchWithTimeout },
});

// 開くたびに読むクライアント（データキャッシュを使わない）。
// 商品・カテゴリ・ブランドのように「都度作成＋Vercel CDN に24時間」で配るページ用（next.config.mjs の CDN_PAGES）。
// CDN が使い回しを受け持つので、データキャッシュにも書くと二重になる（同じ商品が1日に2回読まれることはほぼ無い）。
export const supabaseFresh = createClient(url, key, {
  auth: { persistSession: false },
  global: { fetch: (input, init = {}) => fetchWithTimeout(input, { ...init, cache: 'no-store' }) },
});

// ページ表示用の「読み取り専用・キャッシュつき」クライアント。docs/site-quality.md「キャッシュの決まり」
// 同じ問い合わせ（GET）の結果を Vercel のデータキャッシュに保存し、タグで捨てる。
//   supabaseCached  … 商品・記事など。24時間。毎朝 rebuild-home-score の最後に捨てる（SUPABASE_READ_TAG）
//   supabaseStaples … 定番の出品表。12時間。定番の同期のあと1日2回捨てる（STAPLE_READ_TAG）
// 読み込みの revalidate は、それを使うページの作り直し間隔の上限にもなる（短くするとページの ISR Writes が増える）。
// 書き込みや、最新値が必要な cron では使わないこと（supabaseServer を使う）。
export const SUPABASE_READ_TAG = 'supabase-read';
export const STAPLE_READ_TAG = 'staple-read';
export const READ_REVALIDATE = 86400;
export const STAPLE_REVALIDATE = 43200;
// 表ごとのタグ。管理画面の保存では、その表を読むページだけを作り直す
export const tableTag = (table) => `db-${table}`;

const cachedFetch = (revalidate, tag) => async (input, init = {}) => {
  const method = (init.method || 'GET').toUpperCase();
  if (method !== 'GET') return fetchWithTimeout(input, init);
  const table = new URL(typeof input === 'string' ? input : input.url || String(input)).pathname.split('/').pop();
  const tags = [tag, tableTag(table)];
  try {
    const res = await fetchWithTimeout(input, { ...init, next: { revalidate, tags } });
    if (res.status < 500) return res;
  } catch { /* 下でやり直す */ }
  // 読めなかったときは1度だけやり直す。revalidate を60秒にしておくと、それも失敗して中身が欠けたページになっても、
  // 1分後に作り直される（長いキャッシュのまま欠けたページが丸1日残るのを防ぐ）。
  return fetchWithTimeout(input, { ...init, next: { revalidate: 60, tags } });
};

export const supabaseCached = createClient(url, key, {
  auth: { persistSession: false },
  global: { fetch: cachedFetch(READ_REVALIDATE, SUPABASE_READ_TAG) },
});

// 定番の出品表（staple_offers / staple_history）専用。この2つの表は1日2回の同期でしか変わらない。
export const supabaseStaples = createClient(url, key, {
  auth: { persistSession: false },
  global: { fetch: cachedFetch(STAPLE_REVALIDATE, STAPLE_READ_TAG) },
});

// いま作っているページを、指定した秒数のあとに作り直させる（ページの revalidate より短いときだけ効く）。
// 短い revalidate の読み込みを1つ混ぜると、そのページの期限もそこまで縮む（Next.js の仕様）。
// セールの開始・終了や日付の変わり目のように、変わる時刻が分かっている表示に使う。
export async function expirePageIn(seconds) {
  const revalidate = Math.max(60, Math.ceil(seconds));
  try {
    await fetchWithTimeout(`${url}/rest/v1/sales?select=id&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate, tags: [tableTag('sales')] },
    });
  } catch { /* 期限が縮まないだけなので、表示は続ける */ }
}
