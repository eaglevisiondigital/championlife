-- List the authorized Minden workspace for the campaign picker.
-- Keep the existing Minden-only scope, grants, and workspace actions.
begin;

do $change$
declare
  private_oid constant oid := 'private.outreach_volunteer_workspace(text,jsonb)'::regprocedure;
  public_oid constant oid := 'public.outreach_volunteer_workspace(text,jsonb)'::regprocedure;
  expected_acl constant text := '{postgres=X/postgres,authenticated=X/postgres}';
  old_fingerprint constant text := '31370d0f3b64a174586539a7e3aa9cd4';
  new_fingerprint constant text := 'e7ddea70d1be6b310abcf094878705e8';
  public_fingerprint constant text := '87cbeab6ac1b92d50138c090e5d6336f';
  old_block constant text := $old$ if not private.outreach_volunteer_can(c.id) then raise exception 'Verified organization staff manager required' using errcode='42501';end if;
$old$;
  new_block constant text := $new$ if not private.outreach_volunteer_can(c.id) then raise exception 'Verified organization staff manager required' using errcode='42501';end if;
 if p_action='campaigns' then
  if p_data is distinct from '{}'::jsonb then
   raise exception 'Unexpected volunteer campaign list parameters' using errcode='22023';
  end if;
  return case when exists (
   select 1 from public.outreach_volunteer_settings v where v.campaign_id=c.id
  ) then jsonb_build_array(jsonb_build_object('id',c.id,'name',c.name))
  else '[]'::jsonb end;
 end if;
$new$;
  old_definition text;
begin
  perform pg_advisory_xact_lock(hashtextextended('private.outreach_volunteer_workspace(text,jsonb)', 0));
  old_definition := pg_get_functiondef(private_oid);
  if md5(old_definition) is distinct from old_fingerprint
     or md5(pg_get_functiondef(public_oid)) is distinct from public_fingerprint
     or (select count(*) from pg_proc
         where oid in (private_oid, public_oid)
           and pg_get_userbyid(proowner) = 'postgres' and proacl::text = expected_acl) <> 2 then
    raise exception 'Volunteer workspace definition or access differs from the reviewed production baseline';
  end if;
  if length(old_definition) - length(replace(old_definition, old_block, '')) <> length(old_block) then
    raise exception 'Expected one volunteer workspace access block';
  end if;

  execute replace(old_definition, old_block, new_block);

  if md5(pg_get_functiondef(private_oid)) is distinct from new_fingerprint
     or md5(pg_get_functiondef(public_oid)) is distinct from public_fingerprint
     or (select count(*) from pg_proc
         where oid in (private_oid, public_oid)
           and pg_get_userbyid(proowner) = 'postgres' and proacl::text = expected_acl) <> 2 then
    raise exception 'Volunteer workspace definition or access failed verification';
  end if;
end
$change$;

commit;
