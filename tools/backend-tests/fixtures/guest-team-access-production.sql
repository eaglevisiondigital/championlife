-- Disposable PGlite baseline for #239, captured 2026-12-18 from Champion Life.
-- pg_get_functiondef for the two roster functions and their assignment filter.
-- Keep whitespace inside each body exact. The candidate checks md5(prosrc).
CREATE OR REPLACE FUNCTION public.guest_team_access_roster()
 RETURNS TABLE(organization_id uuid, person_id uuid, tag_id uuid, display_name text, assignment_id uuid, active boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select * from private.guest_team_access_roster()
$function$;

CREATE OR REPLACE FUNCTION private.guest_team_access_roster()
 RETURNS TABLE(organization_id uuid, person_id uuid, tag_id uuid, display_name text, assignment_id uuid, active boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.guest_team_assignment_allowed(p_org uuid, p_person uuid, p_tag uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when exists (
    select 1 from private.guest_staff_access_tags x
    where x.organization_id = p_org and x.tag_id = p_tag and x.access_key = 'guest_team'
  ) then exists (
    select 1 from private.guest_team_access_roster() r
    where (r.organization_id, r.person_id, r.tag_id) = (p_org, p_person, p_tag)
  ) else true end
$function$;

-- Reproduce the authenticated-only EXECUTE grant and the two restrictive
-- pg_policy entries. Migrations already supply the roster ACLs and base RLS.
revoke all on function private.guest_team_assignment_allowed(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.guest_team_assignment_allowed(uuid, uuid, uuid) to authenticated;

create policy guest_team_assignment_insert on public.organization_person_tags
  as restrictive for insert to authenticated
  with check (private.guest_team_assignment_allowed(organization_id, person_id, tag_id));
create policy guest_team_assignment_update on public.organization_person_tags
  as restrictive for update to authenticated
  using (private.guest_team_assignment_allowed(organization_id, person_id, tag_id))
  with check (private.guest_team_assignment_allowed(organization_id, person_id, tag_id));
