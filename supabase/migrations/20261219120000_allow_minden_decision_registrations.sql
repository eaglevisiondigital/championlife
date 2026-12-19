-- Allow public decision registrations for the Minden outreach (campaign minden-2026).
-- Follows supabase/migrations/20261018121900_allow_huntsville_decision_registrations.sql.
-- The Minden decision signup page at /minden/ inserts outreach_registrations
-- with source 'minden_la_2026', matching the campaign code in
-- tools/backend-tests/minden-king-kind-access.test.mjs.
drop policy if exists "public insert outreach decision registrations" on public.outreach_registrations;
create policy "public insert outreach decision registrations"
  on public.outreach_registrations for insert
  to anon, authenticated
  with check (source in ('st_lucia_2026', 'bessemer_al_2026', 'huntsville_al_2026', 'minden_la_2026'));
