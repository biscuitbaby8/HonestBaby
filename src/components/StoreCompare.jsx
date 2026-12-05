'use client';
import { useState } from 'react';

// 店頭比較チェッカー：ドラッグストアなどの値段と入数を入れると、ネットの最安（送料無料）と1枚・100gあたりで比べる。
// unit: ネット最安の1単位あたり（円/枚・円/g・円/ml・円/錠）、scale: 表示の単位（100gあたりなら100）
export default function StoreCompare({ unit, scale = 1, decimals = 1, per, qtyUnit }) {
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('');
  const p = Number(price);
  const q = Number(qty);
  // 差は表示の桁に丸めた単価どうしで出す（見た目の引き算と合わせる）
  const round = (v) => Number((v * scale).toFixed(decimals)) / scale;
  const store = p > 0 && q > 0 ? round(p / q) : null;
  const fmt = (v) => `¥${(v * scale).toFixed(decimals)}`;
  const input = 'w-full rounded-xl border border-[#E8E1DC] bg-white px-3 py-2.5 text-right text-[15px] font-black text-[#3F3434]';
  let result = null;
  if (store) {
    const diff = store - round(unit);
    const pct = Math.abs(diff) / round(unit) * 100;
    result = Math.abs(pct) < 2
      ? { tone: 'text-[#5A4C4C]', text: `ほぼ同じです（店頭 ${fmt(store)}/${per}・ネット ${fmt(unit)}/${per}）。近くで買えるなら店頭で十分です。` }
      : diff < 0
        ? { tone: 'text-[#2F6B3A]', text: `店頭のほうが ${fmt(-diff)}/${per} 安い（約${pct.toFixed(0)}%）。今日は店頭で買うのがおすすめです。` }
        : { tone: 'text-[#B5541C]', text: `ネットのほうが ${fmt(diff)}/${per} 安い（約${pct.toFixed(0)}%）。店頭 ${fmt(store)}/${per} に対し、ネットの最安は ${fmt(unit)}/${per}（送料無料）です。` };
  }
  return (
    <details className="mb-6 bg-white border border-[#F4EFEB] rounded-2xl px-4 py-3">
      <summary className="text-[13px] font-black cursor-pointer text-[#3F3434]">お店の値段と比べる（店頭比較）</summary>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-bold text-[#6F6363]">
        <label>店頭の値段（円）<input type="number" inputMode="numeric" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className={input} placeholder="1480" /></label>
        <label>入数（{qtyUnit}）<input type="number" inputMode="numeric" min="0" value={qty} onChange={(e) => setQty(e.target.value)} className={input} placeholder="62" /></label>
      </div>
      {result
        ? <p className={`mt-3 text-[13px] font-black leading-relaxed ${result.tone}`}>{result.text}</p>
        : <p className="mt-3 text-[11px] font-bold text-[#8E8282]">ドラッグストアのチラシや棚の値段を入れると、ネットの最安と{per}あたりで比べます。</p>}
    </details>
  );
}
