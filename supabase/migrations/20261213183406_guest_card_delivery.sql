-- The Connection Card and the staff visit recorder share a person and a
-- monotonic stage. A second visit reported on the same date must not require
-- inventing a second service date. Replays never advance the stage.
alter table private.guest_flow_people add column visit_number smallint not null default 0
  check (visit_number between 0 and 3);
update private.guest_flow_people g set visit_number = v.stage
from (select organization_id, person_id, least(count(*), 3)::smallint as stage
  from private.guest_flow_visits group by organization_id, person_id) v
where (g.organization_id,g.person_id) = (v.organization_id,v.person_id);

-- All callers have locked the guest row. The visit ledger still deduplicates
-- service dates for Connect Table, gift and regular web check-ins.
create or replace function private.guest_flow_record_visit(p_guest private.guest_flow_people, p_date date, p_source text)
returns text language plpgsql set search_path = '' as $$
declare
  event_id uuid;
  stage smallint := p_guest.visit_number;
begin
  insert into private.guest_flow_visits(organization_id, person_id, service_date, source, recorded_by)
  values (p_guest.organization_id, p_guest.person_id, p_date, p_source, auth.uid())
  on conflict (organization_id, person_id, service_date) do nothing returning id into event_id;
  if event_id is not null and stage < 3 then
    update private.guest_flow_people set visit_number = visit_number + 1
    where organization_id = p_guest.organization_id and person_id = p_guest.person_id
    returning visit_number into stage;
    if stage = 1 then perform private.guest_flow_first_tag(p_guest.organization_id, p_guest.person_id); end if;
    perform private.enqueue_guest_flow_event(p_guest.organization_id, event_id,
      private.guest_flow_visit_classification(stage) || '-visit', private.guest_flow_delivery_contact(p_guest));
  end if;
  return private.guest_flow_visit_classification(stage);
end
$$;

-- Invoked only by the service-only intake writer. Reuse its canonical person
-- and server-issued registration ID. The form never collects SMS consent.
create function private.guest_card_visit() returns trigger
language plpgsql set search_path = '' as $$
declare
  guest private.guest_flow_people;
begin
  insert into private.guest_flow_people as g (organization_id, person_id, email, phone)
  select p.organization_id, p.id, coalesce(lower(btrim(p.email)), ''), coalesce(p.phone, '')
  from public.organization_people p join public.organizations o on o.id = p.organization_id
  where p.id = new.person_id and p.organization_id = new.organization_id and o.slug = 'champion-life'
  on conflict (organization_id, person_id) do update set
    email = excluded.email, phone = excluded.phone,
    communications_consent = g.communications_consent and g.phone = excluded.phone
  returning * into strict guest;

  if new.visit_number <= guest.visit_number then return new; end if;
  update private.guest_flow_people set visit_number = new.visit_number
  where organization_id = new.organization_id and person_id = new.person_id;
  insert into private.guest_flow_visits(id, organization_id, person_id, service_date, source, created_at)
  values (new.id, new.organization_id, new.person_id,
    (new.submitted_at at time zone 'America/Chicago')::date, 'website', new.submitted_at)
  on conflict (organization_id, person_id, service_date) do nothing;

  perform private.enqueue_guest_flow_event(new.organization_id, new.id,
    private.guest_flow_visit_classification(new.visit_number) || '-visit',
    private.guest_flow_delivery_contact(guest) - 'communications_consent');
  return new;
end
$$;
revoke all on function private.guest_card_visit() from public, anon, authenticated, service_role;
create trigger guest_card_visit after insert on private.guest_registrations
  for each row execute function private.guest_card_visit();

-- Card prayers are independent of visit advancement. The email contains only
-- a link to the protected dashboard. Acknowledgement remains a staff action.
create function private.guest_card_prayer() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into private.guest_flow_prayers(organization_id, id, name, email, phone, message, created_at)
  select r.organization_id, new.id, coalesce(nullif(btrim(concat_ws(' ',p.first_name,p.last_name)),''),'Anonymous'),
    p.email, p.phone, coalesce(nullif(btrim(new.request_text),''),'Prayer requested on the Connection Card.'), new.created_at
  from private.guest_registrations r
  join public.organization_people p on (p.organization_id,p.id) = (r.organization_id,r.person_id)
  where (r.organization_id,r.id) = (new.organization_id,new.registration_id);
  if not found then raise exception 'Missing guest card'; end if;
  perform private.enqueue_guest_flow_event(new.organization_id, new.id, 'prayer-request', '{}'::jsonb);
  return new;
end
$$;
revoke all on function private.guest_card_prayer() from public, anon, authenticated, service_role;
create trigger guest_card_prayer after insert on private.guest_prayer_requests
  for each row execute function private.guest_card_prayer();

