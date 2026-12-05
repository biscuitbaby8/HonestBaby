import Link from 'next/link';
import { Heart, ChevronRight } from 'lucide-react';
import SiteHeader from '@/src/components/SiteHeader';
import SpaBottomNav from '@/src/components/SpaBottomNav';
import MyStaples from '@/src/components/MyStaples';

// マイ（下ナビの右端）。うちの定番（端末に保存したピン留め）の一覧・外す操作と、お気に入り・ログイン（アプリ）への入口。
// 中身は端末ごとに違うので検索には出さない。
const SITE_URL = 'https://honestbaby-care.com';
export const metadata = {
  title: 'マイ（うちの定番）｜HonestBaby',
  description: 'よく買うおむつ・ミルクを「うちの定番」に登録して、毎日の最安と買い時の目安を確認できます。',
  alternates: { canonical: `${SITE_URL}/my` },
  robots: { index: false, follow: true },
};

export default function MyPage() {
  return (
    <div className="min-h-screen bg-[#FBF9F7] text-[#5A4C4C]">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 pt-5 pb-32 space-y-6">
        <h1 className="text-xl font-black text-[#2F3A2D]">マイ</h1>
        <MyStaples variant="page" />
        <section className="bg-white border border-[#F4EFEB] rounded-2xl p-4 text-[12px] leading-relaxed space-y-1.5">
          <h2 className="text-[13px] font-black text-[#3F3434]">うちの定番について</h2>
          <p>商品ページの「うちの定番に追加」で5つまで登録できます。登録はこの端末（ブラウザ）にだけ保存され、ログインはいりません。</p>
          <p>「買い時」「相場より高め」は、過去30日の毎日の最安（送料無料の出品）と比べた目安です。記録が7日分そろうまでは出ません。</p>
          <p><Link href="/tanka" className="underline font-bold text-[#3F5A3A]">単価で比べる</Link>から品目を選んで登録できます。</p>
        </section>
        <Link href="/?tab=user" className="flex items-center gap-3 bg-white rounded-2xl border border-[#EFE8E2] px-4 py-3.5">
          <Heart className="w-5 h-5 text-[#F2ABAC] flex-shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] font-black text-[#3F3434]">お気に入り・ログイン</span>
            <span className="block text-[11px] font-bold text-[#8A7F7F]">ベビーカーなどの商品のお気に入り・口コミ</span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#C9BFB8]" aria-hidden="true" />
        </Link>
      </main>
      <SpaBottomNav />
    </div>
  );
}
