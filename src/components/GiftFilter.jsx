'use client';
import { useEffect, useRef, useState } from 'react';

// クリスマスプレゼント一覧の絞り込みバー（誰向け・テーマ・予算・キーワード、入口ページでは年齢も）。
// 一覧はサーバーで描画済み（SEO のため）なので、data 属性を見て表示・非表示だけを切り替える。
//   行: [data-gift-item] data-q（検索語）/ data-themes（空白区切り）/ data-ages（空白区切り）/ data-gender / data-price
//   まとまり: [data-gift-group]（中の行が全部隠れたら隠す）
const GENDERS = [['', 'みんな'], ['boy', '男の子に人気'], ['girl', '女の子に人気']];
const norm = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export default function GiftFilter({ themes, budgets, ages = null }) {
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [theme, setTheme] = useState('');
  const [budget, setBudget] = useState('');
  const [q, setQ] = useState('');
  const [empty, setEmpty] = useState(false);
  const [count, setCount] = useState(null);
  const [top, setTop] = useState(0);
  const barRef = useRef(null);

  useEffect(() => {
    const h = document.querySelector('header');
    const update = () => setTop(h ? h.offsetHeight : 0);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    const words = String(q).normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean).map(norm);
    const b = budgets.find((x) => x.key === budget);
    let visible = 0;
    document.querySelectorAll('[data-gift-item]').forEach((el) => {
      let on = true;
      if (age && !(el.getAttribute('data-ages') || '').split(' ').includes(age)) on = false;
      // 「男の子に人気」「女の子に人気」は、その傾向の商品と、どちらにも人気の商品を出す
      if (on && gender) { const gd = el.getAttribute('data-gender'); if (gd !== gender && gd !== 'all') on = false; }
      if (on && theme && !(el.getAttribute('data-themes') || '').split(' ').includes(theme)) on = false;
      if (on && b) {
        const p = Number(el.getAttribute('data-price'));
        if (!(p > 0) || (b.max && p > b.max) || (b.min && p < b.min)) on = false;
      }
      if (on && words.length) { const t = el.getAttribute('data-q') || ''; on = words.every((w) => t.includes(w)); }
      el.style.display = on ? '' : 'none';
      if (on) visible++;
    });
    document.querySelectorAll('[data-gift-group]').forEach((g) => {
      const any = [...g.querySelectorAll('[data-gift-item]')].some((el) => el.style.display !== 'none');
      g.style.display = any ? '' : 'none';
    });
    setEmpty(visible === 0);
    setCount(visible);
  }, [age, gender, theme, budget, q, budgets]);

  const toList = () => {
    const list = document.getElementById('gift-list');
    if (list) window.scrollTo({ top: list.getBoundingClientRect().top + window.scrollY - top - (barRef.current?.offsetHeight || 0) - 8, behavior: 'smooth' });
  };
  const toggle = (setter) => (key) => { setter((c) => (c === key ? '' : key)); toList(); };

  const chip = (on) => `flex-shrink-0 inline-flex items-center gap-1.5 text-xs font-black px-3 min-h-[36px] rounded-full border whitespace-nowrap ${on ? 'bg-[#EEF3EC] text-[#2F4A2B] border-[#2F4A2B]' : 'bg-white text-[#5A4C4C] border-[#E8E1DC]'}`;
  const seg = (on) => `flex-1 min-h-[40px] text-xs font-black rounded-full border ${on ? 'bg-[#2F4A2B] text-white border-[#2F4A2B]' : 'bg-white text-[#5A4C4C] border-[#E8E1DC]'}`;
  const small = (on) => `flex-shrink-0 text-[11px] font-black px-3 min-h-[32px] rounded-full whitespace-nowrap ${on ? 'bg-[#2F4A2B] text-white' : 'bg-[#F4EFEB] text-[#5A4C4C]'}`;

  return (
    <>
      <div ref={barRef} className="sticky z-30 -mx-4 px-4 pt-2 pb-2 bg-[#FBF9F7]/95 backdrop-blur-md border-b border-[#F4EFEB] space-y-2" style={{ top }}>
        <label className="block">
          <span className="sr-only">商品名で探す</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value.slice(0, 40))}
            placeholder="商品名で探す（例：トミカ、レゴ、メルちゃん）"
            className="w-full rounded-xl border border-[#E8E1DC] bg-white px-3 py-2.5 text-sm font-bold text-[#5A4C4C] placeholder:text-[#8A7F7F]"
          />
        </label>
        {ages && (
          <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="年齢">
            <button type="button" onClick={() => toggle(setAge)('')} className={small(!age)} aria-pressed={!age}>全年齢</button>
            {ages.map((a) => (
              <button key={a.key} type="button" onClick={() => toggle(setAge)(a.key)} className={small(age === a.key)} aria-pressed={age === a.key}>{a.short}</button>
            ))}
          </div>
        )}
        <div className="flex gap-1.5" role="group" aria-label="誰向け">
          {GENDERS.map(([k, l]) => (
            <button key={k || 'all'} type="button" onClick={() => setGender(k)} className={seg(gender === k)} aria-pressed={gender === k}>{l}</button>
          ))}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]" role="group" aria-label="テーマ">
          {themes.map((t) => (
            <button key={t.key} type="button" onClick={() => toggle(setTheme)(t.key)} className={chip(theme === t.key)} aria-pressed={theme === t.key}>
              <span aria-hidden="true" className="w-2 h-2 rounded-full" style={{ background: t.color }} />{t.label}<span className="opacity-70">{t.count}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="予算">
          <span className="flex-shrink-0 text-[11px] font-black text-[#6F6363]">予算</span>
          {budgets.map((b) => (
            <button key={b.key} type="button" onClick={() => toggle(setBudget)(b.key)} className={small(budget === b.key)} aria-pressed={budget === b.key}>{b.label}</button>
          ))}
          {count != null && <span className="ml-auto flex-shrink-0 text-[11px] font-black text-[#6F6363]" aria-live="polite">{count}件</span>}
        </div>
      </div>
      {empty && (
        <p className="text-center text-xs font-bold text-[#6F6363] py-8">
          条件に合うプレゼントがありません。テーマや予算を変えてみてください。
        </p>
      )}
    </>
  );
}
