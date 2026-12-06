-- Kid-specific attributes extend tenant People and Households. Station callers never
-- receive write privileges on the People directory or on the private check-in tables.
alter table public.organization_people add column is_child boolean not null default false;
alter table public.organization_people disable trigger guard_person_write;
alter table public.organization_people disable trigger audit_person_write;
update public.organization_people p set is_child = true
where exists (select 1 from public.household_members m
  where (m.organization_id,m.person_id) = (p.organization_id,p.id) and m.relationship = 'child' and m.active);
alter table public.organization_people enable trigger guard_person_write;
alter table public.organization_people enable trigger audit_person_write;

-- A Child added through the existing People or Family Hub paths uses the same
-- Person flag as one created at a station. Current household links still govern access.
create function private.kids_mark_child_person() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tenant uuid := case when tg_op='DELETE' then old.organization_id else new.organization_id end;
  person uuid := case when tg_op='DELETE' then old.person_id else new.person_id end;
  previous_flag boolean;
  new_flag boolean;
  opened integer;
begin
  if auth.uid() is null then return null; end if;
  select p.is_child into previous_flag from public.organization_people p where (p.organization_id,p.id)=(tenant,person) for update;
  if not found then return null; end if;
  select exists(select 1 from public.household_members m where (m.organization_id,m.person_id)=(tenant,person)
    and m.active and m.relationship='child') into new_flag;
  if previous_flag=new_flag then return null; end if;
  insert into private.member_intake_write_context(backend_id,transaction_id,organization_id,actor_user_id)
    values(pg_backend_pid(),txid_current(),tenant,auth.uid()) on conflict do nothing;
  get diagnostics opened = row_count;
  update public.organization_people set is_child=new_flag where (organization_id,id)=(tenant,person);
  if opened=1 then
    delete from private.member_intake_write_context where (backend_id,transaction_id)=(pg_backend_pid(),txid_current());
  end if;
  return null;
end
$$;
revoke all on function private.kids_mark_child_person() from public,anon,authenticated,service_role;
create trigger kids_mark_child_person after insert or update of relationship,active or delete on public.household_members
  for each row execute function private.kids_mark_child_person();

create table private.kids_staff_grants (
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null references auth.users(id),
  role text not null check (role in ('station','admin')),
  granted_by uuid not null references auth.users(id),
  granted_at timestamptz not null default clock_timestamp(),
  revoked_at timestamptz,
  primary key (organization_id,user_id)
);

create table private.kids_campuses (
  organization_id uuid not null references public.organizations(id),
  id uuid not null default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  latitude numeric check (latitude between -90 and 90),
  longitude numeric check (longitude between -180 and 180),
  radius_miles numeric not null default 0.5 check (radius_miles > 0 and radius_miles <= 10),
  primary key (organization_id,id),
  check ((latitude is null) = (longitude is null))
);

create table private.kids_rooms (
  organization_id uuid not null,
  id uuid not null default gen_random_uuid(),
  campus_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 100),
  assignment_only boolean not null default false,
  min_age integer check (min_age between 0 and 18),
  max_age integer check (max_age between 0 and 18),
  min_age_months integer check (min_age_months between 0 and 227),
  max_age_months integer check (max_age_months between 0 and 227),
  min_grade integer check (min_grade between -1 and 12),
  max_grade integer check (max_grade between -1 and 12),
  label_logo text check (length(label_logo) between 1 and 64 and label_logo ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  requires_background_check boolean not null default false,
  active boolean not null default true,
  primary key (organization_id,id),
  unique (organization_id,campus_id,id),
  foreign key (organization_id,campus_id) references private.kids_campuses(organization_id,id),
  check (min_age <= max_age),
  check (min_age_months <= max_age_months),
  check (min_grade <= max_grade),
  check (not assignment_only or (min_age is null and max_age is null and min_age_months is null
    and max_age_months is null and min_grade is null and max_grade is null))
);

create table private.kids_room_assignments (
  organization_id uuid not null,
  campus_id uuid not null,
  room_id uuid not null,
  household_id uuid not null,
  child_id uuid not null,
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default clock_timestamp(),
  revoked_by uuid references auth.users(id),
  revoked_at timestamptz,
  primary key (organization_id,room_id,household_id,child_id),
  foreign key (organization_id,campus_id,room_id) references private.kids_rooms(organization_id,campus_id,id),
  foreign key (organization_id,household_id) references public.households(organization_id,id),
  foreign key (organization_id,child_id) references public.organization_people(organization_id,id),
  foreign key (household_id,child_id) references public.household_members(household_id,person_id) on delete cascade,
  check ((revoked_by is null) = (revoked_at is null))
);

create table private.kids_stations (
  organization_id uuid not null,
  id uuid not null default gen_random_uuid(),
  campus_id uuid not null,
  room_id uuid,
  name text not null check (length(btrim(name)) between 1 and 100),
  mode text not null check (mode in ('volunteer','classroom')),
  primary key (organization_id,id),
  foreign key (organization_id,campus_id) references private.kids_campuses(organization_id,id),
  foreign key (organization_id,campus_id,room_id) references private.kids_rooms(organization_id,campus_id,id),
  check ((mode = 'classroom') = (room_id is not null))
);

create table private.kids_sessions (
  organization_id uuid not null,
  id uuid not null default gen_random_uuid(),
  campus_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 100),
  starts_at timestamptz not null check (isfinite(starts_at)),
  ends_at timestamptz not null check (isfinite(ends_at)),
  opens_minutes_before integer not null default 60 check (opens_minutes_before between 0 and 1440),
  print_mode text not null default 'parent_choice' check (print_mode in ('arrival','immediate','parent_choice')),
  event_key text check (length(event_key) between 1 and 150),
  primary key (organization_id,id),
  foreign key (organization_id,campus_id) references private.kids_campuses(organization_id,id),
  check (ends_at > starts_at)
);
create index kids_sessions_by_campus on private.kids_sessions (organization_id,campus_id,starts_at);

create table private.kids_child_profiles (
  organization_id uuid not null,
  person_id uuid not null,
  allergies text[] not null default '{}'
    check (cardinality(allergies) <= 30 and array_position(allergies,null) is null AND length(array_to_string(allergies,'')) <= 2000),
  emergency_note text check (length(emergency_note) <= 2000),
  medical_notes text check (length(medical_notes) <= 2000),
  own_treats boolean not null default false,
  allergy_confirmed_at timestamptz,
  primary key (organization_id,person_id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id)
);

create table private.kids_pickup_people (
  organization_id uuid not null,
  child_id uuid not null,
  person_id uuid not null,
  status text not null check (status in ('trusted','not_authorized')),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (organization_id,child_id,person_id),
  foreign key (organization_id,child_id) references public.organization_people(organization_id,id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id),
  check (child_id <> person_id)
);

create table private.kids_event_registrations (
  organization_id uuid not null,
  session_id uuid not null,
  household_id uuid not null,
  child_id uuid not null,
  primary key (organization_id,session_id,household_id,child_id),
  foreign key (organization_id,session_id) references private.kids_sessions(organization_id,id),
  foreign key (organization_id,household_id) references public.households(organization_id,id),
  foreign key (organization_id,child_id) references public.organization_people(organization_id,id)
);

