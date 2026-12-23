'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { saleLandingPath } from './SaleHeroBanner';
import { loadActiveSale } from '../lib/activeSaleClient';
import { isChristmasSeason } from './ChristmasBanner';

// セール期間中だけ、画面下（ナビの上）に出す小さな告知バー。
// 全画面を覆うポップアップはスマホ検索の評価を下げるため使わない。閉じたらそのセール中は出さない。
// ホームは大きなセールバナーがあるので出さない
const HIDE_ON = ['/', '/sale', '/sale/amazon'];
const hidden = (p) => HIDE_ON.includes(p) || p.startsWith('/christmas');

// SPA の Cookie 同意バーと同じ位置に重なるので、同意バーが出ている間は待つ
const cookieBarOpen = () => {
  try { if (localStorage.getItem('honestBabyCookieConsent') === '1') return false; } catch { /* noop */ }
  return [...document.querySelectorAll('p')].some((el) => el.textContent.includes('Cookieを使用'));
};

export default function SalePromoBar() {
  const pathname = usePathname() || '';
  const [sale, setSale] = useState(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (hidden(pathname)) return undefined;
    let alive = true;
    let timer;
    loadActiveSale()
      .then((found) => {
        // セールが無い時期は、クリスマス特集（11/20〜12/25）を案内する
        const s = found || (isChristmasSeason() ? { id: `xmas-${new Date().getFullYear()}`, xmas: true } : null);
        if (!alive || !s) return;
        try { if (localStorage.getItem(`hb_promo_closed_${s.id}`)) return; } catch { /* 保存できない環境でも表示はする */ }
        setSale(s);
        const tryShow = () => {
          if (!alive) return;
          if (cookieBarOpen()) { timer = setTimeout(tryShow, 1500); return; }
          setShow(true);
        };
        timer = setTimeout(tryShow, 1200);
      })
      .catch(() => {});
    return () => { alive = false; clearTimeout(timer); };
  }, [pathname]);

  if (!sale || hidden(pathname)) return null;
  const close = () => {
    setShow(false);
    try { localStorage.setItem(`hb_promo_closed_${sale.id}`, '1'); } catch { /* noop */ }
  };
  const isAmazon = sale.shop === 'amazon';

  return (
    <>
    {/* バーの分だけページの最後に余白を足し、最下部の本文（注意書き・リンク）がバーの下に隠れないようにする */}
    <div aria-hidden="true" style={{ height: 88 }} />
    <div
      className={`fixed inset-x-3 z-40 transition-all duration-500 ${show ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0 pointer-events-none'}`}
      // 下ナビ（高さ64px）の中央の丸ボタンが上に24px飛び出すので、それより上に置く
      style={{ bottom: 'calc(96px + env(safe-area-inset-bottom))' }}
      role="region"
      aria-label="開催中のセール"
    >
      <div className={`max-w-md mx-auto flex items-center gap-2 ${sale.xmas ? 'bg-[#2F4A2B]' : 'bg-[#232F3E]'} text-white rounded-2xl pl-4 pr-2 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.25)]`}>
        {sale.xmas ? (
          <a href="/christmas" data-cta-position="promo-bar-xmas" className="flex-1 min-w-0">
            <span className="block text-[10px] font-black text-[#C9E3C1]">クリスマス特集</span>
            <span className="block text-[13px] font-black truncate">年齢で選ぶプレゼント・最安値つき →</span>
          </a>
        ) : (
          <a href={saleLandingPath(sale)} data-cta-position="promo-bar" className="flex-1 min-w-0">
            <span className="block text-[10px] font-black text-[#FFD7A8]">{sale.shortName || sale.name} 開催中</span>
            <span className="block text-[13px] font-black truncate">{isAmazon ? 'いくら以下なら買い？早見表を見る →' : 'セールの狙い目をチェック →'}</span>
          </a>
        )}
        <button type="button" onClick={close} aria-label="閉じる" className="flex-shrink-0 w-9 h-9 rounded-full text-[#C4CAD2] hover:text-white text-lg leading-none">×</button>
      </div>
    </div>
    </>
  );
}
