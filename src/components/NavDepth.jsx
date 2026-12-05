'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// サイト内でページを移った回数を、このタブの sessionStorage に数える（BackButton が「1つ前に戻れるか」を判断するため）。
// next/link のページ移動では document.referrer が変わらないので、referrer だけでは「サイト内から来た」と分からない。
export const NAV_DEPTH_KEY = 'hb_nav_depth';

export default function NavDepth() {
  const pathname = usePathname();
  useEffect(() => {
    try {
      const prev = sessionStorage.getItem('hb_nav_last');
      if (prev && prev !== pathname) {
        sessionStorage.setItem(NAV_DEPTH_KEY, String((Number(sessionStorage.getItem(NAV_DEPTH_KEY)) || 0) + 1));
      }
      sessionStorage.setItem('hb_nav_last', pathname);
    } catch { /* 保存できない環境では referrer だけで判断する */ }
  }, [pathname]);
  return null;
}
