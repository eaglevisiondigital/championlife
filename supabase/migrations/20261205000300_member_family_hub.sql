-- The household is the access boundary for minor accounts and their messages.
create table private.family_hub_minor_invitations (
  organization_id uuid not null,
  household_id uuid not null,
  person_id uuid not null,
  email text not null check (email = lower(btrim(email)) and length(email) <= 320),
  invited_by uuid not null references auth.users(id),
  invited_at timestamptz not null default clock_timestamp(),
  claimed_by uuid references auth.users(id),
  claimed_at timestamptz,
  primary key (organization_id, household_id, person_id),
  unique (organization_id, person_id),
  unique (organization_id, email),
  foreign key (organization_id, household_id) references public.households(organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id),
  foreign key (household_id, person_id) references public.household_members(household_id, person_id),
  check ((claimed_at is null) = (claimed_by is null))
);

create table private.family_hub_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  household_id uuid not null,
  child_person_id uuid not null,
  direction text not null check (direction in ('to_child', 'from_child')),
  sender_name text not null check (length(sender_name) between 1 and 220),
  sender_user_id uuid not null references auth.users(id),
  body text not null check (length(btrim(body)) between 1 and 4000),
  sent_at timestamptz not null default clock_timestamp(),
  foreign key (organization_id, household_id, child_person_id)
    references private.family_hub_minor_invitations(organization_id, household_id, person_id)
);
create index family_hub_message_thread on private.family_hub_messages
  (organization_id, household_id, child_person_id, sent_at, id);

create table private.family_hub_calendar (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  household_id uuid,
  title text not null check (length(btrim(title)) between 1 and 150),
  starts_at timestamptz not null check (isfinite(starts_at)),
  location text check (length(btrim(location)) between 1 and 200),
  foreign key (organization_id, household_id) references public.households(organization_id, id)
);
create index family_hub_calendar_start on private.family_hub_calendar(organization_id, household_id, starts_at);

alter table private.family_hub_minor_invitations enable row level security;
alter table private.family_hub_messages enable row level security;
alter table private.family_hub_calendar enable row level security;
revoke all on private.family_hub_minor_invitations, private.family_hub_messages, private.family_hub_calendar
  from public, anon, authenticated, service_role;

insert into private.family_hub_calendar (organization_id, title, starts_at, location)
select id, 'Champion Life Christmas Dinner 2026', '2026-12-06 17:00 America/Chicago', 'Champion Life Church'
from public.organizations where slug = 'champion-life';

-- Classify existing reviewed household links before the tag-gated account view
-- starts using them. Pending adult links still require the verified invitation.
alter table public.organization_person_tags disable trigger guard_organization_person_tag_insert;
alter table public.organization_person_tags disable trigger audit_organization_person_tag_insert;
insert into public.organization_person_tags (organization_id, person_id, tag_id)
select distinct member.organization_id, member.person_id, tag.id
from public.household_members member
join public.households h on (h.organization_id, h.id) = (member.organization_id, member.household_id) and h.status = 'active'
join public.organizations org on org.id = member.organization_id and org.slug = 'champion-life'
join public.organization_tags tag on tag.organization_id = org.id and tag.active and lower(btrim(tag.name)) = 'family'
where member.relationship = 'adult' and (member.active or exists (
  select 1 from private.member_intake_invitations invitation
  where (invitation.organization_id, invitation.household_id, invitation.person_id) =
    (member.organization_id, member.household_id, member.person_id) and invitation.declined_at is null
))
and not exists (
  select 1 from public.organization_person_tags assignment join public.organization_tags tag
    on (tag.organization_id, tag.id) = (assignment.organization_id, assignment.tag_id)
  where (assignment.organization_id, assignment.person_id) = (member.organization_id, member.person_id)
    and assignment.active and tag.active and lower(btrim(tag.name)) = 'individual'
)
and not exists (select 1 from public.portal_tag_rules rule where rule.organization_id = org.id and rule.tag_id = tag.id and rule.enabled)
on conflict (person_id, tag_id) do nothing;
alter table public.organization_person_tags enable trigger audit_organization_person_tag_insert;
alter table public.organization_person_tags enable trigger guard_organization_person_tag_insert;

create function private.family_hub_minor_age(p_org uuid, p_person uuid)
returns integer language sql stable set search_path = '' as $$
  select extract(year from age(current_date, d.birth_date))::integer
  from private.member_intake_person_details d where (d.organization_id, d.person_id) = (p_org, p_person)
$$;

create function private.family_hub_is_tagged(p_org uuid, p_person uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.organization_person_tags assignment
    join public.organization_tags tag on (tag.organization_id, tag.id) = (assignment.organization_id, assignment.tag_id)
      and tag.active and lower(btrim(tag.name)) = 'family'
    join public.organization_departments department
      on (department.organization_id, department.id) = (tag.organization_id, tag.department_id) and department.active
    where (assignment.organization_id, assignment.person_id) = (p_org, p_person) and assignment.active
  )
