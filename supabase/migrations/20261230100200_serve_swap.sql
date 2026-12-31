-- Request coverage, or consent to a specific same-position trade. No member directory exposure.
create table private.serve_swaps (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  assignment_id uuid not null,
  wanted_plan uuid,
  replacement_id uuid,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  foreign key (organization_id, assignment_id) references private.serve_assignments(organization_id,id),
  foreign key (organization_id, replacement_id) references private.serve_assignments(organization_id,id),
  foreign key (organization_id, wanted_plan) references private.serve_plans(organization_id,id)
);
create unique index serve_open_swap on private.serve_swaps(organization_id, assignment_id)
  where cancelled_at is null and replacement_id is null;
alter table private.serve_swaps enable row level security;
revoke all on private.serve_swaps from public, anon, authenticated, service_role;

create function private.serve_can_replace(a private.serve_assignments, volunteer uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select from private.serve_memberships m
    join private.serve_teams t on t.id = m.team_id
    left join private.serve_team_requirements r on r.organization_id = m.organization_id
      and r.team_id = t.id and r.person_id = volunteer
    where m.organization_id = a.organization_id and m.position_id = a.position_id
      and m.person_id = volunteer and m.active and (t.requirement_note is null or r.requirement_met)
  )
$$;
revoke all on function private.serve_can_replace(private.serve_assignments,uuid)
  from public, anon, authenticated, service_role;

create function private.serve_replace(a private.serve_assignments, volunteer uuid)
returns uuid language plpgsql set search_path = '' as $$
declare
  service private.serve_plans;
  replacement uuid;
begin
  select * into strict service from private.serve_plans where id = a.plan_id;
  if not private.serve_can_replace(a, volunteer)
    or private.serve_person_conflicts(a.organization_id, a.team_id, volunteer, service) <> '[]'
    or exists (select from private.serve_assignments b join private.serve_plans p on p.id = b.plan_id
      where b.organization_id = a.organization_id and b.person_id = volunteer
        and b.state in ('pending','confirmed') and p.starts_at = service.starts_at) then
    raise exception 'Replacement unavailable' using errcode = '23514';
  end if;
  insert into private.serve_assignments(organization_id, plan_id, team_id, position_id, person_id, state, created_by)
    values (a.organization_id, a.plan_id, a.team_id, a.position_id, volunteer, 'confirmed', auth.uid())
    returning id into replacement;
  insert into private.serve_notices(organization_id, person_id, assignment_id, kind, event_key, title, message)
    values (a.organization_id, a.person_id, a.id, 'swap', a.id::text, 'Serving swap completed',
      'Your ' || (select name from private.serve_positions where id = a.position_id) ||
      ' assignment on ' || service.plan_date || ' at ' || service.service_time || ' has been covered.');
  return replacement;
end
$$;
revoke all on function private.serve_replace(private.serve_assignments,uuid)
  from public, anon, authenticated, service_role;
alter table private.serve_notices drop constraint serve_notices_kind_check,
  add constraint serve_notices_kind_check check (kind in ('request','confirmed','declined','week_reminder','day_reminder','swap'));

