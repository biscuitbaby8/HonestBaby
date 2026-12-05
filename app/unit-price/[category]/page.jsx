import { permanentRedirect } from 'next/navigation';

// 旧「カテゴリの1枚あたり単価ランキング」。カテゴリの全商品の商品名から入数を読んで単価を出していたが、
// 複数サイズを選ぶ出品・防臭袋・サイズ違いが混ざり、正しい単価にならなかった（2026-12-05 精度点検）。
// 銘柄・サイズごとに照合を確かめている「単価で比べる」へ転送する（docs/site-quality.md）。
const TO = { 'おむつ': '/omutsu', 'トイレ用品': '/oshirifuki' };

export default async function UnitPricePage({ params }) {
  const { category } = await params;
  let cat = category;
  try { cat = decodeURIComponent(category); } catch { /* noop */ }
  permanentRedirect(TO[cat] || '/tanka');
}
