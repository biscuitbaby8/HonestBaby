-- 単価ページ（定番）のショップへのクリックを記録する（2026-12-14）。
-- product_events は products の UUID だけを受けるため、定番（staple_offers）のクリックは記録できていなかった。
create table if not exists public.staple_events (
  id bigserial primary key,
  staple_id text not null check (staple_id ~ '^[a-z0-9-]{3,80}$'),
  event_type text not null check (event_type in ('outbound')),
  shop text check (shop in ('rakuten','yahoo','amazon','iherb')),
  surface text not null default 'staple',
  session_id text not null,
  created_at timestamptz not null default now(),
  unique (staple_id, session_id, event_type, shop)
);
alter table public.staple_events enable row level security;
create index if not exists staple_events_created_at_idx on public.staple_events (created_at);
