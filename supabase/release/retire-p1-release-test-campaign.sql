-- Retire the Nov 18 release fixture. Preserve its closing date and all linked history.
-- Only the campaigns branches change. Direct access checks and other actions stay intact.
do $retire$
declare
  fixture constant uuid := 'e0916d83-d531-41f1-8c57-c3629190ca6c';
  patch record;
  original text;
  revised text;
  changed int;
begin
  update public.outreach_campaigns
     set status = 'closed', revision = revision + 1
   where id = fixture and organization_id = 'd8c16880-d116-40d2-b851-522a0e510726'
     and code = 'p1_release_acceptance_20261118'
     and name = 'P1 RELEASE TEST ONLY - no actual outreach'
     and settings @> '{"release_fixture":true}'::jsonb
     and status = 'registration_open' and revision = 2
     and closed_at = '2026-11-18 15:27:13.762379+00'::timestamptz;
  get diagnostics changed = row_count;
  if changed <> 1 then raise exception 'Expected one open release fixture'; end if;

  for patch in
    select * from (values
      ('private.outreach_registration_workspace(text,uuid,jsonb)'::regprocedure,
       '442aa8e7bb822de136f0126a93c02ba3', 'z.id',
       'where private.outreach_registration_can(z.id,''registration.view'')'),
      ('public.outreach_campaign_email_workspace(text,uuid,jsonb)'::regprocedure,
       '18f23cb788de1e785ca1bc4e359d1e55', 'c.id',
       'where private.outreach_campaign_email_can(c.id)')
    ) as targets(fn, expected_md5, id_column, predicate)
  loop
    original := pg_get_functiondef(patch.fn);
    if md5(original) is distinct from patch.expected_md5
       or length(original) - length(replace(original, patch.predicate, '')) <> length(patch.predicate) then
      raise exception 'Unexpected chooser definition for %', patch.fn;
    end if;
    revised := replace(original, patch.predicate,
      patch.predicate || format(' and %s <> %L::uuid', patch.id_column, fixture));
    execute revised;
    if pg_get_functiondef(patch.fn) is distinct from revised or not exists (
      select 1 from pg_proc where oid = patch.fn and pg_get_userbyid(proowner) = 'postgres'
        and proacl::text = '{postgres=X/postgres,authenticated=X/postgres}'
    ) then raise exception 'Chooser verification failed for %', patch.fn; end if;
  end loop;
end
$retire$;