create table private.kids_receipts (
  organization_id uuid not null,
  id uuid not null default gen_random_uuid(),
  session_id uuid not null,
  household_id uuid not null,
  guardian_id uuid not null,
  dropoff_person_id uuid not null,
  security_code text not null check (security_code ~ '^[0-9A-F]{8}$'),
  scan_token uuid not null default gen_random_uuid(),
  print_mode text not null check (print_mode in ('arrival','immediate')),
  created_at timestamptz not null default clock_timestamp(),
  created_by uuid not null references auth.users(id),
  printed_at timestamptz,
  print_claim_token uuid,
  print_claimed_by uuid references auth.users(id),
  print_claim_expires_at timestamptz,
  labels_collected_at timestamptz,
  primary key (organization_id,id),
  unique (organization_id,security_code),
  unique (organization_id,session_id,scan_token),
  unique (organization_id,session_id,household_id,id),
  foreign key (organization_id,session_id) references private.kids_sessions(organization_id,id),
  foreign key (organization_id,household_id) references public.households(organization_id,id),
  foreign key (organization_id,guardian_id) references public.organization_people(organization_id,id),
  foreign key (organization_id,dropoff_person_id) references public.organization_people(organization_id,id),
  check ((print_claim_token is null) = (print_claimed_by is null)
    and (print_claim_token is null) = (print_claim_expires_at is null)),
  check (print_claim_token is null or print_mode='immediate')
);

create table private.kids_attendance (
  organization_id uuid not null,
  id uuid not null default gen_random_uuid(),
  receipt_id uuid not null,
  session_id uuid not null,
  household_id uuid not null,
  child_id uuid not null,
  room_id uuid not null,
  status text not null check (status in ('prechecked','checked_in','checked_out','no_show')),
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users(id),
  checked_out_at timestamptz,
  checked_out_by uuid references auth.users(id),
  pickup_person_id uuid,
  closed_at timestamptz,
  primary key (organization_id,id),
  foreign key (organization_id,session_id,household_id,receipt_id)
    references private.kids_receipts(organization_id,session_id,household_id,id),
  foreign key (organization_id,child_id) references public.organization_people(organization_id,id),
  foreign key (organization_id,room_id) references private.kids_rooms(organization_id,id),
  foreign key (organization_id,pickup_person_id) references public.organization_people(organization_id,id),
  check ((checked_in_at is not null and checked_in_by is not null) = (status in ('checked_in','checked_out'))),
  check ((checked_out_at is not null and checked_out_by is not null and pickup_person_id is not null) = (status = 'checked_out')),
  check ((closed_at is not null) = (status in ('checked_out','no_show')))
);
create unique index kids_one_open_attendance on private.kids_attendance (organization_id,child_id)
  where status in ('prechecked','checked_in');
create index kids_attendance_roster on private.kids_attendance (organization_id,session_id,room_id,status);
create index kids_attendance_receipt on private.kids_attendance (organization_id,receipt_id);

create table private.kids_audit (
  organization_id uuid not null,
  id uuid not null default gen_random_uuid(),
  attendance_id uuid not null,
  actor uuid references auth.users(id),
  event_type text not null check (event_type in ('prechecked','checked_in','checked_out','no_show')),
  station_id uuid,
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (organization_id,id),
  foreign key (organization_id,attendance_id) references private.kids_attendance(organization_id,id),
  foreign key (organization_id,station_id) references private.kids_stations(organization_id,id),
  check ((actor is null) = (event_type = 'no_show'))
);
create index kids_audit_attendance on private.kids_audit (organization_id,attendance_id,event_type);

alter table private.kids_staff_grants enable row level security;
alter table private.kids_campuses enable row level security;
alter table private.kids_rooms enable row level security;
alter table private.kids_room_assignments enable row level security;
alter table private.kids_stations enable row level security;
alter table private.kids_sessions enable row level security;
alter table private.kids_child_profiles enable row level security;
alter table private.kids_pickup_people enable row level security;
alter table private.kids_event_registrations enable row level security;
alter table private.kids_receipts enable row level security;
alter table private.kids_attendance enable row level security;
alter table private.kids_audit enable row level security;
revoke all on private.kids_staff_grants,private.kids_campuses,private.kids_rooms,private.kids_room_assignments,private.kids_stations,
  private.kids_sessions,private.kids_child_profiles,private.kids_pickup_people,private.kids_event_registrations,
  private.kids_receipts,private.kids_attendance,private.kids_audit from public,anon,authenticated,service_role;

create function private.kids_staff_role(p_org uuid,p_actor uuid) returns text
language sql stable security definer set search_path = '' as $$
  select g.role from private.kids_staff_grants g
  where g.organization_id=p_org and g.user_id=p_actor and g.revoked_at is null
    and private.people_chain_staff_consistent(p_org,p_actor)
$$;

create function private.kids_station_session(p_org uuid,p_station uuid,p_session uuid) returns private.kids_stations
language plpgsql stable set search_path = '' as $$
declare station private.kids_stations;
begin
  select t.* into station from private.kids_stations t join private.kids_sessions s
    on (s.organization_id,s.campus_id) = (t.organization_id,t.campus_id)
  where t.organization_id=p_org and t.id=p_station and s.id=p_session;
  if not found then raise exception 'Choose a station and session at the same campus' using errcode='42501'; end if;
  return station;
end
$$;

-- Search/roster and the transaction-time check use the same grade conversion and room rules.
create function private.kids_grade(p_grade text) returns integer
language sql immutable set search_path = '' as $$
  select case
    when lower(btrim(p_grade)) in ('pre-k','prek','pre k','preschool','pk','-1') then -1
    when lower(btrim(p_grade)) in ('k','kg','kindergarten','0') then 0
    when lower(btrim(p_grade)) ~ '^(grade )?([1-9]|1[0-2])(st|nd|rd|th)?( grade)?$'
      then regexp_replace(p_grade,'[^0-9]','','g')::integer
  end
$$;

create function private.kids_eligible(p_org uuid,p_room uuid,p_child uuid,p_date date,p_household uuid default null) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select r.active
    and case when r.assignment_only then exists (
      select 1 from private.kids_room_assignments a
      join public.households h on (h.organization_id,h.id)=(a.organization_id,a.household_id)
      join public.household_members m
        on (m.organization_id,m.household_id,m.person_id)=(a.organization_id,a.household_id,a.child_id)
      where (a.organization_id,a.campus_id,a.room_id,a.household_id,a.child_id)=(p_org,r.campus_id,r.id,p_household,p_child)
        and a.revoked_at is null and h.status='active' and m.active and m.relationship='child'
    ) else (r.min_age is null or facts.age >= r.min_age)
      and (r.max_age is null or facts.age <= r.max_age)
      and (r.min_age_months is null or facts.months >= r.min_age_months)
      and (r.max_age_months is null or facts.months <= r.max_age_months)
      and (r.min_grade is null or facts.grade >= r.min_grade)
      and (r.max_grade is null or facts.grade <= r.max_grade)
      and (d.birth_date is null or d.birth_date <= p_date)
    end
    from private.kids_rooms r
    left join private.member_intake_person_details d
      on d.organization_id=r.organization_id and d.person_id=p_child
    cross join lateral (select age(p_date,d.birth_date) as interval_age) computed
    cross join lateral (select coalesce(extract(year from computed.interval_age)::integer,d.age) as age,
      (extract(year from computed.interval_age) * 12 + extract(month from computed.interval_age))::integer as months,
      private.kids_grade(d.grade) as grade) facts
    where r.organization_id=p_org and r.id=p_room),false)
$$;

create function private.kids_pickup_status(p_org uuid,p_household uuid,p_child uuid,p_person uuid) returns text
language sql stable set search_path = '' as $$
  select coalesce(
    (select k.status from private.kids_pickup_people k
      where (k.organization_id,k.child_id,k.person_id)=(p_org,p_child,p_person) and k.status='not_authorized'),
    (select 'household_adult' from public.household_members m join public.households h
      on (h.organization_id,h.id)=(m.organization_id,m.household_id)
      where (m.organization_id,m.household_id,m.person_id)=(p_org,p_household,p_person)
        and m.active and m.relationship='adult' and h.status='active'
        and exists(select 1 from public.household_members child
          where (child.organization_id,child.household_id,child.person_id)=(p_org,p_household,p_child)
            and child.active and child.relationship='child')),
    (select k.status from private.kids_pickup_people k
      where (k.organization_id,k.child_id,k.person_id)=(p_org,p_child,p_person) and k.status='trusted'
        and not exists(select 1 from public.household_members m where (m.organization_id,m.person_id)=(p_org,p_person)
          and m.active and m.relationship='child')))
