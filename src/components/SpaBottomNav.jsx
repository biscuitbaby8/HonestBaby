'use client';
import Link from 'next/link';
import { Home, Search, Tag, TrendingDown, User } from 'lucide-react';

// SSRページ用ボトムナビ。HonestBaby の中心（単価・買いラインの比較）を真ん中に置く（docs/site-quality.md）。
//   ホーム / 検索 / 単価（/tanka：単価で比べる品目の一覧） / 値下がり（/deals） / マイ（/my：うちの定番）
// 1年中同じ並びにする（季節の特集はホームのカードと告知バーで案内する）。
// 検索はアプリの画面（?tab=search）。ホーム表示中はアプリが起動していないので、ページを読み直して開く（app/HomeClient.jsx）。
const hardOnHome = (e) => {
  if (typeof window === 'undefined' || window.location.pathname !== '/') return;
  const href = e.currentTarget.getAttribute('href');
  if (!href || !href.startsWith('/?')) return;
  e.preventDefault();
  window.location.href = href;
};

const item = 'flex flex-col items-center gap-1 text-[#B5AEA8] hover:text-[#7B8E76] transition-colors min-w-[48px]';
const label = 'text-[9px] font-black tracking-tighter';

// 下のナビは全ページで最初から見えているので、自動の先読みを切る（開いた直後に5ページ分を取りに行き、表示と回線・CPUを取り合っていた。2026-12-13）
export default function SpaBottomNav() {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 bg-white/90 backdrop-blur-xl border-t border-[#F4EFEB] flex items-center justify-around px-2 pb-[env(safe-area-inset-bottom)]"
      style={{ height: 'calc(4rem + env(safe-area-inset-bottom))' }}>
      <Link prefetch={false} href="/" className={item}>
        <Home className="w-6 h-6" />
        <span className={label}>ホーム</span>
      </Link>
      <Link prefetch={false} onClick={hardOnHome} href="/?tab=search" className={item}>
        <Search className="w-6 h-6" />
        <span className={label}>検索</span>
      </Link>
      <Link prefetch={false} href="/tanka" aria-label="単価で比べる（おむつ・ミルクなどの1枚・100gあたり最安値）"
        className="-mt-6 flex flex-col items-center justify-center w-16 h-16 rounded-full bg-[#7B8E76] text-white shadow-lg shadow-[#7B8E76]/20 border-[4px] border-white transition-all active:scale-90">
        <Tag className="w-5 h-5" />
        <span className="text-[9px] font-black leading-none mt-0.5">単価</span>
      </Link>
      <Link prefetch={false} href="/deals" className={item}>
        <TrendingDown className="w-6 h-6" />
        <span className={label}>値下がり</span>
      </Link>
      <Link prefetch={false} href="/my" className={item}>
        <User className="w-6 h-6" />
        <span className={label}>マイ</span>
      </Link>
    </nav>
  );
}
