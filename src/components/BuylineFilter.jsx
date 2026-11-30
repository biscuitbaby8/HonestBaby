'use client';
import { useEffect, useRef, useState } from 'react';

// 買いライン早見表の絞り込みバー（カテゴリ・おむつのタイプ/サイズ・キーワード）。
// 一覧はサーバーで描画済み（SEO のため）なので、ここでは data 属性を見て表示・非表示だけを切り替える。
//   セクション: [data-bl-section="<key>"]
//   行:         [data-bl-item] data-q（検索語）/ data-type（tape|pants）/ data-size
//   まとまり:   [data-bl-group]（中の行が全部隠れたら隠す）
const TYPES = [['', 'すべて'], ['tape', 'テープ'], ['pants', 'パンツ']];
const SIZES = [['', 'すべて'], ['nb', '新生児'], ['s', 'S'], ['m', 'M'], ['l', 'L'], ['big', 'ビッグ'], ['xbig', 'ビッグより大']];

const norm = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export default function BuylineFilter({ chips }) {
  const [cat, setCat] = useState('');
  const [type, setType] = useState('');
  const [size, setSize] = useState('');
  const [q, setQ] = useState('');
  const [empty, setEmpty] = useState(false);
  const [top, setTop] = useState(0);
  const barRef = useRef(null);

  // 固定ヘッダーの高さぶん下に貼り付ける
  useEffect(() => {
    const h = document.querySelector('header');
    const update = () => setTop(h ? h.offsetHeight : 0);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    const words = norm(q).length ? String(q).normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean).map(norm) : [];
    let visible = 0;
    document.querySelectorAll('[data-bl-section]').forEach((sec) => {
      const key = sec.getAttribute('data-bl-section');
      const secOn = !cat || cat === key;
      let secVisible = 0;
      sec.querySelectorAll('[data-bl-item]').forEach((el) => {
        let on = secOn;
        if (on && key === 'omutsu') {
          if (type && el.getAttribute('data-type') !== type) on = false;
          if (size && el.getAttribute('data-size') !== size) on = false;
        }
        if (on && words.length) {
          const text = el.getAttribute('data-q') || '';
          on = words.every((w) => text.includes(w));
        }
        el.style.display = on ? '' : 'none';
        if (on) secVisible++;
      });
      sec.querySelectorAll('[data-bl-group]').forEach((g) => {
        const any = [...g.querySelectorAll('[data-bl-item]')].some((el) => el.style.display !== 'none');
        g.style.display = any ? '' : 'none';
      });
      sec.style.display = secVisible > 0 ? '' : 'none';
      visible += secVisible;
    });
    setEmpty(visible === 0);
  }, [cat, type, size, q]);

  const pick = (key) => {
    setCat((c) => (c === key ? '' : key));
    if (key !== 'omutsu') { setType(''); setSize(''); }
    // 絞り込んだら一覧の先頭へ
    const list = document.getElementById('bl-list');
    if (list) window.scrollTo({ top: list.getBoundingClientRect().top + window.scrollY - top - (barRef.current?.offsetHeight || 0) - 8, behavior: 'smooth' });
  };

  const chipCls = (on) =>
    `flex-shrink-0 text-xs font-black px-3.5 py-2 rounded-full border whitespace-nowrap ${on ? 'bg-[#232F3E] text-white border-[#232F3E]' : 'bg-white text-[#5A4C4C] border-[#E8E1DC]'}`;
  const subCls = (on) =>
    `flex-shrink-0 text-[11px] font-black px-3 py-1.5 rounded-full whitespace-nowrap ${on ? 'bg-[#FF9F43] text-[#232F3E]' : 'bg-[#F4EFEB] text-[#5A4C4C]'}`;

  return (
    <>
      <div ref={barRef} className="sticky z-30 -mx-4 px-4 pt-2 pb-2 bg-[#FBF9F7]/95 backdrop-blur-md border-b border-[#F4EFEB]" style={{ top }}>
        <label className="block">
          <span className="sr-only">商品名で探す</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value.slice(0, 40))}
            placeholder="商品名で探す（例：メリーズ L、ほほえみ、ストッケ）"
            className="w-full rounded-xl border border-[#E8E1DC] bg-white px-3 py-2.5 text-sm font-bold text-[#5A4C4C] placeholder:text-[#A5A19E]"
          />
        </label>
        <div className="flex gap-1.5 overflow-x-auto mt-2 pb-0.5 [scrollbar-width:none]" role="group" aria-label="カテゴリで絞り込む">
          <button type="button" onClick={() => pick('')} className={chipCls(!cat)} aria-pressed={!cat}>すべて</button>
          {chips.map((c) => (
            <button key={c.key} type="button" onClick={() => pick(c.key)} className={chipCls(cat === c.key)} aria-pressed={cat === c.key}>
              {c.label}<span className="ml-1 opacity-70">{c.count}</span>
            </button>
          ))}
        </div>
        {cat === 'omutsu' && (
          <div className="mt-2 space-y-1.5">
            <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="タイプ">
              {TYPES.map(([k, l]) => (
                <button key={k || 'all'} type="button" onClick={() => setType(k)} className={subCls(type === k)} aria-pressed={type === k}>{l}</button>
              ))}
            </div>
            <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="サイズ">
              {SIZES.map(([k, l]) => (
                <button key={k || 'all'} type="button" onClick={() => setSize(k)} className={subCls(size === k)} aria-pressed={size === k}>{l}</button>
              ))}
            </div>
          </div>
        )}
      </div>
      {empty && (
        <p className="text-center text-xs font-bold text-[#6F6363] py-8">
          条件に合う商品がありません。キーワードやカテゴリを変えてみてください。
        </p>
      )}
    </>
  );
}
