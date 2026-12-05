'use client';
import { useEffect, useState } from 'react';
import { Pin, PinOff } from 'lucide-react';
import { readMy, writeMy, MY_MAX, MY_EVENT } from '@/src/lib/myStaples';

// 定番の詳細ページの「うちの定番に追加」。追加するとホームの一番上に今日の最安が出る。
export default function MyStaplePin({ id, name }) {
  const [mine, setMine] = useState([]);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const sync = () => setMine(readMy());
    sync();
    window.addEventListener(MY_EVENT, sync);
    return () => window.removeEventListener(MY_EVENT, sync);
  }, []);
  const on = mine.includes(id);
  const toggle = () => {
    if (on) { writeMy(mine.filter((x) => x !== id)); setMsg(''); return; }
    if (mine.length >= MY_MAX) { setMsg(`うちの定番は${MY_MAX}つまでです。ホームか「マイ」から外してください。`); return; }
    const ok = writeMy([...mine, id]);
    setMsg(ok ? 'ホームの一番上に、今日の最安が出るようになりました。' : 'この端末では保存できませんでした（プライベートブラウズなど）。');
  };
  return (
    <div className="mb-6">
      <button type="button" onClick={toggle} aria-pressed={on}
        className={`w-full flex items-center justify-center gap-2 rounded-full py-3 text-[13px] font-black border transition-colors ${on ? 'bg-white border-[#7B8E76] text-[#5F7359]' : 'bg-[#2F3A2D] border-[#2F3A2D] text-white'}`}>
        {on ? <PinOff className="w-4 h-4" aria-hidden="true" /> : <Pin className="w-4 h-4" aria-hidden="true" />}
        {on ? 'うちの定番から外す' : `「${name}」をうちの定番に追加`}
      </button>
      {msg && <p className="mt-2 text-[11px] font-bold text-[#5F7359] text-center">{msg}</p>}
      {!msg && !on && <p className="mt-1.5 text-[10.5px] font-bold text-[#8E8282] text-center">ログイン不要。ホームを開くたびに、この商品の今日の最安が一番上に出ます。</p>}
    </div>
  );
}
