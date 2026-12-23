-- A browser closing its print dialog cannot establish that a label came out.
-- Both arrival paths must find an earlier, separate staff acknowledgement.
-- An exception here rolls back the attendance change and its audit row too.
create function private.classroom_require_print_confirmation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.labels_collected_at is null and new.labels_collected_at is not null and old.printed_at is null then
    raise exception 'Ask staff to confirm the printed labels before collection.' using errcode='23514';
  end if;
  return new;
end
$$;
revoke all on function private.classroom_require_print_confirmation() from public,anon,authenticated,service_role;
create trigger classroom_require_print_confirmation before update of labels_collected_at
  on private.classroom_receipts for each row execute function private.classroom_require_print_confirmation();

-- The authenticated staff RPC uses this overload. The anonymous tablet has no
-- print_ack action. Keep the original claim checks for queued labels and the
-- credential check for an arrival, including labels printed on a tablet.
create or replace function private.classroom_arrival(p_org uuid,p_station private.classroom_stations,
  p_session uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  staff_actor uuid := auth.uid();
  confirmed uuid;
begin
  if p_action='print_ack' then
    if private.classroom_staff_role(p_org,staff_actor) is null then
      raise exception 'Sign in at a staff station.' using errcode='42501';
    end if;
    if p_payload->'staff_confirmed' is distinct from 'true'::jsonb then
      raise exception 'Check the printed labels before confirming.' using errcode='23514';
    end if;
    -- A walk-in is already present. Only the issuing operator at the same
    -- station may acknowledge this batch. Do not change a child's attendance.
    if p_payload->'walk_in' = 'true'::jsonb then
      update private.classroom_receipts r set printed_at=coalesce(r.printed_at,clock_timestamp())
      where (r.organization_id,r.session_id,r.id,r.created_by) =
            (p_org,p_session,(p_payload->>'receipt_id')::uuid,staff_actor)
        and r.labels_collected_at is not null and r.security_code=p_payload->>'credential'
        and exists (
          select 1 from private.classroom_attendance a
          join private.classroom_audit k on (k.organization_id,k.attendance_id)=(a.organization_id,a.id)
          where (a.organization_id,a.receipt_id,a.status)=(p_org,r.id,'checked_in')
            and (k.station_id,k.actor,k.event_type)=(p_station.id,staff_actor,'checked_in')
        )
      returning r.id into confirmed;
      if confirmed is null then
        raise exception 'Check this batch at the original station.' using errcode='42501';
      end if;
      return jsonb_build_object('id',confirmed,'printed',true);
    end if;
  end if;
  return private.classroom_arrival(p_org,p_station,p_session,p_action,p_payload,staff_actor);
end
$$;
revoke all on function private.classroom_arrival(uuid,private.classroom_stations,uuid,text,jsonb)
  from public,anon,authenticated,service_role;
