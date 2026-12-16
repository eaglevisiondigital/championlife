-- Both features replace private.family_hub. Install their shared projection last.
-- Household, tenant and member IDs drive scoped allergy requests. Medical fields
-- stay behind the separate classroom_checkin_family authorization check.
create or replace function private.family_hub(p_organization text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tenant uuid;
  viewer_id uuid;
  result jsonb;
begin
  select o.id into tenant from public.organizations o
  where o.slug = p_organization or o.id::text = lower(p_organization)
  order by (o.slug = p_organization) desc limit 1;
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
      'id', h.id, 'organization_id', h.organization_id, 'name', h.name,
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
            'id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'email', p.email, 'phone', p.phone,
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
      'giving_totals', private.classroom_family_giving_totals(tenant, h.id)
    ) else '{}'::jsonb end as view
  ) household_summary
  where h.organization_id = tenant and h.status = 'active';

  return result;
end
$$;

notify pgrst, 'reload schema';
