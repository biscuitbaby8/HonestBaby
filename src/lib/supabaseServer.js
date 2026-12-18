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

// ページ表示用の「読み取り専用・キャッシュつき」クライアント。
// 同じ問い合わせ（GET）の結果を Vercel のデータキャッシュに1時間保存し、
// 多数のページが同じ表を読むときも Supabase への通信は1時間に1回で済むようにする。
// Supabase 無料枠の転送量（egress）超過を防ぐため（2026-12 に定番の出品表の
// 全件読み込みが1日約1,100回あり、枠を使い切って停止した）。
// 書き込みや、最新値が必要な cron では使わないこと（supabaseServer を使う）。
export const SUPABASE_READ_TAG = 'supabase-read';

const cachedFetch = (input, init = {}) => {
  const method = (init.method || 'GET').toUpperCase();
  if (method !== 'GET') return fetchWithTimeout(input, init);
  return fetchWithTimeout(input, {
    ...init,
    next: { revalidate: 3600, tags: [SUPABASE_READ_TAG] },
  });
};

export const supabaseCached = createClient(url, key, {
  auth: { persistSession: false },
  global: { fetch: cachedFetch },
});

// 定番の出品表（staple_offers / staple_history）専用の、長く持つキャッシュつきクライアント。
// この2つの表は1日2回の価格同期（sync-staples）でしか変わらず、同期の最後に
// revalidateTag(SUPABASE_READ_TAG) で必ず捨てられるので、1時間ごとに読み直す必要がない。
// 12時間持たせると、Supabase の転送量と Vercel の ISR Writes（ページの作り直し）が減る（2026-12-18、docs/staples.md）。
// products など他の表には使わないこと（そちらは別の cron が1日に何度も更新する）。
export const STAPLE_REVALIDATE = 43200;

const stapleFetch = (input, init = {}) => {
  const method = (init.method || 'GET').toUpperCase();
  if (method !== 'GET') return fetchWithTimeout(input, init);
  return fetchWithTimeout(input, {
    ...init,
    next: { revalidate: STAPLE_REVALIDATE, tags: [SUPABASE_READ_TAG] },
  });
};

export const supabaseStaples = createClient(url, key, {
  auth: { persistSession: false },
  global: { fetch: stapleFetch },
});
