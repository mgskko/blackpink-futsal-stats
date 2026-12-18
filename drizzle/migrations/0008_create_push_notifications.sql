create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
create policy "Members read own push subscriptions" on public.push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.push_config (
  id smallint primary key default 1 check (id = 1),
  vapid_public text not null,
  vapid_private_jwk jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_config enable row level security;
-- intentionally no policies: only the service role (the edge function) may read the VAPID private key

create table if not exists public.push_log (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table public.push_log enable row level security;
-- intentionally no policies: service role only

grant select, insert, update, delete on public.push_subscriptions, public.push_config, public.push_log to service_role;
grant select on public.push_subscriptions to authenticated;