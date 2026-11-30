// Amazonセール向け「買いライン」の計算（サーバー・クライアント共用の純粋関数）。
//
// Amazonの価格はアソシエイト規約上、公式API以外の方法で取得・表示できない
// （プログラム・ポリシー 参加要件2(b)、IPライセンス1・2(e)）。そこでAmazonの
// 価格は一切扱わず、楽天・Yahoo!の実データから「Amazonでこの金額以下なら買い」
// という目安だけを出す。読者はAmazonで見た値段をこの金額と見比べる。

// 単価 × 総数 を10円単位で切り捨てる（「以下なら買い」なので切り捨てが安全側）
export const buyPrice = (unitPrice, qty) => {
  const v = Number(unitPrice) * Number(qty);
  if (!(v > 0)) return null;
  return Math.floor(v / 10) * 10;
};

// 出品データから、よく売られている総数（入数）を多い順に最大n個選ぶ。
// 同数なら総数の小さい方（買いやすいパック）を優先する。
export function commonPacks(offers, n = 2) {
  const freq = new Map();
  for (const o of offers || []) {
    const q = Number(o.qty);
    if (!(q > 0)) continue;
    freq.set(q, (freq.get(q) || 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, n)
    .map(([q]) => q)
    .sort((a, b) => a - b);
}
