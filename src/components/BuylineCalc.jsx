'use client';
import { useState } from 'react';
import { buyPrice } from '../lib/buyline';

// 表にない入数のパック用：商品と総数を入れると買いラインを計算する。
// items: [{ id, name, unitLabel('枚'|'g'), today(1単位あたり), low(1単位あたり|null) }]
export default function BuylineCalc({ items }) {
  const [id, setId] = useState(items[0]?.id || '');
  const [qty, setQty] = useState('');
  const item = items.find((i) => i.id === id);
  const q = Number(qty);
  const buy = item && q > 0 ? buyPrice(item.today, q) : null;
  const chance = item && item.low && item.low < item.today && q > 0 ? buyPrice(item.low, q) : null;

  return (
    <div className="bg-white rounded-2xl border border-[#F4EFEB] p-4 space-y-3">
      <label className="block text-xs font-black">
        商品
        <select
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-[#E8E1DC] bg-white px-3 py-3 text-sm font-bold text-[#5A4C4C]"
        >
          {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </label>
      <label className="block text-xs font-black">
        総数（{item?.unitLabel || '枚'}）
        <input
          type="number"
          inputMode="numeric"
          min="1"
          value={qty}
          onChange={(e) => setQty(e.target.value.slice(0, 6))}
          placeholder={item?.unitLabel === 'g' ? '例：1640' : item?.unitLabel === 'ml' ? '例：1600' : '例：174'}
          className="mt-1.5 w-full rounded-xl border border-[#E8E1DC] bg-white px-3 py-3 text-base font-bold text-[#5A4C4C]"
        />
      </label>
      <div className="grid grid-cols-2 gap-2" aria-live="polite">
        <div className="rounded-xl bg-[#F5F6F8] border border-[#DDE1E6] p-3">
          <p className="text-[10px] font-black text-[#232F3E]">買いライン</p>
          <p className="text-lg font-black text-[#232F3E]">{buy ? `¥${buy.toLocaleString()}` : '—'}</p>
        </div>
        <div className="rounded-xl bg-[#EEF3EC] p-3">
          <p className="text-[10px] font-black text-[#2F4A2B]">大チャンス</p>
          <p className="text-lg font-black text-[#2F4A2B]">{chance ? `¥${chance.toLocaleString()}` : '—'}</p>
        </div>
      </div>
    </div>
  );
}
