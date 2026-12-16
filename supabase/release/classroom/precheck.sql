-- Executed inside BEGIN READ ONLY after target.sql, and again under the ledger
-- lock before the first migration. No DDL, data changes, jobs or RPC calls.
do $precheck$
declare
  item text;
  staff oid := to_regclass('private.classroom_staff_grants');
  helper oid := to_regprocedure('private.classroom_staff_role(uuid,uuid)');
  feature constant text := '(classroom|platform_event)';
begin
  if current_setting('server_version_num')::int < 150000 then
    raise exception 'PostgreSQL 15 or newer required for security_invoker views';
  end if;
  foreach item in array array[
    'supabase_migrations.schema_migrations','auth.users','public.organizations',
    'public.organization_people','public.organization_staff_directory','public.households',
    'public.household_members','public.portal_account_links','public.portal_areas',
    'public.outreach_campaigns','public.outreach_campaign_registrants',
    'public.outreach_event_registrations','public.outreach_event_attendees',
    'private.person_serving_background_checks','private.member_intake_person_details',
    'private.member_intake_write_context'
  ] loop
    if to_regclass(item) is null then raise exception 'Missing prerequisite table %', item; end if;
  end loop;
  foreach item in array array[
    'auth.uid()','public.family_hub(text)','private.family_hub(text)',
    'private.has_staff_permission(uuid,text,uuid)','private.verified_member_person(uuid,uuid)',
    'private.member_intake_contact(jsonb,boolean)','private.member_intake_household_of(uuid,uuid)',
    'private.member_intake_match(uuid,jsonb,uuid,uuid,uuid)','private.member_intake_person(uuid,uuid,jsonb,boolean)',
    'private.member_intake_phone(text)','private.outreach_verified(uuid)',
    'private.people_chain_staff_consistent(uuid,uuid)','private.person_serving_schedule(uuid,uuid)',
    'private.portal_has_access(uuid,uuid)'
  ] loop
    if to_regprocedure(item) is null then raise exception 'Missing prerequisite function %', item; end if;
  end loop;
  perform email_confirmed_at,is_anonymous,deleted_at,banned_until from auth.users limit 0;
  perform backend_id,transaction_id,organization_id,actor_user_id from private.member_intake_write_context limit 0;
  perform version,name,statements from supabase_migrations.schema_migrations limit 0;
  if not has_table_privilege('supabase_migrations.schema_migrations','insert') then
    raise exception 'Migration ledger is not writable by the release role';
  end if;
  if not exists(select 1 from public.organizations where slug='champion-life') then
    raise exception 'Expected Champion Life tenant missing';
  end if;
  if (select count(*) from pg_trigger where tgrelid='public.organization_people'::regclass
      and tgname in ('guard_person_write','audit_person_write') and tgenabled='O') <> 2 then
    raise exception 'Person guard and audit triggers must both be enabled';
  end if;
  if to_regrole('anon') is null or not has_schema_privilege('authenticated','private','usage')
     or not has_schema_privilege('service_role','private','usage') then
    raise exception 'Missing application role or private schema access';
  end if;
  if exists (
    select from supabase_migrations.schema_migrations h
    join (values /* inventory */) v(version,name,hash,adoption_hash) on h.version=v.version or h.name=v.name
  ) or exists(select from supabase_migrations.schema_migrations where name ~* feature) then
    raise exception 'Classroom migration history collision. This pack requires 0 of 19 installed.';
  end if;
  -- Migration 06 replaces this shared projection. Refuse to overwrite Serve Teams
  -- or any other variant of the reviewed People / Family Hub baseline.
  if to_regclass('private.serve_teams') is not null
    or to_regprocedure('private.serve_upcoming(uuid,uuid)') is not null
    or (select encode(sha256(convert_to(prosrc,'UTF8')),'hex') from pg_proc
        where oid='private.family_hub(text)'::regprocedure)
      is distinct from '6a7b9b145eabc6c51c215d2650150aa8f82eff9644c3ebac365e318dce550f9f' then
    raise exception 'Family Hub drift or Serve Teams present. Review the combined migration first.';
  end if;
  -- Only the exact pair and the table's own PK, constraints and implicit types
  -- are eligible. An overload, namesake in another schema or extra index fails.
  if exists (select from pg_class c where c.relname ~* feature and c.oid is distinct from staff
      and not exists (select from pg_index i where i.indrelid = staff and i.indisprimary and i.indexrelid = c.oid))
    or exists (select from pg_proc where proname ~* feature and oid is distinct from helper)
    or exists (select from pg_type t where t.typname ~* feature and not exists (
      select from pg_type row_type where row_type.typrelid = staff and t.oid in (row_type.oid,row_type.typarray)))
    or exists (select from pg_constraint where conname ~* feature and conrelid is distinct from staff)
    or exists (select from pg_trigger where tgname ~* feature)
    or exists (select from pg_event_trigger where evtname ~* feature)
    or exists (select from pg_extension where extname ~* feature)
    or exists (select from pg_publication where pubname ~* feature)
    or exists (select from pg_statistic_ext where stxname ~* feature)
    or exists (select from pg_policy where polname ~* feature)
    or exists (select from pg_rewrite where rulename ~* feature)
    or exists (select from pg_namespace where nspname ~* feature)
    or exists (select from pg_attribute where attnum > 0 and not attisdropped and
      (attname ~* feature or (attrelid = 'public.organization_people'::regclass and attname = 'is_child'))) then
    raise exception 'Untracked Classroom or Platform Events objects already exist';
  end if;
end
$precheck$;
/* staff spec */
select 'Prerequisites satisfied, 0/19 Classroom migrations installed' as precheck,
  case when to_regclass('private.classroom_staff_grants') is null then 'fresh mode'
       else 'adoption mode' end as install_mode;
