'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Pin, X, Share, MoreVertical } from 'lucide-react';
import { groupColor } from '@/src/lib/palette';
import { readMy, writeMy, MY_EVENT, readRates, writeRates, RATE_EVENT } from '@/src/lib/myStaples';

// 「うちの定番」：端末に保存したピン留め（よく買うおむつのサイズ・ミルクの銘柄など）の今日の最安と相場の目安。
// ホームの一番上（variant="home"）と マイ（/my、variant="page"：外すボタン付き）で使う。docs/site-quality.md
// 価格は /api/staples-today（CDN で30分キャッシュ）から読む。
const MALL = { rakuten: '楽天', yahoo: 'Yahoo!' };
const BADGE = {
  buy: { cls: 'bg-[#E3F1E1] text-[#2F6B3A]', label: (d) => `30日の相場より${d}安い・買い時` },
  normal: { cls: 'bg-[#F4EFEB] text-[#6F6363]', label: () => 'いつもの相場' },
  high: { cls: 'bg-[#FBE9DD] text-[#B5541C]', label: (d) => `相場より${d}高め` },
};
const CHANGE = {
  down: { cls: 'bg-[#E3F1E1] text-[#2F6B3A]', label: (t) => `昨日より${t}安い ↓` },
  up: { cls: 'bg-[#FBE4E1] text-[#B4473F]', label: (t) => `昨日より${t}高い ↑` },
  same: { cls: 'bg-[#F4EFEB] text-[#6F6363]', label: () => '昨日と同じ' },
};
const A2HS_KEY = 'hb_a2hs_closed';
const MALL_FULL = { rakuten: '楽天', yahoo: 'Yahoo!' };

// 実質単価：モールごとの最安 ×（1 − そのモールの還元率）。還元率を入れると、表示価格では負けていたモールが逆転することもある
function effective(x, rates) {
  const rate = { rakuten: rates.r, yahoo: rates.y };
  if (!(rates.r > 0 || rates.y > 0) || !x.best) return null;
  let best = null;
  for (const m of ['rakuten', 'yahoo']) {
    const o = x.malls?.[m];
    if (!o) continue;
    const v = o.unit * (1 - (rate[m] || 0) / 100);
    if (!best || v < best.v) best = { v, mall: m, pct: rate[m] || 0 };
  }
  if (!best) return null;
  return { ...best, text: `¥${(best.v * x.scale).toFixed(x.decimals)}` };
}

// 還元率の設定（/my）。買いライン早見表の計算機と同じ保存先なので、どちらで入れても両方に効く
function RateSettings({ rates }) {
  const input = 'w-16 rounded-lg border border-[#E8E1DC] bg-white px-2 py-2 text-right text-sm font-black text-[#3F3434]';
  return (
    <div className="mt-3 bg-white border border-[#F4EFEB] rounded-2xl px-4 py-3">
      <p className="text-[13px] font-black text-[#3F3434]">ポイント還元込みの「実質」で比べる</p>
      <div className="mt-2.5 space-y-2 text-[12px] font-bold text-[#5A4C4C]">
        {[['r', '楽天の還元率'], ['y', 'Yahoo!の還元率']].map(([k, label]) => (
          <label key={k} className="flex items-center justify-between gap-3">
            <span>{label}</span>
            <span className="flex items-center gap-1">
              <input type="number" inputMode="decimal" min="0" max="50" step="1" value={rates[k]} aria-label={`${label}（%）`}
                onChange={(e) => writeRates({ [k]: e.target.value })} className={input} />%
            </span>
          </label>
        ))}
      </div>
      <p className="mt-2 text-[10.5px] font-bold leading-relaxed text-[#8A7F7F]">
        SPU・5と0のつく日・PayPayポイントなど、ふだんの還元率を入れると、うちの定番に「実質」の単価が出ます。この端末にだけ保存します。買いライン早見表の計算機と共通です。
      </p>
    </div>
  );
}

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
  const [rates, setRates] = useState({ r: 0, y: 0, d: 0 });
  useEffect(() => {
    const syncRates = () => setRates(readRates());
    syncRates();
    window.addEventListener(RATE_EVENT, syncRates);
    return () => window.removeEventListener(RATE_EVENT, syncRates);
  }, []);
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
        <h2 className="text-[17px] font-black tracking-tight text-[#2F3A2D] flex items-center gap-1.5"><Pin className="w-4 h-4 text-[#D97F82]" aria-hidden="true" />うちの定番</h2>
        {variant === 'home' && <Link href="/my" className="text-[11px] font-black text-[#5E7259]">編集</Link>}
      </div>
      {!data ? (
        <div className="h-[76px] rounded-2xl bg-white border border-[#EFE8E2] animate-pulse" />
      ) : (
        <ul className="space-y-2">
          {list.map((x) => (
            <li key={x.id} className="flex items-center gap-2 bg-white border border-[#E4DCD5] border-l-[4px] rounded-2xl" style={{ borderLeftColor: groupColor(x.group).fg + '66' }}>
              <Link href={x.path} className="flex-1 min-w-0 px-4 py-3">
                <span className="block text-[12.5px] font-black text-[#3F3434] truncate">{x.name}</span>
                {x.best ? (
                  <span className="flex items-baseline gap-2 flex-wrap mt-0.5">
                    <span className="text-[20px] font-black text-[#2F3A2D] leading-none">{x.best.unitText}<span className="text-[11px] font-bold text-[#6F6363]">/{x.per}</span></span>
                    <span className="text-[10.5px] font-bold text-[#8A7F7F]">{MALL[x.best.mall]}{x.best.shipping === 'free' ? '・送料無料' : ''}</span>
                    {effective(x, rates) && (() => { const e = effective(x, rates); return (
                      <span className="basis-full text-[11px] font-black text-[#8A4B00]">
                        実質 {e.text}/{x.per}（{MALL_FULL[e.mall]}・ポイント{e.pct}%込み）
                      </span>
                    ); })()}
                    {x.change && (
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${CHANGE[x.change.kind].cls}`}>{CHANGE[x.change.kind].label(x.change.text)}</span>
                    )}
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
      {variant === 'page' && <RateSettings rates={rates} />}
      {variant === 'home' && <A2HSGuide />}
    </div>
  );
}
