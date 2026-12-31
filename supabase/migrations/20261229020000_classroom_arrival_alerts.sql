-- Only campus boundaries and service windows go to the device. No family or device locations are stored.
create function private.classroom_checkin_arrival_plan(p_organization uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  at_time timestamptz := statement_timestamp();
begin
  if actor is null or not private.outreach_verified(actor) or not exists (
    select 1 from private.classroom_family_households(actor,p_organization) h
    where h.organization_id=p_organization
  ) then
    raise exception 'Sign in with your family account.' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(w) order by w.opens,w.id),'[]'::jsonb) from (
    select s.id,c.latitude,c.longitude,c.radius_miles*1609.344 as "radiusMeters",
      floor(extract(epoch from (s.starts_at - make_interval(mins=>s.opens_minutes_before)))*1000)::bigint as opens,
      floor(extract(epoch from s.ends_at)*1000)::bigint as ends
    from private.classroom_sessions s
    join private.classroom_campuses c on (c.organization_id,c.id)=(s.organization_id,s.campus_id)
    where s.organization_id=p_organization and c.latitude is not null and c.longitude is not null
      and s.ends_at>at_time and s.ends_at<=at_time+interval '14 days'
      and not exists (select 1 from private.classroom_geofence_prompts g
        where (g.organization_id,g.session_id,g.parent_user_id)=(s.organization_id,s.id,actor))
      and not exists (select 1 from private.classroom_receipts r
        join private.classroom_family_households(actor,p_organization) h
          on (h.organization_id,h.household_id)=(r.organization_id,r.household_id)
        where (r.organization_id,r.session_id)=(s.organization_id,s.id))
    order by opens,s.id limit 50
  ) w);
end
$$;
create function public.classroom_checkin_arrival_plan(p_organization uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.classroom_checkin_arrival_plan(p_organization)
$$;
revoke all on function private.classroom_checkin_arrival_plan(uuid), public.classroom_checkin_arrival_plan(uuid)
  from public,anon,authenticated,service_role;
grant execute on function private.classroom_checkin_arrival_plan(uuid), public.classroom_checkin_arrival_plan(uuid)
  to authenticated;
