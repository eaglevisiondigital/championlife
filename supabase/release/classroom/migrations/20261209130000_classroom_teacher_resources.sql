create table private.classroom_teacher_assignments (
  organization_id uuid not null,
  room_id uuid not null,
  person_id uuid not null,
  role text not null check (role in ('teacher','main_helper')),
  primary key (organization_id,room_id,person_id),
  foreign key (organization_id,room_id) references private.classroom_rooms(organization_id,id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id)
);

create table private.classroom_resource_days (
  organization_id uuid not null,
  room_id uuid not null,
  service_date date not null check (isfinite(service_date) and extract(isodow from service_date) in (3,7)),
  notes text not null default '' check (length(notes)<=10000),
  primary key (organization_id,room_id,service_date),
  foreign key (organization_id,room_id) references private.classroom_rooms(organization_id,id)
);

create table private.classroom_resource_files (
  organization_id uuid not null,
  room_id uuid not null,
  service_date date not null,
  category text not null check (category in ('lesson','craft','object_lesson')),
  filename text not null check (length(filename) between 1 and 200),
  contents bytea not null check (octet_length(contents) between 1 and 5242880),
  primary key (organization_id,room_id,service_date,category),
  foreign key (organization_id,room_id,service_date) references private.classroom_resource_days(organization_id,room_id,service_date)
);

alter table private.classroom_teacher_assignments enable row level security;
alter table private.classroom_resource_days enable row level security;
alter table private.classroom_resource_files enable row level security;
revoke all on private.classroom_teacher_assignments,private.classroom_resource_days,private.classroom_resource_files from public,anon,authenticated,service_role;

create function private.classroom_teacher_access(p_org uuid,p_room uuid,p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from private.classroom_teacher_assignments a
    join public.portal_account_links l on (l.organization_id,l.person_id)=(a.organization_id,a.person_id)
    join public.organization_people p on (p.organization_id,p.id,p.user_id)=(l.organization_id,l.person_id,l.user_id)
    join auth.users u on u.id=l.user_id
    where (a.organization_id,a.room_id,l.user_id)=(p_org,p_room,p_actor) and l.active
      and u.email_confirmed_at is not null and not u.is_anonymous and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<=now())
  )
$$;
revoke all on function private.classroom_teacher_access(uuid,uuid,uuid) from public,anon,authenticated;

