'use client';
import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, ExternalLink, RotateCcw, Pencil, X, Check } from 'lucide-react';

// 店頭で撮った写真から、楽天・Yahoo!の「同じ商品・同じ容量・1個売り」の最安と比べる（docs/store-scan.md）。
// 写真は端末で縮めてから /api/store-scan に送り、読み取りにだけ使う（保存しない）。
// Amazon は価格を載せられない（アソシエイト規約）ので、検索リンクだけを出す。

const HISTORY_KEY = 'hb_store_scans';
const HISTORY_MAX = 5;
const BULK_KEY = 'hb_store_bulk';

// 使われた回数を GA4 に送る（週次点検で Windsor から読む。Supabase・Vercel の枠は使わない）
function ga(name, params) {
  try { if (typeof window !== 'undefined' && typeof window.gtag === 'function') window.gtag('event', name, params); } catch { /* noop */ }
}

const readHistory = () => {
  try { const v = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};
const writeHistory = (list) => {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX))); } catch { /* 容量不足・プライベートモード */ }
};

// 長辺 max px の JPEG にする。iPhone の HEIC もブラウザが描ければここで JPEG になる。
// CSP の img-src は blob: を許していないので、object URL ではなく data: URL で読み込む
const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const fr = new FileReader();
  fr.onload = () => resolve(fr.result);
  fr.onerror = () => reject(new Error('写真を読み込めませんでした。'));
  fr.readAsDataURL(file);
});

async function shrink(src, max, quality) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}

const yen = (n) => `¥${Math.round(n).toLocaleString('ja-JP')}`;
const SHIP = { free: '送料無料', cond: '条件付き送料無料', paid: '送料別' };
const MALL = { rakuten: '楽天市場', yahoo: 'Yahoo!' };

