-- The guest team uses the same tenant people, portal links and staff directory.
begin;

alter table public.portal_areas drop constraint portal_areas_area_key_check;
alter table public.portal_areas add constraint portal_areas_area_key_check
  check (area_key in ('church_member', 'dream_team', 'sowgo_partner', 'partner_platform', 'guest_team'));

insert into public.portal_areas (organization_id, area_key, title, organization_label)
select id, 'guest_team', 'Guest Team', name from public.organizations where slug = 'champion-life';

-- Install reviewed tag definitions without inventing an administrator or assigning a person.
alter table public.organization_departments disable trigger guard_organization_departments;
alter table public.organization_departments disable trigger audit_organization_departments;
alter table public.organization_tags disable trigger guard_organization_tags;
alter table public.organization_tags disable trigger audit_organization_tags;

insert into public.organization_departments (organization_id, name)
select id, 'Connect' from public.organizations where slug = 'champion-life'
on conflict (organization_id, lower(btrim(name))) do nothing;

insert into public.organization_departments (organization_id, name)
select id, 'Platform Access' from public.organizations where slug in ('champion-life', 'sowgo')
on conflict (organization_id, lower(btrim(name))) do nothing;

-- Staff access tags are separate from ordinary CRM classifications and badges.
-- An existing classification is never turned into a portal grant by this migration.
create table private.guest_staff_access_tags (
  organization_id uuid not null references public.organizations(id),
  access_key text not null check (access_key in ('guest_team', 'full_platform', 'church_member', 'dream_team', 'outreach_partner')),
  tag_id uuid not null,
  primary key (organization_id, access_key),
  unique (tag_id),
  foreign key (organization_id, tag_id) references public.organization_tags(organization_id, id)
);
alter table private.guest_staff_access_tags enable row level security;
revoke all on private.guest_staff_access_tags from public, anon, authenticated, service_role;

with definitions(slug, department, access_key, name) as (values
  ('champion-life', 'connect', 'guest_team', 'Guest Team Access'),
  ('champion-life', 'platform access', 'full_platform', 'Guest Flow Full Platform Access'),
  ('champion-life', 'platform access', 'church_member', 'Guest Flow Church Member Access'),
  ('champion-life', 'platform access', 'dream_team', 'Guest Flow Dream Team Access'),
  ('sowgo', 'platform access', 'full_platform', 'Guest Flow Full Platform Access'),
  ('sowgo', 'platform access', 'outreach_partner', 'Guest Flow Outreach Partner Access')
), tags as (
  insert into public.organization_tags (organization_id, department_id, name)
  select department.organization_id, department.id, definitions.name
  from definitions
  join public.organizations org on org.slug = definitions.slug
  join public.organization_departments department on department.organization_id = org.id
    and lower(btrim(department.name)) = definitions.department
  returning organization_id, id, name
)
insert into private.guest_staff_access_tags (organization_id, access_key, tag_id)
select tags.organization_id, definitions.access_key, tags.id
from tags
join public.organizations org on org.id = tags.organization_id
join definitions on definitions.slug = org.slug and definitions.name = tags.name;

insert into public.organization_tags (organization_id, department_id, name)
select department.organization_id, department.id, definition.name
from public.organization_departments department
join public.organizations org on org.id = department.organization_id
join (values ('connect', 'First-Time Guest'), ('platform access', 'Dream Team')) definition(department, name)
  on definition.department = lower(btrim(department.name))
where org.slug = 'champion-life'
on conflict (organization_id, lower(btrim(name))) do nothing;

alter table public.organization_tags enable trigger audit_organization_tags;
alter table public.organization_tags enable trigger guard_organization_tags;
alter table public.organization_departments enable trigger audit_organization_departments;
alter table public.organization_departments enable trigger guard_organization_departments;

insert into public.portal_tag_rules (organization_id, area_id, tag_id, enabled)
select area.organization_id, area.id, access.tag_id, true
from public.portal_areas area
join private.guest_staff_access_tags access on access.organization_id = area.organization_id
where (access.access_key = 'full_platform' and area.area_key <> 'guest_team')
   or (access.access_key = 'outreach_partner' and area.area_key in ('sowgo_partner', 'partner_platform'))
   or access.access_key = area.area_key;

