-- After verified target in a read-only transaction. Repeated under the ledger
-- lock before DDL. Catalog inspection only, no RPC calls or member records.
do $precheck$
declare
  pattern constant text := 'family(_hub)?_kids';
  objects text[];
  history text[];
  signature text;
begin
  -- Include nonstandard schemas and overloads as well as partial installations.
  select array_agg(pg_describe_object(catalog, id, sub_id) order by catalog,id,sub_id)
    into objects from (
      select 'pg_class'::regclass,oid,0 from pg_class where relname ~* pattern
      union all select 'pg_proc'::regclass,oid,0 from pg_proc where proname ~* pattern
      union all select 'pg_type'::regclass,oid,0 from pg_type where typname ~* pattern
      union all select 'pg_namespace'::regclass,oid,0 from pg_namespace where nspname ~* pattern
      union all select 'pg_policy'::regclass,oid,0 from pg_policy where polname ~* pattern
      union all select 'pg_constraint'::regclass,oid,0 from pg_constraint where conname ~* pattern
      union all select 'pg_trigger'::regclass,oid,0 from pg_trigger where tgname ~* pattern
      union all select 'pg_event_trigger'::regclass,oid,0 from pg_event_trigger where evtname ~* pattern
      union all select 'pg_extension'::regclass,oid,0 from pg_extension where extname ~* pattern
      union all select 'pg_publication'::regclass,oid,0 from pg_publication where pubname ~* pattern
      union all select 'pg_statistic_ext'::regclass,oid,0 from pg_statistic_ext where stxname ~* pattern
      union all select 'pg_rewrite'::regclass,oid,0 from pg_rewrite where rulename ~* pattern
      union all select 'pg_class'::regclass,attrelid,attnum from pg_attribute
        where attnum > 0 and not attisdropped and attname ~* pattern
    ) inventory(catalog,id,sub_id);
  select array_agg(format('%s %s',version,name) order by version) into history
    from supabase_migrations.schema_migrations where version='20261217133400' or name ~* pattern;
  if objects is not null or history is not null then
    raise exception 'Existing Family Kids objects % or migration history %. Stop for review.',
      coalesce(objects,'{}'),coalesce(history,'{}');
  end if;

  perform version,name,statements from supabase_migrations.schema_migrations limit 0;
  perform id,email_confirmed_at,is_anonymous,deleted_at,banned_until from auth.users limit 0;
  perform id,name,kind,slug from public.organizations limit 0;
  perform id,organization_id,status from public.households limit 0;
  perform organization_id,household_id,person_id,active from public.household_members limit 0;
  perform organization_id,user_id,role,revoked_at from private.classroom_staff_grants limit 0;
  foreach signature in array array[
    'auth.uid()','public.family_hub(text)','private.verified_member_person(uuid,uuid)',
    'private.people_chain_staff_consistent(uuid,uuid)','private.has_staff_permission(uuid,text,uuid)',
    'private.classroom_staff_role(uuid,uuid)'
  ] loop
    if to_regprocedure(signature) is null then raise exception 'Missing prerequisite %',signature; end if;
  end loop;
  if not exists (select from pg_proc where oid='private.has_staff_permission(uuid,text,uuid)'::regprocedure
                 and pronargdefaults >= 1) then
    raise exception 'Missing two-argument staff permission check';
  end if;
  if to_regrole('anon') is null or to_regrole('service_role') is null
    or not has_schema_privilege('authenticated','private','usage')
    or not has_schema_privilege('authenticated','public','usage')
    or not has_schema_privilege('private','create') or not has_schema_privilege('public','create')
    or not has_table_privilege('supabase_migrations.schema_migrations','insert') then
    raise exception 'Missing role or schema / migration privileges';
  end if;
  if (select count(*) from public.organizations where slug='champion-life' and kind='church') <> 1 then
    raise exception 'Expected exactly one Champion Life church';
  end if;
end
$precheck$;
select 'PASS' as precheck, 0 as existing_family_kids_objects, 0 as matching_migrations, 1 as champion_life_churches;
