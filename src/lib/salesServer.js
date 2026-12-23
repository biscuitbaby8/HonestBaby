// サーバー専用: sales テーブルから開催中セールを取得する。
// （クライアントは supabase anon クライアントで直接 select する）
// セールの一覧は24時間持ち、管理画面で保存したときに捨てる（db-sales タグ）
import { supabaseCached as supabaseServer, expirePageIn } from './supabaseServer';
import { normalizeSaleRow, pickActiveSale, saleExpiresIn } from './sales';

export async function fetchActiveSale() {
  try {
    const { data } = await supabaseServer
      .from('sales')
      .select('*')
      .order('start_at', { ascending: false })
      .limit(20);
    const sales = (data || []).map(normalizeSaleRow);
    // 開始・本番・終了の時刻をまたいだら、このページを作り直す（開催中は「あと◯日」のため1時間ごと）
    const sec = saleExpiresIn(sales);
    if (sec) await expirePageIn(sec);
    return pickActiveSale(sales);
  } catch {
    return null;
  }
}
