'use client';

// データを読めなかったときなどの画面。HTTPの状態は 500 のまま返る（検索エンジンには「一時的な不具合」と伝わり、404 と違って消えない）。
export default function ErrorPage({ reset }) {
  return (
    <div className="min-h-screen bg-[#FFFDFB] flex flex-col items-center justify-center px-6 text-center">
      <h1 className="text-lg font-black text-[#5A4C4C] mb-2">ただいまページを表示できません</h1>
      <p className="text-sm text-[#8E8282] mb-6">一時的な不具合です。少し待ってから、もう一度お試しください。</p>
      <div className="flex gap-3">
        <button onClick={() => reset()} className="px-5 py-3 rounded-full bg-[#7B8E76] text-white text-sm font-black">もう一度読み込む</button>
        <a href="/" className="px-5 py-3 rounded-full border border-[#D4CDC7] text-[#5A4C4C] text-sm font-black">ホームへ</a>
      </div>
    </div>
  );
}
