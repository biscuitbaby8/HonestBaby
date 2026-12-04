'use client';
import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';

const App = dynamic(() => import('../src/App'), { ssr: false });

// ホーム `/` はサーバーで描画した「底値チェッカー」のページ（children）をそのまま使う。
//
// 以前はアプリ（src/App.jsx）が起動すると、全商品（約5,000件・1.7MB）を読み終えるまで「LOADING」になり、
// スマホの4Gで約16秒かかっていた（2026-12 実測。外部の評価でも指摘）。HonestBaby の中心を単価・買いラインの
// 比較に絞る方針（docs/site-quality.md）に合わせ、ホームではアプリを起動しない。
// アプリは「検索」「マイページ」などアプリの画面を指定して来たとき（?tab= / ?q=）だけ起動する。
//
// 法的ページなど（children なし）は、これまで通りアプリで表示する。
const APP_TABS = ['search', 'ai', 'gift', 'user', 'articles', 'heart'];

export default function HomeClient({ children }) {
  const hasSSR = children != null;
  const [mounted, setMounted] = useState(false);
  const [useApp, setUseApp] = useState(!hasSSR);

  useEffect(() => {
    setMounted(true);
    if (!hasSSR) return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if ((tab && APP_TABS.includes(tab)) || params.get('q')) setUseApp(true);
  }, [hasSSR]);

  if (!useApp) return children;

  return (
    <>
      {!mounted && (
        <div className="fixed inset-0 z-50 bg-[#FFFDFB] flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-[#F2ABAC]/20 border-t-[#F2ABAC] rounded-full animate-spin"></div>
        </div>
      )}
      {mounted && <App />}
    </>
  );
}
