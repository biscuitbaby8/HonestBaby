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

// 商品名から「62枚×4袋」のような入数表記を読み取る。総数(qty)と一致したものだけ採用する。
// 商品名の書き方はショップごとにばらばら（「46枚×4パック」「50枚【4個セット】」
// 「76枚×8個入り×4パック」「800g 2缶」など）なので、1個あたりの量と個数の候補を
// 全部拾って、かけ算が総数に一致する組み合わせを探す。読めなければ null。
const PER_G = /(\d{1,4}(?:\.\d+)?)\s*(枚|g|ml|錠)/g;
const MUL_G = /[×xX✕＊*]\s*(\d{1,3})\s*(袋|個|パック|缶|箱|本|コ|セット|P|p)?/g;
const CNT_G = /(\d{1,3})\s*(袋|個|パック|缶|箱|本|コ)/g;
const WORDS = new Set(['袋', '個', 'パック', '缶', '箱', '本']);
const DEFAULT_WORD = { g: '缶', ml: '本', 錠: '箱', 枚: '袋' };
export function parsePackLabel(name, qty) {
  const n = String(name || '').normalize('NFKC').replace(/mL|ML|Ml/g, 'ml');
  const q = Number(qty);
  if (!(q > 0)) return null;
  const pers = [...n.matchAll(PER_G)].map((m) => ({ v: Number(m[1]), u: m[2] }));
  const muls = [
    ...[...n.matchAll(MUL_G)].map((m) => ({ v: Number(m[1]), w: m[2] })),
    ...[...n.matchAll(CNT_G)].map((m) => ({ v: Number(m[1]), w: m[2] })),
  ].filter((m) => m.v > 0);
  const word = (u, ws) => {
    const w = ws.map((x) => (x === 'コ' ? '個' : x)).find((x) => WORDS.has(x));
    return w || DEFAULT_WORD[u] || '袋';
  };
  const eq = (a) => Math.abs(a - q) < 0.5;
  for (const p of pers) {
    if (p.v >= q) continue;
    for (const a of muls) {
      if (eq(p.v * a.v)) return `${p.v}${p.u}×${a.v}${word(p.u, [a.w])}`;
    }
    for (let i = 0; i < muls.length; i++) {
      for (let j = i + 1; j < muls.length; j++) {
        const c = muls[i].v * muls[j].v;
        if (muls[i].v > 1 && muls[j].v > 1 && eq(p.v * c)) return `${p.v}${p.u}×${c}${word(p.u, [muls[i].w, muls[j].w])}`;
      }
    }
  }
  const single = pers.find((p) => eq(p.v));
  if (single && !muls.some((m) => m.v > 1)) return `${single.v}${single.u}×1${DEFAULT_WORD[single.u] || '袋'}`;
  return null;
}

// 同じ総数の出品の商品名から、最も多く読み取れた入数表記を返す
export function packLabelFor(offers, qty) {
  const votes = new Map();
  for (const o of offers || []) {
    if (Math.abs(Number(o.qty) - Number(qty)) >= 0.5) continue;
    const label = parsePackLabel(o.item_name, qty);
    if (label) votes.set(label, (votes.get(label) || 0) + 1);
  }
  return [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}