create function private.serve_swap(p_org uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := private.verified_member_person(p_org,auth.uid());
  action text := p_payload->>'action';
  offer private.serve_swaps;
  original private.serve_assignments;
  counter private.serve_assignments;
  wanted uuid;
  replacement uuid;
begin
  if viewer is null then raise exception 'Verified member required' using errcode = '42501'; end if;
  if action = 'list' then
    return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'own_assignment', case when a.person_id = viewer then a.id end,
      'team_name', t.name, 'position_name', pos.name, 'service_name', st.name,
      'starts_at', p.starts_at, 'time_zone', p.time_zone, 'wanted_date', w.plan_date
    ) order by p.starts_at), '[]') from private.serve_swaps s
    join private.serve_assignments a on a.id = s.assignment_id
    join private.serve_plans p on p.id = a.plan_id
    join private.serve_service_types st on st.id = p.service_type_id
    join private.serve_teams t on t.id = a.team_id
    join private.serve_positions pos on pos.id = a.position_id
    left join private.serve_plans w on w.id = s.wanted_plan
    where s.organization_id = p_org and a.state = 'confirmed' and s.cancelled_at is null
      and s.replacement_id is null and least(p.starts_at,w.starts_at) > now() + interval '2 hours'
      and (a.person_id = viewer or (private.serve_can_replace(a,viewer) and
        (w.id is null or exists (select from private.serve_assignments b where b.plan_id = w.id
          and b.person_id = viewer and b.position_id = a.position_id and b.state = 'confirmed')))));
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':serve-teams',0));
  if action = 'offer' then
    select a.* into original from private.serve_assignments a join private.serve_plans p on p.id = a.plan_id
      where a.organization_id = p_org and a.id = (p_payload->>'assignment_id')::uuid
        and a.person_id = viewer and a.state = 'confirmed' and p.starts_at > now() + interval '2 hours';
    if not found then raise exception 'Assignment unavailable' using errcode = '42501'; end if;
    if nullif(p_payload->>'wanted_date','') is not null then
      select w.id into wanted from private.serve_plans p join private.serve_plans w
        on (w.organization_id,w.service_type_id,w.service_time,w.time_zone) =
           (p.organization_id,p.service_type_id,p.service_time,p.time_zone)
        where p.id = original.plan_id and w.id <> p.id and w.plan_date = (p_payload->>'wanted_date')::date
          and w.starts_at > now() + interval '2 hours';
      if not found then raise exception 'No matching plan' using errcode = '22023'; end if;
    end if;
    insert into private.serve_swaps(organization_id,assignment_id,wanted_plan)
      values(p_org,original.id,wanted) returning * into offer;
    return jsonb_build_object('id',offer.id);
  end if;

  select * into offer from private.serve_swaps where organization_id = p_org
    and id = (p_payload->>'id')::uuid and cancelled_at is null and replacement_id is null;
  select a.* into original from private.serve_assignments a join private.serve_plans p on p.id = a.plan_id
    where a.id = offer.assignment_id and a.state = 'confirmed' and p.starts_at > now() + interval '2 hours';
  if not found then raise exception 'Offer unavailable' using errcode = '42501'; end if;
  if action = 'cancel' and original.person_id = viewer then
    update private.serve_swaps set cancelled_at = now() where id = offer.id;
    return '{}';
  end if;
  if action is distinct from 'accept' or viewer = original.person_id or not private.serve_can_replace(original,viewer)
    then raise exception 'Offer unavailable' using errcode = '42501'; end if;
  if offer.wanted_plan is not null then
    select a.* into counter from private.serve_assignments a join private.serve_plans p on p.id = a.plan_id
      where a.plan_id = offer.wanted_plan and a.position_id = original.position_id and a.person_id = viewer
        and a.state = 'confirmed' and p.starts_at > now() + interval '2 hours';
    if not found then raise exception 'Trade unavailable' using errcode = '42501'; end if;
  end if;
  -- Release both slots inside the transaction before validating the new commitments.
  update private.serve_assignments set state = 'removed', updated_at = now() where id in (original.id,counter.id);
  replacement := private.serve_replace(original, viewer);
  if counter.id is not null then
    perform private.serve_replace(counter,original.person_id);
    update private.serve_swaps set cancelled_at = now() where assignment_id = counter.id
      and cancelled_at is null and replacement_id is null;
  end if;
  update private.serve_swaps set replacement_id = replacement where id = offer.id;
  return jsonb_build_object('id',replacement);
end
$$;

create function public.serve_swap(p_org uuid, p_payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.serve_swap(p_org, p_payload)
$$;
revoke all on function private.serve_swap(uuid,jsonb), public.serve_swap(uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function private.serve_swap(uuid,jsonb), public.serve_swap(uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
