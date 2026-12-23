import { fmtDateJaFull } from '@/src/lib/staplesFormat';

// 単価ページの最初に置く「いまの答え」。日付・対象・出どころを文に含め、検索結果やAIの回答に
// そこだけ引用されても意味が通るようにする（docs/staples.md「単価ページの要約」）。
// lines は実データから作った文だけを渡す。無ければ何も出さない。
export default function UnitPriceSummary({ updated, lines }) {
  if (!updated || !lines?.length) return null;
  return (
    <section className="bg-[#F3F7F1] border border-[#DCE6D8] rounded-2xl p-4 mb-6">
      <h2 className="text-[13px] font-black text-[#2F4A2B] mb-1.5">
        <time dateTime={updated}>{fmtDateJaFull(updated)}</time>時点の最安
      </h2>
      <ul className="space-y-1 text-xs font-bold leading-relaxed text-[#3F3434]">
        {lines.map((l) => <li key={l}>{l}</li>)}
      </ul>
      <p className="mt-2 text-[10px] font-bold text-[#6F6363] leading-relaxed">
        HonestBaby 調べ。楽天市場とYahoo!ショッピングの出品を税込価格で集計（ポイント還元は含まない。2件以上の出品がある銘柄のみ）。
      </p>
    </section>
  );
}
