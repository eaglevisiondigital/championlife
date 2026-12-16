-- Shared by the read-only preflight, locked preflight and both postchecks.
-- Compare PostgreSQL's canonical output with migration 01. Never run the helper.
do $staff_spec$
declare
  staff oid := to_regclass('private.classroom_staff_grants');
  helper oid := to_regprocedure('private.classroom_staff_role(uuid,uuid)');
  original_path text := current_setting('search_path');
begin
  if staff is null and helper is null and /* allow fresh */ then return; end if;
  if staff is null or helper is null then
    raise exception 'Classroom staff pair incomplete. Require both matching objects or neither.';
  end if;
  -- Force schema-qualified FK targets regardless of the operator's search path.
  perform set_config('search_path', 'pg_catalog', true);
  if not exists (
    select from pg_class c where c.oid = staff and c.relkind = 'r' and c.relpersistence = 'p'
      and c.relowner = 'postgres'::regrole and c.relrowsecurity and not c.relforcerowsecurity
      and not c.relispartition and c.reloftype = 0 and c.reloptions is null and c.relreplident = 'd'
      and not exists (select from aclexplode(coalesce(c.relacl, acldefault('r',c.relowner))) where grantee <> c.relowner)
  ) or exists (select from pg_policy where polrelid = staff)
    or exists (select from pg_rewrite where ev_class = staff)
    or exists (select from pg_trigger where tgrelid = staff and (not tgisinternal or tgenabled <> 'O'))
    or exists (select from pg_inherits where inhrelid = staff or inhparent = staff) then
    raise exception 'Classroom staff grants drift in table, RLS, privileges, policies, rules or triggers';
  end if;

  if exists (
    with actual as (
      select a.*, pg_get_expr(d.adbin,d.adrelid) as default_expr
      from pg_attribute a left join pg_attrdef d on (d.adrelid,d.adnum) = (a.attrelid,a.attnum)
      where a.attrelid = staff and a.attnum > 0
    )
    select from actual a full join (values
      (1,'organization_id','uuid',true, null),
      (2,'user_id',        'uuid',true, null),
      (3,'role',           'text',true, null),
      (4,'granted_by',     'uuid',true, null),
      (5,'granted_at','timestamptz',true, 'clock_timestamp()'),
      (6,'revoked_at','timestamptz',false,null)
    ) e(pos,col,typ,nn,expr) on a.attnum = e.pos
    where a.attnum is null or e.pos is null or a.attisdropped or a.attname <> e.col
      or a.atttypid <> e.typ::regtype or a.atttypmod <> -1 or a.attndims <> 0
      or a.attnotnull <> e.nn or a.default_expr is distinct from e.expr
      or a.attidentity <> '' or a.attgenerated <> '' or a.attacl is not null
      or a.attcollation <> (select typcollation from pg_type where oid = a.atttypid)
  ) then
    raise exception 'Classroom staff grants column drift';
  end if;

  if exists (
    select from (select * from pg_constraint where conrelid = staff) k full join (values
      ('classroom_staff_grants_pkey', 'PRIMARY KEY (organization_id, user_id)'),
      ('classroom_staff_grants_role_check', $check$CHECK ((role = ANY (ARRAY['station'::text, 'admin'::text])))$check$),
      ('classroom_staff_grants_organization_id_fkey', 'FOREIGN KEY (organization_id) REFERENCES public.organizations(id)'),
      ('classroom_staff_grants_user_id_fkey', 'FOREIGN KEY (user_id) REFERENCES auth.users(id)'),
      ('classroom_staff_grants_granted_by_fkey', 'FOREIGN KEY (granted_by) REFERENCES auth.users(id)')
    ) e(name,definition) on k.conname = e.name
    where k.oid is null or e.name is null or not k.convalidated or k.condeferrable or k.condeferred
      or not k.conislocal or k.connoinherit <> (k.contype <> 'c')
      or pg_get_constraintdef(k.oid) is distinct from e.definition
  ) or (select count(*) from pg_index where indrelid = staff) <> 1
    or not exists (select from pg_index where indrelid = staff and indisprimary and indisunique
      and indisvalid and indisready and indislive and indimmediate and pg_get_indexdef(indexrelid) =
        'CREATE UNIQUE INDEX classroom_staff_grants_pkey ON private.classroom_staff_grants USING btree (organization_id, user_id)') then
    raise exception 'Classroom staff grants constraint or index drift';
  end if;

  -- SHA-256 of the full pg_get_functiondef output, including header, settings and final LF.
  if not exists (
    select from pg_proc p where p.oid = helper and p.prokind = 'f' and p.proowner = 'postgres'::regrole
      and not exists (select from aclexplode(coalesce(p.proacl, acldefault('f',p.proowner))) where grantee <> p.proowner)
      and encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex') =
          '4435122f04a1f22d666b5870ee9e29a7b0d921d9fbd2739480016eb42e6c1afe'
  ) then
    raise exception 'Classroom staff role definition or privilege drift';
  end if;
  perform set_config('search_path', original_path, true);
end
$staff_spec$;
