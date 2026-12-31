-- Recheck the adult, household, child and assignment on every list, view and download.
create function private.classroom_checkin_parent_lessons(
  p_organization uuid, p_household uuid, p_room uuid, p_service_date date default null
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  file jsonb;
begin
  if actor is null or not private.outreach_verified(actor) or not exists (
    select 1
    from private.classroom_family_households(actor,p_organization) h
    cross join lateral private.classroom_family_participants(
      h.organization_id,h.household_id,h.checkin_contact_id,h.can_edit
    ) child
    join private.classroom_room_assignments a
      on (a.organization_id,a.household_id,a.participant_id)=(h.organization_id,h.household_id,child.person_id)
    join private.classroom_rooms r
      on (r.organization_id,r.id)=(a.organization_id,a.room_id)
    where (h.organization_id,h.household_id)=(p_organization,p_household)
      and child.relationship='child' and r.id=p_room and r.active and a.revoked_at is null
  ) then
    raise exception 'This lesson is unavailable.' using errcode='42501';
  end if;

  -- Family access is limited to Lessons. Do not return class notes, other categories or teacher data.
  if p_service_date is null then
    return (select coalesce(jsonb_agg(jsonb_build_object('service_date',service_date,'filename',filename)
      order by service_date desc),'[]'::jsonb) from private.classroom_resource_files
      where (organization_id,room_id,category)=(p_organization,p_room,'lesson'));
  end if;
  select jsonb_build_object('filename',filename,'contents',encode(contents,'base64')) into file
  from private.classroom_resource_files
  where (organization_id,room_id,category,service_date)=(p_organization,p_room,'lesson',p_service_date);
  if file is null then raise exception 'This lesson is unavailable.' using errcode='42501'; end if;
  return file;
end
$$;

create function public.classroom_checkin_parent_lessons(
  p_organization uuid, p_household uuid, p_room uuid, p_service_date date default null
) returns jsonb language sql stable security invoker set search_path='' as $$
  select private.classroom_checkin_parent_lessons(p_organization,p_household,p_room,p_service_date)
$$;
revoke all on function private.classroom_checkin_parent_lessons(uuid,uuid,uuid,date),
  public.classroom_checkin_parent_lessons(uuid,uuid,uuid,date) from public,anon,authenticated,service_role;
grant execute on function private.classroom_checkin_parent_lessons(uuid,uuid,uuid,date),
  public.classroom_checkin_parent_lessons(uuid,uuid,uuid,date) to authenticated;