$$;

create function private.kids_pickup_list(p_org uuid,p_household uuid,p_child uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',concat_ws(' ',p.first_name,p.last_name),
    'status',private.kids_pickup_status(p_org,p_household,p_child,p.id)) order by p.last_name,p.first_name,p.id),'[]')
  from public.organization_people p join (
    select m.person_id from public.household_members m
    where (m.organization_id,m.household_id)=(p_org,p_household) and m.active and m.relationship='adult'
    union select k.person_id from private.kids_pickup_people k where (k.organization_id,k.child_id)=(p_org,p_child)
  ) candidate on candidate.person_id=p.id where p.organization_id=p_org
$$;

create function private.kids_attendance_view(p_org uuid,p_attendance uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',a.id,'receipt_id',a.receipt_id,'child_id',a.child_id,'household_id',a.household_id,
    'name',concat_ws(' ',p.first_name,p.last_name),'room_id',r.id,'room_name',r.name,'status',a.status,
    'allergies',coalesce(m.allergies,'{}'::text[]),'emergency_note',m.emergency_note,'medical_notes',m.medical_notes,
    'own_treats',coalesce(m.own_treats,false),'allergy_confirmed_at',m.allergy_confirmed_at,
    'checked_in_at',a.checked_in_at,'checked_in_by',a.checked_in_by,
    'checked_in_by_name',coalesce(ci.display_name,case when a.checked_in_by is not null then 'Parent' end),
    'checked_out_at',a.checked_out_at,'checked_out_by',a.checked_out_by,'checked_out_by_name',co.display_name,
    'closed_at',a.closed_at,'prechecked_at',(select k.occurred_at from private.kids_audit k
      where (k.organization_id,k.attendance_id,k.event_type)=(a.organization_id,a.id,'prechecked') limit 1),
    'print_mode',batch.print_mode,'printed_at',batch.printed_at,'labels_collected_at',batch.labels_collected_at)
  from private.kids_attendance a
  join private.kids_receipts batch on (batch.organization_id,batch.id)=(a.organization_id,a.receipt_id)
  join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.child_id)
  join private.kids_rooms r on (r.organization_id,r.id)=(a.organization_id,a.room_id)
  left join private.kids_child_profiles m on (m.organization_id,m.person_id)=(a.organization_id,a.child_id)
  left join public.organization_staff_directory ci on (ci.organization_id,ci.user_id)=(a.organization_id,a.checked_in_by)
  left join public.organization_staff_directory co on (co.organization_id,co.user_id)=(a.organization_id,a.checked_out_by)
  where (a.organization_id,a.id)=(p_org,p_attendance)
$$;

create function private.kids_receipt_view(p_org uuid,p_receipt uuid,p_include_label_logo boolean default false) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',r.id,'session_id',r.session_id,'household_id',r.household_id,
    'security_code',r.security_code,'scan_token',r.scan_token,'print_mode',r.print_mode,
    'created_at',r.created_at,'printed_at',r.printed_at,'labels_collected_at',r.labels_collected_at,
    'guardian_name',concat_ws(' ',g.first_name,g.last_name),'guardian_phone',g.phone,
    'state',case when bool_or(a.status='prechecked') then 'prechecked'
      when bool_or(a.status='checked_in') then 'checked_in'
      when bool_or(a.status='checked_out') then 'checked_out' else 'no_show' end,
    'children',jsonb_agg(private.kids_attendance_view(p_org,a.id)
      || case when p_include_label_logo then jsonb_build_object('label_logo',room.label_logo) else '{}'::jsonb end
      order by a.id))
  from private.kids_receipts r
  join public.organization_people g on (g.organization_id,g.id)=(r.organization_id,r.guardian_id)
  join private.kids_attendance a on (a.organization_id,a.receipt_id)=(r.organization_id,r.id)
  join private.kids_rooms room on (room.organization_id,room.id)=(a.organization_id,a.room_id)
  where (r.organization_id,r.id)=(p_org,p_receipt)
  group by r.organization_id,r.id,g.organization_id,g.id
$$;

-- Store the session end as the no-show time, even when an idle preview first reads it later.
create function private.kids_expire(p_org uuid,p_session uuid default null) returns void
language sql set search_path = '' as $$
  with expired as (
    update private.kids_attendance a set status='no_show',closed_at=s.ends_at
    from private.kids_sessions s
    where (s.organization_id,s.id)=(a.organization_id,a.session_id) and a.organization_id=p_org
      and (p_session is null or a.session_id=p_session) and a.status='prechecked' and s.ends_at <= clock_timestamp()
    returning a.organization_id,a.id,a.closed_at
  ) insert into private.kids_audit (organization_id,attendance_id,event_type,occurred_at)
    select organization_id,id,'no_show',closed_at from expired
$$;

create function private.kids_require_clearance(p_org uuid,p_room uuid) returns void
language plpgsql stable set search_path = '' as $$
begin
  if exists(select 1 from private.kids_rooms r where (r.organization_id,r.id)=(p_org,p_room) and r.requires_background_check)
    and not exists(select 1 from public.organization_staff_directory d
      join private.person_serving_background_checks b on (b.organization_id,b.person_id)=(d.organization_id,d.person_id)
      where (d.organization_id,d.user_id)=(p_org,auth.uid()) and b.area='kids' and b.passed)
  then raise exception 'This room requires a cleared Kids background check' using errcode='42501'; end if;
end
$$;

create function private.kids_issue_receipt(p_org uuid,p_session uuid,p_station uuid,p_household uuid,
  p_guardian uuid,p_children jsonb,p_precheck boolean,p_print_mode text default null) returns jsonb
language plpgsql set search_path = '' as $$
declare
  s private.kids_sessions;
  station private.kids_stations;
  selection record;
  result uuid := gen_random_uuid();
  label_guardian uuid;
  printed text;
  event_time timestamptz := clock_timestamp();
