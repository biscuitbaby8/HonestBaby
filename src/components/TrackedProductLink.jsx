'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { trackImpression, trackClick } from '../lib/tracking';

// サーバーで描画する商品カード用のリンク。画面に入ったら「表示」、押したら「クリック」を product_events に記録する。
// 2026-12-05 にホームをサーバー描画へ作り直したとき ProductCard（記録つき）を使わなくなり、
// 12/6 から記録が0件になっていた（ランキングの係数の裏取りに使うデータ）。
export default function TrackedProductLink({ productId, surface = 'home', position = null, className, children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        trackImpression(productId, { surface, position });
        io.disconnect();
      }
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [productId, surface, position]);

  return (
    <Link ref={ref} href={`/product/${encodeURIComponent(productId)}`} prefetch={false} className={className}
      onClick={() => trackClick(productId, { surface, position })} {...rest}>
      {children}
    </Link>
  );
}
