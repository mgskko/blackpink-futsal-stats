-- Guest-safe: references only tables every visitor may already read.
create or replace function public.club_core()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'matches', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.matches t),
    'teams',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.teams t),
    'results', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.results t),
    'venues',  (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.venues t)
  );
$$;

-- The squad's own records. Whoever may read these tables may read them here too,
-- and whoever may not still gets exactly the same refusal as before.
create or replace function public.club_rest()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'players',        (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.players t),
    'rosters',        (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.rosters t),
    'goal_events',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.goal_events t),
    'match_quarters', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.match_quarters t)
  );
$$;

drop function if exists public.club_snapshot(text);

revoke execute on function public.club_core() from public;
revoke execute on function public.club_rest() from public;
grant execute on function public.club_core() to anon, authenticated;
grant execute on function public.club_rest() to anon, authenticated;