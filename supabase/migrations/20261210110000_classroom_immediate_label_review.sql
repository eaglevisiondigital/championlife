alter table private.classroom_receipts add column print_reviewed_by uuid references auth.users(id);

create function private.classroom_review_queued_labels(p_org uuid,p_station uuid,p_session uuid,p_receipt uuid,p_selection jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  station private.classroom_stations;
  session_row private.classroom_sessions;
  batch private.classroom_receipts;
  change record;
  selected_ids uuid[];
begin
  if coalesce(private.classroom_staff_role(p_org,actor),'') not in ('admin','station') then
    raise exception 'Classroom station access required' using errcode='42501';
  end if;
  station := private.classroom_station_session(p_org,p_station,p_session);
  select * into strict session_row from private.classroom_sessions where (organization_id,id)=(p_org,p_session);
  if station.mode<>'volunteer' or clock_timestamp()>=session_row.ends_at then
    raise exception 'Use an open volunteer station session' using errcode='42501';
  end if;
  select * into batch from private.classroom_receipts r where (r.organization_id,r.session_id,r.id)=(p_org,p_session,p_receipt)
    and r.print_mode='immediate' and r.printed_at is null and r.labels_collected_at is null
    and (r.print_claim_expires_at is null or r.print_claim_expires_at<=clock_timestamp()) for update;
  if batch.id is null or not exists(select 1 from private.classroom_attendance a
    where (a.organization_id,a.receipt_id,a.status)=(p_org,batch.id,'prechecked')) then
    raise exception 'This label batch is no longer available for review' using errcode='22023';
  end if;

  if p_selection is null then
    update private.classroom_receipts set print_reviewed_by=actor where (organization_id,id)=(p_org,batch.id);
  else
    if jsonb_typeof(p_selection)<>'array' or jsonb_array_length(p_selection) not between 1 and 20 then
      raise exception 'Keep at least one child on the batch' using errcode='22023';
    end if;
    for change in
      select e.id,e.room_id,a.participant_id,a.room_id as old_room
      from jsonb_to_recordset(p_selection) e(id uuid,room_id uuid)
      left join private.classroom_attendance a on (a.organization_id,a.receipt_id,a.id,a.status)=(p_org,batch.id,e.id,'prechecked')
    loop
      if change.participant_id is null or change.room_id is null or change.id=any(coalesce(selected_ids,'{}')) then
        raise exception 'Choose each participant from this batch once' using errcode='22023';
      end if;
      if change.room_id<>change.old_room and (
        not exists(select 1 from private.classroom_rooms r where (r.organization_id,r.campus_id,r.id)=(p_org,station.campus_id,change.room_id))
        or not private.classroom_eligible(p_org,change.room_id,change.participant_id,
          private.classroom_campus_local_date(p_org,station.campus_id,session_row.starts_at),batch.household_id)
      ) then raise exception 'This participant is not eligible for the selected room' using errcode='23514'; end if;
      selected_ids := array_append(selected_ids,change.id);
      update private.classroom_attendance set room_id=change.room_id where (organization_id,id)=(p_org,change.id);
    end loop;
    update private.classroom_attendance set status='no_show',closed_at=clock_timestamp(),removed_before_print_by=actor
    where (organization_id,receipt_id,status)=(p_org,batch.id,'prechecked') and id<>all(selected_ids);
    update private.classroom_receipts set print_reviewed_by=null where (organization_id,id)=(p_org,batch.id);
  end if;
  return private.classroom_receipt_view(p_org,batch.id,true);
end
$$;

create function public.classroom_review_queued_labels(p_org uuid,p_station uuid,p_session uuid,p_receipt uuid,p_selection jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.classroom_review_queued_labels(p_org,p_station,p_session,p_receipt,p_selection)
$$;
revoke all on function private.classroom_review_queued_labels(uuid,uuid,uuid,uuid,jsonb),
  public.classroom_review_queued_labels(uuid,uuid,uuid,uuid,jsonb) from public,anon;
grant execute on function private.classroom_review_queued_labels(uuid,uuid,uuid,uuid,jsonb),
  public.classroom_review_queued_labels(uuid,uuid,uuid,uuid,jsonb) to authenticated;

-- Gate the existing claim atomically, including calls from an older open tablet.
create function private.classroom_enforce_label_review() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.print_mode='immediate' and new.print_claim_token is not null and old.printed_at is null
     and new.print_reviewed_by is distinct from new.print_claimed_by then
    raise exception 'Review this label batch before printing' using errcode='42501';
  end if;
  return new;
end
$$;
revoke all on function private.classroom_enforce_label_review() from public,anon,authenticated;
create trigger classroom_enforce_label_review before update of print_claim_token on private.classroom_receipts
for each row execute function private.classroom_enforce_label_review();