create or replace function private.guest_flow_dashboard(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.guest_team_has_access(p_org), false) then
    raise exception 'Guest team access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'guests', coalesce((select jsonb_agg(to_jsonb(g) order by g.last_visit_on desc, g.last_name, g.person_id) from (
      select person.id as person_id, person.first_name, person.last_name, guest.email, guest.phone,
        private.guest_flow_visit_classification(guest.visit_number) as visit_classification,
        guest.gift_received, max(visit.service_date) as last_visit_on
      from private.guest_flow_people guest
      join public.organization_people person on person.organization_id = guest.organization_id and person.id = guest.person_id
      join private.guest_flow_visits visit on visit.organization_id = guest.organization_id and visit.person_id = guest.person_id
      where guest.organization_id = p_org
      group by person.id, guest.organization_id, guest.person_id
    ) g), '[]'::jsonb),
    'decisions', coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc, d.id) from (
      select card.id, card.person_id, card.name, card.email, card.phone, card.decision,
        card.water_baptism_interest, card.message, card.created_at,
        task.id as task_id, task.status as task_status, directory.display_name as assigned_to
      from private.guest_flow_decisions card
      join public.followup_tasks task on task.organization_id = card.organization_id and task.id = card.task_id
      left join public.organization_staff_directory directory
        on directory.organization_id = task.organization_id and directory.user_id = task.assigned_user_id
      where card.organization_id = p_org
    ) d), '[]'::jsonb),
    'prayers', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc, r.id) from (
      select id, name, email, phone, message, created_at from private.guest_flow_prayers where organization_id = p_org
    ) r), '[]'::jsonb),
    'notifications', private.guest_flow_notifications(p_org, auth.uid())
  );
end
$$;

-- An administrator with tag and portal authority may see only the three
-- reviewed roster identities. The normal authenticated table mutation still
-- applies RLS, the tag guard, the portal guard and the tag audit trigger.
create function private.guest_team_access_roster()
returns table(organization_id uuid, person_id uuid, tag_id uuid, display_name text, assignment_id uuid, active boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  return query
  select o.id, p.id, tag.id, d.display_name::text, a.id, coalesce(a.active, false)
  from public.organizations o
  join private.guest_staff_roster r on r.organization_id = o.id
  join public.organization_people p on (p.organization_id,p.id) = (o.id,r.person_id)
  join public.organization_staff_directory d on (d.organization_id,d.person_id,d.user_id) = (o.id,p.id,p.user_id)
  join public.portal_account_links l on (l.organization_id,l.person_id,l.user_id) = (o.id,p.id,p.user_id)
  join auth.users u on u.id = p.user_id
  join private.guest_staff_access_tags x on x.organization_id = o.id and x.access_key = 'guest_team'
  join public.organization_tags tag on (tag.organization_id,tag.id) = (o.id,x.tag_id)
  join public.organization_departments dep on (dep.organization_id,dep.id) = (o.id,tag.department_id)
  join public.portal_tag_rules rule on (rule.organization_id,rule.tag_id) = (o.id,tag.id)
  join public.portal_areas area on (area.organization_id,area.id) = (o.id,rule.area_id)
  left join public.organization_person_tags a on (a.organization_id,a.person_id,a.tag_id) = (o.id,p.id,tag.id)
  where o.slug = 'champion-life' and auth.uid() is not null and private.portal_staff(o.id)
    and exists (select 1 from private.effective_staff_permissions perm
      where perm.organization_id = o.id and perm.user_id = auth.uid()
        and perm.permission = 'tags.manage' and perm.revoked_at is null)
    and r.roster_key in ('roddy-shaffer','danielle-shaffer','tania-deer')
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and d.active and d.effective_at <= now() and (d.expires_at is null or d.expires_at > now())
    and l.active and private.people_chain_staff_consistent(o.id,p.user_id)
    and dep.active and tag.active and rule.enabled and area.area_key = 'guest_team'
    and tag.name = 'Guest Team Access' and lower(btrim(dep.name)) = 'connect'
  order by d.display_name, p.id;
end
$$;
create function public.guest_team_access_roster()
returns table(organization_id uuid, person_id uuid, tag_id uuid, display_name text, assignment_id uuid, active boolean)
language sql stable security invoker set search_path = '' as $$
  select * from private.guest_team_access_roster()
$$;
revoke all on function private.guest_team_access_roster(), public.guest_team_access_roster()
  from public, anon, authenticated, service_role;
grant execute on function private.guest_team_access_roster(), public.guest_team_access_roster() to authenticated;
