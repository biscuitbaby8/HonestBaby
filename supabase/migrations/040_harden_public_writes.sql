-- ブラウザからの書き込みの締め直しと、動いていなかった会員機能の修復（2026-12-23 本番適用済み）。
-- 考え方は docs/products.md「検索からの取り込み」と docs/user-features.md。

-- 1) products / shops_prices: ブラウザからの書き込みを全廃（書き込みはサーバーの service role だけ）
drop policy if exists "products_insert_unblocked" on public.products;
drop policy if exists "products_update_placeholder_image" on public.products;
revoke insert, update, delete, truncate, references, trigger on public.products from anon, authenticated;
revoke insert (category, rakuten_item_code, rating, ai_analysis, name, last_synced_at, is_market_wide, brand, reviews_count, sub_category, image_url),
       update (image_url) on public.products from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.shops_prices from anon, authenticated;

-- 2) inquiries: 誰でも読める設定をやめ、ログインした本人の送信だけにする（閲覧は Supabase の管理画面）
drop policy if exists "管理者は全件参照できる" on public.inquiries;
revoke all on public.inquiries from anon, authenticated;
grant insert (user_id, user_email, category, content) on public.inquiries to authenticated;

-- 3) price_alerts: 同じ商品のアラートを上書き保存できるようにする
alter table public.price_alerts add constraint price_alerts_user_product_key unique (user_id, product_code);

-- 4) push_subscriptions: 同じ端末の登録し直し（upsert の更新側）を本人に許可
create policy "Users can update own subscriptions" on public.push_subscriptions
  for update to authenticated
  using (user_id = (auth.uid())::text) with check (user_id = (auth.uid())::text);

-- 5) reviews: ログインした本人の投稿だけ許可。helpful_count などは書けない
revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert (product_id, rating, comment, tags, user_id, user_name, image_url, baby_age_months) on public.reviews to authenticated;
create unique index reviews_user_product_key on public.reviews (user_id, product_id) where user_id is not null;
create policy "Users can insert own reviews" on public.reviews
  for insert to authenticated
  with check (
    user_id = (auth.uid())::text
    and product_id is not null
    and rating between 1 and 5
    and char_length(coalesce(comment, '')) <= 2000
    and char_length(coalesce(user_name, '')) <= 30
    and cardinality(tags) <= 12
    and char_length(array_to_string(tags, '')) <= 300
    and (baby_age_months is null or baby_age_months between 0 and 240)
    and (image_url is null or image_url like
      'https://dvklyvkgxdcxqgcfczqj.supabase.co/storage/v1/object/public/review-photos/' || (auth.uid())::text || '/%')
  );
