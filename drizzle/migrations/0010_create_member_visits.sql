create table if not exists public.member_visits (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  opens integer not null default 1,
  last_seen_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.member_visits enable row level security;
create policy "Admins read member visits" on public.member_visits
  for select to authenticated using (public.has_role((select auth.uid()), 'admin'));
grant select on public.member_visits to authenticated;
grant select, insert, update, delete on public.member_visits to service_role;

-- one mark per member per Korean calendar day; only ever writes the caller's own row
create or replace function public.touch_visit()
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.member_visits (user_id, day, opens, last_seen_at)
  select auth.uid(), (now() at time zone 'Asia/Seoul')::date, 1, now()
  where auth.uid() is not null
    and exists (select 1 from public.profiles p where p.id = auth.uid())
  on conflict (user_id, day) do update
    set opens = public.member_visits.opens + 1,
        last_seen_at = now();
$$;
revoke execute on function public.touch_visit() from public, anon;
grant execute on function public.touch_visit() to authenticated;