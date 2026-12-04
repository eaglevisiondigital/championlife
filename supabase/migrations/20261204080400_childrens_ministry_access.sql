alter table public.portal_areas drop constraint portal_areas_area_key_check;
alter table public.portal_areas add constraint portal_areas_area_key_check
  check (area_key in ('church_member', 'dream_team', 'sowgo_partner', 'partner_platform', 'guest_team', 'childrens_ministry'));

insert into public.portal_areas (organization_id, area_key, title, organization_label)
select id, 'childrens_ministry', 'Children''s Ministry', name
from public.organizations where slug = 'champion-life';

-- Use the same enabled area rules as Partner Platform. A publisher rule grants
-- team admission and publishing, and losing the rule or tag revokes both.
create table private.childrens_ministry_publisher_rules (
  rule_id uuid primary key references public.portal_tag_rules (id) on delete cascade
);
alter table private.childrens_ministry_publisher_rules enable row level security;
revoke all on private.childrens_ministry_publisher_rules from public, anon, authenticated, service_role;

create function private.portal_matching_tag_rules(p_org uuid, p_area uuid, p_user uuid)
returns setof uuid language sql stable set search_path = '' as $$
  select rule.id
  from public.portal_account_links as link
  join auth.users as account on account.id = link.user_id
  join public.organization_person_tags as assignment
    on (assignment.organization_id, assignment.person_id) = (link.organization_id, link.person_id)
    and assignment.active
  join public.organization_tags as tag
    on (tag.organization_id, tag.id) = (assignment.organization_id, assignment.tag_id) and tag.active
  join public.organization_departments as department
    on (department.organization_id, department.id) = (tag.organization_id, tag.department_id)
    and department.active
  join public.portal_tag_rules as rule
    on (rule.organization_id, rule.tag_id) = (tag.organization_id, tag.id)
    and rule.area_id = p_area and rule.enabled
  where link.organization_id = p_org and link.user_id = p_user and link.active
    and account.email_confirmed_at is not null and not coalesce(account.is_anonymous, false);
$$;

create or replace function private.portal_has_access(p_org uuid, p_area uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.portal_matching_tag_rules(p_org, p_area, auth.uid()));
$$;

-- This projection is internal. All three tenant identity records must point
-- to the same account and Person before any rule can admit a team member.
create function private.childrens_ministry_members(p_org uuid, p_user uuid)
returns table (person_id uuid, user_id uuid, display_name text, email text, can_publish boolean)
language sql stable set search_path = '' as $$
  select person.id, link.user_id, directory.display_name, account.email::text, matched.can_publish
  from public.portal_areas as area
  join public.portal_account_links as link on link.organization_id = area.organization_id and link.active
  join public.organization_people as person
    on (person.organization_id, person.id, person.user_id) = (link.organization_id, link.person_id, link.user_id)
  join public.organization_staff_directory as directory
    on (directory.organization_id, directory.person_id, directory.user_id) =
       (link.organization_id, link.person_id, link.user_id)
  join auth.users as account on account.id = link.user_id
  cross join lateral (
    select count(*) > 0 as admitted, coalesce(bool_or(publisher.rule_id is not null), false) as can_publish
    from private.portal_matching_tag_rules(p_org, area.id, link.user_id) as rule(id)
    left join private.childrens_ministry_publisher_rules as publisher on publisher.rule_id = rule.id
  ) as matched
  where area.organization_id = p_org and area.area_key = 'childrens_ministry'
    and (p_user is null or link.user_id = p_user) and matched.admitted
    and private.staff_assignment_active(p_org, link.user_id);
$$;

create function private.childrens_ministry_person(p_org uuid, p_user uuid)
returns uuid language sql stable set search_path = '' as $$
  select member.person_id from private.childrens_ministry_members(p_org, p_user) as member
  where member.user_id = p_user;
$$;

create function private.childrens_ministry_can_publish(p_org uuid, p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from private.childrens_ministry_members(p_org, p_user) as member
    where member.user_id = p_user and member.can_publish
  );
$$;

create function private.childrens_ministry_roster(p_org uuid)
returns table (person_id uuid, user_id uuid, display_name text, email text)
language sql stable set search_path = '' as $$
  select member.person_id, member.user_id, member.display_name, member.email
  from private.childrens_ministry_members(p_org, null) as member;
$$;

-- The generic portal staff shortcut must not disclose the team area or its
-- resources. Leave existing rules for every other area in place.
create function private.childrens_ministry_portal_visibility(p_org uuid, p_area uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.portal_areas as area
    where (area.organization_id, area.id) = (p_org, p_area) and area.area_key = 'childrens_ministry'
  ) or private.childrens_ministry_person(p_org, auth.uid()) is not null;
$$;

create policy childrens_ministry_area_read on public.portal_areas
  as restrictive for select to authenticated using (private.childrens_ministry_portal_visibility(organization_id, id));
create policy childrens_ministry_portal_resources_read on public.portal_resources
  as restrictive for select to authenticated using (private.childrens_ministry_portal_visibility(organization_id, area_id));

create function private.childrens_ministry_context()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', organization.id, 'name', organization.name, 'slug', organization.slug, 'can_publish', member.can_publish
  ) order by organization.name, organization.id), '[]'::jsonb)
  from public.portal_account_links as link
  join public.organizations as organization on organization.id = link.organization_id
  cross join lateral private.childrens_ministry_members(organization.id, auth.uid()) as member
  where link.user_id = auth.uid() and link.active and member.user_id = link.user_id;
$$;

create function public.childrens_ministry_context()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.childrens_ministry_context();
$$;

revoke all on function private.portal_matching_tag_rules(uuid, uuid, uuid),
  private.childrens_ministry_members(uuid, uuid), private.childrens_ministry_person(uuid, uuid),
  private.childrens_ministry_can_publish(uuid, uuid), private.childrens_ministry_roster(uuid),
  private.childrens_ministry_portal_visibility(uuid, uuid), private.childrens_ministry_context(),
  public.childrens_ministry_context() from public, anon, authenticated, service_role;
grant execute on function private.childrens_ministry_portal_visibility(uuid, uuid),
  private.childrens_ministry_context(), public.childrens_ministry_context() to authenticated;

notify pgrst, 'reload schema';
