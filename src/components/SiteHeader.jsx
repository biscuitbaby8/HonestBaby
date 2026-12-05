import Link from 'next/link';
import SiteSearchBar from './SiteSearchBar';
import BackButton from './BackButton';

// SSRページ共通のシンプルなヘッダー（ロゴ → ホーム／検索バー／戻る）。
// 検索バーは1つだけ置き、スマホでは2段目（全幅）、PCではロゴの横に並べる（以前は2つ出力していて、読み上げやクローラーに重複して見えていた）。
export default function SiteHeader({ home = false }) {
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-[#F4EFEB]">
      <div className={`max-w-5xl mx-auto px-4 ${home ? 'py-3' : 'pt-4 pb-3 sm:py-4'} flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-3`}>
        <Link href="/" className="text-xl font-black text-[#7B8E76] tracking-tight font-serif flex-shrink-0">
          Honest Baby<span className="text-[#F2ABAC] text-3xl leading-[0] relative top-1">.</span>
        </Link>
        {/* ホームは本文の最初に検索窓があるので、スマホではヘッダーに検索を出さない（高さを抑える） */}
        <div className={`order-last sm:order-none w-full sm:w-auto sm:flex-1 sm:max-w-xs ${home ? 'hidden sm:block' : ''}`}>
          <SiteSearchBar />
        </div>
        {!home && <BackButton />}
      </div>
    </header>
  );
}
