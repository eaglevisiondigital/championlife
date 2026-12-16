-- Run before commit and independently in a read-only transaction. No business
-- calls, emails or writes. The hashes are pg_proc.prosrc after all 19 migrations.
/* staff spec */
do $postcheck$
declare
  item record;
  routine oid;
  feature constant text := '(classroom|platform_event)';
begin
  for item in select * from (values
    ('public.classroom_checkin_family(text,jsonb,uuid)',false,'1f23166d03ebf3e23d555e5ca2787c295551641268a4227ad3f7a81b8a584181'),
    ('public.classroom_checkin_staff(uuid,text,jsonb)',false,'8a76a22ef81ae9773c97fd262d85799531f6ffa2eac0c44c590c50e02c3066e6'),
    ('public.classroom_planning_center_import(uuid,jsonb,text)',true,'82b75f8c3f5c89ad7f9bac8e491371492085e412c192536c6ee98f3858f863c9'),
    ('private.classroom_checkin_family(text,jsonb,uuid)',true,'68a952d1f7acc468cd445eda0c774c7ed896d4dc08b30f5bc703756564219348'),
    ('private.classroom_checkin_staff(uuid,text,jsonb)',true,'4a4caba557ea3a0533406f2319e5c626ee53cfe4b1022239b34951008fafcbf6'),
    ('private.classroom_family_allergy_profiles(uuid,jsonb)',true,'14295621a5174082518bad71b20845de57e25f4b839c074e2a958d29283c1e03'),
    ('private.classroom_checkout_family(uuid,jsonb)',true,'8fda9434c6cffc1b0f2f87763b961920fe05afcad3b58ebec9ff415464c8146f'),
    ('private.family_hub(text)',true,'ff7884cbdd93210aa3f2e213cd0d5287c3bacc9f3699d5eef841e9f3bc0f6fd4')
  ) v(signature,definer,hash) loop
    routine := to_regprocedure(item.signature);
    if routine is null then raise exception 'Missing RPC %', item.signature; end if;
    if not exists(select from pg_proc p where p.oid=routine and p.prokind='f'
        and p.prorettype='jsonb'::regtype and p.prosecdef=item.definer and p.proowner='postgres'::regrole
        and 'search_path=""'=any(p.proconfig) and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=item.hash) then
      raise exception 'Incorrect final RPC definition %', item.signature;
    end if;
    if not has_function_privilege('authenticated',routine,'execute')
       or has_function_privilege('anon',routine,'execute')
       or has_function_privilege('service_role',routine,'execute') then
      raise exception 'Incorrect RPC grants %', item.signature;
    end if;
  end loop;
  if (select count(*) from pg_proc where pronamespace='public'::regnamespace
      and proname ~* feature) <> 18 then
    raise exception 'Expected exactly 17 Classroom and 1 Platform Events public functions';
  end if;
  for item in select oid, proname, proname in ('classroom_claim_contact_email','classroom_record_contact_email') as worker
    from pg_proc where pronamespace='public'::regnamespace and proname ~* feature loop
    if has_function_privilege('anon',item.oid,'execute')
      or has_function_privilege('authenticated',item.oid,'execute')=item.worker
      or has_function_privilege('service_role',item.oid,'execute')<>item.worker then
      raise exception 'Unexpected public role access for %', item.proname;
    end if;
  end loop;
  if not (select count(*) = 28 and bool_and(relkind='r' and relrowsecurity)
      from pg_class where relnamespace='private'::regnamespace
      and relname ~* feature and relkind in ('r','p','f')) then
    raise exception 'Expected 28 RLS-protected private tables';
  end if;
  if exists(select from pg_class c cross join (values ('anon'),('authenticated'),('service_role')) r(role_name)
      where relnamespace='private'::regnamespace and relkind in ('r','v')
        and relname ~* feature
        and has_table_privilege(r.role_name,c.oid,'select,insert,update,delete,truncate')) then
    raise exception 'Direct private Classroom data access detected';
  end if;
  if (select count(*) from pg_trigger where tgrelid='public.organization_people'::regclass
      and tgname in ('guard_person_write','audit_person_write') and tgenabled='O') <> 2 then
    raise exception 'Person guard or audit trigger left disabled';
  end if;
  if (select count(*) from supabase_migrations.schema_migrations where name ~* feature) <> 19
    or (select count(*) from supabase_migrations.schema_migrations h
      join (values /* inventory */) v(version,name,hash,adoption_hash) using(version,name)
      where cardinality(h.statements)=1
        and encode(sha256(convert_to(h.statements[1],'UTF8')),'hex') in (v.hash,v.adoption_hash)) <> 19 then
    raise exception 'History does not match all 19 effective SQL files';
  end if;
end
$postcheck$;
select p.oid::regprocedure as verified_rpc, has_function_privilege('authenticated',p.oid,'execute') as authenticated,
  has_function_privilege('anon',p.oid,'execute') as anon, has_function_privilege('service_role',p.oid,'execute') as service_role,
  encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') as body_sha256
from pg_proc p where p.pronamespace='public'::regnamespace
  and p.proname in ('classroom_checkin_family','classroom_checkin_staff','classroom_planning_center_import')
order by p.proname;
select 'Verified 19/19 migrations, 28 private RLS tables and 18 public function grants' as postcheck,
  case when encode(sha256(convert_to(statements[1],'UTF8')),'hex') = '/* adoption hash */'
       then 'adoption mode' else 'fresh mode' end as recorded_mode
from supabase_migrations.schema_migrations where version='20261206000100';
