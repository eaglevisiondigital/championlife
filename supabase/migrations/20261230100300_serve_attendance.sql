-- Volunteer arrival belongs to the assignment. Never write a classroom receipt or grant.
create table private.serve_arrivals (
  organization_id uuid not null,
  assignment_id uuid not null,
  recorded_by uuid not null references auth.users(id),
  checked_in_at timestamptz not null default clock_timestamp(),
  reversed_at timestamptz,
  reversed_by uuid references auth.users(id),
  foreign key (organization_id,assignment_id) references private.serve_assignments(organization_id,id),
  primary key (assignment_id, checked_in_at)
);
create unique index serve_active_arrival on private.serve_arrivals(assignment_id) where reversed_at is null;
create table private.serve_classroom_links (
  organization_id uuid not null,
  plan_id uuid primary key,
  session_id uuid not null,
  linked_by uuid not null references auth.users(id),
  foreign key (organization_id,plan_id) references private.serve_plans(organization_id,id),
  foreign key (organization_id,session_id) references private.classroom_sessions(organization_id,id)
);
alter table private.serve_arrivals enable row level security;
alter table private.serve_classroom_links enable row level security;
revoke all on private.serve_arrivals, private.serve_classroom_links from public, anon, authenticated, service_role;

create function private.serve_attendance(p_org uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  viewer uuid := private.verified_member_person(p_org,actor);
  admin boolean := private.serve_admin(p_org);
  classroom text := private.classroom_staff_role(p_org,actor);
  can_link boolean := coalesce(admin and classroom = 'admin',false);
  action text := p_payload->>'action';
  service private.serve_plans;
  selected uuid := (p_payload->>'assignment_id')::uuid;
  linked uuid;
  window_open boolean;
begin
  if actor is null or (admin is not true and not exists (
    select from private.serve_team_leaders where organization_id = p_org and person_id = viewer
  )) then raise exception 'Scheduler required' using errcode = '42501'; end if;
  if action is distinct from 'list' then
    perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':serve-teams',0));
  end if;
  select * into service from private.serve_plans where organization_id = p_org and id = (p_payload->>'plan_id')::uuid;
  if not found then raise exception 'Unknown plan' using errcode = '42501'; end if;
  window_open := now() between service.starts_at - interval '2 hours' and service.starts_at + interval '4 hours';
  if action in ('arrive','undo') then
    if not exists (
      select from private.serve_assignments a where a.organization_id = p_org and a.plan_id = service.id
        and a.id = selected and a.state = 'confirmed' and private.serve_schedulable(p_org,a.team_id,viewer,admin)
    ) then raise exception 'Confirmed assignment required' using errcode = '42501'; end if;
    if not window_open then raise exception 'Outside check-in window' using errcode = '23514'; end if;
    if action = 'arrive' then
      insert into private.serve_arrivals(organization_id,assignment_id,recorded_by)
        values(p_org,selected,actor) on conflict do nothing;
    else
      update private.serve_arrivals set reversed_by = actor, reversed_at = clock_timestamp()
        where assignment_id = selected and reversed_at is null
          and checked_in_at = (p_payload->>'checked_in_at')::timestamptz;
    end if;
  elsif action = 'link' then
    if not can_link then raise exception 'Both admin roles required' using errcode = '42501'; end if;
    linked := nullif(p_payload->>'session_id','')::uuid;
    delete from private.serve_classroom_links where plan_id = service.id;
    if linked is not null then
      if not exists (select from private.classroom_sessions s where s.organization_id = p_org and s.id = linked
        and service.starts_at >= s.starts_at and service.starts_at < s.ends_at)
        then raise exception 'Choose an overlapping classroom session' using errcode = '22023'; end if;
      insert into private.serve_classroom_links values(p_org, service.id, linked, actor);
    end if;
  elsif action is distinct from 'list' then
    raise exception 'Unknown attendance action' using errcode = '22023';
  end if;

  if classroom is not null then
    select session_id into linked from private.serve_classroom_links where plan_id = service.id;
  end if;
  return jsonb_build_object('open',window_open,'can_link',can_link,'linked',linked,
    'roster',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'team_id',a.team_id,
      'name',concat_ws(' ',p.first_name,p.last_name),'position',pos.name,'checked_in_at',r.checked_in_at)
      order by p.last_name,p.first_name,a.id)
      from private.serve_assignments a join public.organization_people p on p.id = a.person_id and p.organization_id = p_org
      join private.serve_positions pos on pos.id = a.position_id
      left join private.serve_arrivals r on r.assignment_id = a.id and r.reversed_at is null
      where a.plan_id = service.id and a.state = 'confirmed' and private.serve_schedulable(p_org,a.team_id,viewer,admin)), '[]'),
    'sessions',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',c.name || ' · ' || s.name,
      'stations',coalesce((select jsonb_agg(jsonb_build_object('id',st.id,'name',st.name) order by st.name)
        from private.classroom_stations st where st.organization_id = p_org and st.campus_id = s.campus_id
          and st.mode = 'volunteer' and s.id = linked),'[]')) order by c.name,s.name)
      from private.classroom_sessions s join private.classroom_campuses c
        on c.organization_id = p_org and c.id = s.campus_id
      where s.organization_id = p_org and (s.id = linked or
        (can_link and service.starts_at >= s.starts_at and service.starts_at < s.ends_at))), '[]'));
end
$$;

create function public.serve_attendance(p_org uuid, p_payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.serve_attendance(p_org, p_payload)
$$;
revoke all on function private.serve_attendance(uuid,jsonb), public.serve_attendance(uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function private.serve_attendance(uuid,jsonb), public.serve_attendance(uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
