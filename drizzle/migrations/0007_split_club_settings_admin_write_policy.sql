DROP POLICY IF EXISTS "club_settings_admin_write" ON public.club_settings;

CREATE POLICY "club_settings_admin_insert"
ON public.club_settings FOR INSERT TO authenticated
WITH CHECK (public.has_role((select auth.uid()), 'admin'));

CREATE POLICY "club_settings_admin_update"
ON public.club_settings FOR UPDATE TO authenticated
USING (public.has_role((select auth.uid()), 'admin'))
WITH CHECK (public.has_role((select auth.uid()), 'admin'));

CREATE POLICY "club_settings_admin_delete"
ON public.club_settings FOR DELETE TO authenticated
USING (public.has_role((select auth.uid()), 'admin'));