import { supabaseCached } from './supabaseServer';

// ブランドごとの代表商品の数を [{ name, count }] で返す（商品数の多い順）。
// /brand（一覧）・トップページ・sitemap で共用する。
// DB のビュー brand_counts で数える（2026-12-13）。以前は products の brand 列を丸ごと読んで数えていたが、
// PostgREST は1回1,000行までなので、代表商品3,756件のうち先頭1,000件しか数えておらず、件数もブランドの一覧も欠けていた。
// 代表商品のみを数える。重複（非代表）を含めるとブランドページの実際の掲載件数と食い違うため。
export async function fetchBrandCounts() {
  try {
    const { data } = await supabaseCached.from('brand_counts').select('name, count').limit(1000);
    return (data || [])
      .filter((r) => r.name)
      .map((r) => ({ name: r.name, count: Number(r.count) }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));
  } catch {
    return [];
  }
}
