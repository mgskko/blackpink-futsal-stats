-- Guests could always read the squad list; the security sweep narrowed it to signed-in
-- users while the policy kept the name "Public can read players". Restore guest reads the
-- same way every other public record in this schema does it, as a separate policy so the
-- signed-in rule above is not disturbed.
create policy "Anyone can read players"
  on public.players
  for select
  to anon
  using (true);

grant select on public.players to anon;