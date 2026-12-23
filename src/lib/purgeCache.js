import { revalidatePath, revalidateTag } from 'next/cache';
import { SUPABASE_READ_TAG, STAPLE_READ_TAG, tableTag } from './supabaseServer';
import { GROUPS } from './staples';

// ページのキャッシュを捨てる処理をここに集める（サーバー専用。docs/site-quality.md「キャッシュの決まり」）。
// 捨てたページは次に開かれたときに作り直され、そのぶん ISR Writes を使う。必要な範囲だけを捨てること。

// 定番の価格を同期したあと（1日2回）。
// staplesServer.js は読んだ結果を短い間使い回すので、タグが付かないページがある。パスでも捨てる。
export function purgeStaples() {
  revalidateTag(STAPLE_READ_TAG, { expire: 0 });
  for (const p of ['/iherb', '/tanka', '/sale/amazon', '/christmas', '/api/staples-today']) revalidatePath(p);
  revalidatePath('/christmas/[age]', 'page');
  for (const base of Object.values(GROUPS).map((g) => g.path)) {
    revalidatePath(base);
    revalidatePath(`${base}/[id]`, 'page');
  }
}

// 商品の価格同期と順位づけが終わったあと（1日1回）
export function purgeProducts() {
  revalidateTag(SUPABASE_READ_TAG, { expire: 0 });
}

// 管理画面で保存したとき。その表を読むページだけを捨てる
export function purgeTables(...tables) {
  for (const t of tables) revalidateTag(tableTag(t), { expire: 0 });
}
