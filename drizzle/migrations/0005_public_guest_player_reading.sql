DROP POLICY IF EXISTS "Members can read players" ON public.players;

CREATE POLICY "Public can read players"
ON public.players
FOR SELECT
TO anon, authenticated
USING (true);

GRANT SELECT ON public.players TO anon, authenticated;