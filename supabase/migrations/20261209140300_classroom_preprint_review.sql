alter table private.classroom_attendance add column removed_before_print_by uuid references auth.users(id);
alter table private.classroom_attendance add check (removed_before_print_by is null or status='no_show');

create function private.classroom_edit_unprinted_arrival(p_org uuid,p_station uuid,p_session uuid,p_receipt uuid,p_credential text,p_keep uuid[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  station private.classroom_stations;
  batch private.classroom_receipts;
  current_ids uuid[];
begin
  if coalesce(private.classroom_staff_role(p_org,actor),'') not in ('station','admin') then
    raise exception 'Classroom station access required' using errcode='42501';
  end if;
  station := private.classroom_station_session(p_org,p_station,p_session);
  if station.mode<>'volunteer' then raise exception 'Use the volunteer desk' using errcode='42501'; end if;
  select * into batch from private.classroom_receipts r where (r.organization_id,r.session_id,r.id)=(p_org,p_session,p_receipt)
    and (r.security_code=upper(btrim(p_credential)) or r.scan_token::text=lower(btrim(p_credential)))
    and r.printed_at is null and r.labels_collected_at is null
    and r.print_mode='arrival'
  for update;
  if batch.id is null then raise exception 'This batch has already been printed or is unavailable' using errcode='22023'; end if;
  select array_agg(id) into current_ids from private.classroom_attendance
    where (organization_id,receipt_id,status)=(p_org,batch.id,'prechecked');
  if current_ids is null or coalesce(cardinality(p_keep),0)=0 or not p_keep <@ current_ids then
    raise exception 'Keep at least one participant from this receipt' using errcode='22023';
  end if;
  update private.classroom_attendance
    set status='no_show',closed_at=clock_timestamp(),removed_before_print_by=actor
    where (organization_id,receipt_id,status)=(p_org,batch.id,'prechecked') and id<>all(p_keep);
  return private.classroom_receipt_view(p_org,batch.id,true);
end
$$;
create function public.classroom_edit_unprinted_arrival(p_org uuid,p_station uuid,p_session uuid,p_receipt uuid,p_credential text,p_keep uuid[])
returns jsonb language sql security invoker set search_path='' as $$
  select private.classroom_edit_unprinted_arrival(p_org,p_station,p_session,p_receipt,p_credential,p_keep)
$$;
revoke all on function private.classroom_edit_unprinted_arrival(uuid,uuid,uuid,uuid,text,uuid[]),
  public.classroom_edit_unprinted_arrival(uuid,uuid,uuid,uuid,text,uuid[]) from public,anon;
grant execute on function private.classroom_edit_unprinted_arrival(uuid,uuid,uuid,uuid,text,uuid[]),
  public.classroom_edit_unprinted_arrival(uuid,uuid,uuid,uuid,text,uuid[]) to authenticated;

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
      || case when p_include_label_logo then jsonb_build_object('label_logo',room.label_logo) else '{}'::jsonb end
      order by a.id))
  from private.classroom_receipts r
  join public.organization_people g on (g.organization_id,g.id)=(r.organization_id,r.checkin_contact_id)
  join private.classroom_attendance a on (a.organization_id,a.receipt_id)=(r.organization_id,r.id)
  join private.classroom_rooms room on (room.organization_id,room.id)=(a.organization_id,a.room_id)
  where (r.organization_id,r.id)=(p_org,p_receipt) and a.removed_before_print_by is null
  group by r.organization_id,r.id,g.organization_id,g.id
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

