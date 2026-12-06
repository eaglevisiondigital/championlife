-- Project scheduling against existing People and Household identities.
create function private.serve_upcoming(p_org uuid, p_person uuid)
returns table (
  id uuid, team_name text, position_name text, service_name text,
  plan_date date, service_time time, time_zone text, starts_at timestamptz, state text
)
language sql stable set search_path = '' as $$
  select a.id, t.name, pos.name, s.name, p.plan_date, p.service_time, p.time_zone, p.starts_at, a.state
  from private.serve_assignments a
  join private.serve_plans p on (p.organization_id, p.id) = (a.organization_id, a.plan_id)
  join private.serve_service_types s on (s.organization_id, s.id) = (p.organization_id, p.service_type_id)
  join private.serve_teams t on (t.organization_id, t.id) = (a.organization_id, a.team_id)
  join private.serve_positions pos on (pos.organization_id, pos.team_id, pos.id) = (a.organization_id, a.team_id, a.position_id)
  where a.organization_id = p_org and a.person_id = p_person
    and a.state in ('pending', 'confirmed') and p.starts_at >= now()
$$;

create function private.serve_member_context()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id, 'slug', o.slug, 'name', o.name, 'label', coalesce(c.label, 'Serve Teams')
  ) order by o.name, o.id), '[]'::jsonb)
  from public.portal_account_links l
  join public.organizations o on o.id = l.organization_id
  left join private.serve_config c on c.organization_id = o.id
  where l.user_id = auth.uid() and l.active and private.verified_member_person(o.id, auth.uid()) = l.person_id
$$;

create function private.serve_member(p_org uuid, p_person uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  viewer uuid := private.verified_member_person(p_org, actor);
  subject uuid := coalesce(p_person, viewer);
begin
  if actor is null or subject is null or not exists (
    select 1 from public.organization_people p where (p.organization_id, p.id) = (p_org, subject)
  ) or not (
    subject is not distinct from viewer
    or coalesce(private.serve_admin(p_org), false)
    or coalesce(private.people_chain_staff_consistent(p_org, actor) and private.person_permission(p_org, subject, 'people.read'), false)
  ) then
    raise exception 'Serving profile unavailable' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'label', coalesce((select c.label from private.serve_config c where c.organization_id = p_org), 'Serve Teams'),
    'can_set_requirement', p_person is not null and private.serve_admin(p_org),
    'teams', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'requirement_note', t.requirement_note,
        'requirement_met', coalesce(r.requirement_met, false),
        'positions', membership.positions
      ) order by t.name, t.id), '[]'::jsonb)
      from private.serve_teams t
      join lateral (
        select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name, p.id) as positions
        from private.serve_memberships m
        join private.serve_positions p on (p.organization_id, p.team_id, p.id) = (m.organization_id, m.team_id, m.position_id)
        where m.organization_id = t.organization_id and m.team_id = t.id and m.person_id = subject and m.active
      ) membership on membership.positions is not null
      left join private.serve_team_requirements r on (r.organization_id, r.team_id, r.person_id) = (t.organization_id, t.id, subject)
      where t.organization_id = p_org
    ),
    'assignments', (
      select coalesce(jsonb_agg(to_jsonb(a) order by a.starts_at, a.team_name, a.position_name, a.id), '[]'::jsonb)
      from private.serve_upcoming(p_org, subject) a
    ),
    'blockouts', (
      select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'start_date', b.start_date, 'end_date', b.end_date)
        order by b.start_date, b.end_date, b.id), '[]'::jsonb)
      from private.serve_blockouts b where b.organization_id = p_org and b.person_id = subject
    ),
    'availability', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'day_of_week', a.day_of_week, 'week_of_month', a.week_of_month,
        'start_time', a.start_time, 'end_time', a.end_time, 'available', a.available
      ) order by a.day_of_week, a.week_of_month, a.start_time, a.id), '[]'::jsonb)
      from private.serve_availability a where a.organization_id = p_org and a.person_id = subject
    ),
    'notices', case when p_person is null then private.serve_person_notices(p_org, subject) else '[]'::jsonb end
  );
end
$$;