begin
  select * into s from private.kids_sessions where (organization_id,id)=(p_org,p_session) for share;
  if not found or event_time < s.starts_at-make_interval(mins => s.opens_minutes_before) or event_time >= s.ends_at
  then raise exception 'This check-in window is closed' using errcode='23514'; end if;
  if not p_precheck then station := private.kids_station_session(p_org,p_station,p_session); end if;
  if jsonb_typeof(p_children) is distinct from 'array' or jsonb_array_length(p_children) not between 1 and 20
    or (select count(distinct child_id) from jsonb_to_recordset(p_children) as c(child_id uuid)) <> jsonb_array_length(p_children)
  then raise exception 'Select each child once and confirm a room' using errcode='22023'; end if;
  perform 1 from public.households where (organization_id,id)=(p_org,p_household) and status='active' for update;
  if not found then raise exception 'This household is unavailable' using errcode='42501'; end if;
  perform private.kids_expire(p_org);
  printed := case when not p_precheck then 'arrival' when s.print_mode='parent_choice' then coalesce(p_print_mode,'arrival')
    else s.print_mode end;
  if printed not in ('arrival','immediate') or (p_precheck and p_print_mode is not null and p_print_mode<>printed)
  then raise exception 'Choose an available printing option' using errcode='22023'; end if;
  for selection in select * from jsonb_to_recordset(p_children) as c(child_id uuid,room_id uuid) order by child_id loop
    perform 1 from public.organization_people where (organization_id,id)=(p_org,selection.child_id) for update;
    if not exists(select 1 from public.household_members m where (m.organization_id,m.household_id,m.person_id)=
      (p_org,p_household,selection.child_id) and m.active and m.relationship='child')
    then raise exception 'Check in an active child of this household' using errcode='42501'; end if;
    if not coalesce(private.kids_pickup_status(p_org,p_household,selection.child_id,p_guardian) in ('household_adult','trusted'),false)
    then raise exception 'This adult is not authorized to check in the selected child' using errcode='42501'; end if;
    if not exists(select 1 from private.kids_rooms r where (r.organization_id,r.campus_id,r.id)=(p_org,s.campus_id,selection.room_id))
      or (station.room_id is not null and station.room_id is distinct from selection.room_id)
      or not private.kids_eligible(p_org,selection.room_id,selection.child_id,(s.starts_at at time zone 'UTC')::date,p_household)
    then raise exception 'This child does not meet the selected room eligibility rules' using errcode='23514'; end if;
    if not p_precheck then perform private.kids_require_clearance(p_org,selection.room_id); end if;
    if exists(select 1 from private.kids_attendance a where (a.organization_id,a.child_id)=(p_org,selection.child_id)
      and a.status in ('prechecked','checked_in'))
    then raise exception 'This child already has an open check-in' using errcode='23505'; end if;
  end loop;
  -- A trusted relative may drop off a child without replacing the parent/contact on the label.
  select m.person_id into label_guardian from public.household_members m join public.organization_people p
    on (p.organization_id,p.id)=(m.organization_id,m.person_id)
  where (m.organization_id,m.household_id)=(p_org,p_household) and m.active and m.relationship='adult'
    and not exists(select 1 from jsonb_to_recordset(p_children) c(child_id uuid)
      where private.kids_pickup_status(p_org,p_household,c.child_id,m.person_id) is distinct from 'household_adult')
  order by (m.person_id is distinct from p_guardian),m.is_family_manager desc,(p.phone is null),m.person_id limit 1;
  event_time := clock_timestamp();
  if event_time >= s.ends_at then raise exception 'This check-in window is closed' using errcode='23514'; end if;
  loop
    insert into private.kids_receipts(organization_id,id,session_id,household_id,guardian_id,dropoff_person_id,security_code,
      print_mode,created_by,labels_collected_at)
    values (p_org,result,p_session,p_household,coalesce(label_guardian,p_guardian),p_guardian,
      upper(left(gen_random_uuid()::text,8)),printed,
      auth.uid(),case when not p_precheck then event_time end)
    on conflict (organization_id,security_code) do nothing;
    exit when found;
  end loop;
  with children as (
    insert into private.kids_attendance(organization_id,receipt_id,session_id,household_id,child_id,room_id,
      status,checked_in_at,checked_in_by)
    select p_org,result,p_session,p_household,c.child_id,c.room_id,
      case when p_precheck then 'prechecked' else 'checked_in' end,
      case when not p_precheck then event_time end,case when not p_precheck then auth.uid() end
    from jsonb_to_recordset(p_children) as c(child_id uuid,room_id uuid)
    returning organization_id,id,status
  ) insert into private.kids_audit (organization_id,attendance_id,actor,event_type,station_id,occurred_at)
    select organization_id,id,auth.uid(),status,p_station,event_time from children;
  return private.kids_receipt_view(p_org,result,not p_precheck);
end
$$;

create function private.kids_guardian_allowed(p_org uuid,p_household uuid,p_child uuid,p_person uuid) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(private.kids_pickup_status(p_org,p_household,p_child,p_person) in ('household_adult','trusted'),false)
$$;

create function private.kids_household_view(p_org uuid,p_household uuid,p_session uuid,p_guardian uuid default null)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('household_id',h.id,'household_name',h.name,'guardian_id',g.id,
    'guardian_name',concat_ws(' ',g.first_name,g.last_name),'guardian_phone',g.phone,
    'guardians',(
      select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',concat_ws(' ',p.first_name,p.last_name),'phone',p.phone)
        order by p.last_name,p.first_name,p.id),'[]')
      from public.household_members a join public.organization_people p
        on (p.organization_id,p.id)=(a.organization_id,a.person_id)
      where (a.organization_id,a.household_id)=(p_org,h.id) and a.active and a.relationship='adult'
    ),'children',(
      select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',concat_ws(' ',c.first_name,c.last_name),
        'age',coalesce(extract(year from age(coalesce((s.starts_at at time zone 'UTC')::date,current_date),d.birth_date))::integer,d.age),
        'grade',d.grade,'allergies',coalesce(k.allergies,'{}'::text[]),'emergency_note',k.emergency_note,
        'medical_notes',k.medical_notes,'own_treats',coalesce(k.own_treats,false),'allergy_confirmed_at',k.allergy_confirmed_at,
        'registered',exists(select 1 from private.kids_event_registrations e where
          (e.organization_id,e.session_id,e.household_id,e.child_id)=(p_org,p_session,h.id,c.id)),
        'pickup_people',private.kids_pickup_list(p_org,h.id,c.id),
        'eligible_room_ids',coalesce((select jsonb_agg(r.id order by r.name,r.id) from private.kids_rooms r
          where (r.organization_id,r.campus_id)=(p_org,s.campus_id)
            and private.kids_eligible(p_org,r.id,c.id,(s.starts_at at time zone 'UTC')::date,h.id)),'[]')
      ) order by c.last_name,c.first_name,c.id),'[]')
      from public.household_members m join public.organization_people c
        on (c.organization_id,c.id)=(m.organization_id,m.person_id)
      left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(c.organization_id,c.id)
      left join private.kids_child_profiles k on (k.organization_id,k.person_id)=(c.organization_id,c.id)
      where (m.organization_id,m.household_id)=(p_org,h.id) and m.active and m.relationship='child'
    ))
  from public.households h
  left join private.kids_sessions s on (s.organization_id,s.id)=(p_org,p_session)
  left join lateral (
    select p.* from public.household_members m join public.organization_people p
      on (p.organization_id,p.id)=(m.organization_id,m.person_id)
    where (m.organization_id,m.household_id)=(p_org,h.id) and m.active and m.relationship='adult'
    order by (p.id is distinct from p_guardian),m.is_family_manager desc,p.last_name,p.first_name,p.id
    limit 1
  ) g on true
  where (h.organization_id,h.id)=(p_org,p_household) and h.status='active'
$$;

create function private.kids_search(p_org uuid,p_session uuid,p_query text) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(private.kids_household_view(p_org,found.id,p_session,found.guardian_id)
    order by found.registered desc,found.name,found.id),'[]')
  from (
    select h.id,h.name,
      exists(select 1 from private.kids_event_registrations e
        where (e.organization_id,e.session_id,e.household_id)=(p_org,p_session,h.id)) as registered,
      (select p.id from public.household_members m join public.organization_people p
        on (p.organization_id,p.id)=(m.organization_id,m.person_id)
        where (m.organization_id,m.household_id)=(p_org,h.id) and m.active and m.relationship='adult'
          and length(regexp_replace(p_query,'[^0-9]','','g')) >= 3
          and position(regexp_replace(p_query,'[^0-9]','','g') in regexp_replace(p.phone,'[^0-9]','','g')) > 0
        order by p.id limit 1) as guardian_id
    from public.households h
    where h.organization_id=p_org and h.status='active'
      and exists(select 1 from public.household_members c
        where (c.organization_id,c.household_id)=(p_org,h.id) and c.active and c.relationship='child')
      and (case when length(p_query) < 2 then length(p_query)=0 and exists (
        select 1 from private.kids_event_registrations e
        where (e.organization_id,e.session_id,e.household_id)=(p_org,p_session,h.id))
      else position(lower(p_query) in lower(h.name)) > 0 or exists (
        select 1 from public.household_members m join public.organization_people p
          on (p.organization_id,p.id)=(m.organization_id,m.person_id)
        where (m.organization_id,m.household_id)=(p_org,h.id) and m.active
          and (position(lower(p_query) in lower(concat_ws(' ',p.first_name,p.last_name))) > 0
            or (length(regexp_replace(p_query,'[^0-9]','','g')) >= 3
              and position(regexp_replace(p_query,'[^0-9]','','g') in regexp_replace(p.phone,'[^0-9]','','g')) > 0))
      ) end)
    order by registered desc,h.name,h.id limit 50
  ) found
