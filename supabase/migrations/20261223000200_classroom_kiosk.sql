-- A tablet receives only a station capability. It has no staff login. The
-- sponsoring staff grant is rechecked on every request, including arrival.
create table private.classroom_kiosks (
  organization_id uuid not null,
  station_id uuid not null,
  session_id uuid not null,
  room_id uuid,
  issued_by uuid not null references auth.users(id),
  issued_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  code_until timestamptz not null,
  code_prefix text,
  code_hash bytea unique,
  token_hash bytea unique,
  failed_attempts integer not null default 0,
  last_failure timestamptz,
  review_hash bytea,
  reviewed_at timestamptz,
  primary key (organization_id,station_id),
  foreign key (organization_id,station_id) references private.classroom_stations(organization_id,id),
  foreign key (organization_id,session_id) references private.classroom_sessions(organization_id,id),
  check ((code_hash is null) <> (token_hash is null))
);
alter table private.classroom_kiosks enable row level security;
revoke all on private.classroom_kiosks from public,anon,authenticated,service_role;
alter table private.classroom_audit add column via_kiosk boolean not null default false;

-- Share the original clearance and arrival checks with the staff desk. Only
-- internal callers can supply the actor. The staff signatures still use auth.uid().
create function private.classroom_require_clearance(p_org uuid,p_room uuid,p_actor uuid) returns void
language plpgsql stable set search_path = '' as $$
begin
  if exists(select 1 from private.classroom_rooms r where (r.organization_id,r.id)=(p_org,p_room)
    and r.requires_background_check and not exists(select 1 from public.organization_staff_directory d
      join private.person_serving_background_checks b on (b.organization_id,b.person_id)=(d.organization_id,d.person_id)
      where (d.organization_id,d.user_id)=(p_org,p_actor) and b.area=r.background_check_area and b.passed))
  then raise exception 'This room requires a cleared background check' using errcode='42501'; end if;
end
$$;

create or replace function private.classroom_require_clearance(p_org uuid,p_room uuid) returns void
language sql stable set search_path = '' as $$
  select private.classroom_require_clearance(p_org,p_room,auth.uid())
$$;

