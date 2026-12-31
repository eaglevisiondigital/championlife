-- Fill existing service plans only. Reuse scheduling's lock, warnings and delivery triggers.
create function private.serve_rotation(p_org uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  first_plan private.serve_plans;
  slot private.serve_positions;
  service private.serve_plans;
  candidate uuid;
  requested integer := 0;
  remaining integer := 0;
  vacancies integer;
  through_date date := (p_payload->>'through')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':serve-teams', 0));
  select * into slot from private.serve_positions
    where organization_id = p_org and id = (p_payload->>'position_id')::uuid;
  if auth.uid() is null or slot.id is null or private.serve_schedulable(p_org, slot.team_id,
      private.verified_member_person(p_org, auth.uid()), private.serve_admin(p_org)) is not true then
    raise exception 'Scheduler required' using errcode = '42501';
  end if;
  select * into first_plan from private.serve_plans
    where organization_id = p_org and id = (p_payload->>'plan_id')::uuid;
  if first_plan.id is null or first_plan.starts_at <= now() or through_date is null
      or through_date not between first_plan.plan_date and first_plan.plan_date + 90 then
    raise exception 'Choose up to 90 days from a future service' using errcode = '22023';
  end if;
  for service in select * from private.serve_plans
    where organization_id = p_org and service_type_id = first_plan.service_type_id
      and service_time = first_plan.service_time and time_zone = first_plan.time_zone
      and plan_date between first_plan.plan_date and through_date
      and extract(dow from plan_date) = extract(dow from first_plan.plan_date)
    order by starts_at
  loop
    select greatest(0, slot.needed_count - count(*)) into vacancies from private.serve_assignments
      where organization_id = p_org and plan_id = service.id and position_id = slot.id
        and state in ('pending','confirmed');
    while vacancies > 0 loop
      -- Longest since last turn first. Re-evaluate household conflicts after each insert.
      select m.person_id into candidate from private.serve_memberships m
      join private.serve_teams t on t.organization_id = p_org and t.id = m.team_id
      where m.organization_id = p_org and m.position_id = slot.id and m.active
        and (coalesce(t.requirement_note,'') = '' or exists (
          select from private.serve_team_requirements r where r.organization_id = p_org
            and r.team_id = m.team_id and r.person_id = m.person_id and r.requirement_met))
        and private.serve_person_conflicts(p_org, slot.team_id, m.person_id, service) = '[]'
        and not exists (
          select from private.serve_assignments a join private.serve_plans p on p.id = a.plan_id
          where a.organization_id = p_org and a.person_id = m.person_id and p.starts_at = service.starts_at
            and (a.state in ('pending','confirmed') or (a.plan_id = service.id and a.position_id = slot.id)))
      order by (select max(p.starts_at) from private.serve_assignments a
        join private.serve_plans p on p.id = a.plan_id
        where a.organization_id = p_org and a.position_id = slot.id and a.person_id = m.person_id
          and a.state in ('pending','confirmed') and p.starts_at < service.starts_at) nulls first, m.person_id
      limit 1;
      exit when candidate is null;
      perform private.serve_teams(p_org, 'assign', jsonb_build_object(
        'plan_id', service.id, 'position_id', slot.id, 'person_id', candidate));
      requested := requested + 1;
      vacancies := vacancies - 1;
    end loop;
    remaining := remaining + vacancies;
  end loop;
  return jsonb_build_object('requested', requested, 'remaining', remaining);
end
$$;

create function public.serve_rotation(p_org uuid, p_payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.serve_rotation(p_org, p_payload)
$$;
revoke all on function private.serve_rotation(uuid,jsonb), public.serve_rotation(uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function private.serve_rotation(uuid,jsonb), public.serve_rotation(uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
