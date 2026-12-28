create or replace function private.classroom_receipt_view(p_org uuid,p_receipt uuid,p_include_label_logo boolean default false) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',r.id,'session_id',r.session_id,'household_id',r.household_id,
    'security_code',r.security_code,'scan_token',r.scan_token,'print_mode',r.print_mode,
    'created_at',r.created_at,'printed_at',r.printed_at,'labels_collected_at',r.labels_collected_at,
    'checkin_contact_name',concat_ws(' ',g.first_name,g.last_name),'checkin_contact_phone',g.phone,
    'state',case when bool_or(a.status='prechecked') then 'prechecked'
      when bool_or(a.status='checked_in') then 'checked_in'
      when bool_or(a.status='checked_out') then 'checked_out' else 'no_show' end,
    'participants',jsonb_agg(private.classroom_attendance_view(p_org,a.id)
      || case when p_include_label_logo then jsonb_build_object(
        'label_logo',room.label_logo,
        'age_years',coalesce(extract(year from age(private.classroom_campus_local_date(p_org,room.campus_id,s.starts_at),d.birth_date))::int,d.age),
        'service_at',s.starts_at,'time_zone',c.time_zone,
        'teacher',(select string_agg(concat_ws(' ',p.first_name,p.last_name),', ' order by p.last_name,p.first_name)
          from private.classroom_teacher_assignments t join public.organization_people p
          on (p.organization_id,p.id)=(t.organization_id,t.person_id)
          where (t.organization_id,t.room_id,t.role)=(p_org,a.room_id,'teacher'))) else '{}'::jsonb end
      order by a.id))
  from private.classroom_receipts r
  join public.organization_people g on (g.organization_id,g.id)=(r.organization_id,r.checkin_contact_id)
  join private.classroom_attendance a on (a.organization_id,a.receipt_id)=(r.organization_id,r.id)
  join private.classroom_rooms room on (room.organization_id,room.id)=(a.organization_id,a.room_id)
  join private.classroom_sessions s on (s.organization_id,s.id)=(r.organization_id,r.session_id)
  join private.classroom_campuses c on (c.organization_id,c.id)=(room.organization_id,room.campus_id)
  left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(a.organization_id,a.participant_id)
  where (r.organization_id,r.id)=(p_org,p_receipt) and a.removed_before_print_by is null
  group by r.organization_id,r.id,g.organization_id,g.id
$$;

