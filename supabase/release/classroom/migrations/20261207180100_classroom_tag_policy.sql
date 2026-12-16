-- The organization selects the tag behavior for new app pre-check-ins.
-- Existing receipts keep their original mode, including pending print batches.
create table private.classroom_tag_policies (
  organization_id uuid primary key references public.organizations(id),
  mode text not null check (mode in ('arrival','immediate')),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default clock_timestamp()
);
alter table private.classroom_tag_policies enable row level security;
revoke all on private.classroom_tag_policies from public, anon, authenticated, service_role;

create function private.classroom_tag_mode(p_organization uuid) returns text
language sql stable set search_path = '' as $$
  select coalesce((select mode from private.classroom_tag_policies where organization_id=p_organization), 'arrival')
$$;

create function private.classroom_checkin_tag_policy(p_organization uuid,p_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if private.classroom_staff_role(p_organization,auth.uid()) is distinct from 'admin' then
    raise exception 'Classroom administrator access is required' using errcode='42501';
  end if;
  if p_mode is not null then
    if p_mode not in ('arrival','immediate') then
      raise exception 'Choose automatic printing at app pre-check-in or printing after an arrival scan' using errcode='22023';
    end if;
    insert into private.classroom_tag_policies(organization_id,mode,updated_by)
    values(p_organization,p_mode,auth.uid())
    on conflict (organization_id) do update set mode=excluded.mode,updated_by=excluded.updated_by,updated_at=clock_timestamp();
  end if;
  return jsonb_build_object('mode',private.classroom_tag_mode(p_organization));
end
$$;

create function public.classroom_checkin_tag_policy(p_organization uuid,p_mode text default null) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.classroom_checkin_tag_policy(p_organization,p_mode)
$$;

revoke all on function private.classroom_tag_mode(uuid), private.classroom_checkin_tag_policy(uuid,text),
  public.classroom_checkin_tag_policy(uuid,text) from public, anon, authenticated, service_role;
grant execute on function private.classroom_checkin_tag_policy(uuid,text),
  public.classroom_checkin_tag_policy(uuid,text) to authenticated;

-- Keep the older RPC signature callable while the tenant policy replaces the client print-mode hint.
create or replace function private.classroom_issue_receipt(p_org uuid,p_session uuid,p_station uuid,p_household uuid,
  p_contact uuid,p_participants jsonb,p_precheck boolean,p_print_mode text default null) returns jsonb
language plpgsql set search_path = '' as $$
declare
  s private.classroom_sessions;
  station private.classroom_stations;
  selection record;
  result uuid := gen_random_uuid();
  label_guardian uuid;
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
  loop
    insert into private.classroom_receipts(organization_id,id,session_id,household_id,checkin_contact_id,dropoff_person_id,security_code,
      print_mode,created_by,labels_collected_at)
    values (p_org,result,p_session,p_household,coalesce(label_guardian,p_contact),p_contact,
      upper(left(gen_random_uuid()::text,8)),printed,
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

notify pgrst, 'reload schema';
