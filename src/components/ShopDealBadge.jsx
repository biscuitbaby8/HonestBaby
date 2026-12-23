'use client';
import { useEffect, useState } from 'react';
import { getShopBadge, getTodayDeals } from '../lib/sales';
import { loadActiveSale } from '../lib/activeSaleClient';

// ショップ行の「本日5と0のつく日」「◯◯開催中！」バッジ。
// 商品ページは CDN に24時間以上残るので、サーバーで描くと翌日も「本日」と出てしまう。必ずブラウザで判定する。
export default function ShopDealBadge({ shopName }) {
  const [badge, setBadge] = useState(null);
  useEffect(() => {
    let alive = true;
    loadActiveSale().then((sale) => { if (alive) setBadge(getShopBadge(sale, getTodayDeals(), shopName)); });
    return () => { alive = false; };
  }, [shopName]);
  if (!badge) return null;
  return (
    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap border ${
      badge.kind === 'sale' ? 'bg-white border-[#E8894A] text-[#E8894A]' : 'bg-[#FFF9E6] border-[#F2E3AE] text-[#B8933D]'
    }`}>
      {badge.label}
    </span>
  );
}