$$;

create function private.kids_create_family(p_org uuid,p_session uuid,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  household uuid;
  guardian uuid;
  child uuid;
  adult_data jsonb;
  child_data jsonb;
  birth date;
  normalized_grade text;
begin
  if jsonb_typeof(p_payload->'children') is distinct from 'array'
    or jsonb_array_length(p_payload->'children') not between 1 and 20
  then raise exception 'Enter at least one child' using errcode='22023'; end if;
  adult_data := private.member_intake_contact(jsonb_build_object(
    'first_name',p_payload->>'guardian_first_name','last_name',p_payload->>'guardian_last_name',
    'email',p_payload->>'guardian_email','phone',p_payload->>'guardian_phone'),false);
  if adult_data->>'phone' is null then raise exception 'Enter a guardian phone number' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text,11606));
  guardian := private.member_intake_match(p_org,adult_data,null,null,null);
  if guardian is not null and (exists(select 1 from public.household_members m
    where (m.organization_id,m.person_id)=(p_org,guardian) and m.active)
    or exists(select 1 from public.organization_people p where (p.organization_id,p.id)=(p_org,guardian) and p.is_child))
  then raise exception 'A person already matches this guardian. Search for the existing family' using errcode='23505'; end if;
  insert into private.member_intake_write_context(backend_id,transaction_id,organization_id,actor_user_id)
    values(pg_backend_pid(),txid_current(),p_org,auth.uid());
  if guardian is null then guardian := private.member_intake_person(p_org,null,adult_data,false); end if;
  insert into public.households(organization_id,name) values(p_org,nullif(btrim(p_payload->>'household_name'),''))
    returning id into household;
  insert into public.household_members(organization_id,household_id,person_id,relationship,is_family_manager)
    values(p_org,household,guardian,'adult',true);
  for child_data in select value from jsonb_array_elements(p_payload->'children') loop
    birth := nullif(child_data->>'birth_date','')::date;
    normalized_grade := nullif(btrim(child_data->>'grade'),'');
    if birth > current_date or coalesce(isfinite(birth),true)=false
      or (normalized_grade is not null and private.kids_grade(normalized_grade) is null)
    then raise exception 'Enter a valid birth date and grade' using errcode='22023'; end if;
    insert into public.organization_people(organization_id,first_name,last_name,is_child)
      values(p_org,child_data->>'first_name',child_data->>'last_name',true) returning id into child;
    insert into public.household_members(organization_id,household_id,person_id,relationship)
      values(p_org,household,child,'child');
    insert into private.member_intake_person_details(organization_id,person_id,birth_date,grade)
      values(p_org,child,birth,normalized_grade);
    insert into private.kids_child_profiles(organization_id,person_id,allergies,emergency_note,medical_notes,own_treats)
      values(p_org,child,array(select btrim(x) from jsonb_array_elements_text(coalesce(child_data->'allergies','[]')) x
        where length(btrim(x))>0),nullif(btrim(child_data->>'emergency_note'),''),
        nullif(btrim(child_data->>'medical_notes'),''),coalesce((child_data->>'own_treats')::boolean,false));
  end loop;
  delete from private.member_intake_write_context where (backend_id,transaction_id)=(pg_backend_pid(),txid_current());
  return private.kids_household_view(p_org,household,p_session,guardian);
end
$$;