-- Keep the standing full-access rule when another participant area is added to either organization.
create function private.guest_full_access_portal_area() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.area_key <> 'guest_team' then
    insert into public.portal_tag_rules (organization_id, area_id, tag_id, enabled)
    select new.organization_id, new.id, access.tag_id, true
    from private.guest_staff_access_tags access
    where access.organization_id = new.organization_id and access.access_key = 'full_platform'
    on conflict (area_id, tag_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger guest_full_access_portal_area after insert on public.portal_areas
  for each row execute function private.guest_full_access_portal_area();

-- Actual login addresses and IDs are supplied through the account operator, never by public code.
create table private.guest_staff_roster (
  organization_id uuid not null references public.organizations(id),
  roster_key text not null check (roster_key in (
    'david-fowler', 'katie-fowler', 'roddy-shaffer', 'danielle-shaffer',
    'tania-deer', 'rhonda-dees', 'lynn-breyfogle', 'lauren-mulgrew'
  )),
  person_id uuid not null,
  primary key (organization_id, roster_key),
  unique (organization_id, person_id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

alter table private.guest_staff_roster enable row level security;
revoke all on private.guest_staff_roster from public, anon, authenticated, service_role;

-- Only an active tag on the matching Person/portal/staff chain admits the account.
create function private.guest_staff_tag_chain(p_org uuid, p_actor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_staff_directory directory
    join public.organization_people person
      on (person.organization_id, person.id, person.user_id) = (directory.organization_id, directory.person_id, directory.user_id)
    join public.portal_account_links link
      on (link.organization_id, link.person_id, link.user_id) = (person.organization_id, person.id, person.user_id)
    join public.organization_person_tags assignment
      on (assignment.organization_id, assignment.person_id) = (directory.organization_id, directory.person_id)
    join public.organization_tags tag
      on (tag.organization_id, tag.id) = (assignment.organization_id, assignment.tag_id)
    join public.organization_departments department
      on (department.organization_id, department.id) = (tag.organization_id, tag.department_id)
    join private.guest_staff_access_tags access
      on (access.organization_id, access.tag_id) = (tag.organization_id, tag.id)
    join public.portal_tag_rules rule
      on (rule.organization_id, rule.tag_id) = (tag.organization_id, tag.id)
    join public.portal_areas area on (area.organization_id, area.id) = (rule.organization_id, rule.area_id)
    where directory.organization_id = p_org and directory.user_id = p_actor
      and directory.active and directory.effective_at <= now()
      and (directory.expires_at is null or directory.expires_at > now()) and link.active
      and access.access_key = 'guest_team' and area.area_key = 'guest_team'
      and assignment.active and tag.active and department.active and rule.enabled
  );
$$;

create function private.guest_tagged_staff(p_org uuid, p_actor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.people_chain_staff_consistent(p_org, p_actor) and private.guest_staff_tag_chain(p_org, p_actor);
$$;

create function private.guest_team_has_access(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.guest_tagged_staff(p_org, auth.uid()) and exists (
    select 1 from public.portal_areas area
    where area.organization_id = p_org and area.area_key = 'guest_team'
      and private.portal_has_access(p_org, area.id)
  );
$$;

create function private.guest_flow_can_access(p_org uuid, p_actor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() = p_actor, false) and private.guest_team_has_access(p_org);
$$;

create function private.guest_team_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', org.id, 'name', org.name, 'slug', org.slug)
    order by org.name, org.id), '[]'::jsonb)
  from public.organizations org
  where private.guest_team_has_access(org.id);
$$;

create function public.guest_team_context() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.guest_team_context();
$$;

create function private.guest_notice_recipients(p_org uuid, p_audience text)
returns table (recipient_key text, user_id uuid, person_id uuid, email text)
language sql stable security definer set search_path = '' as $$
  select expected.roster_key, eligible.user_id, eligible.person_id, eligible.email
  from (values
    ('david-fowler', false), ('danielle-shaffer', true), ('roddy-shaffer', true),
    ('lynn-breyfogle', false), ('lauren-mulgrew', false), ('tania-deer', true)
  ) expected(roster_key, prayer)
  left join lateral (
    select person.user_id, person.id as person_id, lower(btrim(account.email)) as email
    from private.guest_staff_roster roster
    join public.organization_people person on (person.organization_id, person.id) = (roster.organization_id, roster.person_id)
    join auth.users account on account.id = person.user_id
    where roster.organization_id = p_org and roster.roster_key = expected.roster_key
      and not coalesce(account.is_anonymous, false)
      and private.guest_staff_tag_chain(p_org, person.user_id)
  ) eligible on true
  where p_audience = 'guest_team' or (p_audience = 'prayer' and expected.prayer);
$$;

create function private.guest_followup_assignee(p_org uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select candidate.user_id
  from (
    select department.leader_user_id as user_id, 0 as priority
    from public.organization_departments department
    where department.organization_id = p_org and lower(btrim(department.name)) = 'connect' and department.active
    union all
    select recipient.user_id,
      case recipient.recipient_key
        when 'lynn-breyfogle' then 1 when 'lauren-mulgrew' then 2 when 'tania-deer' then 3 else 4 end
    from private.guest_notice_recipients(p_org, 'guest_team') recipient
  ) candidate
  where private.guest_tagged_staff(p_org, candidate.user_id)
    and 2 = (select count(*) from private.effective_staff_permissions grant_row
      where grant_row.organization_id = p_org and grant_row.user_id = candidate.user_id
        and grant_row.permission in ('people.read', 'followup.read'))
  order by candidate.priority, candidate.user_id limit 1;
$$;

revoke all on function private.guest_full_access_portal_area(), private.guest_tagged_staff(uuid, uuid),
  private.guest_staff_tag_chain(uuid, uuid),
  private.guest_team_has_access(uuid), private.guest_flow_can_access(uuid, uuid),
  private.guest_team_context(), public.guest_team_context(),
  private.guest_notice_recipients(uuid, text), private.guest_followup_assignee(uuid)
from public, anon, authenticated, service_role;
grant execute on function private.guest_team_has_access(uuid),
  private.guest_team_context(), public.guest_team_context() to authenticated;

-- These role templates are available before a particular person's Auth account exists.
insert into public.staff_role_templates (organization_id, name, permissions)
select org.id, role.name, role.permissions
from public.organizations org
join lateral (
  select 'Full Platform Access' as name, private.staff_permission_keys() as permissions
  union all select 'Connect and Follow-Up', array['people.read', 'followup.read', 'followup.manage']::text[]
    where org.slug = 'champion-life'
  union all select 'Giving, Dream Track and Outreach Registration',
    array['people.read', 'followup.read', 'followup.manage', 'courses.manage',
      'outreach.view', 'registrations.view']::text[] || array(
      select key from unnest(private.staff_permission_keys()) key where key like 'finance.%'
    )
) role on true
where org.slug in ('champion-life', 'sowgo')
on conflict (organization_id, name) do nothing;

-- Intended for a reviewed, privileged account setup transaction. Each named
-- profile has fixed tenant and role scope. Identity changes need an exact Auth
-- email and an explicit Person ID when an unlinked CRM contact already exists.
create function private.guest_staff_access(
  p_key text, p_slug text, p_email text, p_operator uuid,
  p_reviewed_person uuid default null, p_apply boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
  account auth.users;
  person public.organization_people;
  existing_link public.portal_account_links;
  profile public.staff_role_templates;
  full_access boolean := p_key in ('david-fowler', 'katie-fowler', 'roddy-shaffer', 'danielle-shaffer');
  contact_team boolean := p_key in ('lynn-breyfogle', 'lauren-mulgrew');
  verified_email text := nullif(lower(btrim(p_email)), '');
  staff_name text;
  role_name text;
  previous_claim text := coalesce(current_setting('request.jwt.claim.sub', true), '');
  tags text[] := '{}';
  dream_team_badge uuid;
  affiliations text[] := '{}';
  relationships text[] := array['staff'];
  needed text[] := '{}';
  prior_gaps text[];
  has_chain boolean;
  notice_person uuid;
  outreach_admin boolean;
begin
  staff_name := case p_key
    when 'david-fowler' then 'David Fowler' when 'katie-fowler' then 'Katie Fowler'
    when 'roddy-shaffer' then 'Roddy Shaffer' when 'danielle-shaffer' then 'Danielle Shaffer'
    when 'tania-deer' then 'Tania Deer' when 'rhonda-dees' then 'Rhonda Dees'
    when 'lynn-breyfogle' then 'Lynn Breyfogle' when 'lauren-mulgrew' then 'Lauren Mulgrew' end;
  if staff_name is null or p_slug is null or p_slug not in ('champion-life', 'sowgo')
    or (contact_team and p_slug <> 'champion-life') then
    raise exception 'Unavailable guest staff profile' using errcode = '22023';
  end if;
  if verified_email is null or length(verified_email) > 320 or verified_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
    raise exception 'Supply the reviewed account email privately' using errcode = '22023';
  end if;

  select id into strict org from public.organizations where slug = p_slug;
  perform pg_advisory_xact_lock(hashtextextended(org::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(org::text || ':portal', 0));
  if p_operator is null then
    raise exception 'Verified organization administrator required' using errcode = '42501';
  end if;
  perform set_config('request.jwt.claim.sub', p_operator::text, true);
  if not private.has_staff_permission(org, 'staff.manage') then
    raise exception 'Verified organization administrator required' using errcode = '42501';
  end if;
  select * into account from auth.users
  where lower(btrim(auth.users.email)) = verified_email
  order by id limit 1 for share;
  if account.id is null then
    perform set_config('request.jwt.claim.sub', previous_claim, true);
    return jsonb_build_object('profile', p_key, 'organization', p_slug, 'status', 'account_missing');
  end if;
  if coalesce(account.is_anonymous, false) or
     (select count(*) from auth.users where lower(btrim(auth.users.email)) = verified_email) <> 1 then
    raise exception 'Exactly one eligible Auth account is required' using errcode = '22023';
  end if;

  role_name := case when full_access then 'Full Platform Access'
    when contact_team then 'Connect and Follow-Up'
    when p_key = 'rhonda-dees' then 'Giving, Dream Track and Outreach Registration' end;
  select * into profile from public.staff_role_templates template
    where template.organization_id = org and template.name = role_name and template.active;
  if role_name is not null and profile.id is null then
    raise exception 'Guest staff role is unavailable';
  end if;
  if full_access then
    needed := private.staff_permission_keys();
    tags := array['full_platform'];
    affiliations := array['participant'];
  elsif profile.id is not null then
    needed := profile.permissions;
    affiliations := array['participant'];
  elsif p_key = 'tania-deer' and p_slug = 'sowgo' then
    needed := array['outreach.view', 'outreach.manage'];
  end if;
  if p_slug = 'champion-life' then
    tags := tags || array['guest_team'];
    if contact_team or p_key = 'rhonda-dees' then
      tags := tags || array['church_member', 'dream_team'];
      select tag.id into strict dream_team_badge
      from public.organization_tags tag
      join public.organization_departments department
        on (department.organization_id, department.id) = (tag.organization_id, tag.department_id)
      where tag.organization_id = org and lower(btrim(tag.name)) = 'dream team' and tag.active and department.active;
      affiliations := affiliations || array['church_member', 'volunteer'];
      relationships := relationships || array['member', 'volunteer'];
    end if;
  elsif p_key = 'rhonda-dees' then
    tags := array['outreach_partner'];
    affiliations := affiliations || array['partner'];
    relationships := relationships || array['partner'];
  end if;

  select array(select permission from unnest(needed) permission
    where not exists (select 1 from private.effective_staff_permissions existing
      where existing.organization_id = org and existing.user_id = account.id and existing.permission = permission)
      order by permission) into prior_gaps;

  has_chain := private.people_chain_staff_consistent(org, account.id) and exists (
    select 1 from public.organization_staff_directory directory
    where directory.organization_id = org and directory.user_id = account.id and directory.person_id is not null
  );
  select exists (select 1 from public.outreach_campaign_admins access
    where access.organization_id = org and access.user_id = account.id and access.capability = 'manage'
      and access.active and access.effective_at <= now() and (access.expires_at is null or access.expires_at > now()))
    into outreach_admin;
  if p_apply is not true or (p_key = 'tania-deer' and p_slug = 'sowgo') then
    perform set_config('request.jwt.claim.sub', previous_claim, true);
    return jsonb_build_object('profile', p_key, 'organization', p_slug,
      'status', case when account.email_confirmed_at is null then 'pending_email_verification' else 'reviewed' end,
      'person_portal_directory_match', has_chain, 'missing_permissions', prior_gaps,
      'outreach_manage_assignment', outreach_admin,
      'guest_team_access', private.guest_tagged_staff(org, account.id));
  end if;

  if p_key in ('david-fowler', 'roddy-shaffer', 'tania-deer') and account.email_confirmed_at is null then
    raise exception 'The existing staff account must already be verified' using errcode = '42501';
  end if;
  if not private.portal_staff(org) or not private.has_staff_permission(org, 'people.create')
     or not private.has_staff_permission(org, 'tags.manage') then
    raise exception 'People, tags and portal authority required for guest staff setup' using errcode = '42501';
  end if;

  select * into existing_link from public.portal_account_links link
    where link.organization_id = org and link.user_id = account.id for update;
  select * into person from public.organization_people contact
    where contact.organization_id = org and contact.id = coalesce(p_reviewed_person, existing_link.person_id,
      (select id from public.organization_people
       where organization_id = org and user_id = account.id)) for update;

  if (p_reviewed_person is not null and person.id is null)
    or (existing_link.person_id is not null and existing_link.person_id is distinct from person.id)
    or (person.user_id is not null and person.user_id <> account.id)
    or (person.id is not null and exists (
      select 1 from public.portal_account_links link
      where link.organization_id = org and link.person_id = person.id and link.user_id <> account.id))
    or (person.id is not null and person.user_id is null
        and lower(btrim(person.email)) is distinct from verified_email)
    or exists (select 1 from public.organization_staff_directory directory
      where directory.organization_id = org and directory.user_id = account.id
        and directory.person_id is not null and directory.person_id is distinct from person.id) then
    raise exception 'Existing Person or portal identity conflicts with the reviewed account' using errcode = '23514';
  end if;

  if person.id is null then
    if exists (select 1 from public.organization_people contact
      where contact.organization_id = org and lower(btrim(contact.email)) = verified_email) then
      raise exception 'Review the existing CRM contact before linking this account' using errcode = '23514';
    end if;
    insert into public.organization_people (organization_id, user_id, first_name, last_name, email)
      values (org, account.id, split_part(staff_name, ' ', 1), split_part(staff_name, ' ', 2), verified_email)
      returning * into person;
  elsif person.user_id is null then
    -- Use the existing individual Person-link write scope. The row and reviewed
    -- email are fixed above and the scope is removed before any access grants.
    perform set_config('request.jwt.claim.sub', account.id::text, true);
    insert into private.member_intake_write_context (backend_id, transaction_id, organization_id, actor_user_id)
      values (pg_backend_pid(), txid_current(), org, account.id);
    update public.organization_people set user_id = account.id
      where organization_id = org and id = person.id returning * into person;
    delete from private.member_intake_write_context
      where backend_id = pg_backend_pid() and transaction_id = txid_current();
    perform set_config('request.jwt.claim.sub', p_operator::text, true);
  end if;

  if existing_link.id is null or not existing_link.active then
    insert into public.portal_account_links (organization_id, person_id, user_id, verification_note)
      values (org, person.id, account.id, 'Reviewed guest staff identity and matching Auth account')
      on conflict (organization_id, person_id) do update
      set active = true, revision = portal_account_links.revision + 1, updated_at = clock_timestamp();
    insert into public.portal_admin_events (organization_id, actor_user_id, kind, subject_id, after_state)
      select org, p_operator, 'account_link', link.id, jsonb_build_object('person_id', person.id, 'active', true)
      from public.portal_account_links link where link.organization_id = org and link.person_id = person.id;
  end if;

  insert into public.organization_staff_directory (organization_id, user_id, display_name, person_id, reason)
    values (org, account.id, staff_name, person.id, 'Reviewed guest staff access')
    on conflict (organization_id, user_id) do update
    set person_id = excluded.person_id, active = true, effective_at = least(organization_staff_directory.effective_at, now()),
      expires_at = null, revision = organization_staff_directory.revision + 1, updated_at = clock_timestamp()
    where organization_staff_directory.person_id is distinct from excluded.person_id or
      not organization_staff_directory.active or organization_staff_directory.effective_at > now() or
      organization_staff_directory.expires_at is not null;

  if full_access and profile.permissions is distinct from needed then
    update public.staff_role_templates set permissions = needed, revision = revision + 1
    where organization_id = org and id = profile.id;
  end if;
  if profile.id is not null then
    insert into public.organization_staff_permissions (organization_id, user_id, permission, template_id)
      select org, account.id, permission, profile.id from unnest(needed) permission
      on conflict (organization_id, user_id, permission) do update set
        department_ids = null, revoked_at = null, expires_at = null,
        effective_at = least(organization_staff_permissions.effective_at, now()), template_id = excluded.template_id
      where organization_staff_permissions.department_ids is not null or
        organization_staff_permissions.revoked_at is not null or
        organization_staff_permissions.expires_at is not null or organization_staff_permissions.effective_at > now();
  end if;

  if full_access then
    insert into public.outreach_campaign_admins (organization_id, user_id, capability, reason)
      values (org, account.id, 'manage', 'Reviewed full platform access')
      on conflict (organization_id, user_id) do update
      set capability = 'manage', active = true, expires_at = null,
        effective_at = least(outreach_campaign_admins.effective_at, now())
      where outreach_campaign_admins.capability <> 'manage' or not outreach_campaign_admins.active
        or outreach_campaign_admins.expires_at is not null or outreach_campaign_admins.effective_at > now();
  end if;

  if cardinality(tags) <> (select count(*) from private.guest_staff_access_tags access
    join public.organization_tags tag on (tag.organization_id, tag.id) = (access.organization_id, access.tag_id)
    join public.organization_departments department
      on (department.organization_id, department.id) = (tag.organization_id, tag.department_id)
    where access.organization_id = org and access.access_key = any(tags) and tag.active and department.active) then
    raise exception 'Review the active guest staff tags and departments';
  end if;
  insert into public.organization_person_tags (organization_id, person_id, tag_id)
    select org, person.id, access.tag_id from private.guest_staff_access_tags access
    where access.organization_id = org and access.access_key = any(tags)
    union
    select org, person.id, dream_team_badge where dream_team_badge is not null
    on conflict (person_id, tag_id) do update set active = true
    where not organization_person_tags.active;

  insert into public.organization_affiliations (organization_id, user_id, affiliation)
    select org, account.id, affiliation from unnest(affiliations) affiliation on conflict do nothing;
  insert into public.person_organization_relationships (organization_id, person_id, relationship)
    select org, person.id, choice from unnest(relationships) choice
    where not exists (select 1 from public.person_organization_relationships relation
      where relation.organization_id = org and relation.person_id = person.id and relation.relationship = choice
        and relation.active and relation.effective_at <= now() and (relation.expires_at is null or relation.expires_at > now()));

  insert into private.guest_staff_roster (organization_id, roster_key, person_id)
    values (org, p_key, person.id) on conflict (organization_id, roster_key) do nothing;
  select roster.person_id into notice_person from private.guest_staff_roster roster
    where roster.organization_id = org and roster.roster_key = p_key;
  if notice_person is distinct from person.id then
    raise exception 'Guest profile is already bound to a different reviewed Person' using errcode = '23514';
  end if;
  insert into public.organization_admin_events (organization_id, actor_user_id, subject_id, kind, before_state, after_state)
    values (org, p_operator, account.id, 'staff_access', jsonb_build_object('missing_permissions', prior_gaps),
      jsonb_build_object('operation', 'guest_staff_access', 'profile', p_key, 'person_id', person.id,
        'permission_template', profile.name));

  perform set_config('request.jwt.claim.sub', previous_claim, true);
  return jsonb_build_object('profile', p_key, 'organization', p_slug,
    'status', case when account.email_confirmed_at is null then 'pending_email_verification' else 'applied' end,
    'previous_missing_permissions', prior_gaps, 'previous_person_portal_directory_match', has_chain,
    'previous_outreach_manage_assignment', outreach_admin,
    'person_portal_directory_match', private.people_chain_staff_consistent(org, account.id),
    'guest_team_access', private.guest_tagged_staff(org, account.id));
end;
$$;

create function public.guest_staff_access(
  p_key text, p_slug text, p_email text, p_operator uuid,
  p_reviewed_person uuid default null, p_apply boolean default false
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.guest_staff_access(p_key, p_slug, p_email, p_operator, p_reviewed_person, p_apply);
$$;

revoke all on function private.guest_staff_access(text, text, text, uuid, uuid, boolean),
  public.guest_staff_access(text, text, text, uuid, uuid, boolean) from public, anon, authenticated, service_role;
grant usage on schema private to service_role;
grant execute on function private.guest_staff_access(text, text, text, uuid, uuid, boolean),
  public.guest_staff_access(text, text, text, uuid, uuid, boolean) to service_role;

commit;