create function private.serve_notice_read(p_org uuid, p_notice uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := private.verified_member_person(p_org, auth.uid());
begin
  if viewer is null then
    raise exception 'Serving notices unavailable' using errcode = '42501';
  end if;
  perform private.serve_read_notice(p_org, viewer, p_notice);
end
$$;

create function public.serve_member_context()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.serve_member_context()
$$;

create function public.serve_member(p_org uuid, p_person uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.serve_member(p_org, p_person)
$$;

create function public.serve_notice_read(p_org uuid, p_notice uuid)
returns void language sql security invoker set search_path = '' as $$
  select private.serve_notice_read(p_org, p_notice)
$$;

revoke all on function private.serve_upcoming(uuid, uuid),
  private.serve_member_context(), private.serve_member(uuid, uuid), private.serve_notice_read(uuid, uuid),
  public.serve_member_context(), public.serve_member(uuid, uuid), public.serve_notice_read(uuid, uuid)
from public, anon, authenticated, service_role;

grant execute on function
  private.serve_member_context(), private.serve_member(uuid, uuid), private.serve_notice_read(uuid, uuid),
  public.serve_member_context(), public.serve_member(uuid, uuid), public.serve_notice_read(uuid, uuid)
to authenticated;

-- Keep the existing Family Hub authorization and add one shared schedule list.
create or replace function private.family_hub(p_organization text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tenant uuid;
  viewer_id uuid;
  result jsonb;
begin
  select o.id into tenant from public.organizations o where o.slug = p_organization;
  viewer_id := private.verified_member_person(tenant, auth.uid());
  if viewer_id is null then
    raise exception 'Family Hub access requires a verified linked member account' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(household_summary.view order by h.name, h.id), '[]'::jsonb)
  into result
  from public.households h
  join public.household_members viewer
    on viewer.organization_id = h.organization_id and viewer.household_id = h.id
    and viewer.person_id = viewer_id and viewer.active
  cross join lateral (
    select jsonb_build_object(
      'name', h.name,
      'is_family_manager', viewer.is_family_manager,
      'upcoming_serving', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'person_name', concat_ws(' ', member.first_name, member.last_name),
          'team_name', a.team_name, 'position_name', a.position_name, 'service_name', a.service_name,
          'starts_at', a.starts_at, 'time_zone', a.time_zone, 'state', a.state
        ) order by a.starts_at, member.last_name, member.first_name, a.team_name, a.id), '[]'::jsonb)
        from public.household_members membership
        join public.organization_people member
          on (member.organization_id, member.id) = (membership.organization_id, membership.person_id)
        cross join lateral (
          select sw.id, sw.team_name, sw.position_name, sw.service_name, sw.starts_at, sw.time_zone, sw.state
          from private.serve_upcoming(tenant, member.id) sw
          union all
          select legacy.id, legacy.area_name, legacy.role, null, legacy.starts_at, null, 'confirmed'
          from private.person_serving_entries legacy
          where legacy.organization_id = tenant and legacy.person_id = member.id and legacy.starts_at >= now()
        ) a
        where membership.organization_id = tenant and membership.household_id = h.id and membership.active
          and (viewer.is_family_manager or membership.person_id = viewer_id)
      ),
      'members', (
        select coalesce(jsonb_agg(
          jsonb_build_object(
            'first_name', p.first_name, 'last_name', p.last_name, 'email', p.email, 'phone', p.phone,
            'relationship', m.relationship, 'is_viewer', p.id = viewer_id,
            'birth_date', case when m.relationship = 'child' then d.birth_date end,
            'age', case when m.relationship = 'child' then
              coalesce(extract(year from age(current_date, d.birth_date))::integer, d.age) end,
            'grade', case when m.relationship = 'child' then d.grade end,
            'serving', private.person_serving_schedule(tenant, p.id)
          ) order by p.id <> viewer_id, m.relationship = 'child', p.last_name, p.first_name, p.id
        ), '[]'::jsonb)
        from public.household_members m
        join public.organization_people p on p.organization_id = m.organization_id and p.id = m.person_id
        left join private.member_intake_person_details d on d.organization_id = p.organization_id and d.person_id = p.id
        where m.organization_id = tenant and m.household_id = h.id and m.active
          and (viewer.is_family_manager or m.person_id = viewer_id)
      )
    ) || case when viewer.is_family_manager then jsonb_build_object(
      'home_address', h.home_address,
      'marital_status', h.marital_status,
      'anniversary', h.anniversary,
      'giving_totals', (
        -- Explicit ledger attribution wins. An individual gift with no household can be
        -- combined only when its donor belongs to one unambiguous active household.
        with household_ledger as (
          select g.currency, g.amount_minor
          from public.giving_ledger g
          where g.organization_id = tenant and g.household_id = h.id
          union all
          select g.currency, g.amount_minor
          from public.household_members m
          join public.giving_ledger g on g.organization_id = m.organization_id and g.person_id = m.person_id
          where m.organization_id = tenant and m.household_id = h.id and m.active and g.household_id is null
            and not exists (
              select 1
              from public.household_members other
              join public.households home
                on home.organization_id = other.organization_id and home.id = other.household_id and home.status = 'active'
              where other.organization_id = tenant and other.person_id = m.person_id
                and other.household_id <> h.id and other.active
            )
        ), totals as (
          select currency, sum(amount_minor)::text as amount_minor
          from household_ledger
          group by currency
        )
        select coalesce(jsonb_agg(jsonb_build_object(
          'currency', totals.currency, 'amount_minor', totals.amount_minor,
          'minor_unit_scale', config.minor_unit_scale
        ) order by totals.currency), '[]'::jsonb)
        from totals
        left join public.giving_organization_config config
          on config.organization_id = tenant and config.currency = totals.currency
      )
    ) else '{}'::jsonb end as view
  ) household_summary
  where h.organization_id = tenant and h.status = 'active';

  return result;
end
$$;

notify pgrst, 'reload schema';
