-- Run at owner-approved release with psql -v owner_user_id=<reviewed Auth user UUID>.
-- Verify the target and the account independently before running this file.
\set ON_ERROR_STOP on
begin;

select set_config('sermon_notes.owner_user_id', :'owner_user_id', true) is not null as owner_selected;

do $provision$
declare
  owner_id uuid := current_setting('sermon_notes.owner_user_id')::uuid;
  org_id uuid := (select id from public.organizations where slug = 'champion-life');
  authority_expiry timestamptz;
begin
  if org_id is null or not private.staff_assignment_active(org_id, owner_id) then
    raise exception 'Owner must have a verified, active Champion Life staff assignment';
  end if;

  select expires_at into authority_expiry
    from public.organization_staff_permissions
    where organization_id = org_id and user_id = owner_id and permission = 'staff.manage'
      and department_ids is null and revoked_at is null and effective_at <= clock_timestamp()
      and (expires_at is null or expires_at > clock_timestamp())
    for share;
  if not found then
    raise exception 'Owner must hold current organization-wide staff management authority';
  end if;

  insert into public.organization_staff_permissions (organization_id, user_id, permission, expires_at)
    values (org_id, owner_id, 'sermon_notes.manage', authority_expiry)
    on conflict (organization_id, user_id, permission) do nothing;

  if not exists (
    select 1 from public.organization_staff_permissions
    where organization_id = org_id and user_id = owner_id and permission = 'sermon_notes.manage'
      and department_ids is null and revoked_at is null and effective_at <= clock_timestamp()
      and (expires_at is null or expires_at > clock_timestamp())
  ) then
    raise exception 'An existing owner grant requires review before activation';
  end if;
end;
$provision$;

commit;
