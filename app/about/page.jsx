import Link from 'next/link';
import SiteHeader from '@/src/components/SiteHeader';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import { jsonLdHtml } from '@/src/lib/jsonLd';

// 運営者について・価格の出し方（「忖度なし」の根拠を1ページで示す）。
// 書いてよいのは事実だけ：個人運営であること、データの取り方、計算のルール、Amazon の扱い、広告であること。
const SITE_URL = 'https://honestbaby-care.com';
const URL = `${SITE_URL}/about`;
const TITLE = 'HonestBabyについて｜運営者・価格の出し方とルール';
const DESC = 'HonestBaby（オネストベビー）は個人が運営するベビー用品の価格比較サイトです。楽天・Yahoo!の価格を毎日集め、1枚あたりの単価や「この金額以下なら買い」をどう計算しているか、守っているルールをまとめました。';

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESC, url: URL, type: 'website', images: [`${SITE_URL}/logo.png`] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
};

const H2 = 'text-base font-black text-[#3F3434] mb-2';
const Box = 'bg-white border border-[#F4EFEB] rounded-2xl p-4 text-[13px] leading-relaxed space-y-2';

export default function AboutPage() {
  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'HonestBabyについて', item: URL },
      ],
    },
    { '@context': 'https://schema.org', '@type': 'AboutPage', name: TITLE, url: URL, description: DESC },
  ];
  return (
    <div className="min-h-screen bg-[#FBF9F7] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-4 pb-32 space-y-6">
        <nav aria-label="パンくず" className="text-[11px] text-[#6F6363] font-bold">
          <Link href="/" className="hover:text-[#5E7259]">ホーム</Link><span className="mx-1.5">›</span><span>HonestBabyについて</span>
        </nav>

        <section className="bg-[#EEF3EC] rounded-3xl p-5">
          <h1 className="text-xl font-black text-[#2F4A2B] leading-snug">HonestBaby（オネストベビー）について</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#2F4A2B]">
            ベビー用品の「底値」と「買い時」を、データで確かめられるようにするための価格比較サイトです。個人が運営しています。
          </p>
        </section>

        <section>
          <h2 className={H2}>作ったきっかけ</h2>
          <div className={Box}>
            <p>育児グッズを揃えていく中で、同じ商品でもショップごとに値段がばらばらで、「どこで買えばいいのか」を調べて悩む時間がもったいないと感じていました。</p>
            <p>特におむつのような消耗品は、枚数や袋の数がパックごとに違うので、本当に安いかは1枚あたりの単価を計算しないと分かりません。毎回電卓をたたくのが面倒で、その計算と比較を自動でやってくれる場所がほしいと思ったのが始まりです。</p>
            <p>同じように忙しいパパ・ママが、迷う時間を減らして、その分を子どもとの時間に使えたらうれしいです。</p>
          </div>
        </section>

        <section>
          <h2 className={H2}>価格の集め方</h2>
          <div className={Box}>
            <p>楽天市場とYahoo!ショッピングの価格を、毎日2回（深夜と夕方）自動で集めています。</p>
            <p>同じ商品だけを比べるため、品目ごとに「必ず含む語」「含んだら別物の語」「本体価格の範囲」を決めて照合し、セット品・中古・付属品・並行輸入品・旧規格の残り在庫・転売価格は外しています。出品が1件しかない品目は、比べる相手がいないので最安として出しません。</p>
            <p>メーカーの終売・容量変更（例：明治ほほえみ 800g → 780g）は毎週点検し、見つけたら直しています。</p>
          </div>
        </section>

        <section>
          <h2 className={H2}>計算のルール</h2>
          <div className={Box}>
            <p><b>単価：</b>おむつ・おしりふきは1枚、粉ミルクは100g、液体ミルクやソープは100mlあたりで比べます。送料無料の出品があれば、その中の最安を採ります。</p>
            <p><b>買いライン：</b>Amazonのセール向けに「Amazonの価格がこの金額以下なら、楽天・Yahoo!より安い」という目安を出しています。消耗品は最安単価 × よく売られている入数（10円単位で切り捨て）、大物は同じモデルの最安値です。</p>
            <p><b>大チャンス：</b>記録している期間の最安で同じ計算をした金額です。記録が短いうちは、表示している記録日数も見て判断してください。</p>
            <p><b>含んでいないもの：</b>ポイント還元・クーポン・Amazon定期おトク便の割引は含みません。<Link href="/sale/amazon" className="underline text-[#3F5A3A]">買いライン早見表</Link>では、自分の還元率・割引率を入れて「実質」で比べられます。</p>
          </div>
        </section>

        <section>
          <h2 className={H2}>Amazonの価格を載せていない理由</h2>
          <div className={Box}>
            <p>Amazonアソシエイトの規約では、Amazonの価格を表示できるのはAmazonが提供する方法（公式APIなど）で取得した場合に限られます。条件を満たすまでは価格を載せず、楽天・Yahoo!の実データから計算した買いラインと、Amazonの検索リンクだけを置いています。</p>
          </div>
        </section>

        <section>
          <h2 className={H2}>広告について</h2>
          <div className={Box}>
            <p>当サイトはAmazonアソシエイト・楽天アフィリエイト・バリューコマース（Yahoo!ショッピング）などのアフィリエイトプログラムに参加しており、リンクから購入があると紹介料を受け取ります。並び順や「最安」「買いライン」の計算に、紹介料の有無や額は使っていません。</p>
          </div>
        </section>

        <section className="flex flex-wrap gap-2">
          <Link href="/omutsu" className="text-xs font-black bg-white border border-[#E8E1DC] px-4 py-2.5 rounded-full text-[#3F5A3A]">おむつ1枚あたりの最安値</Link>
          <Link href="/milk" className="text-xs font-black bg-white border border-[#E8E1DC] px-4 py-2.5 rounded-full text-[#3F5A3A]">粉ミルクの最安値</Link>
          <Link href="/sale/amazon" className="text-xs font-black bg-white border border-[#E8E1DC] px-4 py-2.5 rounded-full text-[#3F5A3A]">買いライン早見表</Link>
        </section>
      </main>
      <SpaBottomNav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
    </div>
  );
}
