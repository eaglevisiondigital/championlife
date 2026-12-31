-- PostgreSQL 17 with search_path restricted to pg_catalog. No application data.
with routines as (
  select p.oid::regprocedure::text as key, pg_get_functiondef(p.oid) as definition,
    pg_get_userbyid(p.proowner) as owner,
    has_function_privilege('anon',p.oid,'execute') as anon,
    has_function_privilege('authenticated',p.oid,'execute') as member,
    has_function_privilege('service_role',p.oid,'execute') as service
  from pg_proc p
  where pronamespace in ('private'::regnamespace,'public'::regnamespace)
    and (proname ~* '(classroom|platform_event)' or proname='family_hub')
), relations as (
  select oid,relname,relrowsecurity,relforcerowsecurity,pg_get_userbyid(relowner) as owner
  from pg_class where relnamespace='private'::regnamespace and relkind in ('r','p','v','f','m')
    and relname ~* '(classroom|platform_event)'
), structure as (
  select relname::text as key, (to_jsonb(r)-'oid')::text as definition from relations r
  union all
  select relname||'.column.'||attname, json_build_array(format_type(atttypid,atttypmod),
    attnotnull,pg_get_expr(adbin,adrelid))::text
  from relations r join pg_attribute a on a.attrelid=r.oid
    left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
  where attnum>0 and not attisdropped
  union all
  select relname||'.constraint.'||conname, pg_get_constraintdef(c.oid)
    from relations r join pg_constraint c on c.conrelid=r.oid
  union all
  select indexrelid::regclass::text,pg_get_indexdef(indexrelid)||indisvalid::text
    from relations r join pg_index i on i.indrelid=r.oid
)
select
  (select encode(sha256(convert_to(jsonb_agg(to_jsonb(f) order by key collate "C")::text,'UTF8')),'hex') from routines f),
  (select encode(sha256(convert_to(jsonb_agg(to_jsonb(s) order by key collate "C")::text,'UTF8')),'hex') from structure s)