export default function StoreScan() {
  const camRef = useRef(null);
  const pickRef = useRef(null);
  const [step, setStep] = useState('idle'); // idle | reading | searching | done | error
  const [error, setError] = useState('');
  const [thumb, setThumb] = useState('');
  const [form, setForm] = useState({ maker: '', name: '', variant: '', volume: '', price: '', priceTaxEx: null, jan: '' });
  const [editing, setEditing] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  // まとめ買いも含めるか（端末に覚えておく）
  const [bulk, setBulk] = useState(false);

  useEffect(() => {
    setHistory(readHistory());
    try { setBulk(localStorage.getItem(BULK_KEY) === '1'); } catch { /* 読めなければオフ */ }
  }, []);

  const search = async (f, withBulk = bulk) => {
    setStep('searching');
    setError('');
    try {
      const r = await fetch('/api/store-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maker: f.maker, name: f.name, variant: f.variant, volume: f.volume, jan: f.jan, bulk: withBulk, storePrice: Number(f.price) || null }),
      });
      if (r.status === 429) throw new Error('少し時間をおいてから、もう一度お試しください。');
      const d = await r.json();
      if (!r.ok) throw new Error('商品名を2文字以上入れてください。');
      setResult(d);
      setStep('done');
      ga('store_search', { bulk: withBulk ? 'on' : 'off', hit: (d?.malls?.rakuten?.best || d?.malls?.yahoo?.best) ? 'yes' : 'no' });
      return d;
    } catch (e) {
      setError(e.message || 'ネットの価格を取れませんでした。');
      setStep('error');
      return null;
    }
  };

  const save = (f, t, d) => {
    const entry = { at: Date.now(), thumb: t, form: f, malls: d?.malls ? {
      rakuten: d.malls.rakuten?.best?.price || null,
      yahoo: d.malls.yahoo?.best?.price || null,
    } : null };
    const next = [entry, ...readHistory().filter((h) => !(h.form?.name === f.name && h.form?.volume === f.volume && h.form?.variant === f.variant))];
    writeHistory(next);
    setHistory(next.slice(0, HISTORY_MAX));
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setResult(null);
    setEditing(false);
    setStep('reading');
    setError('');
    try {
      const src = await readAsDataUrl(file);
      const [image, t] = await Promise.all([shrink(src, 1280, 0.82), shrink(src, 160, 0.7)]);
      setThumb(t);
      const r = await fetch('/api/store-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image }),
      });
      if (r.status === 429) throw new Error('読み取りは1分に5回までです。少し待ってからお試しください。');
      const d = await r.json();
      ga('store_scan', { read: (r.ok && d.name) ? 'yes' : 'no' });
      if (!r.ok || !d.name) {
        // 読めなかったときは手で入れられるようにする
        setForm({ maker: '', name: '', variant: '', volume: '', price: '', priceTaxEx: null, jan: '' });
        setEditing(true);
        setError('商品名を読み取れませんでした。パッケージの正面と値札が写るように撮り直すか、下に入れてください。');
        setStep('error');
        return;
      }
      const f = {
        maker: d.maker || '', name: d.name, variant: d.variant || '', volume: d.volume || '',
        price: d.priceTaxIn ? String(d.priceTaxIn) : '', priceTaxEx: d.priceTaxEx || null, jan: d.jan || '',
      };
      setForm(f);
      // 容量・値段が読めなかったときは、直してから探せるよう入力欄を開いておく
      if (!f.volume || !f.price || d.confidence === 'low') setEditing(true);
      const res = await search(f);
      if (res) save(f, t, res);
    } catch (err) {
      setError(err.message || '写真を読み込めませんでした。');
      setStep('error');
    }
  };

  const research = async () => {
    setEditing(false);
    const res = await search(form);
    if (res) save(form, thumb, res);
  };

  const openHistory = async (h) => {
    setThumb(h.thumb || '');
    setForm(h.form);
    setEditing(false);
    await search(h.form);
  };

  const toggleBulk = async () => {
    const next = !bulk;
    setBulk(next);
    try { localStorage.setItem(BULK_KEY, next ? '1' : '0'); } catch { /* 保存できなくても動く */ }
    if (form.name.trim().length >= 2 && step !== 'idle') await search(form, next);
  };

  const reset = () => { setStep('idle'); setResult(null); setError(''); setThumb(''); setEditing(false); };

  const store = Number(form.price) > 0 ? Number(form.price) : null;
  const busy = step === 'reading' || step === 'searching';

  // 値段の段（店頭を基準に、送料無料の最安を並べる）
  const rungs = [];
  if (result?.malls) {
    for (const m of ['rakuten', 'yahoo']) {
      const v = result.malls[m];
      if (v?.best) rungs.push({ mall: m, kind: 'single', val: v.best.price, offer: v.best, count: v.count, alt: v.cheapest || null });
      else if (v?.cheapest) rungs.push({ mall: m, kind: 'single', val: v.cheapest.price, offer: v.cheapest, count: v.count });
      // まとめ買いは1個あたりの値段で並べる。1個売りより安いときだけ出す（高いまとめ買いは見せても意味がない）
      const b = result.bulk && v?.bulk?.best;
      if (b && (!v.best || b.unit < v.best.price)) rungs.push({ mall: m, kind: 'bulk', val: b.unit, offer: b, count: v.bulk.count });
    }
  }
  const sorted = [...rungs].sort((a, b) => a.val - b.val);
  const top = sorted.find((r) => r.offer.shipping === 'free');
  let verdict = null;
  if (result && store && top) {
    const diff = store - top.val;
    if (Math.abs(diff) <= Math.max(10, store * 0.02)) verdict = { tone: 'even', head: '店頭とネットはほぼ同じ値段', sub: '近くで買えるなら、今日は店頭で十分です。' };
    else if (diff > 0) verdict = { tone: 'net', head: `ネットのほうが ${yen(diff)} 安い`, sub: top.kind === 'bulk'
      ? `${MALL[top.mall]}で${top.offer.packs}個まとめて買うと1個あたり${yen(top.val)}（送料無料・${top.offer.packs}個で${yen(top.offer.price)}）。`
      : `${MALL[top.mall]}の送料無料の最安と比べています。` };
    else {
      // 送料別・条件付き送料無料の出品が店頭より安いときは「◯円安い」と言い切らない（送料しだいで逆転する）
      const paidLow = ['rakuten', 'yahoo']
        .map((m) => ({ m, o: result.malls[m]?.cheapest }))
        .filter((x) => x.o && x.o.shipping !== 'free' && x.o.price < store)
        .sort((a, b) => a.o.price - b.o.price)[0];
      verdict = paidLow
        ? { tone: 'store', head: '送料を足すと、店頭のほうが安い', sub: `${MALL[paidLow.m]}に${yen(paidLow.o.price)}（送料別）がありますが、送料無料の最安は${yen(top.val)}です。` }
        : { tone: 'store', head: `店頭のほうが ${yen(-diff)} 安い`, sub: 'ネットの送料無料の最安より安いので、今日はここで買うのがおすすめです。' };
    }
  } else if (result && store && rungs.length) {
    verdict = { tone: 'even', head: '送料無料の出品はありませんでした', sub: 'ネットは送料が別にかかるので、送料を足して比べてください。' };
  } else if (result && !rungs.length) {
    verdict = { tone: 'none', head: '同じ商品がネットで見つかりませんでした', sub: '商品名や容量を直して探し直すか、Amazonで確かめてください。' };
  }

  const input = 'mt-1 w-full rounded-xl border border-[#DCE3D6] bg-white px-3 py-2 text-[15px] font-bold text-[#2F3A2D] focus:outline-none focus:border-[#4F6A4A]';

  return (
    <div className="rounded-[22px] bg-[#2F3A2D] text-white shadow-[0_6px_20px_rgba(47,58,45,0.18)] overflow-hidden" data-cta-position="store_scan">
      {/* 入口：カメラで撮る／写真を選ぶ */}
      <div className="px-4 pt-4 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[10.5px] font-black tracking-wider text-[#B9D3B0]">お店にいるときに</p>
            <h2 className="mt-0.5 text-[18px] leading-snug font-black">値札を撮って、ネットの最安と比べる</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed font-medium text-[#D5DDD1]">
              商品と値札を一緒に撮るだけ。楽天・Yahoo!で<b className="text-white">同じ商品・同じ容量</b>の1個売りを探します。
            </p>
          </div>
          {thumb && step !== 'idle' && (
            // 端末で縮めた写真の表示なので next/image は使わない
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="撮った商品の写真" className="w-[60px] h-[60px] rounded-xl object-cover border-2 border-white/30 shrink-0" />
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={() => camRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F6C9A8] text-[#3A2A1E] py-3 text-[14.5px] font-black active:scale-[0.98] disabled:opacity-60">
            <Camera className="w-5 h-5" aria-hidden="true" />{step === 'idle' ? 'カメラで撮る' : 'もう一度撮る'}
          </button>
          <button type="button" disabled={busy} onClick={() => pickRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/35 px-3.5 py-3 text-[12.5px] font-black text-white active:scale-[0.98] disabled:opacity-60">
            <ImagePlus className="w-4 h-4" aria-hidden="true" />写真から
          </button>
        </div>
        <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} aria-label="カメラで撮る" />
        <input ref={pickRef} type="file" accept="image/*" className="hidden" onChange={onFile} aria-label="写真を選ぶ" />
        {step === 'idle' && (
          <p className="mt-2 text-[10.5px] font-medium text-[#AFBAAA]">写真は読み取りにだけ使い、保存しません。</p>
        )}
      </div>

      {/* 結果パネル */}
      {step !== 'idle' && (
        <div className="bg-[#FBF9F7] text-[#3F3434] px-4 pt-4 pb-4 rounded-t-[22px]">
          {busy && (
            <div className="flex items-center gap-2.5 py-3" role="status" aria-live="polite">
              <Loader2 className="w-5 h-5 animate-spin text-[#4F6A4A]" aria-hidden="true" />
              <div className="text-[12.5px] font-black text-[#2F3A2D]">
                {step === 'reading' ? '写真から商品名と値段を読み取っています…' : '楽天・Yahoo!で同じ商品を探しています…'}
                <div className="mt-1 flex gap-1" aria-hidden="true">
                  <span className="h-1 w-10 rounded-full bg-[#4F6A4A]" />
                  <span className={`h-1 w-10 rounded-full ${step === 'searching' ? 'bg-[#4F6A4A]' : 'bg-[#DCE3D6]'}`} />
                </div>
              </div>
            </div>
          )}

          {!busy && (form.name || editing) && (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[15px] font-black text-[#2F3A2D] leading-snug">{form.name || '（商品名を入れてください）'}</p>
                <p className="text-[11.5px] font-bold text-[#8A7F7F] mt-0.5">
                  {[form.maker, form.variant, form.volume || '容量不明'].filter(Boolean).join('・')}
                </p>
              </div>
              <button type="button" onClick={() => setEditing((v) => !v)} aria-expanded={editing}
                className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#DCE3D6] bg-white px-2.5 py-1.5 text-[11px] font-black text-[#3F5A3A]">
                {editing ? <X className="w-3.5 h-3.5" aria-hidden="true" /> : <Pencil className="w-3.5 h-3.5" aria-hidden="true" />}{editing ? '閉じる' : '直す'}
              </button>
            </div>
          )}

          {error && !busy && <p className="mt-2 rounded-xl bg-[#FBE9DD] px-3 py-2 text-[12px] font-bold text-[#9A4A1C]" role="alert">{error}</p>}

          {editing && !busy && (
            <form className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-bold text-[#6F6363]" onSubmit={(e) => { e.preventDefault(); research(); }}>
              <label className="col-span-2">商品名（パッケージの大きい名前）<input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="おやさいきなこ" maxLength={60} /></label>
              <label>種類・サイズ・味<input className={input} value={form.variant} onChange={(e) => setForm({ ...form, variant: e.target.value })} placeholder="テープ 新生児" maxLength={30} /></label>
              <label>容量<input className={input} value={form.volume} onChange={(e) => setForm({ ...form, volume: e.target.value })} placeholder="60g" maxLength={20} /></label>
              <label>メーカー<input className={input} value={form.maker} onChange={(e) => setForm({ ...form, maker: e.target.value })} placeholder="エジソンママ" maxLength={40} /></label>
              <label>店頭の税込価格（円）
                <input className={`${input} text-right`} type="number" inputMode="numeric" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder={form.priceTaxEx ? `本体${form.priceTaxEx}円` : '321'} />
              </label>
              <button type="submit" disabled={form.name.trim().length < 2}
                className="col-span-2 mt-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F3A2D] text-white py-2.5 text-[13.5px] font-black disabled:opacity-50">
                <RotateCcw className="w-4 h-4" aria-hidden="true" />この内容で探し直す
              </button>
            </form>
          )}

          {(step === 'done' || step === 'searching') && form.name && (
            <button type="button" role="switch" aria-checked={bulk} onClick={toggleBulk} disabled={busy}
              className="mt-3 w-full flex items-center justify-between gap-3 rounded-2xl border border-[#E4DCD5] bg-white px-3.5 py-2.5 text-left disabled:opacity-60">
              <span>
                <span className="block text-[12.5px] font-black text-[#2F3A2D]">まとめ買いも含める</span>
                <span className="block text-[10.5px] font-bold text-[#8A7F7F]">3個セットなどを1個あたりの値段にして比べます</span>
              </span>
              <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${bulk ? 'bg-[#4F6A4A]' : 'bg-[#D9D2CC]'}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${bulk ? 'left-[22px]' : 'left-0.5'}`} />
              </span>
            </button>
          )}

          {step === 'done' && result && (
            <>
              {verdict && (
                <div className={`mt-3 rounded-2xl px-4 py-3 ${verdict.tone === 'net' ? 'bg-[#FBE9DD] text-[#9A4A1C]' : verdict.tone === 'store' ? 'bg-[#E3F1E1] text-[#2F6B3A]' : 'bg-[#F1EEE9] text-[#5A4C4C]'}`}>
                  <p className="text-[15px] font-black">{verdict.head}</p>
                  <p className="mt-0.5 text-[11.5px] font-bold leading-relaxed">{verdict.sub}</p>
                </div>
              )}

              {/* 値段のはしご：店頭を基準線に、安い順 */}
              <ol className="mt-3 space-y-1.5" aria-label="店頭とネットの値段">
                {store && (
                  <li className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-[#C9D4C2] bg-white px-3.5 py-2.5">
                    <span className="w-[64px] shrink-0 text-[11.5px] font-black text-[#4F6A4A]">このお店</span>
                    <span className="flex-1 text-[17px] font-black text-[#2F3A2D] tabular-nums">{yen(store)}<span className="ml-1 text-[10px] font-bold text-[#8A7F7F]">税込</span></span>
                    <span className="text-[10.5px] font-black text-[#8A7F7F]">基準</span>
                  </li>
                )}
                {sorted.map(({ mall, kind, val, offer, count, alt }) => {
                  const diff = store ? val - store : null;
                  const isTop = top && offer === top.offer;
                  return (
                    <li key={`${mall}-${kind}`} className={`rounded-2xl bg-white px-3.5 py-2.5 ${isTop ? 'ring-2 ring-[#4F6A4A]' : 'border border-[#ECE6E1]'}`}>
                      <div className="flex items-center gap-3">
                        <span className="w-[64px] shrink-0 text-[11.5px] font-black text-[#3F3434] leading-tight">
                          {MALL[mall]}
                          {kind === 'bulk' && <span className="mt-0.5 block w-fit rounded-full bg-[#F6C9A8] px-1.5 py-px text-[9.5px] text-[#3A2A1E]">まとめ買い</span>}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="text-[17px] font-black text-[#2F3A2D] tabular-nums">{yen(val)}</span>
                          {kind === 'bulk' && <span className="text-[10.5px] font-bold text-[#8A7F7F]">/個</span>}
                          {diff !== null && Math.abs(diff) >= 1 && (
                            <span className={`ml-1.5 text-[11.5px] font-black ${diff < 0 && offer.shipping === 'free' ? 'text-[#B5541C]' : 'text-[#8A7F7F]'}`}>
                              {diff < 0 ? `${yen(-diff)}安い` : `${yen(diff)}高い`}{offer.shipping !== 'free' && diff < 0 && '＋送料'}
                            </span>
                          )}
                          <span className={`block text-[10.5px] font-bold ${offer.shipping === 'free' ? 'text-[#2F6B3A]' : 'text-[#B5541C]'}`}>
                            {kind === 'bulk' ? `${offer.packs}個で${yen(offer.price)}・${SHIP[offer.shipping]}` : `${SHIP[offer.shipping]}・同じ商品${count}件`}
                          </span>
                        </span>
                        <a href={offer.url} target="_blank" rel="noopener noreferrer sponsored"
                          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#EEF3EA] px-3 py-2 text-[11.5px] font-black text-[#2F3A2D]">
                          見る<ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      </div>
                      <p className="mt-1 text-[10.5px] font-medium text-[#9A8F8F] line-clamp-1">{offer.shop}｜{offer.name}</p>
                      {alt && (
                        <a href={alt.url} target="_blank" rel="noopener noreferrer sponsored" className="mt-1 block text-[10.5px] font-black text-[#B5541C] underline">
                          {SHIP[alt.shipping]}なら {yen(alt.price)} もあります（{alt.shop}・送料は別）
                        </a>
                      )}
                    </li>
                  );
                })}
                <li className="flex items-center gap-3 rounded-2xl border border-[#ECE6E1] bg-white px-3.5 py-2.5">
                  <span className="w-[64px] shrink-0 text-[11.5px] font-black text-[#3F3434]">Amazon</span>
                  <span className="flex-1 text-[11.5px] font-bold text-[#8A7F7F] leading-snug">値段はAmazonのページで確かめてください</span>
                  <a href={result.amazonUrl} target="_blank" rel="noopener noreferrer sponsored"
                    className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#EEF3EA] px-3 py-2 text-[11.5px] font-black text-[#2F3A2D]">
                    探す<ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
              </ol>

              <p className="mt-2.5 text-[10px] leading-relaxed font-medium text-[#9A8F8F]">
                {new Date(result.checkedAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} 時点の楽天・Yahoo!の値段です。
                ポイント還元は含みません。{!result.volumeChecked && '容量が分からないまま探したので、別の容量が混ざっていることがあります。「直す」から容量を入れると正確になります。'}
                {!store && '店頭の値段が読めなかったので、「直す」から入れると差額が出ます。'}
              </p>
              <button type="button" onClick={reset} className="mt-2 text-[11.5px] font-black text-[#6F6363] underline">閉じる</button>
            </>
          )}
        </div>
      )}

      {/* 最近比べたもの（この端末だけに保存） */}
      {step === 'idle' && history.length > 0 && (
        <div className="px-4 pb-4 -mt-1">
          <p className="text-[10.5px] font-black text-[#B9D3B0]">最近比べたもの</p>
          <div className="mt-1.5 flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-1 [scrollbar-width:none]">
            {history.map((h) => (
              <button key={h.at} type="button" onClick={() => openHistory(h)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 pl-1 pr-3 py-1 text-[11.5px] font-black text-white">
                {h.thumb
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={h.thumb} alt="" className="w-6 h-6 rounded-full object-cover" />
                  : <Check className="w-4 h-4 ml-1" aria-hidden="true" />}
                {h.form?.name}{h.form?.volume ? ` ${h.form.volume}` : ''}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
