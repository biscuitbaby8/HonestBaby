// 開催中セールをブラウザから読む（/api/active-sale、CDN 10分）。
// 告知バーと商品ページのバッジで同じ結果を使い、1ページで1度しか取りに行かない。
let at = 0;
let promise = null;
export function loadActiveSale() {
  if (promise && Date.now() - at < 10 * 60 * 1000) return promise;
  at = Date.now();
  promise = fetch('/api/active-sale').then((r) => r.json()).then(({ sale }) => sale || null)
    .catch(() => { promise = null; return null; });
  return promise;
}
