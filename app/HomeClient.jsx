'use client';
import dynamic from 'next/dynamic';
import { useState, useEffect, useCallback } from 'react';

const App = dynamic(() => import('../src/App'), { ssr: false });

// SSR(children)はクローラー＆初期表示用。アプリ(App)はクライアントでのみ起動する。
//
// ホーム（children あり）：アプリは全商品（約5,000件・1.7MB）を読み込むまで「LOADING」しか出せず、
// スマホの4G回線では約16秒かかっていた（2026-12 実測）。外部の評価でも「トップがLoadingのまま」と指摘された。
// そこで、アプリが商品を読み終えるまではSSRのホーム（本文・リンク入り）をそのまま見せ、アプリは裏で隠して起動する。
// 読み終えた時点でまだ画面の上の方にいれば、アプリの表示に切り替える。下までスクロールして読んでいる最中なら
// 切り替えない（読んでいる画面が突然入れ替わらないように）。SSRのホームもリンクで全ページに行ける。
//
// 法的ページなど（children なし）：これまで通り、起動までスプラッシュを見せてアプリを表示する。
const SWAP_MAX_SCROLL = 150;

export default function HomeClient({ children }) {
  const hasSSR = children != null;
  const [mounted, setMounted] = useState(false);
  const [showApp, setShowApp] = useState(false);
  useEffect(() => {
    setMounted(true);
    // ?tab=search などアプリの画面を指定して来たときは、SSRではなくすぐアプリを出す
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if ((tab && tab !== 'home') || params.get('q')) setShowApp(true);
  }, []);

  const onReady = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (window.scrollY <= SWAP_MAX_SCROLL) setShowApp(true);
  }, []);

  if (!hasSSR) {
    return (
      <>
        {!mounted && (
          <div className="fixed inset-0 z-50 bg-[#FFFDFB] flex items-center justify-center">
            <div className="w-10 h-10 border-4 border-[#F2ABAC]/20 border-t-[#F2ABAC] rounded-full animate-spin"></div>
          </div>
        )}
        <App />
      </>
    );
  }

  return (
    <>
      {!showApp && children}
      {mounted && (
        <div style={showApp ? undefined : { display: 'none' }} aria-hidden={showApp ? undefined : true}>
          <App onReady={onReady} />
        </div>
      )}
    </>
  );
}