create function private.classroom_arrival(p_org uuid,p_station private.classroom_stations,p_session uuid,p_action text,p_payload jsonb,p_actor uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare
  batch private.classroom_receipts;
  session_end timestamptz;
  child_record record;
  credential text := btrim(p_payload->>'credential');
  receipt uuid := nullif(p_payload->>'receipt_id','')::uuid;
  claim uuid := nullif(p_payload->>'claim_token','')::uuid;
  event_time timestamptz := clock_timestamp();
begin
  if p_station.mode <> 'volunteer' then raise exception 'Use the arrival desk for labels' using errcode='42501'; end if;
  if p_action='print_queue' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'participants',(
        select jsonb_agg(jsonb_build_object('name',concat_ws(' ',p.first_name,p.last_name)) order by a.id)
        from private.classroom_attendance a join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
        where (a.organization_id,a.receipt_id)=(p_org,r.id) and a.status='prechecked'
      )) order by r.created_at,r.id),'[]')
      from private.classroom_receipts r
      where (r.organization_id,r.session_id)=(p_org,p_session) and r.print_mode='immediate'
        and r.printed_at is null and r.labels_collected_at is null
        and (r.print_claim_token is null or r.print_claim_expires_at <= event_time
          or (r.print_claim_token,r.print_claimed_by)=(claim,p_actor))
        and exists(select 1 from private.classroom_attendance a where (a.organization_id,a.receipt_id)=(p_org,r.id) and a.status='prechecked'));
  end if;
  if p_action in ('print_claim','print_release') and (receipt is null or claim is null) then
    raise exception 'Select the label batch from this browser' using errcode='22023';
  end if;
  if p_action='print_claim' then
    -- PostgreSQL rechecks the claim predicate after a concurrent update to the receipt.
    update private.classroom_receipts r set print_claim_token=claim,print_claimed_by=p_actor,
      print_claim_expires_at=clock_timestamp()+interval '2 minutes'
    where (r.organization_id,r.session_id,r.id)=(p_org,p_session,receipt) and r.print_mode='immediate'
      and r.printed_at is null and r.labels_collected_at is null
      and (r.print_claim_token is null or r.print_claim_expires_at <= clock_timestamp()
        or (r.print_claim_token,r.print_claimed_by)=(claim,p_actor))
      and exists(select 1 from private.classroom_attendance a where (a.organization_id,a.receipt_id)=(p_org,r.id) and a.status='prechecked');
    if not found then return null; end if;
    return private.classroom_receipt_view(p_org,receipt,true);
  end if;
  if p_action='print_release' then
    update private.classroom_receipts r set print_claim_token=null,print_claimed_by=null,print_claim_expires_at=null
    where (r.organization_id,r.session_id,r.id)=(p_org,p_session,receipt)
      and (r.print_claim_token,r.print_claimed_by)=(claim,p_actor) and r.printed_at is null;
    return to_jsonb(found);
  end if;
  if p_action='print_ack' and receipt is null then raise exception 'Select the label batch' using errcode='22023'; end if;
  select r.* into batch from private.classroom_receipts r
  where (r.organization_id,r.session_id)=(p_org,p_session) and (receipt is null or r.id=receipt)
    and ((p_action='print_ack' and r.print_mode='immediate')
      or upper(credential)=r.security_code or lower(credential)=r.scan_token::text)
    and r.labels_collected_at is null
    and exists(select 1 from private.classroom_attendance a where (a.organization_id,a.receipt_id)=(p_org,r.id) and a.status='prechecked')
    for update;
  if not found and p_action='kiosk_lookup' then return null; end if;
  if not found then raise exception 'No incoming check-in matches that receipt' using errcode='42501'; end if;
  if p_action='arrival_lookup' then return private.classroom_receipt_view(p_org,batch.id,true); end if;
  if p_action='print_ack' then
    -- A late confirmation is safe while the claim is still ours. If the lease
    -- expired and another browser has taken it, only that browser may confirm.
    if batch.print_mode='immediate' and (claim is null or (batch.print_claim_token,batch.print_claimed_by)
      is distinct from (claim,p_actor)) then
      raise exception 'This browser no longer holds the label batch' using errcode='42501';
    end if;
    update private.classroom_receipts set printed_at=coalesce(printed_at,clock_timestamp())
      where (organization_id,id)=(p_org,batch.id);
    return private.classroom_receipt_view(p_org,batch.id,true);
  end if;
  -- Staff may inspect a receipt to resolve a problem. A family tablet must
  -- pass every arrival check before seeing any part of a pre-checked batch.
  if p_action='arrival_complete' and batch.printed_at is null and batch.print_mode='immediate' then
    raise exception 'Confirm label printing before recording pickup' using errcode='23514';
  end if;
  select s.ends_at into session_end from private.classroom_sessions s
    where (s.organization_id,s.id)=(p_org,p_session) for share;
  if session_end <= clock_timestamp() then raise exception 'This check-in window is closed' using errcode='23514'; end if;
  perform 1 from public.households where (organization_id,id)=(p_org,batch.household_id) for update;
  if private.classroom_staff_role(p_org,p_actor) is null then
    raise exception 'The Classroom Check-In grant is no longer active' using errcode='42501'; end if;
  for child_record in select a.participant_id,a.room_id,s.campus_id,s.starts_at from private.classroom_attendance a
    join private.classroom_sessions s on (s.organization_id,s.id)=(a.organization_id,a.session_id)
    where (a.organization_id,a.receipt_id)=(p_org,batch.id) and a.status='prechecked' order by a.participant_id
  loop
    perform 1 from public.organization_people where (organization_id,id)=(p_org,child_record.participant_id) for update;
    perform private.classroom_require_clearance(p_org,child_record.room_id,p_actor);
    if not exists(select 1 from public.household_members m join public.households h
      on (h.organization_id,h.id)=(m.organization_id,m.household_id)
      where (m.organization_id,m.household_id,m.person_id)=(p_org,batch.household_id,child_record.participant_id)
        and m.active and h.status='active')
      or not private.classroom_checkin_contact_allowed(p_org,batch.household_id,child_record.participant_id,batch.dropoff_person_id) then
      raise exception 'The contact is no longer authorized for this participant' using errcode='42501'; end if;
    if not private.classroom_eligible(p_org,child_record.room_id,child_record.participant_id,
      private.classroom_campus_local_date(p_org,child_record.campus_id,child_record.starts_at),batch.household_id)
    then raise exception 'This participant no longer meets the selected room eligibility rules' using errcode='23514'; end if;
  end loop;
  event_time := clock_timestamp();
  if event_time >= session_end then raise exception 'This check-in window is closed' using errcode='23514'; end if;
  if p_action='kiosk_lookup' then return private.classroom_receipt_view(p_org,batch.id,true); end if;
  if p_action is distinct from 'arrival_complete' then raise exception 'Unknown arrival action' using errcode='22023'; end if;
  with arrived as (
    update private.classroom_attendance set status='checked_in',checked_in_at=event_time,checked_in_by=p_actor
    where (organization_id,receipt_id)=(p_org,batch.id) and status='prechecked'
    returning organization_id,id
  ) insert into private.classroom_audit(organization_id,attendance_id,actor,event_type,station_id,occurred_at,via_kiosk)
    select organization_id,id,p_actor,'checked_in',p_station.id,event_time,p_actor is distinct from auth.uid() from arrived;
  if not found then raise exception 'This receipt no longer has expected participants' using errcode='23514'; end if;
  update private.classroom_receipts set printed_at=coalesce(printed_at,event_time),labels_collected_at=event_time
    where (organization_id,id)=(p_org,batch.id);
  return private.classroom_receipt_view(p_org,batch.id,true);
