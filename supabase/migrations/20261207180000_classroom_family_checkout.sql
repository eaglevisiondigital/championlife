-- A volunteer desk can release one complete receipt after a matching scan.
-- Custody and presence checks apply to every participant before any row changes.
create function private.classroom_checkout_family(p_organization uuid,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  station private.classroom_stations;
  station_key uuid;
  session_key uuid;
  credential text;
  batch private.classroom_receipts;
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

    -- The recorded drop-off adult received this receipt. A different adult must
    -- use individual checkout with an explicit pickup contact.
    if exists (select 1 from private.classroom_attendance a
      where (a.organization_id,a.receipt_id)=(p_organization,batch.id)
        and not private.classroom_checkin_contact_allowed(p_organization,batch.household_id,a.participant_id,batch.dropoff_person_id)) then
      batch_state := 'manual_required';
      refusal_reason := 'pickup_not_authorized';
    else
      occurred_at := clock_timestamp();
      with released as (
        update private.classroom_attendance a set status='checked_out',checked_out_at=occurred_at,
          checked_out_by=actor,closed_at=occurred_at,pickup_person_id=batch.dropoff_person_id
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
    'released_count',released_count,'pickup_contact_name',concat_ws(' ',contact.first_name,contact.last_name),
    'participants',(
      select jsonb_agg(jsonb_build_object('id',a.id,'participant_id',a.participant_id,'status',a.status,
        'name',concat_ws(' ',p.first_name,p.last_name),'room_id',room.id,'room_name',room.name)
        order by room.name,p.last_name,p.first_name,a.id)
      from private.classroom_attendance a
      join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
      join private.classroom_rooms room on (room.organization_id,room.id)=(a.organization_id,a.room_id)
      where (a.organization_id,a.receipt_id)=(p_organization,batch.id)
    )) into result
  from public.organization_people contact where (contact.organization_id,contact.id)=(p_organization,batch.dropoff_person_id);
  return result;
end
$$;

-- Preserve the established staff RPC signature and its invoker boundary.
create or replace function public.classroom_checkin_staff(p_organization uuid,p_action text,p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path = '' as $$
  select case when p_action='checkout_family' then private.classroom_checkout_family(p_organization,p_payload)
    else private.classroom_checkin_staff(p_organization,p_action,p_payload) end
$$;

revoke all on function private.classroom_checkout_family(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.classroom_checkout_family(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