create function private.kids_save_pickup(p_org uuid,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  household uuid := (p_payload->>'household_id')::uuid;
  child uuid := (p_payload->>'child_id')::uuid;
  pickup uuid := nullif(p_payload->>'pickup_person_id','')::uuid;
  desired text := p_payload->>'status';
  contact jsonb;
begin
  perform 1 from public.organization_people where (organization_id,id)=(p_org,child) for update;
  if desired is null or desired not in ('trusted','not_authorized') or not exists(
    select 1 from public.household_members m join public.households h
      on (h.organization_id,h.id)=(m.organization_id,m.household_id)
    where (m.organization_id,m.household_id,m.person_id)=(p_org,household,child)
      and m.active and m.relationship='child' and h.status='active')
  then raise exception 'The child or pickup status is unavailable' using errcode='22023'; end if;
  if pickup is null then
    contact := private.member_intake_contact(p_payload,false);
    pickup := private.member_intake_match(p_org,contact,null,household,null);
    if pickup is null then
      insert into private.member_intake_write_context(backend_id,transaction_id,organization_id,actor_user_id)
        values(pg_backend_pid(),txid_current(),p_org,auth.uid());
      pickup := private.member_intake_person(p_org,null,contact,false);
      delete from private.member_intake_write_context where (backend_id,transaction_id)=(pg_backend_pid(),txid_current());
    end if;
  end if;
  if not exists(select 1 from public.organization_people p where (p.organization_id,p.id)=(p_org,pickup)
    and not p.is_child and not exists (select 1 from public.household_members m
      where (m.organization_id,m.person_id)=(p_org,pickup) and m.active and m.relationship='child'))
  then raise exception 'Select an adult pickup contact' using errcode='22023'; end if;
  insert into private.kids_pickup_people (organization_id,child_id,person_id,status,updated_by)
    values(p_org,child,pickup,desired,auth.uid())
    on conflict (organization_id,child_id,person_id) do update set status=excluded.status,
      updated_by=excluded.updated_by,updated_at=clock_timestamp();
  return private.kids_pickup_list(p_org,household,child);
end
$$;

create function private.kids_arrival(p_org uuid,p_station private.kids_stations,p_session uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  batch private.kids_receipts;
  session_end timestamptz;
  child_record record;
  credential text := btrim(p_payload->>'credential');
  receipt uuid := nullif(p_payload->>'receipt_id','')::uuid;
  claim uuid := nullif(p_payload->>'claim_token','')::uuid;
  actor uuid := auth.uid();
  event_time timestamptz := clock_timestamp();
begin
  if p_station.mode <> 'volunteer' then raise exception 'Use the arrival desk for labels' using errcode='42501'; end if;
  if p_action='print_queue' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'children',(
        select jsonb_agg(jsonb_build_object('name',concat_ws(' ',p.first_name,p.last_name)) order by a.id)
        from private.kids_attendance a join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.child_id)
        where (a.organization_id,a.receipt_id)=(p_org,r.id) and a.status='prechecked'
      )) order by r.created_at,r.id),'[]')
      from private.kids_receipts r
      where (r.organization_id,r.session_id)=(p_org,p_session) and r.print_mode='immediate'
        and r.printed_at is null and r.labels_collected_at is null
        and (r.print_claim_token is null or r.print_claim_expires_at <= event_time
          or (r.print_claim_token,r.print_claimed_by)=(claim,actor))
        and exists(select 1 from private.kids_attendance a where (a.organization_id,a.receipt_id)=(p_org,r.id) and a.status='prechecked'));
  end if;
  if p_action in ('print_claim','print_release') and (receipt is null or claim is null) then
    raise exception 'Select the label batch from this browser' using errcode='22023';
  end if;
  if p_action='print_claim' then
    -- PostgreSQL rechecks the claim predicate after a concurrent update to the receipt.
    update private.kids_receipts r set print_claim_token=claim,print_claimed_by=actor,
      print_claim_expires_at=clock_timestamp()+interval '2 minutes'
    where (r.organization_id,r.session_id,r.id)=(p_org,p_session,receipt) and r.print_mode='immediate'
      and r.printed_at is null and r.labels_collected_at is null
      and (r.print_claim_token is null or r.print_claim_expires_at <= clock_timestamp()
        or (r.print_claim_token,r.print_claimed_by)=(claim,actor))
      and exists(select 1 from private.kids_attendance a where (a.organization_id,a.receipt_id)=(p_org,r.id) and a.status='prechecked');
    if not found then return null; end if;
    return private.kids_receipt_view(p_org,receipt,true);
  end if;
  if p_action='print_release' then
    update private.kids_receipts r set print_claim_token=null,print_claimed_by=null,print_claim_expires_at=null
    where (r.organization_id,r.session_id,r.id)=(p_org,p_session,receipt)
      and (r.print_claim_token,r.print_claimed_by)=(claim,actor) and r.printed_at is null;
    return to_jsonb(found);
  end if;
  if p_action='print_ack' and receipt is null then raise exception 'Select the label batch' using errcode='22023'; end if;
  select r.* into batch from private.kids_receipts r
  where (r.organization_id,r.session_id)=(p_org,p_session) and (receipt is null or r.id=receipt)
    and ((p_action='print_ack' and r.print_mode='immediate')
      or upper(credential)=r.security_code or lower(credential)=r.scan_token::text)
    and r.labels_collected_at is null
    and exists(select 1 from private.kids_attendance a where (a.organization_id,a.receipt_id)=(p_org,r.id) and a.status='prechecked')
    for update;
  if not found then raise exception 'No incoming check-in matches that receipt' using errcode='42501'; end if;
  if p_action='arrival_lookup' then return private.kids_receipt_view(p_org,batch.id,true); end if;
  if p_action='print_ack' then
    -- A late confirmation is safe while the claim is still ours. If the lease
    -- expired and another browser has taken it, only that browser may confirm.
    if batch.print_mode='immediate' and (claim is null or (batch.print_claim_token,batch.print_claimed_by)
      is distinct from (claim,actor)) then
      raise exception 'This browser no longer holds the label batch' using errcode='42501';
    end if;
    update private.kids_receipts set printed_at=coalesce(printed_at,clock_timestamp())
      where (organization_id,id)=(p_org,batch.id);
    return private.kids_receipt_view(p_org,batch.id,true);
  end if;
  if batch.printed_at is null and batch.print_mode='immediate' then
    raise exception 'Confirm label printing before recording pickup' using errcode='23514';
  end if;
  select s.ends_at into session_end from private.kids_sessions s
    where (s.organization_id,s.id)=(p_org,p_session) for share;
  if session_end <= clock_timestamp() then raise exception 'This check-in window is closed' using errcode='23514'; end if;
  perform 1 from public.households where (organization_id,id)=(p_org,batch.household_id) for update;
  if private.kids_staff_role(p_org,auth.uid()) is null then
    raise exception 'The Kids Check-In grant is no longer active' using errcode='42501'; end if;
  for child_record in select a.child_id,a.room_id,s.starts_at from private.kids_attendance a
    join private.kids_sessions s on (s.organization_id,s.id)=(a.organization_id,a.session_id)
    where (a.organization_id,a.receipt_id)=(p_org,batch.id) and a.status='prechecked' order by a.child_id
  loop
    perform 1 from public.organization_people where (organization_id,id)=(p_org,child_record.child_id) for update;
    perform private.kids_require_clearance(p_org,child_record.room_id);
    if not exists(select 1 from public.household_members m join public.households h
      on (h.organization_id,h.id)=(m.organization_id,m.household_id)
      where (m.organization_id,m.household_id,m.person_id)=(p_org,batch.household_id,child_record.child_id)
        and m.active and m.relationship='child' and h.status='active')
      or not private.kids_guardian_allowed(p_org,batch.household_id,child_record.child_id,batch.dropoff_person_id) then
      raise exception 'The guardian is no longer authorized for this child' using errcode='42501'; end if;
    if not private.kids_eligible(p_org,child_record.room_id,child_record.child_id,
      (child_record.starts_at at time zone 'UTC')::date,batch.household_id)
    then raise exception 'This child no longer meets the selected room eligibility rules' using errcode='23514'; end if;
  end loop;
  event_time := clock_timestamp();
  if event_time >= session_end then raise exception 'This check-in window is closed' using errcode='23514'; end if;
  with arrived as (
    update private.kids_attendance set status='checked_in',checked_in_at=event_time,checked_in_by=auth.uid()
    where (organization_id,receipt_id)=(p_org,batch.id) and status='prechecked'
    returning organization_id,id
  ) insert into private.kids_audit(organization_id,attendance_id,actor,event_type,station_id,occurred_at)
    select organization_id,id,auth.uid(),'checked_in',p_station.id,event_time from arrived;
  if not found then raise exception 'This receipt no longer has children expected' using errcode='23514'; end if;
  update private.kids_receipts set printed_at=coalesce(printed_at,event_time),labels_collected_at=event_time
    where (organization_id,id)=(p_org,batch.id);
  return private.kids_receipt_view(p_org,batch.id,true);
end
$$;

