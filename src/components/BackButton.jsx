'use client';
import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

// ヘッダーの「戻る」。サイト内から来たときは1つ前のページへ、検索などから直接来たときはホームへ。
// （ホームへはロゴでも戻れる。docs/site-quality.md）
export default function BackButton() {
  const router = useRouter();
  const onClick = () => {
    let fromSite = false;
    try { fromSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin; } catch { /* noop */ }
    // サイト内のリンクで移ってきた場合（referrer は変わらないので NavDepth が数えている）
    try { if ((Number(sessionStorage.getItem('hb_nav_depth')) || 0) > 0) fromSite = true; } catch { /* noop */ }
    if (fromSite && window.history.length > 1) router.back();
    else router.push('/');
  };
  return (
    <button type="button" onClick={onClick} aria-label="前のページに戻る"
      className="flex items-center gap-0.5 text-xs font-bold text-white bg-[#7B8E76] pl-2.5 pr-4 py-2 rounded-full active:scale-95 transition-transform flex-shrink-0">
      <ChevronLeft className="w-4 h-4" />戻る
    </button>
  );
}
