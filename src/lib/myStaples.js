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
