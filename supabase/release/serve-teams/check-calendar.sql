-- Postcondition for the private calendar and prerequisite for the optional planner.
do $calendar$
declare
  tab regclass;
  helper oid := to_regprocedure('private.serve_upcoming(uuid,uuid)');
begin
  if (select count(*) from pg_proc where pronamespace in ('public'::regnamespace,'private'::regnamespace)
      and proname ~ '^serve_') <> 1 or not exists (
    select from pg_proc where oid = helper and proowner = current_user::regrole
      and not prosecdef and provolatile = 's' and proconfig = array['search_path=""']
      and encode(sha256(convert_to(prosrc,'UTF8')),'hex') = '/* helper digest */'
  ) or exists (select from unnest(array['anon','authenticated','service_role']) app
               where has_function_privilege(app, helper, 'execute')) then
    raise exception 'Unexpected Serve Teams function, definition or permissions';
  end if;
  if (select count(*) from pg_class where relnamespace in ('public'::regnamespace,'private'::regnamespace)
      and relkind not in ('i','I') and relname ~ '^serve_') <> 7 then
    raise exception 'Expected only the seven private calendar tables';
  end if;
  foreach tab in array array[
    'private.serve_teams'::regclass, 'private.serve_positions'::regclass,
    'private.serve_team_leaders'::regclass, 'private.serve_memberships'::regclass,
    'private.serve_service_types'::regclass, 'private.serve_plans'::regclass,
    'private.serve_assignments'::regclass
  ] loop
    if not exists (select from pg_class where oid = tab and relkind = 'r'
                   and relowner = current_user::regrole and relrowsecurity and not relforcerowsecurity)
      or exists (select from pg_trigger where tgrelid = tab and not tgisinternal)
      or exists (select from unnest(array['anon','authenticated','service_role']) app
                 where has_table_privilege(app, tab, 'select,insert,update,delete,truncate,references,trigger')
                    or has_any_column_privilege(app, tab, 'select,insert,update,references')) then
      raise exception 'Unexpected owner, security, trigger or privileges on %', tab;
    end if;
  end loop;
  -- A null organization cannot return any assignment. Compile the exact projection without member data.
  perform * from private.serve_upcoming(null::uuid,null::uuid);
end
$calendar$;
