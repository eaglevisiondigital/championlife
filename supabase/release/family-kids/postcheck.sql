-- Immediate release check before COMMIT and again independently in read-only
-- mode, before any staff setup. No RPC calls or reads of lesson content.
do $postcheck$
declare
  tab text;
  entry record;
  fn oid;
begin
  foreach tab in array array['private.family_kids_settings','private.family_kids_weeks'] loop
    if not exists (select from pg_class c where c.oid=to_regclass(tab)
        and c.relkind='r' and c.relrowsecurity and c.relowner='postgres'::regrole
        and not exists (select from pg_policy where polrelid=c.oid)) then
      raise exception 'Bad table, owner, RLS or policy state for %',tab;
    end if;
    if exists (select from pg_class c, lateral aclexplode(c.relacl) a
        where c.oid=tab::regclass and a.grantee<>c.relowner)
      or exists (select from pg_attribute where attrelid=tab::regclass and attacl is not null)
      or exists (select from unnest(array['anon','authenticated','service_role']) r
        where has_table_privilege(r,tab,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        or has_any_column_privilege(r,tab,'SELECT,INSERT,UPDATE,REFERENCES')) then
      raise exception 'Unexpected access to %',tab;
    end if;
  end loop;

  -- Check both the explicit ACL (including PUBLIC) and effective privileges.
  if not has_schema_privilege('authenticated','private','usage')
    or not has_schema_privilege('authenticated','public','usage') then
    raise exception 'Missing authenticated schema access';
  end if;
  if (select count(*) from pg_proc where proname ~* 'family(_hub)?_kids') <> 5 then
    raise exception 'Expected exactly five Family Kids functions';
  end if;
  for entry in select * from (values
    ('private.family_kids_string(jsonb,integer,boolean)',false,false,'db0ac2ca4c3119c2cb901331868d92afb094de331eb5037fe96dae093b4481d0'),
    ('private.family_kids_content(jsonb,boolean)',false,false,'726b07ed2375c5c2b595b1c0d930a6759b2f057182ced5a70238865bc0f0662f'),
    ('private.family_kids_week(private.family_kids_weeks)',false,false,'312cd0369905c12d928c4530192c6557c4884d602e125e688513b1f113e56c66'),
    ('private.family_kids(text,text,jsonb)',true,true,'dfffab9b5ddbb681c797843d2c3d6e9567729a7d826ec49cb37ee3477d3cda15'),
    ('public.family_kids(text,text,jsonb)',false,true,'1d3c8d8e77729dfc52fffa7844e17fa114cac2a373ab11c6eb174caafe5f1371')
  ) v(signature,definer,allow_authenticated,body_hash) loop
    fn := to_regprocedure(entry.signature);
    if not exists (select from pg_proc p where p.oid=fn and p.prokind='f'
        and p.proowner='postgres'::regrole and p.prosecdef=entry.definer
        and 'search_path=""'=any(p.proconfig)
        and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=entry.body_hash) then
      raise exception 'Bad function definition for %',entry.signature;
    end if;
    if has_function_privilege('authenticated',fn,'EXECUTE') <> entry.allow_authenticated
      or has_function_privilege('anon',fn,'EXECUTE') or has_function_privilege('service_role',fn,'EXECUTE')
      or exists (select from pg_proc p, lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
        where p.oid=fn and a.grantee<>p.proowner and
          (not entry.allow_authenticated or a.grantee<>'authenticated'::regrole or a.is_grantable)) then
      raise exception 'Bad execute grants for %',entry.signature;
    end if;
  end loop;

  if (select count(*) from private.family_kids_settings) <> 1
     or not exists (select from private.family_kids_settings s join public.organizations o on o.id=s.organization_id
       where o.slug='champion-life' and o.kind='church' and s.brand_name='Champion Kids'
         and s.logo='lion' and s.color='#1265a8' and s.timezone='America/Chicago' and s.tier='home' and s.pack='custom')
     or exists (select from private.family_kids_weeks) then
    raise exception 'Wrong seed. Expected only Champion Life settings and no lessons';
  end if;
  if (select count(*) from supabase_migrations.schema_migrations where name ~* 'family(_hub)?_kids') <> 1
     or not exists (select from supabase_migrations.schema_migrations where version='20261217133400'
       and name='family_hub_kids' and cardinality(statements)=1
       and encode(sha256(convert_to(statements[1],'UTF8')),'hex')='c193f69d4d9ba0bf88e05e51fb60eff730f931cc4acc3f3d343671d63d115b0a') then
    raise exception 'Unexpected migration history for 20261217133400';
  end if;
end
$postcheck$;

select oid::regclass as verified_table, relrowsecurity as rls, relacl as table_grants
  from pg_class where relnamespace='private'::regnamespace and relname in ('family_kids_settings','family_kids_weeks')
  order by relname;
select oid::regprocedure as verified_function, prosecdef as security_definer,
  has_function_privilege('authenticated',oid,'EXECUTE') as authenticated,
  has_function_privilege('anon',oid,'EXECUTE') as anon, has_function_privilege('service_role',oid,'EXECUTE') as service_role
  from pg_proc where proname ~* 'family(_hub)?_kids' order by 1;
select 'PASS' as postcheck, '20261217133400' as verified_migration, o.slug,s.brand_name,s.logo,s.color,s.timezone,s.tier,s.pack,
  (select count(*) from private.family_kids_weeks) as weeks
  from private.family_kids_settings s join public.organizations o on o.id=s.organization_id;
