'use client';
// 「うちの定番」：よく買う定番（おむつのサイズ・ミルクの銘柄など）を端末に保存する。ログイン不要。
// localStorage が使えない環境（プライベートブラウズ等）では保存できないだけで、ページは普通に動く。
export const MY_KEY = 'hb_my_staples';
export const MY_MAX = 5;
export const MY_EVENT = 'hb-my-staples';

export function readMy() {
  try {
    const v = JSON.parse(localStorage.getItem(MY_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MY_MAX) : [];
  } catch {
    return [];
  }
}

export function writeMy(ids) {
  try {
    localStorage.setItem(MY_KEY, JSON.stringify(ids.slice(0, MY_MAX)));
    window.dispatchEvent(new Event(MY_EVENT));
    return true;
  } catch {
    return false;
  }
}

// ポイント還元率（%）。買いライン早見表の計算機（BuylineRebate）と同じ保存先を使い、1か所で入れれば両方に効く。
//   r: 楽天の還元率 / y: Yahoo!の還元率（未設定なら r と同じ） / d: Amazonの割引率（早見表だけで使う）
export const RATE_KEY = 'hb_buyline_rebate';
export const RATE_EVENT = 'hb-rates';
const clampRate = (v) => Math.min(50, Math.max(0, Number(v) || 0));

export function readRates() {
  try {
    const v = JSON.parse(localStorage.getItem(RATE_KEY) || 'null') || {};
    const r = clampRate(v.r);
    return { r, y: v.y == null ? r : clampRate(v.y), d: clampRate(v.d) };
  } catch {
    return { r: 0, y: 0, d: 0 };
  }
}

export function writeRates(patch) {
  try {
    const cur = JSON.parse(localStorage.getItem(RATE_KEY) || 'null') || {};
    const next = { ...cur, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, clampRate(v)])) };
    localStorage.setItem(RATE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(RATE_EVENT));
  } catch { /* 保存できない環境では毎回0から */ }
}
