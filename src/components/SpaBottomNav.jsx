'use client';
import Link from 'next/link';
import { Home, Search, Tag, Sparkles, User } from 'lucide-react';
import { isChristmasSeason } from './ChristmasBanner';

// SSRページ用ボトムナビ。HonestBaby の中心（単価・買いラインの比較）を真ん中に置く（docs/site-quality.md）。
//   ホーム / 検索 / 単価（/tanka：単価で比べる品目の一覧） / 特集（季節の特設：クリスマス期間は /christmas、ほかは /sale） / マイ
// 検索・マイはアプリの画面（?tab=）。ホーム表示中はアプリが起動していないので、ページを読み直して開く（app/HomeClient.jsx）。
const hardOnHome = (e) => {
  if (typeof window === 'undefined' || window.location.pathname !== '/') return;
  const href = e.currentTarget.getAttribute('href');
  if (!href || !href.startsWith('/?')) return;
  e.preventDefault();
  window.location.href = href;
};

const item = 'flex flex-col items-center gap-1 text-[#B5AEA8] hover:text-[#7B8E76] transition-colors min-w-[48px]';
const label = 'text-[9px] font-black tracking-tighter';

export default function SpaBottomNav() {
  const feature = isChristmasSeason() ? { href: '/christmas', label: 'クリスマス' } : { href: '/sale', label: 'セール' };
  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 bg-white/90 backdrop-blur-xl border-t border-[#F4EFEB] flex items-center justify-around px-2 pb-[env(safe-area-inset-bottom)]"
      style={{ height: 'calc(4rem + env(safe-area-inset-bottom))' }}>
      <Link href="/" className={item}>
        <Home className="w-6 h-6" />
        <span className={label}>ホーム</span>
      </Link>
      <Link onClick={hardOnHome} href="/?tab=search" className={item}>
        <Search className="w-6 h-6" />
        <span className={label}>検索</span>
      </Link>
      <Link href="/tanka" aria-label="単価で比べる（おむつ・ミルクなどの1枚・100gあたり最安値）"
        className="-mt-6 flex flex-col items-center justify-center w-16 h-16 rounded-full bg-[#7B8E76] text-white shadow-lg shadow-[#7B8E76]/20 border-[4px] border-white transition-all active:scale-90">
        <Tag className="w-5 h-5" />
        <span className="text-[9px] font-black leading-none mt-0.5">単価</span>
      </Link>
      <Link href={feature.href} className={item}>
        <Sparkles className="w-6 h-6" />
        <span className={label}>{feature.label}</span>
      </Link>
      <Link onClick={hardOnHome} href="/?tab=user" className={item}>
        <User className="w-6 h-6" />
        <span className={label}>マイ</span>
      </Link>
    </nav>
  );
}