create function private.kids_checkout(p_org uuid,p_station private.kids_stations,p_session uuid,p_payload jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  entry private.kids_attendance;
  pickup uuid := nullif(p_payload->>'pickup_person_id','')::uuid;
  credential text := btrim(p_payload->>'credential');
  event_time timestamptz;
begin
  select a.* into entry from private.kids_attendance a
  where (a.organization_id,a.session_id,a.id)=(p_org,p_session,(p_payload->>'attendance_id')::uuid)
    and (p_station.room_id is null or a.room_id=p_station.room_id) for update;
  if not found or entry.status<>'checked_in' then
    raise exception 'Only a physically checked-in child can be released' using errcode='23514'; end if;
  perform 1 from public.households where (organization_id,id)=(p_org,entry.household_id) for update;
  perform 1 from public.organization_people where (organization_id,id)=(p_org,entry.child_id) for update;
  if private.kids_staff_role(p_org,auth.uid()) is null then
    raise exception 'The Kids Check-In grant is no longer active' using errcode='42501'; end if;
  if not private.kids_guardian_allowed(p_org,entry.household_id,entry.child_id,pickup) then
    raise exception 'Do not release this child. The pickup adult is not authorized' using errcode='42501'; end if;
  if not exists(select 1 from private.kids_receipts r where (r.organization_id,r.id)=(p_org,entry.receipt_id)
    and (upper(credential)=r.security_code or lower(credential)=r.scan_token::text))
  then raise exception 'Do not release this child. The security code or scan does not match' using errcode='42501'; end if;
  event_time := clock_timestamp();
  update private.kids_attendance set status='checked_out',checked_out_at=event_time,checked_out_by=auth.uid(),
    closed_at=event_time,pickup_person_id=pickup where (organization_id,id)=(p_org,entry.id);
  insert into private.kids_audit(organization_id,attendance_id,actor,event_type,station_id,occurred_at)
    values(p_org,entry.id,auth.uid(),'checked_out',p_station.id,event_time);
  return private.kids_attendance_view(p_org,entry.id);
end
$$;

create function private.kids_save_configuration(p_org uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  key uuid := coalesce(nullif(p_payload->>'id','')::uuid,gen_random_uuid());
  campus uuid := nullif(p_payload->>'campus_id','')::uuid;
  result jsonb;
begin
  case p_action
  when 'save_campus' then
    insert into private.kids_campuses as c (organization_id,id,name,latitude,longitude,radius_miles)
    values(p_org,key,btrim(p_payload->>'name'),nullif(p_payload->>'latitude','')::numeric,
      nullif(p_payload->>'longitude','')::numeric,coalesce(nullif(p_payload->>'radius_miles','')::numeric,0.5))
    on conflict (organization_id,id) do update set name=excluded.name,latitude=excluded.latitude,
      longitude=excluded.longitude,radius_miles=excluded.radius_miles returning to_jsonb(c) into result;
  when 'save_room' then
    insert into private.kids_rooms as r (organization_id,id,campus_id,name,assignment_only,min_age,max_age,
      min_age_months,max_age_months,min_grade,max_grade,label_logo,requires_background_check,active)
    values(p_org,key,campus,btrim(p_payload->>'name'),coalesce((p_payload->>'assignment_only')::boolean,false),
      nullif(p_payload->>'min_age','')::integer,nullif(p_payload->>'max_age','')::integer,
      nullif(p_payload->>'min_age_months','')::integer,nullif(p_payload->>'max_age_months','')::integer,
      nullif(p_payload->>'min_grade','')::integer,nullif(p_payload->>'max_grade','')::integer,
      nullif(btrim(p_payload->>'label_logo'),''),coalesce((p_payload->>'requires_background_check')::boolean,false),
      coalesce((p_payload->>'active')::boolean,true))
    on conflict (organization_id,id) do update set name=excluded.name,assignment_only=excluded.assignment_only,
      min_age=excluded.min_age,max_age=excluded.max_age,min_age_months=excluded.min_age_months,
      max_age_months=excluded.max_age_months,min_grade=excluded.min_grade,max_grade=excluded.max_grade,label_logo=excluded.label_logo,
      requires_background_check=excluded.requires_background_check,active=excluded.active
    where r.campus_id=excluded.campus_id returning to_jsonb(r) into result;
  when 'save_station' then
    insert into private.kids_stations as t(organization_id,id,campus_id,room_id,name,mode)
    values(p_org,key,campus,nullif(p_payload->>'room_id','')::uuid,btrim(p_payload->>'name'),p_payload->>'mode')
    on conflict (organization_id,id) do update set room_id=excluded.room_id,name=excluded.name,mode=excluded.mode
    where t.campus_id=excluded.campus_id returning to_jsonb(t) into result;
  when 'save_session' then
    insert into private.kids_sessions as s(organization_id,id,campus_id,name,starts_at,ends_at,opens_minutes_before,print_mode,event_key)
    values(p_org,key,campus,btrim(p_payload->>'name'),(p_payload->>'starts_at')::timestamptz,
      (p_payload->>'ends_at')::timestamptz,coalesce(nullif(p_payload->>'opens_minutes_before','')::integer,60),
      coalesce(nullif(p_payload->>'print_mode',''),'parent_choice'),nullif(btrim(p_payload->>'event_key'),''))
    on conflict (organization_id,id) do update set name=excluded.name,starts_at=excluded.starts_at,ends_at=excluded.ends_at,
      opens_minutes_before=excluded.opens_minutes_before,print_mode=excluded.print_mode,event_key=excluded.event_key
    where s.campus_id=excluded.campus_id returning to_jsonb(s) into result;
  else
    raise exception 'Unknown Kids configuration action' using errcode='22023';
  end case;
  if result is null then raise exception 'A saved room, station or session stays at its original campus' using errcode='23514'; end if;
  return result - 'organization_id';
end
$$;

create function private.kids_register_child(p_org uuid,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  session uuid := (p_payload->>'session_id')::uuid;
  household uuid := (p_payload->>'household_id')::uuid;
  child uuid := (p_payload->>'child_id')::uuid;
begin
  if not exists(select 1 from private.kids_sessions s where (s.organization_id,s.id)=(p_org,session) and s.event_key is not null)
    or not exists(select 1 from public.household_members m join public.households h
      on (h.organization_id,h.id)=(m.organization_id,m.household_id)
      where (m.organization_id,m.household_id,m.person_id)=(p_org,household,child)
        and m.active and m.relationship='child' and h.status='active')
  then raise exception 'Select an event session and an active child in this household' using errcode='22023'; end if;
  insert into private.kids_event_registrations(organization_id,session_id,household_id,child_id)
    values(p_org,session,household,child) on conflict do nothing;
  return jsonb_build_object('registered',true,'session_id',session,'household_id',household,'child_id',child);
end
$$;

create function private.kids_manage_room_assignment(p_org uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  room private.kids_rooms;
  household uuid := nullif(p_payload->>'household_id','')::uuid;
  child uuid := nullif(p_payload->>'child_id','')::uuid;
begin
  select * into room from private.kids_rooms r where (r.organization_id,r.id)=(p_org,(p_payload->>'room_id')::uuid) for share;
  if not found then raise exception 'Choose a classroom in this organization' using errcode='42501'; end if;
  if p_action='list_room_assignments' then
    return (select coalesce(jsonb_agg(jsonb_build_object('child_id',a.child_id,
      'child_name',concat_ws(' ',p.first_name,p.last_name),'household_id',a.household_id,'household_name',h.name)
      order by h.name,p.last_name,p.first_name,p.id),'[]')
    from private.kids_room_assignments a
    join public.households h on (h.organization_id,h.id)=(a.organization_id,a.household_id)
    join public.household_members m on (m.organization_id,m.household_id,m.person_id)=(a.organization_id,a.household_id,a.child_id)
    join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.child_id)
    where (a.organization_id,a.campus_id,a.room_id)=(p_org,room.campus_id,room.id)
      and a.revoked_at is null and m.active and m.relationship='child' and h.status='active');
  end if;
  if household is null or child is null then raise exception 'Select a household and child' using errcode='22023'; end if;

  -- These locks match check-in/arrival so a concurrent revocation and admission cannot both win.
  perform 1 from public.households h where (h.organization_id,h.id)=(p_org,household) for update;
  perform 1 from public.organization_people p where (p.organization_id,p.id)=(p_org,child) for update;
  if private.kids_staff_role(p_org,auth.uid()) is distinct from 'admin' then
    raise exception 'Kids administrator access is required' using errcode='42501'; end if;
  if p_action='revoke_child_from_room' then
    update private.kids_room_assignments a set revoked_by=auth.uid(),revoked_at=clock_timestamp()
    where (a.organization_id,a.campus_id,a.room_id,a.household_id,a.child_id)=(p_org,room.campus_id,room.id,household,child)
      and a.revoked_at is null;
    return 'true'::jsonb;
  end if;
  if not room.assignment_only or not room.active then
    raise exception 'Choose an active assignment-only classroom' using errcode='23514'; end if;
  if not exists(select 1 from public.households h join public.household_members m
    on (m.organization_id,m.household_id)=(h.organization_id,h.id)
    where (h.organization_id,h.id,m.person_id)=(p_org,household,child) and h.status='active'
      and m.active and m.relationship='child') then
    raise exception 'Choose an active child in this household' using errcode='42501'; end if;
  insert into private.kids_room_assignments as a (organization_id,campus_id,room_id,household_id,child_id,assigned_by)
    values(p_org,room.campus_id,room.id,household,child,auth.uid())
    on conflict (organization_id,room_id,household_id,child_id) do update set assigned_by=excluded.assigned_by,
      assigned_at=excluded.assigned_at,revoked_by=null,revoked_at=null where a.revoked_at is not null;
  return 'true'::jsonb;
end
$$;

create function private.kids_checkin_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'slug',o.slug,'name',o.name,'role',g.role)
    order by o.name,o.id),'[]')
  from public.organizations o join private.kids_staff_grants g on g.organization_id=o.id
  where g.user_id=auth.uid() and private.kids_staff_role(o.id,auth.uid()) is not null
