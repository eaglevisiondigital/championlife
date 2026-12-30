-- Stop on partial installs, including another signature or a name in the public schema.
do $empty$
begin
  if exists (select from pg_class where relnamespace in ('public'::regnamespace,'private'::regnamespace)
             and relname ~ '^serve_')
    or exists (select from pg_proc where pronamespace in ('public'::regnamespace,'private'::regnamespace)
               and proname ~ '^serve_')
    or exists (select from pg_type where typnamespace in ('public'::regnamespace,'private'::regnamespace)
               and typname ~ '^serve_')
    or exists (select from pg_trigger where not tgisinternal and tgname ~ '^serve_') then
    raise exception 'Existing Serve Teams objects found. Inspect the installation before continuing.';
  end if;
end
$empty$;

-- Reviewed scheduling relations, keys and indexes from #219 and #236.
/* calendar tables */

alter table private.serve_teams enable row level security;
alter table private.serve_positions enable row level security;
alter table private.serve_team_leaders enable row level security;
alter table private.serve_memberships enable row level security;
alter table private.serve_service_types enable row level security;
alter table private.serve_plans enable row level security;
alter table private.serve_assignments enable row level security;
revoke all on private.serve_teams, private.serve_positions, private.serve_team_leaders,
  private.serve_memberships, private.serve_service_types, private.serve_plans, private.serve_assignments
  from public, anon, authenticated, service_role;

/* calendar helper */
revoke all on function private.serve_upcoming(uuid,uuid) from public, anon, authenticated, service_role;