$$;

create function public.family_hub_access(p_organization text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations org
    join public.households h on h.organization_id = org.id and h.status = 'active'
    join public.household_members member on (member.organization_id, member.household_id) = (h.organization_id, h.id)
      and member.active and member.relationship = 'adult'
    where org.slug = p_organization and member.person_id = private.verified_member_person(org.id, auth.uid())
      and private.family_hub_is_tagged(org.id, member.person_id)
  )
$$;

create function private.family_hub_is_manager(p_org uuid, p_household uuid, p_person uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.household_members member
    join public.households h on (h.organization_id, h.id) = (member.organization_id, member.household_id)
    where (member.organization_id, member.household_id, member.person_id) = (p_org, p_household, p_person)
      and h.status = 'active' and member.active and member.is_family_manager and member.relationship = 'adult'
      and private.family_hub_is_tagged(p_org, p_person)
  )
$$;

create function private.member_medical_read(p_org uuid, p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.people_chain_staff_consistent(p_org, auth.uid())
    and exists (
      select 1 from public.household_members member
      join public.households h on (h.organization_id, h.id) = (member.organization_id, member.household_id)
      where (member.organization_id, member.person_id) = (p_org, p_person)
        and member.active and member.relationship = 'child' and h.status = 'active'
    )
    and exists (
      select 1 from public.organization_departments d
      where d.organization_id = p_org and d.active
        and lower(btrim(d.name)) in ('champion kids', 'kids', 'kids ministry', 'children''s ministry', 'pastoral', 'pastoral care', 'pastoral staff')
        and private.has_staff_permission(p_org, 'care.read', d.id)
        and (
          d.leader_user_id = auth.uid()
          or exists (
            select 1 from public.organization_staff_permissions grant_scope
            where grant_scope.organization_id = p_org and grant_scope.user_id = auth.uid()
              and grant_scope.permission = 'care.read' and grant_scope.revoked_at is null
              and grant_scope.effective_at <= now()
              and (grant_scope.expires_at is null or grant_scope.expires_at > now())
              and d.id = any(grant_scope.department_ids)
          )
        )
    )
$$;

create function private.family_hub_invite_minor(p_org uuid, p_household uuid, p_person uuid, p_email text, p_actor uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare invited private.family_hub_minor_invitations;
begin
  p_email := lower(btrim(p_email));
  if p_actor is distinct from auth.uid() or not private.member_intake_staff(p_org)
    or coalesce(private.family_hub_minor_age(p_org, p_person), -1) not between 14 and 17
    or p_email is null or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or not exists (
      select 1 from public.household_members member
      join public.organization_people person on (person.organization_id, person.id) = (member.organization_id, member.person_id)
      join public.households h on (h.organization_id, h.id) = (member.organization_id, member.household_id)
      where (member.organization_id, member.household_id, member.person_id) = (p_org, p_household, p_person)
        and member.active and member.relationship = 'child' and h.status = 'active'
        and lower(btrim(person.email)) = p_email
    )
    or not exists (
      select 1 from public.household_members manager
      where (manager.organization_id, manager.household_id) = (p_org, p_household)
        and private.family_hub_is_manager(p_org, p_household, manager.person_id)
    ) then raise exception 'An eligible child and a designated parent are required' using errcode = '42501'; end if;

  insert into private.family_hub_minor_invitations(organization_id, household_id, person_id, email, invited_by)
  values (p_org, p_household, p_person, p_email, p_actor)
  on conflict (organization_id, person_id) do update
    set email = excluded.email, invited_by = excluded.invited_by, invited_at = clock_timestamp()
    where family_hub_minor_invitations.household_id = excluded.household_id
      and family_hub_minor_invitations.claimed_at is null
  returning * into invited;

  if invited.person_id is null then
    if exists (
      select 1 from private.family_hub_minor_invitations i
      where (i.organization_id, i.household_id, i.person_id) = (p_org, p_household, p_person)
        and i.claimed_at is not null and i.email = p_email
    ) then return null; end if;
    raise exception 'Existing child account requires staff reconciliation' using errcode = '23505';
  end if;
  return jsonb_build_object('email', invited.email, 'invite_url_path', '/family-hub.html?invite=minor');
end
$$;

-- A child link cannot be installed through a general-purpose portal operation.
-- Check both identity-link records, membership transitions, and DOB corrections.
create function private.guard_family_hub_minor_link()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target_person uuid := (to_jsonb(new)->>case when tg_table_name = 'organization_people' then 'id' else 'person_id' end)::uuid;
  person_age integer;
  member public.household_members;
  linked_user uuid;
begin
  if not exists (select 1 from public.organizations where id = new.organization_id and slug = 'champion-life') then return new; end if;
  if tg_table_name = 'organization_people' and to_jsonb(new)->>'user_id' is null then return new; end if;
  if tg_table_name = 'portal_account_links' and to_jsonb(new)->>'active' = 'false' then return new; end if;
  select m.* into member from public.household_members m
  join public.households h on (h.organization_id, h.id) = (m.organization_id, m.household_id)
  where (m.organization_id, m.person_id) = (new.organization_id, target_person)
    and m.active and m.relationship = 'child' and h.status = 'active'
  limit 1;
  person_age := private.family_hub_minor_age(new.organization_id, target_person);
  if person_age >= 18 or (person_age is null and member.person_id is null) then return new; end if;
  for linked_user in
    select p.user_id from public.organization_people p
      where (p.organization_id, p.id) = (new.organization_id, target_person) and p.user_id is not null
    union
    select link.user_id from public.portal_account_links link
      where (link.organization_id, link.person_id) = (new.organization_id, target_person) and link.active
  loop
    if coalesce(person_age,-1) < 14 or member.person_id is null or not exists (
      select 1 from private.family_hub_minor_invitations invitation
      where (invitation.organization_id, invitation.household_id, invitation.person_id)
        = (new.organization_id, member.household_id, member.person_id)
        and invitation.claimed_by = linked_user and invitation.claimed_at is not null
    ) then raise exception 'A child account requires verified parental access and age eligibility' using errcode = '42501'; end if;
  end loop;
  return new;
end
$$;
create constraint trigger family_hub_minor_person_link after insert or update of user_id on public.organization_people
  deferrable initially deferred for each row execute function private.guard_family_hub_minor_link();
create constraint trigger family_hub_minor_portal_link after insert or update of active, user_id on public.portal_account_links
  deferrable initially deferred for each row execute function private.guard_family_hub_minor_link();
create constraint trigger family_hub_minor_membership after insert or update of active, relationship on public.household_members
  deferrable initially deferred for each row execute function private.guard_family_hub_minor_link();
create constraint trigger family_hub_minor_age after insert or update of birth_date on private.member_intake_person_details
  deferrable initially deferred for each row execute function private.guard_family_hub_minor_link();

-- Changing household management may transfer visibility, but must leave a
-- designated parent for every active minor account in that household.
create function private.guard_family_hub_parent_access()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target_household uuid := case when tg_table_name = 'households' then new.id else (to_jsonb(new)->>'household_id')::uuid end;
begin
  if exists (
    select 1 from private.family_hub_minor_invitations invitation
    join public.portal_account_links account on (account.organization_id, account.person_id, account.user_id)
      = (invitation.organization_id, invitation.person_id, invitation.claimed_by) and account.active
    where (invitation.organization_id, invitation.household_id) = (new.organization_id, target_household)
      and invitation.claimed_at is not null
      and private.family_hub_minor_age(invitation.organization_id, invitation.person_id) < 18
  ) and not exists (
    select 1 from public.household_members parent
    where (parent.organization_id, parent.household_id) = (new.organization_id, target_household)
      and private.family_hub_is_manager(new.organization_id, target_household, parent.person_id)
  ) then raise exception 'An active minor account must retain a designated parent' using errcode = '42501'; end if;
  return new;
end
$$;
create constraint trigger family_hub_require_parent_membership after update of active, relationship, is_family_manager
  on public.household_members deferrable initially deferred for each row execute function private.guard_family_hub_parent_access();
create constraint trigger family_hub_require_parent_household after update of status on public.households
  deferrable initially deferred for each row execute function private.guard_family_hub_parent_access();

create function private.guard_family_hub_parent_tag()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.active and exists (
    select 1 from public.organization_tags tag
    join public.household_members manager on (manager.organization_id, manager.person_id) = (old.organization_id, old.person_id)
      and manager.active and manager.is_family_manager
    join public.households house on (house.organization_id, house.id) = (manager.organization_id, manager.household_id)
      and house.status = 'active'
    join private.family_hub_minor_invitations invitation on (invitation.organization_id, invitation.household_id)
      = (manager.organization_id, manager.household_id) and invitation.claimed_at is not null
    join public.portal_account_links account on (account.organization_id, account.person_id, account.user_id)
      = (invitation.organization_id, invitation.person_id, invitation.claimed_by) and account.active
    where (tag.organization_id, tag.id) = (old.organization_id, old.tag_id) and lower(btrim(tag.name)) = 'family'
      and private.family_hub_minor_age(invitation.organization_id, invitation.person_id) < 18
  ) then raise exception 'Update the designated parent before removing Family Hub access' using errcode = '42501'; end if;
  return new;
end
$$;
create constraint trigger family_hub_require_parent_tag after update of active on public.organization_person_tags
  deferrable initially deferred for each row execute function private.guard_family_hub_parent_tag();

create function public.family_hub_accept_invitation(p_organization text, p_kind text, p_agreed boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  tenant uuid;
  actor uuid := auth.uid();
  actor_email text;
  invite_household uuid;
  invite_person uuid;
  already_claimed uuid;
  designate_manager boolean;
begin
  select id into tenant from public.organizations where slug = p_organization and slug = 'champion-life';
  select lower(btrim(email)) into actor_email from auth.users
    where id = actor and email_confirmed_at is not null and not coalesce(is_anonymous, false);
  if tenant is null or actor_email is null or p_agreed is distinct from true or p_kind is null or p_kind not in ('minor', 'adult') then
    raise exception 'Sign in with the invited email and accept the account terms' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(tenant::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(tenant::text || ':portal', 0));

  if p_kind = 'minor' then
    select invitation.household_id, invitation.person_id, invitation.claimed_by
      into invite_household, invite_person, already_claimed
    from private.family_hub_minor_invitations invitation where invitation.organization_id = tenant and invitation.email = actor_email
    for update;
    if already_claimed is not null and already_claimed is distinct from actor
      or coalesce(private.family_hub_minor_age(tenant, invite_person), -1) not between 14 and 17
      or not exists (
        select 1 from public.household_members parent
        where (parent.organization_id, parent.household_id) = (tenant, invite_household)
          and private.family_hub_is_manager(tenant, invite_household, parent.person_id)
      ) then raise exception 'An active Family Hub invitation is required' using errcode = '42501'; end if;
  else
    select invitation.household_id, invitation.person_id, invitation.designate_manager
      into invite_household, invite_person, designate_manager
    from private.member_intake_invitations invitation where invitation.organization_id = tenant and invitation.email = actor_email
      and invitation.declined_at is null for update;
  end if;

  if not exists (
    select 1 from public.household_members member
    join public.households house on (house.organization_id, house.id) = (member.organization_id, member.household_id)
    join public.organization_people person on (person.organization_id, person.id) = (member.organization_id, member.person_id)
    where (member.organization_id, member.household_id, member.person_id) = (tenant, invite_household, invite_person)
      and (member.active or p_kind = 'adult') and house.status = 'active' and lower(btrim(person.email)) = actor_email
      and member.relationship = case when p_kind = 'minor' then 'child' else 'adult' end
  ) then raise exception 'An active Family Hub invitation is required' using errcode = '42501'; end if;

  if p_kind = 'minor' then
    update private.family_hub_minor_invitations
    set claimed_by = actor, claimed_at = coalesce(claimed_at, clock_timestamp())
    where (organization_id, household_id, person_id) = (tenant, invite_household, invite_person);
  end if;
  insert into private.member_intake_write_context values (pg_backend_pid(), txid_current(), tenant, actor);
  perform private.member_intake_link_self(tenant, invite_person, actor);
  if p_kind = 'adult' then
    perform private.member_intake_ensure_adult(tenant, invite_household, invite_person, true);
    if designate_manager then
      update public.household_members set is_family_manager = true
      where (organization_id, household_id, person_id) = (tenant, invite_household, invite_person) and not is_family_manager;
    end if;
    delete from private.member_intake_invitations where (organization_id, person_id) = (tenant, invite_person);
  end if;
  delete from private.member_intake_write_context where backend_id = pg_backend_pid() and transaction_id = txid_current();
end
$$;

create function private.family_hub_staff(p_org uuid)
returns boolean language sql stable set search_path = '' as $$
  select private.people_chain_staff_consistent(p_org, auth.uid())
    and private.has_staff_permission(p_org, 'people.read') and private.has_staff_permission(p_org, 'households.read')
$$;

create function private.family_hub_shared_schedule(p_org uuid, p_household uuid, p_viewer uuid, p_view_family boolean)
returns jsonb language sql stable set search_path = '' as $$
  with church_hours as (
    select series.day::date as service_date, service.value, watch.watch->>'timezone' as timezone
    from private.partner_platform_settings watch
    cross join lateral jsonb_array_elements(watch.watch->'schedule') service(value)
    cross join generate_series(current_date, current_date + 29, '1 day'::interval) series(day)
    where watch.organization_id = p_org and (service.value->'days') @> to_jsonb(extract(dow from series.day)::int)
  ), schedule as (
    select null::uuid as id, 'church'::text as kind, value->>'name' as title,
      (service_date + make_time((value->>'hour')::int, (value->>'minute')::int, 0))
        at time zone timezone as starts_at, null::text as location, null::text as member_name
    from church_hours
    union all
    select id, case when household_id is null then 'church' else 'calendar' end, title, starts_at, location, null
    from private.family_hub_calendar
    where organization_id = p_org and starts_at >= current_date
      and (household_id is null or (p_view_family and household_id = p_household))
    union all
    select service.id, 'serving', service.area_name || ' · ' || service.role, service.starts_at, null,
      concat_ws(' ', person.first_name, person.last_name)
    from private.person_serving_entries service
    join public.household_members member on (member.organization_id, member.person_id) = (service.organization_id, service.person_id)
    join public.organization_people person on (person.organization_id, person.id) = (service.organization_id, service.person_id)
    where (member.organization_id, member.household_id) = (p_org, p_household)
      and member.active and (p_view_family or member.person_id = p_viewer) and service.starts_at >= current_date
  )
  select coalesce(jsonb_agg(to_jsonb(entry) order by starts_at, kind, title, id), '[]'::jsonb)
  from schedule entry
$$;

create function private.family_hub_giving_totals(p_org uuid, p_household uuid)
returns jsonb language sql stable set search_path = '' as $$
  with household_ledger as (
    select g.currency, g.amount_minor from public.giving_ledger g
    where (g.organization_id, g.household_id) = (p_org, p_household)
    union all
    select g.currency, g.amount_minor from public.household_members member
    join public.giving_ledger g on (g.organization_id, g.person_id) = (member.organization_id, member.person_id)
    where (member.organization_id, member.household_id) = (p_org, p_household) and member.active and g.household_id is null
      and not exists (
        select 1 from public.household_members other
        join public.households home on (home.organization_id, home.id) = (other.organization_id, other.household_id)
        where (other.organization_id, other.person_id) = (p_org, member.person_id)
          and other.household_id <> p_household and other.active and home.status = 'active'
      )
  ), totals as (
    select currency, sum(amount_minor)::text as amount_minor from household_ledger group by currency
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'currency', totals.currency, 'amount_minor', totals.amount_minor, 'minor_unit_scale', config.minor_unit_scale
  ) order by totals.currency), '[]'::jsonb)
  from totals left join public.giving_organization_config config
    on (config.organization_id, config.currency) = (p_org, totals.currency)
$$;

create function private.family_hub_summary(p_org uuid, p_household uuid, p_viewer uuid, p_manager boolean, p_staff boolean)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', h.id, 'name', h.name, 'is_family_manager', p_manager, 'is_staff_view', p_staff,
    'can_send_messages', p_manager or (p_staff and private.has_staff_permission(p_org,'communications.send')),
    'can_manage_church_events', p_staff and private.has_staff_permission(p_org,'events.manage'),
    'schedule', private.family_hub_shared_schedule(p_org, h.id, p_viewer, p_manager or p_staff),
    'members', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'person_id', person.id, 'first_name', person.first_name, 'last_name', person.last_name,
          'relationship', case
            when spouse.primary_person_id is not null and person.id <> p_viewer
              and person.id in (spouse.primary_person_id, spouse.spouse_person_id)
              and (p_staff or p_viewer in (spouse.primary_person_id, spouse.spouse_person_id)) then 'spouse'
            else member.relationship end,
          'is_viewer', coalesce(person.id = p_viewer, false),
          'email', person.email, 'phone', person.phone,
          'birth_date', case when member.relationship = 'child' then details.birth_date end,
          'age', case when member.relationship = 'child' then coalesce(private.family_hub_minor_age(p_org, person.id), details.age) end,
          'grade', case when member.relationship = 'child' then details.grade end,
          'gender', case when member.relationship = 'child' then details.gender end,
          'school', case when member.relationship = 'child' then details.school end,
          'photo_permission', case when member.relationship = 'child' then details.photo_permission end,
          'can_manage', p_manager and member.relationship = 'child' and invitation.claimed_at is null
            and not exists (select 1 from public.portal_account_links account
              where (account.organization_id, account.person_id) = (person.organization_id, person.id) and account.active),
          'invitation_state', case when invitation.claimed_at is not null then 'accepted'
            when invitation.invited_at is not null then 'pending' end,
          'can_message', invitation.claimed_at is not null
            and private.family_hub_minor_age(p_org, person.id) between 14 and 17
            and private.verified_member_person(p_org, invitation.claimed_by) = person.id,
          'serving', private.person_serving_schedule(p_org, person.id)
        ) || case when p_staff and private.member_medical_read(p_org, person.id)
          then jsonb_build_object('medical', jsonb_build_object('allergies', details.allergies, 'medical_notes', details.medical_notes))
          else '{}'::jsonb end
        order by person.id is distinct from p_viewer, member.relationship = 'child', person.last_name, person.first_name, person.id
      ), '[]'::jsonb)
      from public.household_members member
      join public.organization_people person on (person.organization_id, person.id) = (member.organization_id, member.person_id)
      left join private.member_intake_person_details details on (details.organization_id, details.person_id) = (person.organization_id, person.id)
      left join private.family_hub_minor_invitations invitation
        on (invitation.organization_id, invitation.household_id, invitation.person_id) = (member.organization_id, member.household_id, member.person_id)
      left join private.member_intake_spouses spouse
        on (spouse.organization_id, spouse.household_id) = (member.organization_id, member.household_id)
      where (member.organization_id, member.household_id) = (p_org, p_household) and member.active
        and (p_manager or p_staff or member.person_id = p_viewer)
    ),
    'messages', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', message.id, 'child_person_id', message.child_person_id, 'direction', message.direction,
        'sender_name', message.sender_name, 'body', message.body, 'sent_at', message.sent_at
      ) order by message.sent_at, message.id), '[]'::jsonb)
      from private.family_hub_messages message
      where (message.organization_id, message.household_id) = (p_org, p_household)
        and (p_manager or p_staff or message.child_person_id = p_viewer)
    )
  ) || case when p_manager or p_staff then jsonb_build_object(
    'home_address', h.home_address, 'marital_status', h.marital_status, 'anniversary', h.anniversary
  ) else '{}'::jsonb end
  || case when p_manager then jsonb_build_object('giving_totals', private.family_hub_giving_totals(p_org, h.id)) else '{}'::jsonb end
  from public.households h where (h.organization_id, h.id) = (p_org, p_household) and h.status = 'active'
