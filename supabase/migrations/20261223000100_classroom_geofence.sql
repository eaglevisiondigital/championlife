-- Match the old pin, not every campus in the organization. Source for the
-- corrected pin: https://github.com/hotchkissmade/churches/blob/83fa50dfeb91e7b1352bb26ef3a19e31b440951b/data/fl/325/d77fhpv22.json
alter table private.classroom_campuses add column geofence_address text;
update private.classroom_campuses c
set geofence_address = '650 Denton Boulevard NW, Fort Walton Beach, FL 32547',
    latitude = 30.439878, longitude = -86.624367, radius_miles = 1, time_zone = 'America/Chicago'
from public.organizations o
where o.id = c.organization_id and o.slug = 'champion-life'
  and round(c.latitude, 4) = 30.4399 and round(c.longitude, 4) = -97.7609;

-- Preserve historical parent-only events. Never infer a historical household
-- from today's membership. All new claims carry the verified household key.
alter table private.classroom_geofence_prompts
  drop constraint classroom_geofence_prompts_pkey,
  add column household_id uuid,
  add foreign key (organization_id, household_id) references public.households(organization_id, id),
  add unique (organization_id, session_id, household_id);

-- One eligibility rule for discovery and the atomic claim. The service
-- schedule and check-in permissions remain authoritative in both paths.
create function private.classroom_nearby_services(p_org uuid, p_at timestamptz)
returns table (session_id uuid, household_id uuid, name text, starts_at timestamptz,
               ends_at timestamptz, latitude numeric, longitude numeric, radius_miles numeric)
language sql stable set search_path = '' as $$
  select s.id, h.household_id, s.name, s.starts_at, s.ends_at, c.latitude, c.longitude, c.radius_miles
  from private.classroom_sessions s
  join private.classroom_campuses c on (c.organization_id,c.id) = (s.organization_id,s.campus_id)
  cross join private.classroom_family_households(auth.uid(), p_org) h
  where s.organization_id = p_org and s.event_key is null
    and c.latitude is not null and c.longitude is not null
    and p_at >= s.starts_at - interval '1 hour' and private.classroom_family_session_open(s, p_at)
    and exists (
      select 1 from private.classroom_family_participants(p_org,h.household_id,h.checkin_contact_id,h.can_edit) child
      join private.classroom_rooms r on (r.organization_id,r.campus_id) = (p_org,s.campus_id) and r.active
      where child.relationship = 'child'
        and private.classroom_eligible(p_org,r.id,child.person_id,
          private.classroom_campus_local_date(p_org,s.campus_id,s.starts_at),h.household_id)
        and not exists (
          select 1 from private.classroom_attendance a
          join private.classroom_sessions prior on (prior.organization_id,prior.id) = (a.organization_id,a.session_id)
          where (a.organization_id,a.participant_id) = (p_org,child.person_id)
            and (a.status = 'checked_in' or (a.status = 'prechecked' and prior.ends_at > p_at))
        )
    )
$$;

-- Keep the existing context, profile and manual check-in implementation.
-- Revoke direct access to the superseded per-user prompt action.
alter function private.classroom_checkin_family(text,jsonb,uuid) rename to classroom_family_actions;
revoke all on function private.classroom_family_actions(text,jsonb,uuid),
  private.classroom_nearby_services(uuid,timestamptz) from public,anon,authenticated,service_role;

create function private.classroom_checkin_family(p_action text,p_payload jsonb,p_organization uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  payload jsonb := coalesce(p_payload,'{}'::jsonb);
  claimed uuid;
begin
  if p_action is null or p_action not in ('geofence_sessions','geofence_prompt') then
    return private.classroom_family_actions(p_action,p_payload,p_organization);
  end if;
  if actor is null or not private.outreach_verified(actor) or p_organization is null
     or not exists (select 1 from private.classroom_family_households(actor,p_organization)) then
    raise exception 'Sign in with a verified household account.' using errcode='42501';
  end if;
  if jsonb_typeof(payload) <> 'object' or payload - 'session_id' <> '{}'::jsonb then
    raise exception 'Invalid nearby prompt request.' using errcode='22023';
  end if;
  if p_action = 'geofence_sessions' then
    -- No family profiles, receipts, or device coordinates in this exchange.
    return (select coalesce(jsonb_agg(to_jsonb(service) order by starts_at,session_id),'[]'::jsonb)
      from (select s.session_id,s.name,s.starts_at,s.ends_at,s.latitude,s.longitude,s.radius_miles,
                   bool_and(p.household_id is not null) as prompted
            from private.classroom_nearby_services(p_organization,clock_timestamp()) s
            left join private.classroom_geofence_prompts p
              on (p.organization_id,p.session_id,p.household_id) = (p_organization,s.session_id,s.household_id)
            group by s.session_id,s.name,s.starts_at,s.ends_at,s.latitude,s.longitude,s.radius_miles) service);
  end if;

  -- One prompt can cover multiple eligible households for this parent.
  -- A concurrent parent on another device can only claim an unprompted home.
  with inserted as (
    insert into private.classroom_geofence_prompts(organization_id,session_id,parent_user_id,household_id)
    select p_organization,s.session_id,actor,s.household_id
    from private.classroom_nearby_services(p_organization,clock_timestamp()) s
    where s.session_id = (payload->>'session_id')::uuid
    order by s.household_id
    on conflict (organization_id,session_id,household_id) do nothing
    returning household_id
  ) select household_id into claimed from inserted order by household_id limit 1;
  if claimed is null then return '{"prompt":false}'::jsonb; end if;
  return jsonb_build_object('prompt',true,'household_id',claimed);
end
$$;
revoke all on function private.classroom_checkin_family(text,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function private.classroom_checkin_family(text,jsonb,uuid) to authenticated;
