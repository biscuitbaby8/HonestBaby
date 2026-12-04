-- 販売終了とみなして自動で非表示(is_blocked)にした日時。手動の非表示と区別し、再び見つかったら自動で戻す（docs/products.md）
alter table public.products add column if not exists retired_at timestamptz;
comment on column public.products.retired_at is '販売終了とみなして自動で非表示(is_blocked)にした日時。手動の非表示と区別し、再び見つかったら自動で戻すため（docs/products.md）';
create index if not exists products_retired_at_idx on public.products (retired_at) where retired_at is not null;