$$;

alter function private.family_hub(text) rename to family_hub_legacy;

create function private.family_hub(p_organization text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tenant uuid;
  viewer uuid;
  result jsonb;
begin
  if p_organization is distinct from 'champion-life' then return private.family_hub_legacy(p_organization); end if;
  select id into tenant from public.organizations where slug = p_organization;
  viewer := private.verified_member_person(tenant, auth.uid());
  if viewer is null then raise exception 'A verified linked member account is required' using errcode = '42501'; end if;

  select jsonb_agg(private.family_hub_summary(tenant, h.id, viewer,
    private.family_hub_is_manager(tenant, h.id, viewer), false) order by h.name, h.id)
  into result
  from public.household_members member
  join public.households h on (h.organization_id, h.id) = (member.organization_id, member.household_id)
  where (member.organization_id, member.person_id) = (tenant, viewer) and member.active and h.status = 'active'
    and (
      (member.relationship = 'adult' and private.family_hub_is_tagged(tenant, viewer))
      or (member.relationship = 'child' and exists (
        select 1 from private.family_hub_minor_invitations invitation
        where (invitation.organization_id, invitation.household_id, invitation.person_id) = (tenant, h.id, viewer)
          and invitation.claimed_at is not null and invitation.claimed_by = auth.uid()
      ))
    );
  if result is null then raise exception 'Family Hub account access is required' using errcode = '42501'; end if;
  return result;
end
$$;

create or replace function public.family_hub(p_organization text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.family_hub(p_organization)
$$;

create function public.staff_family_hub(p_organization text, p_household uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tenant uuid;
  result jsonb;
begin
  select id into tenant from public.organizations where slug = p_organization and slug = 'champion-life';
  if private.family_hub_staff(tenant) then
    result := private.family_hub_summary(tenant, p_household, null, false, true);
  elsif exists (
    select 1 from public.household_members m
    where (m.organization_id, m.household_id) = (tenant, p_household) and m.active
      and private.member_medical_read(tenant, m.person_id)
  ) then
    select jsonb_build_object('name', 'Kids Ministry and pastoral care', 'is_staff_view', true, 'medical_view', true,
      'members', jsonb_agg(jsonb_build_object(
        'person_id', person.id, 'first_name', person.first_name, 'last_name', person.last_name,
        'relationship', member.relationship,
        'medical', jsonb_build_object('allergies', details.allergies, 'medical_notes', details.medical_notes)
      ) order by person.last_name, person.first_name, person.id))
    into result
    from public.household_members member
    join public.households h on (h.organization_id, h.id) = (member.organization_id, member.household_id)
    join public.organization_people person on (person.organization_id, person.id) = (member.organization_id, member.person_id)
    left join private.member_intake_person_details details on (details.organization_id, details.person_id) = (person.organization_id, person.id)
    where (member.organization_id, member.household_id) = (tenant, p_household) and member.active and h.status = 'active'
      and private.member_medical_read(tenant, member.person_id);
  end if;
  if result is null then raise exception 'Household access is required' using errcode = '42501'; end if;
  return result;
end
$$;

create function public.family_hub_send_message(p_organization text, p_household uuid, p_child uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  tenant uuid;
  actor uuid := auth.uid();
  viewer uuid;
  added uuid;
  author_label text;
  message_direction text;
begin
  select id into tenant from public.organizations where slug = p_organization and slug = 'champion-life';
  perform 1 from public.households h where (h.organization_id, h.id) = (tenant, p_household) and h.status = 'active' for update;
  if not found then raise exception 'Family Hub messaging is unavailable' using errcode = '42501'; end if;
  viewer := private.verified_member_person(tenant, actor);
  if p_body is null or length(btrim(p_body)) not between 1 and 4000 then
    raise exception 'Enter a message of up to 4,000 characters' using errcode = '22023';
  end if;
  if coalesce(private.family_hub_minor_age(tenant, p_child), -1) not between 14 and 17
    or not exists (
      select 1 from private.family_hub_minor_invitations invitation
      join public.household_members child on (child.organization_id, child.household_id, child.person_id)
        = (invitation.organization_id, invitation.household_id, invitation.person_id)
      where (invitation.organization_id, invitation.household_id, invitation.person_id) = (tenant, p_household, p_child)
        and invitation.claimed_at is not null
        and private.verified_member_person(tenant, invitation.claimed_by) = p_child
        and child.active and child.relationship = 'child'
    )
    or not exists (
      select 1 from public.household_members parent
      join public.organization_people person on (person.organization_id, person.id) = (parent.organization_id, parent.person_id)
      where (parent.organization_id, parent.household_id) = (tenant, p_household)
        and private.family_hub_is_manager(tenant, p_household, parent.person_id)
        and private.verified_member_person(tenant, person.user_id) = person.id
    ) then raise exception 'An active minor account and linked parent are required' using errcode = '42501'; end if;

  if viewer = p_child then
    message_direction := 'from_child';
  elsif private.family_hub_is_manager(tenant, p_household, viewer)
    or (private.family_hub_staff(tenant) and private.has_staff_permission(tenant, 'communications.send')) then
    message_direction := 'to_child';
  else
    raise exception 'Family Hub messaging is unavailable' using errcode = '42501';
  end if;

  select concat_ws(' ', p.first_name, p.last_name) into author_label
  from public.organization_people p where (p.organization_id, p.id) = (tenant, viewer);
  if author_label is null then
    select d.display_name into author_label from public.organization_staff_directory d
    where (d.organization_id, d.user_id) = (tenant, actor);
  end if;

  insert into private.family_hub_messages (organization_id, household_id, child_person_id, direction, sender_name, sender_user_id, body)
  values (tenant, p_household, p_child, message_direction, coalesce(author_label, 'Champion Life staff'), actor, btrim(p_body))
  returning id into added;
  return added;
end
$$;

create function public.family_hub_update_child(p_organization text, p_household uuid, p_child uuid, p_patch jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  tenant uuid;
  viewer uuid;
  field text;
  birthday date;
begin
  select id into tenant from public.organizations where slug = p_organization and slug = 'champion-life';
  perform pg_advisory_xact_lock(hashtextextended(tenant::text, 0));
  perform 1 from public.households h where (h.organization_id, h.id) = (tenant, p_household) and h.status = 'active' for update;
  viewer := private.verified_member_person(tenant, auth.uid());
  if not private.family_hub_is_manager(tenant, p_household, viewer) or not exists (
    select 1 from public.household_members m
    where (m.organization_id, m.household_id, m.person_id) = (tenant, p_household, p_child)
      and m.active and m.relationship = 'child'
  ) or exists (
    select 1 from public.portal_account_links account
    where (account.organization_id, account.person_id) = (tenant, p_child) and account.active
  ) or exists (
    select 1 from private.family_hub_minor_invitations invite
    where (invite.organization_id, invite.household_id, invite.person_id) = (tenant, p_household, p_child)
      and invite.claimed_at is not null
  ) then raise exception 'A designated parent can update a child without their own account' using errcode = '42501'; end if;

  if jsonb_typeof(p_patch) is distinct from 'object' or octet_length(p_patch::text) > 15000 then
    raise exception 'Enter valid child information' using errcode = '22023';
  end if;
  for field in select jsonb_object_keys(p_patch) loop
    if field not in ('birth_date','grade','gender','school','photo_permission','allergies','medical_notes')
      or jsonb_typeof(p_patch->field) not in ('null', case when field = 'photo_permission' then 'boolean' else 'string' end) then
      raise exception 'Use the renewal form to submit other child profile changes' using errcode = '22023';
    end if;
  end loop;
  birthday := nullif(p_patch->>'birth_date', '')::date;
  if (birthday is not null and (not isfinite(birthday) or birthday > current_date or birthday < current_date - interval '120 years'))
    or length(p_patch->>'grade') > 40 or length(p_patch->>'school') > 150
    or length(p_patch->>'gender') > 50 or length(p_patch->>'allergies') > 2000 or length(p_patch->>'medical_notes') > 2000 then
    raise exception 'Check the date and lengths of the child information' using errcode = '22023';
  end if;

  insert into private.member_intake_person_details (organization_id, person_id, birth_date, grade, gender, school,
    photo_permission, allergies, medical_notes)
  values (tenant, p_child, birthday, nullif(btrim(p_patch->>'grade'), ''), nullif(btrim(p_patch->>'gender'), ''),
    nullif(btrim(p_patch->>'school'), ''), (p_patch->>'photo_permission')::boolean,
    nullif(btrim(p_patch->>'allergies'), ''), nullif(btrim(p_patch->>'medical_notes'), ''))
  on conflict (organization_id, person_id) do update set
    birth_date = case when p_patch ? 'birth_date' then excluded.birth_date else member_intake_person_details.birth_date end,
    grade = case when p_patch ? 'grade' then excluded.grade else member_intake_person_details.grade end,
    gender = case when p_patch ? 'gender' then excluded.gender else member_intake_person_details.gender end,
    school = case when p_patch ? 'school' then excluded.school else member_intake_person_details.school end,
    photo_permission = case when p_patch ? 'photo_permission' then excluded.photo_permission else member_intake_person_details.photo_permission end,
    allergies = case when p_patch ? 'allergies' then excluded.allergies else member_intake_person_details.allergies end,
    medical_notes = case when p_patch ? 'medical_notes' then excluded.medical_notes else member_intake_person_details.medical_notes end;
end
$$;

create function public.family_hub_save_calendar(p_organization text, p_household uuid, p_title text, p_starts_at timestamptz, p_location text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  tenant uuid;
  added uuid;
begin
  select id into tenant from public.organizations where slug = p_organization and slug = 'champion-life';
  if not (p_household is not null and private.family_hub_is_manager(tenant, p_household, private.verified_member_person(tenant, auth.uid())))
     and not (p_household is null and private.people_chain_staff_consistent(tenant, auth.uid())
       and private.has_staff_permission(tenant, 'events.manage')) then
    raise exception 'Calendar management access is required' using errcode = '42501';
  end if;
  insert into private.family_hub_calendar(organization_id, household_id, title, starts_at, location)
  values (tenant, p_household, btrim(p_title), p_starts_at, nullif(btrim(p_location), ''))
  returning id into added;
  return added;
end
$$;

create function public.family_hub_remove_calendar(p_organization text, p_household uuid, p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  tenant uuid;
begin
  select id into tenant from public.organizations where slug = p_organization and slug = 'champion-life';
  if not (p_household is not null and private.family_hub_is_manager(tenant, p_household, private.verified_member_person(tenant, auth.uid())))
     and not (p_household is null and private.people_chain_staff_consistent(tenant, auth.uid())
       and private.has_staff_permission(tenant, 'events.manage')) then
    raise exception 'Calendar management access is required' using errcode = '42501';
  end if;
  delete from private.family_hub_calendar e where e.organization_id = tenant and e.id = p_event
    and e.household_id is not distinct from p_household;
end
$$;

revoke all on function private.family_hub_legacy(text), private.family_hub(text),
  private.family_hub_minor_age(uuid, uuid), private.family_hub_is_tagged(uuid, uuid),
  private.family_hub_is_manager(uuid, uuid, uuid), private.member_medical_read(uuid, uuid),
  private.family_hub_invite_minor(uuid, uuid, uuid, text, uuid), private.guard_family_hub_minor_link(),
  private.guard_family_hub_parent_access(), private.guard_family_hub_parent_tag(),
  private.family_hub_staff(uuid), private.family_hub_shared_schedule(uuid, uuid, uuid, boolean),
  private.family_hub_giving_totals(uuid, uuid), private.family_hub_summary(uuid, uuid, uuid, boolean, boolean)
  from public, anon, authenticated, service_role;

revoke all on function public.family_hub_access(text), public.family_hub_accept_invitation(text, text, boolean),
  public.staff_family_hub(text, uuid), public.family_hub_send_message(text, uuid, uuid, text),
  public.family_hub_update_child(text, uuid, uuid, jsonb), public.family_hub_save_calendar(text, uuid, text, timestamptz, text),
  public.family_hub_remove_calendar(text, uuid, uuid) from public, anon, authenticated, service_role;

grant execute on function public.family_hub_access(text), public.family_hub_accept_invitation(text, text, boolean),
  public.staff_family_hub(text, uuid), public.family_hub_send_message(text, uuid, uuid, text),
  public.family_hub_update_child(text, uuid, uuid, jsonb), public.family_hub_save_calendar(text, uuid, text, timestamptz, text),
  public.family_hub_remove_calendar(text, uuid, uuid), private.family_hub(text) to authenticated;

notify pgrst, 'reload schema';
