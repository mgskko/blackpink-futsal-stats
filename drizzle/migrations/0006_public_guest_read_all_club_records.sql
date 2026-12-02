DROP POLICY IF EXISTS "club_settings_read_members" ON public.club_settings;
CREATE POLICY "Public can read club settings" ON public.club_settings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read reactions" ON public.comment_reactions;
CREATE POLICY "Public can read reactions" ON public.comment_reactions FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read attendance" ON public.match_attendance;
CREATE POLICY "Public can read attendance" ON public.match_attendance FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read comments" ON public.match_comments;
CREATE POLICY "Public can read comments" ON public.match_comments FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read predictions" ON public.match_predictions;
CREATE POLICY "Public can read predictions" ON public.match_predictions FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "rating_overrides_select_members" ON public.match_rating_overrides;
CREATE POLICY "Public can read rating overrides" ON public.match_rating_overrides FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read mom_votes" ON public.mom_votes;
CREATE POLICY "Public can read mom votes" ON public.mom_votes FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read dues" ON public.monthly_dues;
CREATE POLICY "Public can read dues" ON public.monthly_dues FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read player comments" ON public.player_comments;
CREATE POLICY "Public can read player comments" ON public.player_comments FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can view fines" ON public.player_fines;
CREATE POLICY "Public can read fines" ON public.player_fines FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members or owner can read profiles" ON public.profiles;
CREATE POLICY "Public can read profiles" ON public.profiles FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "squad_depth_select_members" ON public.squad_depth;
CREATE POLICY "Public can read squad depth" ON public.squad_depth FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read tactics" ON public.tactics;
CREATE POLICY "Public can read tactics" ON public.tactics FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read team_history" ON public.team_history;
CREATE POLICY "Public can read team history" ON public.team_history FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "treasury_select_members" ON public.treasury_entries;
CREATE POLICY "Public can read treasury" ON public.treasury_entries FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Members can read worst_votes" ON public.worst_votes;
CREATE POLICY "Public can read worst votes" ON public.worst_votes FOR SELECT TO anon, authenticated USING (true);

GRANT SELECT ON TABLE
  public.club_settings,
  public.comment_reactions,
  public.match_attendance,
  public.match_comments,
  public.match_predictions,
  public.match_rating_overrides,
  public.mom_votes,
  public.monthly_dues,
  public.player_comments,
  public.player_fines,
  public.profiles,
  public.squad_depth,
  public.tactics,
  public.team_history,
  public.treasury_entries,
  public.worst_votes
TO anon, authenticated;

REVOKE INSERT, UPDATE, DELETE ON TABLE
  public.club_settings,
  public.comment_reactions,
  public.goal_events,
  public.match_attendance,
  public.match_comments,
  public.match_predictions,
  public.match_quarters,
  public.match_rating_overrides,
  public.matches,
  public.mom_votes,
  public.monthly_dues,
  public.player_comments,
  public.player_fines,
  public.players,
  public.profiles,
  public.results,
  public.rosters,
  public.squad_depth,
  public.tactics,
  public.team_history,
  public.teams,
  public.treasury_entries,
  public.user_roles,
  public.venues,
  public.worst_votes
FROM anon;