end
$$;

create or replace function private.classroom_arrival(p_org uuid,p_station private.classroom_stations,
  p_session uuid,p_action text,p_payload jsonb) returns jsonb
language sql set search_path = '' as $$
  select private.classroom_arrival(p_org,p_station,p_session,p_action,p_payload,auth.uid())
$$;

revoke all on function private.classroom_require_clearance(uuid,uuid,uuid),
  private.classroom_arrival(uuid,private.classroom_stations,uuid,text,jsonb,uuid)
  from public,anon,authenticated,service_role;

create function private.classroom_kiosk_pair(p_organization uuid,p_station uuid,p_session uuid,p_revoke boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  station private.classroom_stations;
  service private.classroom_sessions;
  code text;
  deadline timestamptz;
begin
  if private.classroom_staff_role(p_organization,auth.uid()) is null then
    raise exception 'Sign in with station access.' using errcode='42501';
  end if;
  if p_revoke then
    delete from private.classroom_kiosks
      where (organization_id,station_id,session_id)=(p_organization,p_station,p_session);
    return jsonb_build_object('revoked',true);
  end if;
  station := private.classroom_station_session(p_organization,p_station,p_session);
  if station.room_id is not null then
    perform private.classroom_require_clearance(p_organization,station.room_id);
    if not exists(select 1 from private.classroom_rooms
      where (organization_id,id)=(p_organization,station.room_id) and active) then
      raise exception 'Choose an active classroom.' using errcode='23514';
    end if;
  end if;
  select * into service from private.classroom_sessions where (organization_id,id)=(p_organization,p_session);
  if clock_timestamp() < service.starts_at-make_interval(mins => service.opens_minutes_before)
    or clock_timestamp() >= service.ends_at then
    raise exception 'Choose an open check-in session.' using errcode='23514';
  end if;
  -- The first 48 bits of a random UUID contain no version or variant bits.
  code := lpad(((('x'||left(replace(gen_random_uuid()::text,'-',''),12))::bit(48)::bigint)
    % 10000000000)::text,10,'0');
  deadline := least(clock_timestamp()+interval '5 minutes',service.ends_at);
  insert into private.classroom_kiosks
    (organization_id,station_id,session_id,room_id,issued_by,expires_at,code_until,code_prefix,code_hash)
    values (p_organization,p_station,p_session,station.room_id,auth.uid(),service.ends_at,deadline,
      left(code,4),sha256(convert_to(code,'UTF8')))
    on conflict (organization_id,station_id) do update set
      session_id=excluded.session_id,room_id=excluded.room_id,issued_by=excluded.issued_by,
      issued_at=excluded.issued_at,expires_at=excluded.expires_at,code_until=excluded.code_until,
      code_prefix=excluded.code_prefix,code_hash=excluded.code_hash,token_hash=null,
      failed_attempts=0,last_failure=null,review_hash=null,reviewed_at=null;
  return jsonb_build_object('code',code,'expires_at',deadline);
end
$$;

create function public.classroom_kiosk_pair(p_organization uuid,p_station uuid,p_session uuid,p_revoke boolean default false)
returns jsonb language sql security invoker set search_path='' as $$
  select private.classroom_kiosk_pair(p_organization,p_station,p_session,p_revoke)
$$;
revoke all on function private.classroom_kiosk_pair(uuid,uuid,uuid,boolean),
  public.classroom_kiosk_pair(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function private.classroom_kiosk_pair(uuid,uuid,uuid,boolean),
  public.classroom_kiosk_pair(uuid,uuid,uuid,boolean) to authenticated;

-- anon has no access to the private schema. Keep this boundary narrow: no
-- client-supplied organization, room, station, staff identity or arbitrary action.
create function public.classroom_kiosk(p_action text,p_key text,p_credential text default null,
  p_labels_collected boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  kiosk private.classroom_kiosks;
  station private.classroom_stations;
  service private.classroom_sessions;
  org uuid;
  slug text;
  room_name text;
  token text;
  response jsonb;
  receipt jsonb;
  fingerprint bytea;
  credential text := btrim(p_credential);
  invalid_receipt constant jsonb := '{"error":{"code":"22023","message":"Check the security code or ask a volunteer."}}';
begin
  if p_action = 'pair' and p_key ~ '^[0-9]{10}$' then
    select * into kiosk from private.classroom_kiosks
      where code_hash=sha256(convert_to(p_key,'UTF8')) and code_until>clock_timestamp() and failed_attempts<6
      for update;
    if not found then
      -- Limit guesses for each live code. Returning a generic denial commits
      -- the attempt counter, unlike raising an exception.
      update private.classroom_kiosks set failed_attempts=failed_attempts+1
        where code_prefix=left(p_key,4) and code_until>clock_timestamp() and failed_attempts<6;
      return '{"error":{"code":"42501","message":"Ask for a new station code."}}'::jsonb;
    end if;
  elsif p_action in ('status','lookup','complete','sign_out') and length(p_key)=36 then
    select * into kiosk from private.classroom_kiosks where token_hash=sha256(convert_to(p_key,'UTF8')) for update;
  end if;
  org := kiosk.organization_id;
  if org is null then raise exception 'Sign in to this station.' using errcode='42501'; end if;
  if p_action='sign_out' then
    delete from private.classroom_kiosks where (organization_id,station_id)=(org,kiosk.station_id);
    return jsonb_build_object('signed_out',true);
  end if;

  select * into station from private.classroom_stations where (organization_id,id)=(org,kiosk.station_id) for share;
  select * into service from private.classroom_sessions where (organization_id,id)=(org,kiosk.session_id) for share;
  if station.room_id is distinct from kiosk.room_id or station.campus_id<>service.campus_id
    or clock_timestamp() < service.starts_at-make_interval(mins => service.opens_minutes_before)
    or clock_timestamp() >= least(kiosk.expires_at,service.ends_at)
    or private.classroom_staff_role(org,kiosk.issued_by) is null
    or not exists(select 1 from private.classroom_staff_grants
      where (organization_id,user_id)=(org,kiosk.issued_by) and granted_at<=kiosk.issued_at and revoked_at is null for share)
  then raise exception 'Ask a volunteer to reopen this station.' using errcode='42501'; end if;
  select o.slug into slug from public.organizations o where o.id=org;
  if p_action in ('pair','status') then
    response := jsonb_build_object('station_name',station.name,'session_name',service.name,'slug',slug,
      'ends_at',least(kiosk.expires_at,service.ends_at),'mode',case when station.mode='volunteer' then 'family' else 'classroom' end);
    if station.mode='classroom' then
      select r.name into room_name from private.classroom_rooms r where (r.organization_id,r.id)=(org,kiosk.room_id) and r.active;
      if not found then raise exception 'This room is closed.' using errcode='42501'; end if;
      perform private.classroom_require_clearance(org,kiosk.room_id,kiosk.issued_by);
      response := response || jsonb_build_object('room_name',room_name,'checked_in_count',(
        select count(*) from private.classroom_attendance a
        where (a.organization_id,a.session_id,a.room_id)=(org,kiosk.session_id,kiosk.room_id) and a.status='checked_in'));
    end if;
    if p_action='pair' then
      token := gen_random_uuid()::text;
      update private.classroom_kiosks set token_hash=sha256(convert_to(token,'UTF8')),code_hash=null,
        code_prefix=null,failed_attempts=0
        where (organization_id,station_id)=(org,kiosk.station_id) and code_until>clock_timestamp();
      if not found then raise exception 'The station code expired.' using errcode='42501'; end if;
      response := response || jsonb_build_object('token',token);
    end if;
    return response;
  end if;

  if station.mode<>'volunteer' or p_action not in ('lookup','complete') then
    raise exception 'Use the family station.' using errcode='42501';
  end if;
  if credential is null or credential !~* '^([0-9a-f]{8}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$'
    or (kiosk.failed_attempts>=6 and kiosk.last_failure>clock_timestamp()-interval '1 minute') then
    return invalid_receipt;
  end if;
  begin
    receipt := private.classroom_arrival(org,station,kiosk.session_id,'kiosk_lookup',
      jsonb_build_object('credential',credential),kiosk.issued_by);
  exception when insufficient_privilege or check_violation then
    raise exception 'Ask a volunteer to help with this check-in.' using errcode='23514';
  end;
  if receipt is null then
    update private.classroom_kiosks set last_failure=clock_timestamp(),review_hash=null,reviewed_at=null,
      failed_attempts=case when last_failure>clock_timestamp()-interval '1 minute' then failed_attempts+1 else 1 end
      where (organization_id,station_id)=(org,kiosk.station_id);
    return invalid_receipt;
  end if;

  -- Require a recent review of the same batch. A staff edit invalidates it.
  fingerprint := sha256(convert_to(receipt::text,'UTF8'));
  if p_action='lookup' then
    if receipt->>'print_mode'='immediate' and receipt->>'printed_at' is null then
      -- Only the staff desk can review and release a queued label batch.
      return jsonb_build_object('print_mode','immediate','printed_at',null);
    end if;
    update private.classroom_kiosks set review_hash=fingerprint,reviewed_at=clock_timestamp(),
      failed_attempts=0,last_failure=null where (organization_id,station_id)=(org,kiosk.station_id);
    return jsonb_build_object('slug',slug,'print_mode',receipt->'print_mode','printed_at',receipt->'printed_at',
      'scan_token',receipt->'scan_token','created_at',receipt->'created_at',
      'print_enabled',coalesce((select print_enabled from private.classroom_security_tag_settings where organization_id=org),false),
      'participants',(select jsonb_agg(jsonb_build_object('name',item->'name','room_name',item->'room_name',
        'label_logo',item->'label_logo','colors',coalesce(nullif(item->'colors','null'::jsonb),to_jsonb(array_remove(array[
          case when jsonb_array_length(item->'allergies')>0 then 'red' end,
          case when nullif(btrim(item->>'medical_notes'),'') is not null then 'blue' end
        ],null))))) from jsonb_array_elements(receipt->'participants') item where item->>'status'='prechecked'));
  end if;
  if kiosk.review_hash is distinct from fingerprint or kiosk.reviewed_at<clock_timestamp()-interval '2 minutes'
    or p_labels_collected is not true then
    raise exception 'Review the check-in and collect the labels first.' using errcode='23514';
  end if;
  begin
    perform private.classroom_arrival(org,station,kiosk.session_id,'arrival_complete',
      jsonb_build_object('credential',credential,'receipt_id',receipt->'id'),kiosk.issued_by);
  exception when insufficient_privilege then
    raise exception 'Ask a volunteer to help with this check-in.' using errcode='23514';
  end;
  update private.classroom_kiosks set review_hash=null,reviewed_at=null where (organization_id,station_id)=(org,kiosk.station_id);
  return jsonb_build_object('checked_in',true);
end
$$;
revoke all on function public.classroom_kiosk(text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.classroom_kiosk(text,text,text,boolean) to anon;
notify pgrst,'reload schema';
