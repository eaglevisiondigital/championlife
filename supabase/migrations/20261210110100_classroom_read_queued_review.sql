create function private.classroom_read_queued_review(p_org uuid,p_station uuid,p_session uuid,p_receipt uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  station private.classroom_stations;
begin
  if coalesce(private.classroom_staff_role(p_org,auth.uid()),'') not in ('station','admin') then
    raise exception 'Classroom station access required' using errcode='42501';
  end if;
  station := private.classroom_station_session(p_org,p_station,p_session);
  if station.mode<>'volunteer' or not exists (
    select 1 from private.classroom_receipts r join private.classroom_attendance a
      on (a.organization_id,a.receipt_id)=(r.organization_id,r.id)
    where (r.organization_id,r.session_id,r.id)=(p_org,p_session,p_receipt)
      and r.print_mode='immediate' and r.printed_at is null and r.labels_collected_at is null
      and a.status='prechecked'
  ) then raise exception 'This label batch is unavailable for review' using errcode='22023'; end if;
  return private.classroom_receipt_view(p_org,p_receipt,true);
end
$$;
create function public.classroom_read_queued_review(p_org uuid,p_station uuid,p_session uuid,p_receipt uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select private.classroom_read_queued_review(p_org,p_station,p_session,p_receipt)
$$;
revoke all on function private.classroom_read_queued_review(uuid,uuid,uuid,uuid),
  public.classroom_read_queued_review(uuid,uuid,uuid,uuid) from public,anon;
grant execute on function private.classroom_read_queued_review(uuid,uuid,uuid,uuid),
  public.classroom_read_queued_review(uuid,uuid,uuid,uuid) to authenticated;
