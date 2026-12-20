ALTER POLICY "Public can read dues" ON public.monthly_dues
  TO authenticated
  USING ((select public.is_club_member((select auth.uid()))));

ALTER POLICY "Public can read player comments" ON public.player_comments
  TO authenticated
  USING (
    (select public.is_club_member((select auth.uid())))
    OR user_id = (select auth.uid())
  );

ALTER POLICY "Public can read reactions" ON public.comment_reactions
  TO authenticated
  USING (
    (select public.is_club_member((select auth.uid())))
    OR user_id = (select auth.uid())
  );

ALTER POLICY "Public can read mom votes" ON public.mom_votes
  TO authenticated
  USING (
    (select public.is_club_member((select auth.uid())))
    OR voter_id = (select auth.uid())
  );

ALTER POLICY "Public can read worst votes" ON public.worst_votes
  TO authenticated
  USING (
    (select public.is_club_member((select auth.uid())))
    OR voter_id = (select auth.uid())
  );

ALTER POLICY "Public can read treasury" ON public.treasury_entries
  TO authenticated
  USING ((select public.is_club_member((select auth.uid()))));

ALTER POLICY "Public can read comments" ON public.match_comments
  TO authenticated
  USING (
    (select public.is_club_member((select auth.uid())))
    OR user_id = (select auth.uid())
  );

ALTER POLICY "Public can read fines" ON public.player_fines
  TO authenticated
  USING ((select public.is_club_member((select auth.uid()))));

ALTER POLICY "Public can read profiles" ON public.profiles
  TO authenticated
  USING (
    id = (select auth.uid())
    OR (select public.is_club_member((select auth.uid())))
  );

ALTER POLICY "Public can read players" ON public.players
  TO authenticated
  USING (
    (select public.is_club_member((select auth.uid())))
    OR NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.player_id IS NOT NULL
    )
  );

ALTER POLICY "Public can read predictions" ON public.match_predictions
  TO authenticated
  USING (
    (select public.is_club_member((select auth.uid())))
    OR voter_id = (select auth.uid())
  );

ALTER POLICY "Public can read attendance" ON public.match_attendance
  TO authenticated
  USING ((select public.is_club_member((select auth.uid()))));

REVOKE SELECT ON
  public.monthly_dues,
  public.player_comments,
  public.comment_reactions,
  public.mom_votes,
  public.worst_votes,
  public.treasury_entries,
  public.match_comments,
  public.player_fines,
  public.profiles,
  public.players,
  public.match_predictions,
  public.match_attendance
FROM anon;