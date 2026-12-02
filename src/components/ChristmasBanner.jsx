// ホームのクリスマスプレゼント特設（/christmas）への案内。12/25 まで出す（フックを使わない純粋な描画）。
// 期間は CHRISTMAS_FROM〜12/25 (JST)。来年はそのまま毎年 11/20 から出る。仕組みは docs/christmas.md。
const jstMonthDay = (now) => {
  const d = new Date(now + 9 * 3600000);
  return { m: d.getUTCMonth() + 1, day: d.getUTCDate() };
};
export const isChristmasSeason = (now = Date.now()) => {
  const { m, day } = jstMonthDay(now);
  return (m === 11 && day >= 20) || (m === 12 && day <= 25);
};

export default function ChristmasBanner({ className = '' }) {
  if (!isChristmasSeason()) return null;
  return (
    <a
      href="/christmas"
      data-cta-position="home-xmas-banner"
      className={`block rounded-[1.75rem] overflow-hidden bg-[#2F4A2B] text-white px-5 py-4 shadow-[0_6px_20px_rgba(47,74,43,0.22)] active:scale-[0.99] transition-transform ${className}`}
    >
      <span className="text-[10px] font-black bg-white text-[#2F4A2B] px-2 py-0.5 rounded-full">クリスマス特集</span>
      <p className="mt-1.5 text-lg font-black leading-snug">年齢で選ぶクリスマスプレゼント</p>
      <p className="text-[12px] font-bold text-[#D9E4D5] mt-0.5">0歳〜8歳の定番おもちゃを、最安値と12月の値上がりつきで</p>
      <span className="mt-3 flex items-center justify-center gap-1 text-sm font-black bg-white text-[#2F4A2B] rounded-full py-3">
        プレゼントを選ぶ<span aria-hidden="true">→</span>
      </span>
    </a>
  );
}
