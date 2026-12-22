-- One round trip for the club's records instead of one request per table.
-- SECURITY INVOKER on purpose: row level security still applies exactly as it does today,
-- so a signed-out guest gets precisely what the current policies allow them to read.
create or replace function public.club_snapshot(p_scope text default 'core')
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select case p_scope
    when 'core' then jsonb_build_object(
      'matches', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.matches t),
      'teams',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.teams t),
      'results', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.results t),
      'venues',  (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.venues t)
    )
    when 'rest' then jsonb_build_object(
      'players',        (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.players t),
      'rosters',        (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.rosters t),
      'goal_events',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.goal_events t),
      'match_quarters', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from public.match_quarters t)
    )
    else '{}'::jsonb
  end;
$$;

revoke execute on function public.club_snapshot(text) from public;
grant execute on function public.club_snapshot(text) to anon, authenticated;