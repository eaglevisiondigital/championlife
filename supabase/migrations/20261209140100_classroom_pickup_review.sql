create or replace function private.classroom_walkthrough(p_action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  org uuid := (p->>'organization_id')::uuid;
  person uuid := (p->>'person_id')::uuid;
  home uuid := (p->>'household_id')::uuid;
  station private.classroom_stations;
  receipt private.classroom_receipts;
  staff_role text := private.classroom_staff_role(org,actor);
  credential text := btrim(p->>'credential');
  staff_allowed boolean := coalesce(staff_role in ('admin','station'),false);
  color_values text[];
begin
  if actor is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if p_action='settings' and staff_allowed then
    if p ? 'print_enabled' then
      if staff_role<>'admin' then raise exception 'Classroom administrator required' using errcode='42501'; end if;
      insert into private.classroom_security_tag_settings values(org,(p->>'print_enabled')::boolean)
        on conflict(organization_id) do update set print_enabled=excluded.print_enabled;
    end if;
    return jsonb_build_object('print_enabled',coalesce((select print_enabled from private.classroom_security_tag_settings where organization_id=org),false));
  elsif p_action in ('pickup_review','room_staff','roster_colors','reprint_family') then
    if not staff_allowed then raise exception 'Classroom station access required' using errcode='42501'; end if;
    station := private.classroom_station_session(org,(p->>'station_id')::uuid,(p->>'session_id')::uuid);
    if p_action='reprint_family' then
      return (select private.classroom_receipt_view(org,r.id,true) from private.classroom_receipts r
        where (r.organization_id,r.session_id,r.household_id)=(org,(p->>'session_id')::uuid,home)
        and (station.room_id is null or exists(select 1 from private.classroom_attendance a
          where (a.organization_id,a.receipt_id,a.room_id)=(org,r.id,station.room_id)))
        order by r.created_at desc limit 1);
    elsif p_action='roster_colors' then
      return (select coalesce(jsonb_agg(private.classroom_attendance_view(org,a.id) || jsonb_build_object(
        'is_child',person_row.is_child,'colors', coalesce(c.colors,case
          when cardinality(profile.allergies)>0 then array['red']::text[]
          when nullif(btrim(profile.medical_notes),'') is not null then array['blue']::text[]
          else '{}'::text[] end)) order by a.id),'[]'::jsonb)
        from private.classroom_attendance a join public.organization_people person_row
        on (person_row.organization_id,person_row.id)=(a.organization_id,a.participant_id)
        left join private.classroom_person_care c on (c.organization_id,c.person_id)=(a.organization_id,a.participant_id)
        left join private.classroom_participant_profiles profile on (profile.organization_id,profile.person_id)=(a.organization_id,a.participant_id)
        where (a.organization_id,a.session_id)=(org,(p->>'session_id')::uuid) and a.status='checked_in'
        and (station.room_id is null or a.room_id=station.room_id));
    elsif p_action='room_staff' then
      return (select coalesce(jsonb_object_agg(r.id,jsonb_build_object(
        'teacher',(select string_agg(concat_ws(' ',x.first_name,x.last_name),', ' order by x.last_name,x.first_name)
          from private.classroom_teacher_assignments a join public.organization_people x on (x.organization_id,x.id)=(a.organization_id,a.person_id)
          where (a.organization_id,a.room_id,a.role)=(org,r.id,'teacher')),
        'helper',(select string_agg(concat_ws(' ',x.first_name,x.last_name),', ' order by x.last_name,x.first_name)
          from private.classroom_teacher_assignments a join public.organization_people x on (x.organization_id,x.id)=(a.organization_id,a.person_id)
          where (a.organization_id,a.room_id,a.role)=(org,r.id,'main_helper')),
        'check_in',(select string_agg(distinct coalesce(d.display_name,'Parent via app'),', ')
          from private.classroom_attendance a left join public.organization_staff_directory d
            on (d.organization_id,d.user_id)=(a.organization_id,a.checked_in_by)
          where (a.organization_id,a.room_id,a.session_id)=(org,r.id,(p->>'session_id')::uuid) and a.checked_in_at is not null)
      )),'{}'::jsonb) from private.classroom_rooms r where (r.organization_id,r.campus_id)=(org,station.campus_id) and r.active);
    end if;
    if station.mode<>'volunteer' then raise exception 'Use a volunteer pickup station' using errcode='42501'; end if;
    select * into receipt from private.classroom_receipts r
      where (r.organization_id,r.session_id)=(org,(p->>'session_id')::uuid)
      and (r.security_code=upper(credential) or r.scan_token::text=lower(credential));
    if receipt.id is null then raise exception 'No receipt matches this code for the selected session' using errcode='22023'; end if;
    return jsonb_build_object('people',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',x.id,'name',concat_ws(' ',x.first_name,x.last_name),'photo',encode(c.photo,'base64'),
      'participant',exists(select 1 from private.classroom_attendance a where a.receipt_id=receipt.id and a.participant_id=x.id and a.organization_id=org),
      'authorized',not exists(select 1 from private.classroom_attendance a
        where a.receipt_id=receipt.id and a.organization_id=org and
        not private.classroom_checkin_contact_allowed(org,receipt.household_id,a.participant_id,x.id))
      ) order by x.last_name,x.first_name),'[]'::jsonb)
      from public.organization_people x left join private.classroom_person_care c on (c.organization_id,c.person_id)=(x.organization_id,x.id)
      where x.organization_id=org and (
        exists(select 1 from public.household_members m where (m.organization_id,m.household_id,m.person_id)=(org,receipt.household_id,x.id) and m.active)
        or exists(select 1 from private.classroom_pickup_people m join private.classroom_attendance a on (a.organization_id,a.participant_id)=(m.organization_id,m.participant_id) where a.receipt_id=receipt.id and (m.organization_id,m.person_id)=(org,x.id)))));
  end if;

  if not exists(select 1 from public.household_members m where (m.organization_id,m.household_id,m.person_id)=(org,home,person) and m.active)
    or not (staff_allowed or exists(select 1 from private.classroom_family_households(actor,org) f
      join public.household_members m on (m.organization_id,m.household_id)=(f.organization_id,f.household_id)
      where (f.household_id,m.person_id)=(home,person) and m.active
        and (f.checkin_contact_id=person or (f.can_edit and m.relationship='child')))
    or exists(select 1 from private.classroom_room_assignments a join public.household_members m
      on (m.organization_id,m.household_id)=(a.organization_id,a.household_id)
      where (a.organization_id,a.household_id,m.person_id)=(org,home,person) and m.active and a.revoked_at is null
      and (a.participant_id=person or m.relationship='adult') and private.classroom_teacher_access(org,a.room_id,actor))
    or exists(select 1 from private.classroom_attendance a join public.household_members m
      on (m.organization_id,m.household_id)=(a.organization_id,a.household_id)
      where (a.organization_id,a.household_id,m.person_id)=(org,home,person) and m.active and a.status='checked_in'
      and (a.participant_id=person or m.relationship='adult') and private.classroom_teacher_access(org,a.room_id,actor))) then
    raise exception 'This household profile is unavailable' using errcode='42501';
  end if;
  if p_action='profile' then
    return coalesce((select jsonb_build_object('photo',encode(photo,'base64'),'colors',colors)
      from private.classroom_person_care where (organization_id,person_id)=(org,person)), '{}');
  end if;
  if p_action='photo' then
    if p->>'photo' is null or length(p->>'photo')>349528 then raise exception 'Choose an image up to 256 KiB after resizing' using errcode='22023'; end if;
    insert into private.classroom_person_care(organization_id,person_id,photo) values(org,person,decode(p->>'photo','base64'))
      on conflict(organization_id,person_id) do update set photo=excluded.photo;
  elsif p_action='colors' then
    select coalesce(array_agg(distinct color),'{}') into color_values from jsonb_array_elements_text(p->'colors') color;
    insert into private.classroom_person_care(organization_id,person_id,colors) values(org,person,color_values)
      on conflict(organization_id,person_id) do update set colors=excluded.colors;
  else raise exception 'Unknown classroom action' using errcode='22023';
  end if;
  return 'true'::jsonb;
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
  if credential is null or credential !~* '^([0-9a-f]{8}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$' then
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
    where (a.organization_id,a.receipt_id)=(p_organization,batch.id) order by a.id for update;
  if private.classroom_staff_role(p_organization,actor) is null then
    raise exception 'The Classroom Check-In grant is no longer active' using errcode='42501'; end if;
  select count(*)::integer,bool_and(a.status='checked_in'),bool_and(a.status='checked_out')
    into participant_count,all_present,all_checked_out
    from private.classroom_attendance a where (a.organization_id,a.receipt_id)=(p_organization,batch.id);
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
      where (a.organization_id,a.receipt_id)=(p_organization,batch.id) order by p.id for update of p;
    if private.classroom_staff_role(p_organization,actor) is null then
      raise exception 'The Classroom Check-In grant is no longer active' using errcode='42501'; end if;

    -- Recheck the selected contact against every participant under the household lock.
    if exists (select 1 from private.classroom_attendance a
      where (a.organization_id,a.receipt_id)=(p_organization,batch.id)
        and not private.classroom_checkin_contact_allowed(p_organization,batch.household_id,a.participant_id,pickup_person)) then
      batch_state := 'manual_required';
      refusal_reason := 'pickup_not_authorized';
    else
      occurred_at := clock_timestamp();
      with released as (
        update private.classroom_attendance a set status='checked_out',checked_out_at=occurred_at,
          checked_out_by=actor,closed_at=occurred_at,pickup_person_id=pickup_person
        where (a.organization_id,a.receipt_id)=(p_organization,batch.id) and a.status='checked_in'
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
      where (a.organization_id,a.receipt_id)=(p_organization,batch.id)
    )) into result
  from (select (select concat_ws(' ',p.first_name,p.last_name) from public.organization_people p where (p.organization_id,p.id)=(p_organization,pickup_person)) as name) contact;
  return result;
end
$$;

