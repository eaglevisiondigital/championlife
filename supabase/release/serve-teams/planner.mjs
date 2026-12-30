import assert from 'node:assert/strict';

// The builder checks each source digest first. Use inclusive line numbers so
// reviewers can compare these sections directly with the original migrations.
function section(source, first, last, prefix) {
  const sql = source.split('\n').slice(first - 1, last).join('\n').trim();
  assert(sql.startsWith(prefix) && sql.endsWith(';'), `Unexpected SQL at lines ${first} to ${last}`);
  return sql;
}

const prerequisites = `do $planner_preflight$
declare
  signature text;
begin
  if not has_schema_privilege('authenticated','private','usage')
     or not has_schema_privilege('authenticated','public','usage') then
    raise exception 'Missing schema access for authenticated calls';
  end if;
  foreach signature in array array[
    'auth.uid()', 'private.people_chain_staff_consistent(uuid,uuid)',
    'private.has_staff_permission(uuid,text,uuid)', 'private.person_permission(uuid,uuid,text)',
    'private.verified_member_person(uuid,uuid)'
  ] loop
    if to_regprocedure(signature) is null
      or not has_function_privilege(to_regprocedure(signature),'execute') then
      raise exception 'Missing or inaccessible Serve Teams prerequisite %', signature;
    end if;
  end loop;
  -- The planner uses the organization-wide, two-argument permission check.
  if to_regprocedure('private.has_staff_permission(uuid,text)') is not null
     or (select pronargdefaults from pg_proc
         where oid='private.has_staff_permission(uuid,text,uuid)'::regprocedure) <> 1 then
    raise exception 'Review the staff permission signature before installing Serve Teams';
  end if;
  perform id, slug, name from public.organizations limit 0;
  perform organization_id, id, first_name, last_name from public.organization_people limit 0;
  perform organization_id, user_id, person_id, active from public.portal_account_links limit 0;
  perform organization_id, id, status from public.households limit 0;
  perform organization_id, household_id, person_id, active, relationship, is_family_manager
    from public.household_members limit 0;
  perform organization_id, household_id, primary_person_id, spouse_person_id
    from private.member_intake_spouses limit 0;
end
$planner_preflight$;`;

const checks = `do $planner_postcheck$
declare
  item record;
  routine oid;
  table_name text;
  relation oid;
begin
  foreach table_name in array array[
    'private.serve_config', 'private.serve_team_requirements', 'private.serve_templates',
    'private.serve_blockouts', 'private.serve_availability', 'private.serve_notices'
  ] loop
    relation := to_regclass(table_name);
    if not exists (select from pg_class where oid=relation and relkind='r'
        and relowner=current_user::regrole and relrowsecurity and not relforcerowsecurity)
      or exists (select from pg_trigger where tgrelid=relation and not tgisinternal)
      or exists (select from (values ('anon'), ('authenticated'), ('service_role')) r(role_name)
        where has_table_privilege(r.role_name,relation,'select,insert,update,delete,truncate,references,trigger')
           or has_any_column_privilege(r.role_name,relation,'select,insert,update,references')) then
      raise exception 'Check ownership, RLS and grants on %', table_name;
    end if;
  end loop;

  for item in
    select * from (values
      ('private.serve_admin(uuid)',true,false),
      ('private.serve_schedulable(uuid,uuid,uuid,boolean)',false,false),
      ('private.serve_person_conflicts(uuid,uuid,uuid,private.serve_plans)',false,false),
      ('private.serve_add_plan(uuid,uuid,date,time,text)',false,false),
      ('private.serve_snapshot(uuid,uuid,boolean,date,date)',false,false),
      ('private.serve_person_notices(uuid,uuid)',false,false),
      ('private.serve_read_notice(uuid,uuid,uuid)',false,false),
      ('private.serve_upcoming(uuid,uuid)',false,false)
    ) helpers(signature,definer,callable)
    union all
    select prefix || rpc, prefix='private.', true
    from (values ('private.'), ('public.')) schemas(prefix)
    cross join (values
      ('serve_teams(uuid,text,jsonb)'), ('serve_teams_by_slug(text,text,jsonb)'), ('serve_teams_context()'),
      ('serve_member_context()'), ('serve_member(uuid,uuid)'), ('serve_notice_read(uuid,uuid)')
    ) endpoints(rpc)
  loop
    routine := to_regprocedure(item.signature);
    if not exists (select from pg_proc where oid=routine and prokind='f'
        and proowner=current_user::regrole and prosecdef=item.definer and proconfig=array['search_path=""'])
      or has_function_privilege('authenticated',routine,'execute') is distinct from item.callable
      or has_function_privilege('anon',routine,'execute')
      or has_function_privilege('service_role',routine,'execute') then
      raise exception 'Unexpected Serve Teams function or grants for %', item.signature;
    end if;
  end loop;
  if (select count(*) from pg_proc where pronamespace in ('public'::regnamespace,'private'::regnamespace)
       and proname ~ '^serve_') <> 20
    or (select count(*) from pg_class where relnamespace in ('public'::regnamespace,'private'::regnamespace)
       and relkind not in ('i','I') and relname ~ '^serve_') <> 13
    or exists (select from pg_trigger where tgrelid='private.serve_assignments'::regclass and not tgisinternal) then
    raise exception 'Unexpected Serve Teams object or assignment trigger';
  end if;
end
$planner_postcheck$;`;

// Optional second transaction. The caller checks the seven calendar tables
// and the existing private.serve_upcoming before running this body.
export function plannerSQL({ teams, delivery, people }) {
  return [
    prerequisites,
    section(teams, 3, 10, 'create table private.serve_config '),
    section(teams, 57, 65, 'create table private.serve_team_requirements '),
    section(teams, 75, 84, 'create table private.serve_templates '),
    section(teams, 101, 125, 'create table private.serve_blockouts '),
    // Member RPCs read notices and mark them read. The historical trigger
    // also queues email, so omit the entire assignment trigger and worker.
    section(delivery, 2, 17, 'create table private.serve_notices '),
    ...[153, 158, 160, 162, 163].map(n => section(teams, n, n, 'alter table private.serve_')),
    section(delivery, 52, 52, 'alter table private.serve_notices '),
    `revoke all on private.serve_config, private.serve_team_requirements, private.serve_templates,
  private.serve_blockouts, private.serve_availability, private.serve_notices
  from public, anon, authenticated, service_role;`,
    section(teams, 170, 760, 'create function private.serve_admin('),
    section(delivery, 59, 75, 'create function private.serve_person_notices('),
    `revoke all on function private.serve_person_notices(uuid, uuid), private.serve_read_notice(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;`,
    section(people, 18, 111, 'create function private.serve_member_context()'),
    // Skip line 113, which would repeat the calendar helper's revocation.
    'revoke all on function ' + section(people, 114, 121, 'private.serve_member_context()'),
    checks,
  ].join('\n\n');
}