$$;

create function private.kids_checkin_staff(p_organization uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  org uuid := p_organization;
  actor_role text := private.kids_staff_role(p_organization,auth.uid());
  station private.kids_stations;
  station_key uuid := nullif(p_payload->>'station_id','')::uuid;
  session_key uuid := nullif(p_payload->>'session_id','')::uuid;
  search_query text := left(btrim(coalesce(p_payload->>'query','')),150);
begin
  if actor_role is null then raise exception 'An active Kids Check-In grant is required' using errcode='42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Enter a check-in request' using errcode='22023'; end if;
  if p_action in ('save_campus','save_room','save_station','save_session','register_child','save_pickup',
    'assign_child_to_room','revoke_child_from_room','list_room_assignments') then
    if actor_role<>'admin' then raise exception 'Kids administrator access is required' using errcode='42501'; end if;
    case p_action
    when 'register_child' then return private.kids_register_child(org,p_payload);
    when 'save_pickup' then return private.kids_save_pickup(org,p_payload);
    when 'assign_child_to_room','revoke_child_from_room','list_room_assignments' then
      return private.kids_manage_room_assignment(org,p_action,p_payload);
    else return private.kids_save_configuration(org,p_action,p_payload);
    end case;
  end if;
  if p_action='bootstrap' then
    if station_key is not null then
      select * into station from private.kids_stations where (organization_id,id)=(org,station_key);
      if not found then raise exception 'This station is unavailable' using errcode='42501'; end if;
    end if;
    return jsonb_build_object('role',actor_role,
      'campuses',(select coalesce(jsonb_agg(to_jsonb(c)-'organization_id' order by c.name,c.id),'[]')
        from private.kids_campuses c where c.organization_id=org),
      'stations',(select coalesce(jsonb_agg(to_jsonb(t)-'organization_id' order by t.name,t.id),'[]')
        from private.kids_stations t where t.organization_id=org),
      'rooms',(select coalesce(jsonb_agg(to_jsonb(r)-'organization_id' order by r.name,r.id),'[]')
        from private.kids_rooms r where r.organization_id=org and (station.campus_id is null or r.campus_id=station.campus_id)),
      'sessions',(select coalesce(jsonb_agg(to_jsonb(s)-'organization_id' order by s.starts_at desc,s.id),'[]')
        from private.kids_sessions s where s.organization_id=org and (station.campus_id is null or s.campus_id=station.campus_id)));
  end if;
  station := private.kids_station_session(org,station_key,session_key);
  perform private.kids_expire(org,session_key);
  case p_action
  when 'search' then return private.kids_search(org,session_key,search_query);
  when 'create_family' then
    if station.mode<>'volunteer' then raise exception 'Use a volunteer station to create families' using errcode='42501'; end if;
    return private.kids_create_family(org,session_key,p_payload);
  when 'check_in' then return private.kids_issue_receipt(org,session_key,station_key,
      (p_payload->>'household_id')::uuid,(p_payload->>'guardian_id')::uuid,p_payload->'children',false);
  when 'roster' then
    return (select coalesce(jsonb_agg(private.kids_attendance_view(org,a.id)||jsonb_build_object(
        'pickup_people',private.kids_pickup_list(org,a.household_id,a.child_id))
        order by r.name,p.last_name,p.first_name,a.id),'[]')
      from private.kids_attendance a join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.child_id)
      join private.kids_rooms r on (r.organization_id,r.id)=(a.organization_id,a.room_id)
      where (a.organization_id,a.session_id)=(org,session_key) and (station.room_id is null or a.room_id=station.room_id));
  when 'checkout' then return private.kids_checkout(org,station,session_key,p_payload);
  when 'print_queue','print_claim','print_release','print_ack','arrival_lookup','arrival_complete' then
    return private.kids_arrival(org,station,session_key,p_action,p_payload);
  else raise exception 'Unknown Kids station action' using errcode='22023';
  end case;
end
$$;

create function private.kids_checkin_set_access(p_organization uuid,p_user uuid,p_role text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_grant private.kids_staff_grants;
begin
  if not private.has_staff_permission(p_organization,'staff.manage') then
    raise exception 'Staff administration access is required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('station','admin','revoke') then
    raise exception 'Choose a Kids access role or revoke access' using errcode='22023'; end if;
  if p_role='revoke' then
    update private.kids_staff_grants set revoked_at=coalesce(revoked_at,clock_timestamp())
      where (organization_id,user_id)=(p_organization,p_user) returning * into current_grant;
  else
    if not private.people_chain_staff_consistent(p_organization,p_user) then
      raise exception 'Use the staff invitation and verified account link first' using errcode='42501'; end if;
    insert into private.kids_staff_grants as g (organization_id,user_id,role,granted_by)
      values(p_organization,p_user,p_role,auth.uid())
      on conflict (organization_id,user_id) do update set role=excluded.role,
        granted_by=case when g.role is distinct from excluded.role or g.revoked_at is not null
          then excluded.granted_by else g.granted_by end,
        granted_at=case when g.role is distinct from excluded.role or g.revoked_at is not null
          then clock_timestamp() else g.granted_at end,revoked_at=null returning * into current_grant;
  end if;
  return to_jsonb(current_grant);
end
$$;

create function public.kids_checkin_context() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.kids_checkin_context() $$;
create function public.kids_checkin_staff(p_organization uuid,p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path = '' as $$ select private.kids_checkin_staff(p_organization,p_action,p_payload) $$;
create function public.kids_checkin_set_access(p_organization uuid,p_user uuid,p_role text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.kids_checkin_set_access(p_organization,p_user,p_role) $$;

revoke all on function private.kids_staff_role(uuid,uuid),private.kids_station_session(uuid,uuid,uuid),
  private.kids_grade(text),private.kids_eligible(uuid,uuid,uuid,date,uuid),private.kids_pickup_status(uuid,uuid,uuid,uuid),
  private.kids_pickup_list(uuid,uuid,uuid),private.kids_attendance_view(uuid,uuid),private.kids_receipt_view(uuid,uuid,boolean),
  private.kids_expire(uuid,uuid),private.kids_require_clearance(uuid,uuid),
  private.kids_issue_receipt(uuid,uuid,uuid,uuid,uuid,jsonb,boolean,text),private.kids_guardian_allowed(uuid,uuid,uuid,uuid),
  private.kids_household_view(uuid,uuid,uuid,uuid),private.kids_search(uuid,uuid,text),private.kids_create_family(uuid,uuid,jsonb),
  private.kids_save_pickup(uuid,jsonb),private.kids_arrival(uuid,private.kids_stations,uuid,text,jsonb),
  private.kids_checkout(uuid,private.kids_stations,uuid,jsonb),private.kids_save_configuration(uuid,text,jsonb),
  private.kids_register_child(uuid,jsonb),private.kids_manage_room_assignment(uuid,text,jsonb),
  private.kids_checkin_context(),private.kids_checkin_staff(uuid,text,jsonb),
  private.kids_checkin_set_access(uuid,uuid,text),public.kids_checkin_context(),public.kids_checkin_staff(uuid,text,jsonb),
  public.kids_checkin_set_access(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function private.kids_checkin_context(),private.kids_checkin_staff(uuid,text,jsonb),
  private.kids_checkin_set_access(uuid,uuid,text),public.kids_checkin_context(),public.kids_checkin_staff(uuid,text,jsonb),
  public.kids_checkin_set_access(uuid,uuid,text) to authenticated;

notify pgrst,'reload schema';