create function private.classroom_teacher_resources(p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  org uuid := (p_payload->>'organization_id')::uuid;
  room_id_value uuid := (p_payload->>'room_id')::uuid;
  person uuid := (p_payload->>'person_id')::uuid;
  service_day date := (p_payload->>'service_date')::date;
  category_value text := p_payload->>'category';
  file_data text := p_payload->>'contents';
  room private.classroom_rooms;
  is_admin boolean;
  zone text;
  room_today date;
begin
  if actor is null then raise exception 'Sign in to view classroom resources' using errcode='42501'; end if;
  if p_action='classes' then
    return (select coalesce(jsonb_agg(jsonb_build_object('organization_id',r.organization_id,'id',r.id,
      'name',r.name,'campus',c.name,'time_zone',c.time_zone) order by r.name,r.id),'[]'::jsonb)
      from private.classroom_rooms r join private.classroom_campuses c
        on (c.organization_id,c.id)=(r.organization_id,r.campus_id)
      where r.active and private.classroom_teacher_access(r.organization_id,r.id,actor));
  end if;
  select * into room from private.classroom_rooms where (organization_id,id)=(org,room_id_value) and active;
  is_admin := private.classroom_staff_role(org,actor) is not distinct from 'admin';
  if room.id is null or (not is_admin and not private.classroom_teacher_access(org,room_id_value,actor)) then
    raise exception 'Classroom resources are restricted to assigned staff' using errcode='42501';
  end if;

  if p_action='roster' then
    return (select coalesce(jsonb_agg(jsonb_build_object('name',concat_ws(' ',p.first_name,p.last_name),'status',a.status)
      order by p.last_name,p.first_name,a.id),'[]'::jsonb)
      from private.classroom_attendance a join public.organization_people p
        on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
      join private.classroom_sessions s on (s.organization_id,s.id)=(a.organization_id,a.session_id)
      where (a.organization_id,a.room_id)=(org,room.id)
        and private.classroom_campus_local_date(org,room.campus_id,s.starts_at)=service_day);
  elsif p_action in ('people','assign','unassign','save_notes','upload') and not is_admin then
    raise exception 'Classroom administrator access required' using errcode='42501';
  end if;

  case p_action
    when 'people' then
      return (select coalesce(jsonb_agg(to_jsonb(person_result)),'[]'::jsonb) from (
        select p.id,concat_ws(' ',p.first_name,p.last_name) as name,a.role
        from public.organization_people p left join private.classroom_teacher_assignments a
          on (a.organization_id,a.room_id,a.person_id)=(org,room.id,p.id)
        where p.organization_id=org and not p.is_child
          and (a.person_id is not null or (length(btrim(coalesce(p_payload->>'query','')))>0
            and strpos(lower(concat_ws(' ',p.first_name,p.last_name)),lower(btrim(p_payload->>'query')))>0))
        order by (a.person_id is null),p.last_name,p.first_name,p.id limit 40
      ) person_result);
    when 'assign' then
      if not exists(select 1 from public.organization_people p where (p.organization_id,p.id)=(org,person) and not p.is_child) then
        raise exception 'Choose an adult Person in this organization' using errcode='22023';
      end if;
      insert into private.classroom_teacher_assignments values(org,room.id,person,p_payload->>'role')
        on conflict (organization_id,room_id,person_id) do update set role=excluded.role;
      return 'true'::jsonb;
    when 'unassign' then
      delete from private.classroom_teacher_assignments where (organization_id,room_id,person_id)=(org,room.id,person);
      return 'true'::jsonb;
    else null;
  end case;

  select time_zone into zone from private.classroom_campuses where (organization_id,id)=(org,room.campus_id);
  room_today := (statement_timestamp() at time zone zone)::date;
  if p_payload ? 'session_id' then
    select (s.starts_at at time zone zone)::date into service_day
    from private.classroom_sessions s
    where (s.organization_id,s.campus_id,s.id)=(org,room.campus_id,(p_payload->>'session_id')::uuid)
      and statement_timestamp() between s.starts_at-make_interval(mins=>s.opens_minutes_before) and s.ends_at;
    if service_day is null then raise exception 'Choose an open service' using errcode='22023'; end if;
  end if;
  if service_day is null or not isfinite(service_day) or extract(isodow from service_day) not in (3,7) then
    raise exception 'Choose a Sunday or Wednesday service date' using errcode='22023';
  end if;
  if p_action in ('save_notes','upload') and service_day<room_today then
    raise exception 'Choose today or an upcoming service date' using errcode='22023';
  end if;

  case p_action
    when 'read' then
      return jsonb_build_object('service_date',service_day,
        'notes',coalesce((select notes from private.classroom_resource_days where (organization_id,room_id,service_date)=(org,room.id,service_day)),''),
        'files',coalesce((select jsonb_object_agg(category,filename) from private.classroom_resource_files
          where (organization_id,room_id,service_date)=(org,room.id,service_day)),'{}'::jsonb));
    when 'download' then
      return (select jsonb_build_object('filename',filename,'contents',encode(contents,'base64'))
        from private.classroom_resource_files
        where (organization_id,room_id,service_date,category)=(org,room.id,service_day,category_value));
    when 'save_notes' then
      insert into private.classroom_resource_days values(org,room.id,service_day,coalesce(p_payload->>'notes',''))
        on conflict (organization_id,room_id,service_date) do update set notes=excluded.notes;
    when 'upload' then
      if file_data is null or length(file_data)>6990508 then
        raise exception 'Choose a file up to 5 MiB' using errcode='22023';
      end if;
      insert into private.classroom_resource_days(organization_id,room_id,service_date) values(org,room.id,service_day)
        on conflict do nothing;
      insert into private.classroom_resource_files values(org,room.id,service_day,category_value,
        btrim(p_payload->>'filename'),decode(file_data,'base64'))
        on conflict (organization_id,room_id,service_date,category) do update set filename=excluded.filename,contents=excluded.contents;
    else raise exception 'Unknown classroom resource action' using errcode='22023';
  end case;
  return 'true'::jsonb;
end
$$;

create function public.classroom_teacher_resources(p_action text,p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
  select private.classroom_teacher_resources(p_action,p_payload)
$$;
revoke all on function private.classroom_teacher_resources(text,jsonb),public.classroom_teacher_resources(text,jsonb) from public,anon;
grant execute on function private.classroom_teacher_resources(text,jsonb),public.classroom_teacher_resources(text,jsonb) to authenticated;
