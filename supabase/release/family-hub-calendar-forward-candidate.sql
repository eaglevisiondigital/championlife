-- Family Hub read model. Apply after the household, intake and classroom releases.
-- Keep the existing functions and privileges. Do not create a new public endpoint.
begin;

do $check$
begin
  if to_regprocedure('private.family_hub(text)') is null
     or to_regprocedure('public.family_hub(text)') is null then
    raise exception 'Install Family Hub before the calendar update';
  end if;
end
$check$;

create or replace function private.family_hub(p_organization text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tenant uuid;
  viewer_id uuid;
  home record;
  spouse_id uuid;
  eligible boolean;
  combined boolean := to_regprocedure('private.serve_upcoming(uuid,uuid)') is not null;
  summary jsonb;
  upcoming jsonb;
  result jsonb := '[]'::jsonb;
begin
  select o.id into tenant from public.organizations o
  where o.slug = p_organization or o.id::text = lower(p_organization)
  order by (o.slug = p_organization) desc limit 1;
  viewer_id := private.verified_member_person(tenant, auth.uid());
  if viewer_id is null then
    raise exception 'Family Hub access requires a verified linked member account' using errcode = '42501';
  end if;

  for home in
    select h.*, viewer.is_family_manager as manager, viewer.relationship as viewer_relationship
    from public.households h
    join public.household_members viewer
      on (viewer.organization_id, viewer.household_id) = (h.organization_id, h.id)
    where h.organization_id = tenant and h.status = 'active' and viewer.active and viewer.person_id = viewer_id
    order by h.name, h.id
  loop
    -- Verify both sides of the household link. A second adult, a pending invitation
    -- or an identical name does not establish a spouse relationship.
    select other.person_id into spouse_id
    from private.member_intake_spouses pair
    join public.household_members other
      on (other.organization_id, other.household_id) = (pair.organization_id, pair.household_id)
      and other.person_id = case when viewer_id = pair.primary_person_id then pair.spouse_person_id
                                 when viewer_id = pair.spouse_person_id then pair.primary_person_id end
    join public.organization_people person
      on (person.organization_id, person.id) = (other.organization_id, other.person_id)
    where (pair.organization_id, pair.household_id) = (tenant, home.id)
      and home.viewer_relationship = 'adult' and other.active and other.relationship = 'adult'
      and private.verified_member_person(tenant, person.user_id) = other.person_id;

    eligible := home.viewer_relationship = 'adult' and (home.manager or spouse_id is not null) and exists (
      select 1 from public.household_members child
      where (child.organization_id, child.household_id) = (tenant, home.id)
        and child.active and child.relationship = 'child'
    );
    if not eligible and spouse_id is not null then
      -- The tenant dashboard recognizes recorded service without a next-shift cutoff.
      eligible := exists (
        select 1 from private.person_serving_entries e
        where (e.organization_id, e.person_id) = (tenant, spouse_id)
      );
      if not eligible and combined then
        eligible := exists (
          select 1 from private.serve_memberships m
          where (m.organization_id, m.person_id) = (tenant, spouse_id) and m.active
        ) or exists (
          select 1 from private.serve_team_leaders l
          where (l.organization_id, l.person_id) = (tenant, spouse_id)
        ) or exists (select 1 from private.serve_upcoming(tenant, spouse_id));
      end if;
    end if;

    -- Every event starts from the same active household and visible member as
    -- the rest of Family Hub. A non-manager can only read their own entries.
    with visible as (
      select p.id, p.first_name, p.last_name, p.email, p.phone, m.relationship,
        d.birth_date, d.age, d.grade
      from public.household_members m
      join public.organization_people p on (p.organization_id, p.id) = (m.organization_id, m.person_id)
      left join private.member_intake_person_details d
        on (d.organization_id, d.person_id) = (p.organization_id, p.id)
      where (m.organization_id, m.household_id) = (tenant, home.id) and m.active
        and (home.manager or m.person_id = viewer_id)
    ), events as (
      select person.id as member_id, 'platform:' || e.id as key, e.name, e.starts_at, e.ends_at, null::text as time_zone
      from visible person
      join private.platform_event_registrations r
        on (r.organization_id, r.household_id, r.person_id) = (tenant, home.id, person.id)
      join private.platform_events e on (e.organization_id, e.id) = (r.organization_id, r.event_id)
      where eligible and r.status = 'registered' and e.status in ('scheduled','completed')
      union
      select person.id, 'outreach:' || c.id, c.name, c.event_start, c.event_end, c.timezone
      from visible person
      join public.outreach_campaign_registrants linked
        on (linked.organization_id, linked.person_id) = (tenant, person.id)
      join public.outreach_event_attendees attendee
        on (attendee.campaign_id, attendee.registrant_id) = (linked.campaign_id, linked.id)
      join public.outreach_event_registrations r
        on (r.organization_id, r.campaign_id, r.id) = (tenant, attendee.campaign_id, attendee.registration_id)
      join public.outreach_campaigns c on (c.organization_id, c.id) = (r.organization_id, r.campaign_id)
      where eligible and r.household_id = home.id and r.status in ('submitted','confirmed','checked_in')
        and attendee.active and attendee.attending and c.event_start is not null
        and c.status in ('approved','preparing','registration_open','ready','completed')
      union
      -- Sessions that point at an event above use the event's own registration.
      -- Other sessions may have both a registration and an attendance receipt.
      select person.id, 'classroom:' || s.id, s.name, s.starts_at, s.ends_at, campus.time_zone
      from visible person
      join lateral (
        select r.session_id from private.classroom_event_registrations r
        join private.classroom_sessions enrolled
          on (enrolled.organization_id, enrolled.id) = (r.organization_id, r.session_id)
        where (r.organization_id, r.household_id, r.participant_id) = (tenant, home.id, person.id)
          and enrolled.event_key is not null
        union
        select a.session_id from private.classroom_attendance a
        where (a.organization_id, a.household_id, a.participant_id) = (tenant, home.id, person.id)
          and a.status in ('prechecked','checked_in','checked_out')
      ) participation on true
      join private.classroom_sessions s on (s.organization_id, s.id) = (tenant, participation.session_id)
      join private.classroom_campuses campus on (campus.organization_id, campus.id) = (tenant, s.campus_id)
      where eligible and (s.event_key is null or s.event_key !~ '^(platform|outreach):')
    )
    select jsonb_build_object(
      'id', home.id, 'organization_id', tenant, 'name', home.name,
      'is_family_manager', home.manager, 'family_hub_eligible', eligible,
      'members', coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'email', p.email, 'phone', p.phone,
        'relationship', p.relationship, 'is_viewer', p.id = viewer_id,
        'birth_date', case when p.relationship = 'child' then p.birth_date end,
        'age', case when p.relationship = 'child' then
          coalesce(extract(year from age(current_date, p.birth_date))::integer, p.age) end,
        'grade', case when p.relationship = 'child' then p.grade end,
        'serving', private.person_serving_schedule(tenant, p.id),
        'events', (select coalesce(jsonb_agg(to_jsonb(e) - 'member_id' order by e.starts_at, e.key), '[]'::jsonb)
                   from events e where e.member_id = p.id)
      ) order by p.id <> viewer_id, p.relationship = 'child', p.last_name, p.first_name, p.id), '[]'::jsonb)
    ) into summary from visible p;

    if home.manager then
      summary := summary || jsonb_build_object(
        'home_address', home.home_address, 'marital_status', home.marital_status, 'anniversary', home.anniversary,
        'giving_totals', private.classroom_family_giving_totals(tenant, home.id)
      );
    end if;

    -- Keep the combined schedule on sites that have Serve Teams installed.
    -- Older installations supply individual schedules only.
    if combined then
      select coalesce(jsonb_agg(jsonb_build_object(
        'person_name', concat_ws(' ', member.first_name, member.last_name),
        'team_name', a.team_name, 'position_name', a.position_name, 'service_name', a.service_name,
        'starts_at', a.starts_at, 'time_zone', a.time_zone, 'state', a.state
      ) order by a.starts_at, member.last_name, member.first_name, a.team_name, a.id), '[]'::jsonb)
      into upcoming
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
      where membership.organization_id = tenant and membership.household_id = home.id and membership.active
        and (home.manager or membership.person_id = viewer_id);
      summary := summary || jsonb_build_object('upcoming_serving', upcoming);
    end if;
    result := result || jsonb_build_array(summary);
  end loop;
  return result;
end
$$;

commit;
