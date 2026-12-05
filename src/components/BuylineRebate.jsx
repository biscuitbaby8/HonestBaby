'use client';
import { useEffect, useState } from 'react';

// 買いライン早見表の「実質で比べる」計算機。
// 買いラインは楽天・Yahoo!の表示価格で計算しているので、ポイント還元やAmazon定期おトク便の割引を
// 入れると実際の損得が変わる。読者が自分の還元率・割引率を入れると、ページ上の買いライン（data-buy）を
// 「Amazonの表示価格がこれ以下なら、還元・割引込みでも得」という金額に置き換える。
//   楽天で買う実質 = 楽天価格 × (1 − 還元率)
//   Amazonで買う実質 = Amazon価格 × (1 − 割引率)
//   → Amazon価格 ≤ 楽天価格 × (1 − 還元率) ÷ (1 − 割引率) なら Amazon が得
// 入力値は本人のブラウザにだけ覚える（localStorage。使えない環境でも動く）。
const KEY = 'hb_buyline_rebate';
const clamp = (v, max) => Math.min(max, Math.max(0, Number(v) || 0));
const fmt = (v) => `¥${v.toLocaleString()}`;

export default function BuylineRebate() {
  const [rebate, setRebate] = useState(0);
  const [discount, setDiscount] = useState(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved) { setRebate(clamp(saved.r, 50)); setDiscount(clamp(saved.d, 50)); }
    } catch { /* 保存できない環境では毎回0から */ }
  }, []);

  useEffect(() => {
    const factor = (1 - rebate / 100) / (1 - discount / 100);
    document.querySelectorAll('[data-buy]').forEach((el) => {
      const base = Number(el.getAttribute('data-buy'));
      if (!(base > 0)) return;
      const v = factor === 1 ? base : Math.floor((base * factor) / 10) * 10;
      el.textContent = fmt(v);
      el.style.textDecoration = factor === 1 ? '' : 'underline';
      el.style.textDecorationColor = factor === 1 ? '' : '#FF9F43';
    });
    // うちの定番（/my）で入れた Yahoo!の還元率（y）などを消さないよう、上書きではなく足し合わせる
    try { const cur = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; localStorage.setItem(KEY, JSON.stringify({ ...cur, r: rebate, d: discount })); } catch { /* noop */ }
  }, [rebate, discount]);

  const on = rebate > 0 || discount > 0;
  const input = 'w-16 rounded-lg border border-[#E8E1DC] bg-white px-2 py-2 text-right text-sm font-black text-[#3F3434]';

  return (
    <details className="mb-3 bg-white border border-[#F4EFEB] rounded-2xl px-4 py-3" open={on || undefined}>
      <summary className="text-[13px] font-black cursor-pointer text-[#3F3434]">
        ポイント・定期便込みの「実質」で比べる{on && <span className="ml-2 text-[11px] text-[#8A4B00]">（反映中）</span>}
      </summary>
      <div className="mt-3 space-y-2.5 text-[12px] font-bold text-[#5A4C4C]">
        <label className="flex items-center justify-between gap-3">
          <span>楽天・Yahoo!のポイント還元率</span>
          <span className="flex items-center gap-1">
            <input type="number" inputMode="decimal" min="0" max="50" step="1" value={rebate} onChange={(e) => setRebate(clamp(e.target.value, 50))} className={input} aria-label="楽天・Yahoo!のポイント還元率（%）" />%
          </span>
        </label>
        <label className="flex items-center justify-between gap-3">
          <span>Amazonの割引（定期おトク便・クーポン）</span>
          <span className="flex items-center gap-1">
            <input type="number" inputMode="decimal" min="0" max="50" step="1" value={discount} onChange={(e) => setDiscount(clamp(e.target.value, 50))} className={input} aria-label="Amazonの割引率（%）" />%
          </span>
        </label>
        <p className="text-[11px] leading-relaxed text-[#6F6363]">
          入れると、このページの買いラインが「Amazonの<b>表示価格</b>がこれ以下なら、還元・割引を入れても得」という金額に変わります（オレンジの下線）。
          例：楽天でポイント10%還元なら買いラインは1割下がり、Amazonで定期おトク便10%オフが使えるなら1割上がります。
        </p>
        {on && (
          <button type="button" onClick={() => { setRebate(0); setDiscount(0); }} className="text-[11px] font-black text-[#3F5A3A] underline">
            元の買いライン（表示価格どうし）に戻す
          </button>
        )}
      </div>
    </details>
  );
}
