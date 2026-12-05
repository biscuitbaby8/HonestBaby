'use client';
import { useEffect, useState } from 'react';
import { Pin, Check, Plus } from 'lucide-react';
import { readMy, writeMy, MY_MAX, MY_EVENT } from '@/src/lib/myStaples';

// 定番の詳細ページの「うちの定番に追加」。追加するとホームの一番上に今日の最安が出る。
// 「この価格を見る」（購入への主ボタン）より目立たせない補助の操作なので、1行のカードにする。
// 未登録：白地＋ロゴの点と同じピンクのピン／登録済み：セージの淡い地＋チェック（docs/site-quality.md）
export default function MyStaplePin({ id }) {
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
    if (mine.length >= MY_MAX) { setMsg(`うちの定番は${MY_MAX}つまでです。「マイ」から外してください。`); return; }
    const ok = writeMy([...mine, id]);
    setMsg(ok ? '' : 'この端末では保存できませんでした（プライベートブラウズなど）。');
  };
  return (
    <div className="mb-6">
      <button type="button" onClick={toggle} aria-pressed={on}
        className={`w-full flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors active:scale-[0.99] ${on ? 'bg-[#F3F7F1] border-[#B9CBB3]' : 'bg-white border-[#F1D9D9]'}`}>
        <span className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${on ? 'bg-[#7B8E76]' : 'bg-[#FCEEEE]'}`}>
          {on ? <Check className="w-5 h-5 text-white" aria-hidden="true" /> : <Pin className="w-[18px] h-[18px] text-[#E0898B]" aria-hidden="true" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className={`block text-[13.5px] font-black ${on ? 'text-[#3F5A3A]' : 'text-[#3F3434]'}`}>{on ? 'うちの定番に登録済み' : 'うちの定番に追加'}</span>
          <span className="block text-[10.5px] font-bold text-[#8E8282] leading-snug">{on ? 'ホームの一番上に、毎日の最安を表示しています' : 'ホームの一番上に毎日の最安が出ます・ログイン不要'}</span>
        </span>
        <span className={`flex-shrink-0 flex items-center gap-0.5 rounded-full px-3 py-1.5 text-[11px] font-black ${on ? 'text-[#8E8282] bg-white border border-[#E4DCD5]' : 'text-white bg-[#C96A6D]'}`}>
          {on ? '外す' : (<><Plus className="w-3.5 h-3.5" aria-hidden="true" />追加</>)}
        </span>
      </button>
      {msg && <p className="mt-2 text-[11px] font-bold text-[#B5541C] text-center">{msg}</p>}
    </div>
  );
}
