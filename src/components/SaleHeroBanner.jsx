// 開催中セールの大きなバナー（SSRホームとSPAホームで共用。フックを使わない純粋な描画）。
// Amazonのセール中は買いライン早見表（/sale/amazon）へ直接案内する。
import { saleStatusLabel } from '../lib/sales';

export const saleLandingPath = (sale) => (sale?.shop === 'amazon' ? '/sale/amazon' : '/sale');

export default function SaleHeroBanner({ sale, className = '' }) {
  if (!sale) return null;
  const isAmazon = sale.shop === 'amazon';
  const daysLeft = Math.max(0, Math.ceil((Date.parse(sale.end) - Date.now()) / 86400000));
  return (
    <a
      href={saleLandingPath(sale)}
      data-cta-position="home-sale-banner"
      className={`block rounded-[1.75rem] overflow-hidden shadow-[0_6px_20px_rgba(35,47,62,0.18)] active:scale-[0.99] transition-transform ${className}`}
    >
      <div className="bg-[#232F3E] text-white px-5 pt-4 pb-4">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-[10px] font-black bg-[#FF9F43] text-[#232F3E] px-2 py-0.5 rounded-full animate-pulse">{saleStatusLabel(sale)}</span>
          {Number.isFinite(daysLeft) && <span className="text-[11px] font-black text-[#FFD7A8]">{daysLeft <= 1 ? 'まもなく終了' : `あと${daysLeft}日`}</span>}
        </div>
        <p className="text-lg font-black leading-snug">{sale.name}</p>
        <p className="text-[12px] font-bold text-[#D5DAE0] mt-0.5">
          {isAmazon ? 'おむつ・ミルク・ベビーカーが「いくら以下なら買い」か一目でわかる' : '安く買えるタイミングと狙い目をチェック'}
        </p>
        <span className="mt-3 flex items-center justify-center gap-1 text-sm font-black bg-[#FF9F43] text-[#232F3E] rounded-full py-3">
          {isAmazon ? '買いライン早見表を見る' : 'セール情報を見る'}<span aria-hidden="true">→</span>
        </span>
      </div>
    </a>
  );
}