create or replace function private.classroom_attendance_summary(p_organization uuid,p_station uuid,p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  station private.classroom_stations;
  selected private.classroom_sessions;
  local_day date;
  prior_sunday date;
  campus_zone text;
  actor_role text := private.classroom_staff_role(p_organization,auth.uid());
begin
  if actor_role is null or actor_role not in ('station','admin') then
    raise exception 'Active Classroom station access required' using errcode='42501';
  end if;
  select * into station from private.classroom_stations
    where (organization_id,id)=(p_organization,p_station) and mode='classroom';
  if not found then raise exception 'Use a classroom station' using errcode='42501'; end if;
  select * into selected from private.classroom_sessions
    where (organization_id,campus_id,id)=(p_organization,station.campus_id,p_session);
  if not found then raise exception 'Service unavailable at this campus' using errcode='42501'; end if;
  local_day := private.classroom_campus_local_date(p_organization,station.campus_id,selected.starts_at);

  select time_zone into strict campus_zone from private.classroom_campuses
    where (organization_id,id)=(p_organization,station.campus_id);
  prior_sunday := local_day - extract(isodow from local_day)::integer;

  return (
    with service_rows as (
      select id,name,starts_at from private.classroom_sessions
      where (organization_id,campus_id)=(p_organization,station.campus_id)
        and private.classroom_campus_local_date(p_organization,station.campus_id,starts_at)=local_day
    ), prior_services as (
      select id,starts_at from private.classroom_sessions
      where (organization_id,campus_id)=(p_organization,station.campus_id)
        and starts_at >= (prior_sunday::timestamp at time zone campus_zone)
        and starts_at < ((prior_sunday + 1)::timestamp at time zone campus_zone)
    ), prior_arrivals as (
      select a.session_id from private.classroom_attendance a join prior_services s on s.id=a.session_id
      where a.organization_id=p_organization and a.checked_in_at is not null
    ), prior_slot as (
      select id from prior_services where (starts_at at time zone campus_zone)::time =
        (selected.starts_at at time zone campus_zone)::time
    ), attendance as (
      select a.*,coalesce(cardinality(profile.allergies)>0 or 'red'=any(care.colors),false) as allergy
      from private.classroom_attendance a join service_rows s on s.id=a.session_id
      left join private.classroom_participant_profiles profile
        on (profile.organization_id,profile.person_id)=(a.organization_id,a.participant_id)
      left join private.classroom_person_care care
        on (care.organization_id,care.person_id)=(a.organization_id,a.participant_id)
      where a.organization_id=p_organization and a.removed_before_print_by is null
    ), arrivals as (
      select a.*, exists(select 1 from private.classroom_audit event
        where (event.organization_id,event.attendance_id,event.event_type)=(p_organization,a.id,'prechecked')) as app_precheck
      from attendance a where checked_in_at is not null
    ), first_visits as (
      -- A household counts once on its first local service day across the church.
      select distinct a.household_id from arrivals a
      where not exists (
        select 1 from private.classroom_attendance earlier
        join private.classroom_sessions s on (s.organization_id,s.id)=(earlier.organization_id,earlier.session_id)
        where (earlier.organization_id,earlier.household_id)=(p_organization,a.household_id)
          and earlier.checked_in_at is not null
          and private.classroom_campus_local_date(p_organization,s.campus_id,s.starts_at)<local_day
      )
    ), changes as (
      -- Sum simultaneous arrivals and departures before taking the high point.
      select room_id,checked_in_at as at_time,1 as delta from arrivals
      union all
      select room_id,checked_out_at,-1 from arrivals where checked_out_at is not null
    ), occupancy as (
      select room_id,sum(sum(delta)) over (partition by room_id order by at_time) as present
      from changes group by room_id,at_time
    ), live_rooms as (
      select r.id,r.name,r.capacity,count(a.id) filter(where a.status='checked_in') as checked_in,
        count(a.id) filter(where a.status='checked_out') as picked_up,
        count(a.id) filter(where a.status='prechecked') as expected,
        count(a.id) filter(where a.status='checked_in' and a.allergy) as allergies
      from private.classroom_rooms r left join attendance a on a.room_id=r.id and a.session_id=p_session
      where (r.organization_id,r.campus_id)=(p_organization,station.campus_id) and r.active
      group by r.id,r.name,r.capacity
    )
    select jsonb_build_object(
      'date',local_day,
      'prior_sunday',prior_sunday,
      'prior_service_check_ins',case when exists(select 1 from prior_slot)
        then (select count(*) from prior_arrivals a join prior_slot s on s.id=a.session_id) end,
      'service_first_time_families',(select count(distinct a.household_id) from arrivals a
        join first_visits f using(household_id) where a.session_id=p_session),
      'service_check_ins',(select count(*) from arrivals where session_id=p_session),
      'room',(select to_jsonb(r) from live_rooms r where r.id=station.room_id),
      'checked_in',(select count(*) from attendance where session_id=p_session and status='checked_in'),
      'rooms',(select coalesce(jsonb_agg(to_jsonb(r) order by r.name,r.id),'[]') from live_rooms r),
      'report',jsonb_build_object(
        'check_ins',(select count(*) from arrivals),
        'prior_sunday_check_ins',case when exists(select 1 from prior_services)
          then (select count(*) from prior_arrivals) end,
        'first_time_families',(select count(*) from first_visits),
        'families',(select count(distinct household_id) from arrivals),
        'prechecked',(select count(*) from arrivals where app_precheck),
        'services',(select jsonb_agg(jsonb_build_object('name',s.name,'check_ins',
          (select count(*) from arrivals a where a.session_id=s.id)) order by s.starts_at,s.id) from service_rows s),
        'rooms',(select coalesce(jsonb_agg(jsonb_build_object('name',r.name,'capacity',r.capacity,
          'check_ins',(select count(*) from arrivals a where a.room_id=r.id),
          'allergies',(select count(*) from arrivals a where a.room_id=r.id and a.allergy),
          'peak',coalesce((select max(o.present) from occupancy o where o.room_id=r.id),0)
        ) order by r.name,r.id),'[]') from private.classroom_rooms r
          where (r.organization_id,r.campus_id)=(p_organization,station.campus_id)
            and (r.active or exists(select 1 from arrivals a where a.room_id=r.id)))
      )
    )
  );
end
$$;

-- Keep the current eight-character default. A church may choose a longer
-- code for future tags. Existing tags still work after a settings change.
alter table private.classroom_security_tag_settings
  add column code_length integer not null default 8 check (code_length in (8,12));
alter table private.classroom_receipts drop constraint classroom_receipts_security_code_check,
  add constraint classroom_receipts_security_code_check check (security_code ~ '^([0-9A-F]{8}|[0-9A-F]{12})$');

create or replace function private.classroom_issue_receipt(p_org uuid,p_session uuid,p_station uuid,p_household uuid,
  p_contact uuid,p_participants jsonb,p_precheck boolean,p_print_mode text default null) returns jsonb
language plpgsql set search_path = '' as $$
declare
  s private.classroom_sessions;
  station private.classroom_stations;
  selection record;
  result uuid := gen_random_uuid();
  label_guardian uuid;
  code_size integer;
  printed text;
  event_time timestamptz := clock_timestamp();
begin
  select * into s from private.classroom_sessions where (organization_id,id)=(p_org,p_session) for share;
  if not found or event_time < s.starts_at-make_interval(mins => s.opens_minutes_before) or event_time >= s.ends_at
  then raise exception 'This check-in window is closed' using errcode='23514'; end if;
  if not p_precheck then station := private.classroom_station_session(p_org,p_station,p_session); end if;
  if jsonb_typeof(p_participants) is distinct from 'array' or jsonb_array_length(p_participants) not between 1 and 20
    or (select count(distinct participant_id) from jsonb_to_recordset(p_participants) as c(participant_id uuid)) <> jsonb_array_length(p_participants)
  then raise exception 'Select each participant once and confirm a room' using errcode='22023'; end if;
  perform 1 from public.households where (organization_id,id)=(p_org,p_household) and status='active' for update;
  if not found then raise exception 'This household is unavailable' using errcode='42501'; end if;
  perform private.classroom_expire(p_org);
  printed := case when p_precheck then private.classroom_tag_mode(p_org) else 'arrival' end;
  for selection in select * from jsonb_to_recordset(p_participants) as c(participant_id uuid,room_id uuid) order by participant_id loop
    perform 1 from public.organization_people where (organization_id,id)=(p_org,selection.participant_id) for update;
    if not exists(select 1 from public.household_members m where (m.organization_id,m.household_id,m.person_id)=
      (p_org,p_household,selection.participant_id) and m.active)
    then raise exception 'Check in an active participant of this household' using errcode='42501'; end if;
    if not coalesce(private.classroom_pickup_status(p_org,p_household,selection.participant_id,p_contact) in ('household_adult','trusted'),false)
    then raise exception 'This contact is not authorized to check in the selected participant' using errcode='42501'; end if;
    if not exists(select 1 from private.classroom_rooms r where (r.organization_id,r.campus_id,r.id)=(p_org,s.campus_id,selection.room_id))
      or (station.room_id is not null and station.room_id is distinct from selection.room_id)
      or not private.classroom_eligible(p_org,selection.room_id,selection.participant_id,
        private.classroom_campus_local_date(p_org,s.campus_id,s.starts_at),p_household)
    then raise exception 'This participant does not meet the selected room eligibility rules' using errcode='23514'; end if;
    if not p_precheck then perform private.classroom_require_clearance(p_org,selection.room_id); end if;
    if exists(select 1 from private.classroom_attendance a where (a.organization_id,a.participant_id)=(p_org,selection.participant_id)
      and a.status in ('prechecked','checked_in'))
    then raise exception 'This participant already has an open check-in' using errcode='23505'; end if;
  end loop;
  -- An authorized drop-off may be separate from the preferred contact on the label.
  select m.person_id into label_guardian from public.household_members m join public.organization_people p
    on (p.organization_id,p.id)=(m.organization_id,m.person_id)
  where (m.organization_id,m.household_id)=(p_org,p_household) and m.active and m.relationship='adult'
    and not exists(select 1 from jsonb_to_recordset(p_participants) c(participant_id uuid)
      where private.classroom_pickup_status(p_org,p_household,c.participant_id,m.person_id) is distinct from 'household_adult')
  order by (m.person_id is distinct from p_contact),m.is_family_manager desc,(p.phone is null),m.person_id limit 1;
  event_time := clock_timestamp();
  if event_time >= s.ends_at then raise exception 'This check-in window is closed' using errcode='23514'; end if;
  select code_length into code_size from private.classroom_security_tag_settings where organization_id=p_org;
  loop
    insert into private.classroom_receipts(organization_id,id,session_id,household_id,checkin_contact_id,dropoff_person_id,security_code,
      print_mode,created_by,labels_collected_at)
    values (p_org,result,p_session,p_household,coalesce(label_guardian,p_contact),p_contact,
      upper(left(replace(gen_random_uuid()::text,'-',''),coalesce(code_size,8))),printed,
      auth.uid(),case when not p_precheck then event_time end)
    on conflict (organization_id,security_code) do nothing;
    exit when found;
  end loop;
  with checked_in_people as (
    insert into private.classroom_attendance(organization_id,receipt_id,session_id,household_id,participant_id,room_id,
      status,checked_in_at,checked_in_by)
    select p_org,result,p_session,p_household,c.participant_id,c.room_id,
      case when p_precheck then 'prechecked' else 'checked_in' end,
      case when not p_precheck then event_time end,case when not p_precheck then auth.uid() end
    from jsonb_to_recordset(p_participants) as c(participant_id uuid,room_id uuid)
    returning organization_id,id,status
  ) insert into private.classroom_audit (organization_id,attendance_id,actor,event_type,station_id,occurred_at)
    select organization_id,id,auth.uid(),status,p_station,event_time from checked_in_people;
  return private.classroom_receipt_view(p_org,result,not p_precheck);
end
$$;

create or replace function private.classroom_checkout_family(p_organization uuid,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  station private.classroom_stations;
  station_key uuid;
  session_key uuid;
  credential text;
  batch private.classroom_receipts;
  pickup_person uuid;
  all_present boolean;
  all_checked_out boolean;
  participant_count integer;
  released_count integer := 0;
  batch_state text;
  refusal_reason text;
  occurred_at timestamptz;
  result jsonb;
begin
  if private.classroom_staff_role(p_organization,actor) is null then
    raise exception 'An active Classroom Check-In grant is required' using errcode='42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Enter a family checkout request' using errcode='22023'; end if;
  station_key := nullif(p_payload->>'station_id','')::uuid;
  session_key := nullif(p_payload->>'session_id','')::uuid;
  credential := btrim(p_payload->>'credential');
  station := private.classroom_station_session(p_organization,station_key,session_key);
  if station.mode is distinct from 'volunteer' then
    raise exception 'Family scan checkout is available at the volunteer desk' using errcode='42501'; end if;
  if credential is null or credential !~* '^([0-9a-f]{8}|[0-9a-f]{12}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$' then
    raise exception 'The security code or scan does not match this session' using errcode='42501'; end if;

  -- The receipt lock serializes family scans and arrivals. Individual checkout
  -- locks attendance before the household, so follow that order here as well.
  select r.* into batch from private.classroom_receipts r
  where (r.organization_id,r.session_id)=(p_organization,session_key)
    and (upper(credential)=r.security_code or lower(credential)=r.scan_token::text)
  for update;
  if not found then raise exception 'The security code or scan does not match this session' using errcode='42501'; end if;
  pickup_person := coalesce(nullif(p_payload->>'pickup_person_id','')::uuid,batch.dropoff_person_id);
  perform 1 from private.classroom_attendance a
    where (a.organization_id,a.receipt_id)=(p_organization,batch.id) and a.removed_before_print_by is null order by a.id for update;
  if private.classroom_staff_role(p_organization,actor) is null then
    raise exception 'The Classroom Check-In grant is no longer active' using errcode='42501'; end if;
  select count(*)::integer,bool_and(a.status='checked_in'),bool_and(a.status='checked_out')
    into participant_count,all_present,all_checked_out
    from private.classroom_attendance a where (a.organization_id,a.receipt_id)=(p_organization,batch.id) and a.removed_before_print_by is null;
  if participant_count=0 then raise exception 'No attendance matches this receipt' using errcode='42501'; end if;

  if all_checked_out then
    batch_state := 'already_checked_out';
  elsif not all_present then
    batch_state := 'manual_required';
    refusal_reason := 'not_all_present';
  else
    perform 1 from public.households h where (h.organization_id,h.id)=(p_organization,batch.household_id) for update;
    perform 1 from public.organization_people p join private.classroom_attendance a
      on (a.organization_id,a.participant_id)=(p.organization_id,p.id)
      where (a.organization_id,a.receipt_id)=(p_organization,batch.id) and a.removed_before_print_by is null order by p.id for update of p;
    if private.classroom_staff_role(p_organization,actor) is null then
      raise exception 'The Classroom Check-In grant is no longer active' using errcode='42501'; end if;

    -- Recheck the selected contact against every participant under the household lock.
    if exists (select 1 from private.classroom_attendance a
      where (a.organization_id,a.receipt_id)=(p_organization,batch.id) and a.removed_before_print_by is null
        and not private.classroom_checkin_contact_allowed(p_organization,batch.household_id,a.participant_id,pickup_person)) then
      batch_state := 'manual_required';
      refusal_reason := 'pickup_not_authorized';
    else
      occurred_at := clock_timestamp();
      with released as (
        update private.classroom_attendance a set status='checked_out',checked_out_at=occurred_at,
          checked_out_by=actor,closed_at=occurred_at,pickup_person_id=pickup_person
        where (a.organization_id,a.receipt_id)=(p_organization,batch.id) and a.removed_before_print_by is null and a.status='checked_in'
        returning a.organization_id,a.id
      ) insert into private.classroom_audit(organization_id,attendance_id,actor,event_type,station_id,occurred_at)
        select released.organization_id,released.id,actor,'checked_out',station.id,occurred_at from released;
      get diagnostics released_count=row_count;
      if released_count<>participant_count then
        raise exception 'The receipt changed. Scan again.' using errcode='40001'; end if;
      batch_state := 'checked_out';
    end if;
  end if;

  select jsonb_build_object('receipt_id',batch.id,'state',batch_state,'reason',refusal_reason,
    'released_count',released_count,'pickup_contact_name',contact.name,
    'participants',(
      select jsonb_agg(jsonb_build_object('id',a.id,'participant_id',a.participant_id,'status',a.status,
        'name',concat_ws(' ',p.first_name,p.last_name),'room_id',room.id,'room_name',room.name)
        order by room.name,p.last_name,p.first_name,a.id)
      from private.classroom_attendance a
      join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
      join private.classroom_rooms room on (room.organization_id,room.id)=(a.organization_id,a.room_id)
      where (a.organization_id,a.receipt_id)=(p_organization,batch.id) and a.removed_before_print_by is null
    )) into result
  from (select (select concat_ws(' ',p.first_name,p.last_name) from public.organization_people p where (p.organization_id,p.id)=(p_organization,pickup_person)) as name) contact;
  return result;
end
$$;
