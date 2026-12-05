'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Pin, X, Share, MoreVertical } from 'lucide-react';
import { readMy, writeMy, MY_EVENT } from '@/src/lib/myStaples';

// 「うちの定番」：端末に保存したピン留め（よく買うおむつのサイズ・ミルクの銘柄など）の今日の最安と相場の目安。
// ホームの一番上（variant="home"）と マイ（/my、variant="page"：外すボタン付き）で使う。docs/site-quality.md
// 価格は /api/staples-today（CDN で30分キャッシュ）から読む。
const MALL = { rakuten: '楽天', yahoo: 'Yahoo!' };
const BADGE = {
  buy: { cls: 'bg-[#E3F1E1] text-[#2F6B3A]', label: (d) => `30日の相場より${d}安い・買い時` },
  normal: { cls: 'bg-[#F4EFEB] text-[#6F6363]', label: () => 'いつもの相場' },
  high: { cls: 'bg-[#FBE9DD] text-[#B5541C]', label: (d) => `相場より${d}高め` },
};
const A2HS_KEY = 'hb_a2hs_closed';

function A2HSGuide() {
  const [show, setShow] = useState(false);
  const [os, setOs] = useState('other');
  const [prompt, setPrompt] = useState(null);
  useEffect(() => {
    let closed = false;
    try { closed = !!localStorage.getItem(A2HS_KEY); } catch { /* noop */ }
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone;
    if (closed || standalone) return undefined;
    const ua = navigator.userAgent;
    setOs(/iPhone|iPad|iPod/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : 'other');
    if (!/iPhone|iPad|iPod|Android/.test(ua)) return undefined;
    setShow(true);
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);
  if (!show) return null;
  const close = () => { setShow(false); try { localStorage.setItem(A2HS_KEY, '1'); } catch { /* noop */ } };
  return (
    <div className="mt-2.5 flex items-start gap-2 bg-[#F3F7F1] border border-[#DCE6D8] rounded-2xl px-3.5 py-3">
      <div className="flex-1 min-w-0 text-[11.5px] font-bold leading-relaxed text-[#3F5A3A]">
        <p className="font-black text-[12.5px]">ホーム画面に置いておくと、1タップで今日の最安を見られます</p>
        {os === 'ios' && <p className="mt-0.5">Safari の <Share className="inline w-3.5 h-3.5 -mt-0.5" aria-label="共有" /> 共有ボタン →「ホーム画面に追加」</p>}
        {os === 'android' && !prompt && <p className="mt-0.5">Chrome の <MoreVertical className="inline w-3.5 h-3.5 -mt-0.5" aria-label="メニュー" /> メニュー →「ホーム画面に追加」</p>}
        {os === 'android' && prompt && (
          <button type="button" onClick={async () => { prompt.prompt(); await prompt.userChoice.catch(() => null); close(); }}
            className="mt-1.5 text-[12px] font-black text-white bg-[#5F7359] rounded-full px-4 py-1.5">ホーム画面に追加する</button>
        )}
      </div>
      <button type="button" onClick={close} aria-label="閉じる" className="text-[#8E8282] p-1 -m-1"><X className="w-4 h-4" /></button>
    </div>
  );
}

export default function MyStaples({ variant = 'home' }) {
  const [ids, setIds] = useState(null);
  const [data, setData] = useState(null);
  useEffect(() => {
    const sync = () => setIds(readMy());
    sync();
    window.addEventListener(MY_EVENT, sync);
    return () => window.removeEventListener(MY_EVENT, sync);
  }, []);
  useEffect(() => {
    if (!ids?.length || data) return;
    fetch('/api/staples-today').then((r) => r.json()).then(setData).catch(() => setData({ items: [] }));
  }, [ids, data]);

  // まだ何も登録していない人には、作り方を1行で案内する（ホームはこの案内をサーバーでも描画してずれを防ぐ）
  if (!ids?.length) {
    return (
      <Link href="/tanka" className="flex items-center gap-3 bg-white border border-dashed border-[#CFC6BE] rounded-2xl px-4 py-3">
        <Pin className="w-4 h-4 text-[#5F7359] flex-shrink-0" aria-hidden="true" />
        <span className="flex-1 min-w-0 text-[11.5px] font-bold leading-snug text-[#5A4C4C]">
          <b className="font-black text-[#2F3A2D]">うちの定番</b>を登録すると、ここに毎日の最安が出ます
          <span className="block text-[10.5px] text-[#8A7F7F]">よく買うおむつのサイズやミルクの銘柄を、商品ページの「うちの定番に追加」から。ログイン不要</span>
        </span>
      </Link>
    );
  }

  const byId = Object.fromEntries((data?.items || []).map((x) => [x.id, x]));
  const list = ids.map((id) => byId[id]).filter(Boolean);
  const remove = (id) => writeMy(ids.filter((x) => x !== id));

  return (
    <div>
      <div className="flex items-end justify-between mb-2.5">
        <h2 className="text-[17px] font-black tracking-tight text-[#2F3A2D] flex items-center gap-1.5"><Pin className="w-4 h-4 text-[#5F7359]" aria-hidden="true" />うちの定番</h2>
        {variant === 'home' && <Link href="/my" className="text-[11px] font-black text-[#5E7259]">編集</Link>}
      </div>
      {!data ? (
        <div className="h-[76px] rounded-2xl bg-white border border-[#EFE8E2] animate-pulse" />
      ) : (
        <ul className="space-y-2">
          {list.map((x) => (
            <li key={x.id} className="flex items-center gap-2 bg-white border border-[#E4DCD5] rounded-2xl">
              <Link href={x.path} className="flex-1 min-w-0 px-4 py-3">
                <span className="block text-[12.5px] font-black text-[#3F3434] truncate">{x.name}</span>
                {x.best ? (
                  <span className="flex items-baseline gap-2 flex-wrap mt-0.5">
                    <span className="text-[20px] font-black text-[#2F3A2D] leading-none">{x.best.unitText}<span className="text-[11px] font-bold text-[#6F6363]">/{x.per}</span></span>
                    <span className="text-[10.5px] font-bold text-[#8A7F7F]">{MALL[x.best.mall]}{x.best.shipping === 'free' ? '・送料無料' : ''}</span>
                    {x.badge && (
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${BADGE[x.badge.kind].cls}`}>{BADGE[x.badge.kind].label(x.badge.diffText)}</span>
                    )}
                  </span>
                ) : (
                  <span className="block text-[11px] font-bold text-[#8A7F7F] mt-0.5">いま比べられる出品がありません</span>
                )}
              </Link>
              {variant === 'page' && (
                <button type="button" onClick={() => remove(x.id)} aria-label={`${x.name}をうちの定番から外す`} className="p-3 text-[#A5A19E]"><X className="w-4 h-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
      {variant === 'home' && <A2HSGuide />}
    </div>
  );
}
