-- Check the recorded stage without invoking any application functions.
set local search_path = pg_catalog;
do $extension$
declare
  expected constant integer := /* stage */;
  feature constant text := '(classroom|platform_event)';
  routines_hash text;
  structure_hash text;
begin
  if current_setting('server_version_num')::int / 10000 <> 17 then
    raise exception 'Review catalog fingerprints for this PostgreSQL major version';
  end if;
  if (select count(*) from supabase_migrations.schema_migrations where name ~* feature) <> expected
    or exists (
      select from (values /* inventory */) v(position_no,version,name,digest,alternate)
      left join supabase_migrations.schema_migrations h on h.version=v.version
      where case when v.position_no > expected then h.version is not null
        else (h.name=v.name and cardinality(h.statements)=1
          and encode(sha256(convert_to(h.statements[1],'UTF8')),'hex') in (v.digest,v.alternate)) is not true end
    ) then raise exception 'Incorrect Classroom history or reserved version at stage %', expected;
  end if;
  /* catalog */
  into routines_hash, structure_hash;
  if routines_hash is distinct from '/* routines */' then
    raise exception 'Routine definition, owner or execute privilege drift at stage %', expected;
  end if;
  if structure_hash is distinct from '/* structure */' then
    raise exception 'Classroom structure, owner or RLS drift at stage %', expected;
  end if;
  if exists (
    select from pg_class c cross join (values ('anon'),('authenticated'),('service_role')) r(role_name)
    where c.relnamespace='private'::regnamespace and c.relname ~* feature and c.relkind in ('r','v')
    and (has_table_privilege(r.role_name,c.oid,'select,insert,update,delete,truncate,references,trigger')
      or has_any_column_privilege(r.role_name,c.oid,'select,insert,update,references'))
  ) then raise exception 'Unexpected direct Classroom access'; end if;
  if exists (select from pg_policy p join pg_class c on c.oid=p.polrelid
    where c.relnamespace='private'::regnamespace and c.relname ~* feature) then
    raise exception 'Unexpected direct Classroom policy';
  end if;
  if (select count(*) from pg_trigger where tgrelid='public.organization_people'::regclass
      and tgname in ('guard_person_write','audit_person_write') and tgenabled='O') <> 2 then
    raise exception 'Person guard or audit trigger disabled';
  end if;
  if (select count(*) from pg_class where relnamespace='private'::regnamespace and relname ~* feature
      and relkind='r' and relrowsecurity) <> (case when expected=19 then 28 else 29 end)
    or (select count(*) from pg_proc where pronamespace='public'::regnamespace and proname ~* feature)
      <> (case expected when 19 then 18 when 27 then 20 else 21 end) then
    raise exception 'Incorrect RLS table or public routine count';
  end if;
end
$extension$;
select 'Verified Classroom stage /* stage */' as extension_result;
