-- Forward candidate for #239, after 20261213183406_guest_card_delivery.sql.
-- No assignments, grants to staff, account changes, or delivery calls.
begin;

-- Do not overwrite a newer roster or install the policies without RLS.
do $$
begin
  if (select md5(prosrc) from pg_proc where oid = to_regprocedure('private.guest_team_access_roster()'))
       is distinct from '7b5110439bf15aa83619829d13f35ebb'
     or not (select relrowsecurity from pg_class where oid = 'public.organization_person_tags'::regclass) then
    raise exception 'Review the Guest Team Access roster and assignment RLS before installing';
  end if;
end
$$;

-- Require organization-wide staff administration in addition to all existing
-- portal, tag and People checks. This never opens the guest dashboard.
create or replace function private.guest_team_access_roster()
returns table(organization_id uuid, person_id uuid, tag_id uuid, display_name text, assignment_id uuid, active boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  return query
  select o.id, p.id, tag.id, d.display_name::text, a.id, coalesce(a.active, false)
  from public.organizations o
  join private.guest_staff_roster r on r.organization_id = o.id
  join public.organization_people p on (p.organization_id,p.id) = (o.id,r.person_id)
  join public.organization_staff_directory d on (d.organization_id,d.person_id,d.user_id) = (o.id,p.id,p.user_id)
  join public.portal_account_links l on (l.organization_id,l.person_id,l.user_id) = (o.id,p.id,p.user_id)
  join auth.users u on u.id = p.user_id
  join private.guest_staff_access_tags x on x.organization_id = o.id and x.access_key = 'guest_team'
  join public.organization_tags tag on (tag.organization_id,tag.id) = (o.id,x.tag_id)
  join public.organization_departments dep on (dep.organization_id,dep.id) = (o.id,tag.department_id)
  join public.portal_tag_rules rule on (rule.organization_id,rule.tag_id) = (o.id,tag.id)
  join public.portal_areas area on (area.organization_id,area.id) = (o.id,rule.area_id)
  left join public.organization_person_tags a on (a.organization_id,a.person_id,a.tag_id) = (o.id,p.id,tag.id)
  where o.slug = 'champion-life' and auth.uid() is not null and private.portal_staff(o.id)
    and private.has_staff_permission(o.id, 'staff.manage')
    and exists (select 1 from auth.users actor where actor.id = auth.uid()
      and actor.deleted_at is null and (actor.banned_until is null or actor.banned_until <= now()))
    and exists (select 1 from private.effective_staff_permissions perm
      where perm.organization_id = o.id and perm.user_id = auth.uid()
        and perm.permission = 'tags.manage' and perm.revoked_at is null)
    and r.roster_key in ('roddy-shaffer','danielle-shaffer','tania-deer')
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and d.active and d.effective_at <= now() and (d.expires_at is null or d.expires_at > now())
    and l.active and private.people_chain_staff_consistent(o.id,p.user_id)
    and dep.active and tag.active and rule.enabled and area.area_key = 'guest_team'
    and tag.name = 'Guest Team Access' and lower(btrim(dep.name)) = 'connect'
  order by d.display_name, p.id;
end
$$;

-- Direct authenticated API calls must also match the current roster. The
-- security definer reads assignment state under the existing roster owner,
-- without recursively evaluating assignment policies. The service-only staff
-- provisioning procedure retains its separate checked operator and audit path.
create function private.guest_team_assignment_allowed(p_org uuid, p_person uuid, p_tag uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when exists (
    select 1 from private.guest_staff_access_tags x
    where x.organization_id = p_org and x.tag_id = p_tag and x.access_key = 'guest_team'
  ) then exists (
    select 1 from private.guest_team_access_roster() r
    where (r.organization_id, r.person_id, r.tag_id) = (p_org, p_person, p_tag)
  ) else true end
$$;
revoke all on function private.guest_team_assignment_allowed(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.guest_team_assignment_allowed(uuid, uuid, uuid) to authenticated;

-- Restrictive policies can only narrow existing permissions. Keep assignment
-- identity, active-only updates, and all existing audit triggers intact.
create policy guest_team_assignment_insert on public.organization_person_tags
  as restrictive for insert to authenticated
  with check (private.guest_team_assignment_allowed(organization_id, person_id, tag_id));
create policy guest_team_assignment_update on public.organization_person_tags
  as restrictive for update to authenticated
  using (private.guest_team_assignment_allowed(organization_id, person_id, tag_id))
  with check (private.guest_team_assignment_allowed(organization_id, person_id, tag_id));

commit;
