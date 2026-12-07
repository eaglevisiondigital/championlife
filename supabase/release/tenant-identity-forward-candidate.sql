-- Phase A candidate. Apply first to the isolated preview authority.
begin;

create function private.tenant_auth_verified(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.outreach_verified(p_user) and exists (
    select 1 from auth.users u
    where u.id = p_user and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  )
$$;

create function private.tenant_dashboard_person(p_org uuid, p_actor uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(private.verified_member_person(p_org, p_actor), (
    -- Partner Platform already supports reviewed links on contacts whose legacy
    -- Person.user_id is unset. Require agreement with every populated pointer.
    select p.id from public.portal_account_links l
    join public.organization_people p on (p.organization_id, p.id) = (l.organization_id, l.person_id)
    where (l.organization_id, l.user_id) = (p_org, p_actor) and l.active and p.user_id is null
      and not exists (
        select 1 from public.organization_people other
        where (other.organization_id, other.user_id) = (p_org, p_actor)
      ) and not exists (
        select 1 from public.organization_staff_directory d
        where d.organization_id = p_org and (
          (d.user_id = p_actor and d.person_id is distinct from p.id)
          or (d.person_id = p.id and d.user_id <> p_actor)
        )
      )
  )) where private.tenant_auth_verified(p_actor)
$$;

create function private.tenant_identity_reviewer(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.tenant_auth_verified(auth.uid()) and private.portal_staff(p_org)
    and private.has_staff_permission(p_org, 'staff.manage')
$$;

create function private.tenant_identity_duplicate_email(p_user uuid, p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u where lower(btrim(u.email)) = p_email and u.id <> p_user
      and private.outreach_verified(u.id)
  )
$$;

create function private.tenant_identity_review(p_org uuid, p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  owned_person uuid;
  portal_link public.portal_account_links;
  assignment public.organization_staff_directory;
  reviewed_email text;
  candidates uuid[];
  matching_contacts uuid[];
  problems text[];
begin
  if not private.tenant_identity_reviewer(p_org) then
    raise exception 'Verified tenant identity reviewer required' using errcode = '42501';
  end if;
  select id into owned_person from public.organization_people where (organization_id, user_id) = (p_org, p_user);
  select * into portal_link from public.portal_account_links where (organization_id, user_id) = (p_org, p_user);
  select * into assignment from public.organization_staff_directory where (organization_id, user_id) = (p_org, p_user);
  candidates := array(select distinct id from unnest(array[owned_person, portal_link.person_id, assignment.person_id]) id
                      where id is not null order by id);
  -- A tenant reviewer may examine evidence for a local account or existing
  -- contact. A bare Auth identifier from another tenant reveals no status.
  select nullif(lower(btrim(u.email)), '') into reviewed_email from auth.users u
  where u.id = p_user and (cardinality(candidates) > 0 or assignment.user_id is not null or exists (
    select 1 from public.organization_people p
    where p.organization_id = p_org and lower(btrim(p.email)) = lower(btrim(u.email))
  ) or exists (
    select 1 from public.organization_affiliations a
    where (a.organization_id, a.user_id) = (p_org, p_user)
  ));
  matching_contacts := array(select p.id from public.organization_people p
    where p.organization_id = p_org and lower(btrim(p.email)) = reviewed_email order by p.id);
  problems := array_remove(array[
    case when reviewed_email is not null and not private.tenant_auth_verified(p_user) then 'auth_ineligible' end,
    case when private.tenant_identity_duplicate_email(p_user, reviewed_email) then 'duplicate_confirmed_auth_email' end,
    case when cardinality(candidates) = 0 then 'no_person_anchor' end,
    case when cardinality(candidates) > 1 then 'different_person_anchors' end,
    case when cardinality(matching_contacts) > 1 then 'multiple_contacts_with_email' end,
    case when owned_person is null then 'missing_person_user_link' end,
    case when portal_link.id is null then 'missing_portal_link'
         when not portal_link.active then 'inactive_portal_link' end,
    case when assignment.user_id is not null and assignment.person_id is null then 'missing_staff_person' end,
    case when exists (
      select 1 from public.organization_people p
      where p.organization_id = p_org and p.id = any(candidates) and p.user_id <> p_user
    ) or exists (
      select 1 from public.portal_account_links l
      where l.organization_id = p_org and l.person_id = any(candidates) and l.user_id <> p_user
    ) or exists (
      select 1 from public.organization_staff_directory d
      where d.organization_id = p_org and d.person_id = any(candidates) and d.user_id <> p_user
    ) then 'anchor_claimed_by_another_account' end
  ], null);
  return jsonb_build_object('person_ids', to_jsonb(candidates), 'matching_contact_ids', to_jsonb(matching_contacts), 'issues', to_jsonb(problems),
    'dashboard_person_id', private.tenant_dashboard_person(p_org, p_user));
end;
$$;

create function private.bind_reviewed_tenant_identity(
  p_org uuid, p_user uuid, p_email text, p_person uuid,
  p_first_name text, p_last_name text, p_reason text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  normalized_email text := lower(btrim(p_email));
  linked_person public.organization_people;
  portal_link public.portal_account_links;
  assignment public.organization_staff_directory;
  existing_anchor uuid;
  previous_claim text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  perform pg_advisory_xact_lock(hashtextextended(p_org::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':portal', 0));
  if not private.tenant_identity_reviewer(p_org) or actor = p_user then
    raise exception 'An independent, verified tenant identity reviewer is required' using errcode = '42501';
  end if;
  if (length(normalized_email) between 3 and 254) is not true
      or (length(btrim(p_reason)) between 10 and 500) is not true then
    raise exception 'Exact Auth email and review reason required' using errcode = '22023';
  end if;
  perform 1 from auth.users u where u.id = p_user and lower(btrim(u.email)) = normalized_email for share;
  if not found or not private.tenant_auth_verified(p_user)
      or private.tenant_identity_duplicate_email(p_user, normalized_email) then
    raise exception 'Exactly one eligible, verified Auth account must match the review' using errcode = '22023';
  end if;

  select id into existing_anchor from public.organization_people where (organization_id, user_id) = (p_org, p_user);
  select * into portal_link from public.portal_account_links where (organization_id, user_id) = (p_org, p_user) for update;
  select * into assignment from public.organization_staff_directory where (organization_id, user_id) = (p_org, p_user) for update;
  if (existing_anchor is not null and existing_anchor is distinct from p_person)
      or (portal_link.person_id is not null and portal_link.person_id is distinct from p_person)
      or (assignment.person_id is not null and assignment.person_id is distinct from p_person) then
    raise exception 'Existing Person, portal or staff links conflict with the reviewed identity' using errcode = '23505';
  end if;
  if portal_link.id is not null and not portal_link.active then
    raise exception 'The existing portal revocation requires separate review' using errcode = '42501';
  end if;

  if p_person is null then
    if not private.has_staff_permission(p_org, 'people.create') then
      raise exception 'People create permission required' using errcode = '42501';
    end if;
    if (length(btrim(p_first_name)) between 1 and 100) is not true
        or (length(btrim(p_last_name)) between 1 and 100) is not true then
      raise exception 'A reviewed name is required to create a new Person' using errcode = '22023';
    end if;
    if exists (select 1 from public.organization_people p where p.organization_id = p_org and (
      lower(btrim(p.email)) = normalized_email
      or (lower(btrim(p.first_name)), lower(btrim(p.last_name))) = (lower(btrim(p_first_name)), lower(btrim(p_last_name)))
    )) or (assignment.user_id is not null and assignment.display_name <> concat_ws(' ', btrim(p_first_name), btrim(p_last_name))) then
      raise exception 'Review the existing Person or staff record before creating a contact' using errcode = '23505';
    end if;
    insert into public.organization_people (organization_id, user_id, first_name, last_name, email)
    values (p_org, p_user, btrim(p_first_name), btrim(p_last_name), normalized_email)
    returning * into linked_person;
  else
    select * into linked_person from public.organization_people p
    where (p.organization_id, p.id) = (p_org, p_person) for update;
    if not found or not private.person_permission(p_org, p_person, 'people.update') then
      raise exception 'Reviewed Person unavailable' using errcode = '42501';
    end if;
    if (linked_person.user_id is not null and linked_person.user_id <> p_user)
        or (linked_person.user_id is null and portal_link.id is null
            and lower(btrim(linked_person.email)) is distinct from normalized_email)
        or exists (select 1 from public.portal_account_links l
                   where (l.organization_id, l.person_id) = (p_org, p_person) and l.user_id <> p_user)
        or exists (select 1 from public.organization_staff_directory d
                   where (d.organization_id, d.person_id) = (p_org, p_person) and d.user_id <> p_user) then
      raise exception 'Reviewed Person does not match this eligible Auth account' using errcode = '23505';
    end if;
    if linked_person.user_id = p_user and portal_link.active
        and (assignment.user_id is null or assignment.person_id = p_person) then
      return p_person;
    end if;
    if linked_person.user_id is null then
      -- Reuse the same row-level backfill mechanism as reviewed guest staff
      -- provisioning. Scope it to this update and restore the reviewer before
      -- writing the portal and staff audit records.
      perform set_config('request.jwt.claim.sub', p_user::text, true);
      insert into private.member_intake_write_context (backend_id, transaction_id, organization_id, actor_user_id)
      values (pg_backend_pid(), txid_current(), p_org, p_user);
      update public.organization_people set user_id = p_user
      where (organization_id, id) = (p_org, p_person);
      delete from private.member_intake_write_context where backend_id = pg_backend_pid() and transaction_id = txid_current();
      perform set_config('request.jwt.claim.sub', previous_claim, true);
    end if;
  end if;

  perform private.set_portal_account_link(p_org, linked_person.id,
    case when portal_link.id is null then normalized_email end,
    true, p_reason, coalesce(portal_link.revision, 0));
  if assignment.user_id is not null and assignment.person_id is null then
    update public.organization_staff_directory
    set person_id = linked_person.id, revision = revision + 1, updated_at = clock_timestamp()
    where (organization_id, user_id) = (p_org, p_user);
    insert into public.organization_admin_events
      (organization_id, actor_user_id, subject_id, kind, before_state, after_state)
    values (p_org, actor, linked_person.id, 'staff_access',
      jsonb_build_object('revision', assignment.revision),
      jsonb_build_object('operation', 'reviewed_identity_binding', 'user_id', p_user,
                         'reason', btrim(p_reason), 'revision', assignment.revision + 1));
  end if;
  return linked_person.id;
end;
$$;

create function public.tenant_identity_review(p_org uuid, p_user uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.tenant_identity_review(p_org, p_user)
$$;

create function public.bind_reviewed_tenant_identity(
  p_org uuid, p_user uuid, p_email text, p_person uuid,
  p_first_name text, p_last_name text, p_reason text
) returns uuid language sql security invoker set search_path = '' as $$
  select private.bind_reviewed_tenant_identity(p_org, p_user, p_email, p_person, p_first_name, p_last_name, p_reason)
$$;

revoke all on function private.tenant_auth_verified(uuid), private.tenant_dashboard_person(uuid, uuid),
  private.tenant_identity_reviewer(uuid), private.tenant_identity_duplicate_email(uuid, text),
  private.tenant_identity_review(uuid, uuid),
  public.tenant_identity_review(uuid, uuid),
  private.bind_reviewed_tenant_identity(uuid, uuid, text, uuid, text, text, text),
  public.bind_reviewed_tenant_identity(uuid, uuid, text, uuid, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function private.tenant_identity_review(uuid, uuid), public.tenant_identity_review(uuid, uuid),
  private.bind_reviewed_tenant_identity(uuid, uuid, text, uuid, text, text, text),
  public.bind_reviewed_tenant_identity(uuid, uuid, text, uuid, text, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
