-- Create the canonical chain for an existing, independently verified Auth account.
-- Existing Person records that need reconciliation stay in the reviewed People workflow.
begin;

create function private.bind_reviewed_staff_identity(
  p_org uuid, p_email text, p_first_name text, p_last_name text, p_reason text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target uuid;
  person uuid;
  directory public.organization_staff_directory;
  normalized_email text := lower(btrim(p_email));
begin
  perform pg_advisory_xact_lock(hashtextextended(p_org::text, 0));
  if not (
    private.has_staff_permission(p_org, 'staff.manage')
    and private.has_staff_permission(p_org, 'portal.manage')
    and private.has_staff_permission(p_org, 'tags.read')
    and private.has_staff_permission(p_org, 'people.read')
    and private.has_staff_permission(p_org, 'people.create')
  ) or not exists (
    select 1 from auth.users u where u.id = actor and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= clock_timestamp())
  ) then
    raise exception 'An authorized People and portal administrator is required' using errcode = '42501';
  end if;
  if (length(normalized_email) between 3 and 254) is not true
      or (length(btrim(p_first_name)) between 1 and 100) is not true
      or (length(btrim(p_last_name)) between 1 and 100) is not true
      or (length(btrim(p_reason)) between 10 and 500) is not true then
    raise exception 'A name, exact email and review reason are required' using errcode = '22023';
  end if;

  select u.id into strict target from auth.users u
    where lower(btrim(u.email)) = normalized_email and u.email_confirmed_at is not null
      and not coalesce(u.is_anonymous, false) and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= clock_timestamp())
    for share;
  if target = actor then
    raise exception 'An administrator cannot bind their own staff identity' using errcode = '42501';
  end if;

  select * into directory from public.organization_staff_directory d
    where (d.organization_id, d.user_id) = (p_org, target) for update;
  select p.id into person
    from public.organization_people p
    join public.portal_account_links l on (l.organization_id, l.person_id) = (p.organization_id, p.id)
    where (p.organization_id, p.user_id, p.id) = (p_org, target, directory.person_id)
      and l.user_id = target and l.active
      and p.first_name = btrim(p_first_name) and p.last_name = btrim(p_last_name)
      and lower(btrim(p.email)) = normalized_email;
  if person is not null then
    return person;
  end if;

  if (directory.user_id is not null and (directory.person_id is not null
      or not private.staff_assignment_active(p_org, target)
      or directory.display_name <> concat_ws(' ', btrim(p_first_name), btrim(p_last_name))))
    or exists (select 1 from public.portal_account_links l
               where (l.organization_id, l.user_id) = (p_org, target))
    or exists (select 1 from public.organization_people p where p.organization_id = p_org
               and (p.user_id = target or lower(btrim(p.email)) = normalized_email
                 or (lower(p.first_name), lower(p.last_name)) =
                    (lower(btrim(p_first_name)), lower(btrim(p_last_name))))) then
    raise exception 'An existing identity requires separate review' using errcode = '23505';
  end if;

  insert into public.organization_people (organization_id, user_id, first_name, last_name, email)
    values (p_org, target, btrim(p_first_name), btrim(p_last_name), normalized_email)
    returning id into person;
  perform private.set_portal_account_link(p_org, person, normalized_email, true, p_reason, 0);
  perform private.people_workspace(p_org, 'assignment', jsonb_build_object(
    'person_id', person, 'active', true, 'revision', coalesce(directory.revision, 0),
    'effective_at', directory.effective_at, 'expires_at', directory.expires_at, 'reason', p_reason
  ));
  return person;
exception
  when no_data_found or too_many_rows then
    raise exception 'Exactly one eligible verified account is required' using errcode = '22023';
end;
$$;

create function public.bind_reviewed_staff_identity(
  p_org uuid, p_email text, p_first_name text, p_last_name text, p_reason text
) returns uuid language sql security invoker set search_path = '' as $$
  select private.bind_reviewed_staff_identity(p_org, p_email, p_first_name, p_last_name, p_reason)
$$;

revoke all on function private.bind_reviewed_staff_identity(uuid, text, text, text, text),
  public.bind_reviewed_staff_identity(uuid, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function private.bind_reviewed_staff_identity(uuid, text, text, text, text),
  public.bind_reviewed_staff_identity(uuid, text, text, text, text) to authenticated;

commit;
