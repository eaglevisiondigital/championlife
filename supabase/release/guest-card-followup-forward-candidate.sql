begin;
set local lock_timeout = '2s';
-- The unique guest event ID already carries the task access policy,
-- immutable source check, transaction reservation and audit attribution.
-- Use the intake registration UUID, never the browser's request ID.
create or replace function private.guest_decision_task_write(p_task public.followup_tasks) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from private.guest_decision_task_writes as reservation
    where reservation.task_id = p_task.id
      and reservation.transaction_id = txid_current()
      and reservation.organization_id = p_task.organization_id
      and reservation.person_id = p_task.person_id
      and reservation.event_id = p_task.guest_decision_event_id
      and reservation.assigned_user_id is not distinct from p_task.assigned_user_id
      and (p_task.title = 'Follow up on a Decision Card' or (
        p_task.title = 'Follow up on a Connection Card' and exists (
          select 1 from private.guest_registrations r
          where (r.organization_id, r.person_id, r.id) =
            (reservation.organization_id, reservation.person_id, reservation.event_id)
        )
      ))
      and p_task.due_on is null and p_task.created_by is null and p_task.workflow_run_id is null
  );
$$;

create or replace function private.guest_card_visit() returns trigger
language plpgsql set search_path = '' as $$
declare
  guest private.guest_flow_people;
  task uuid := gen_random_uuid();
  assignee uuid;
begin
  insert into private.guest_flow_people as g (organization_id, person_id, email, phone)
  select p.organization_id, p.id, coalesce(lower(btrim(p.email)), ''), coalesce(p.phone, '')
  from public.organization_people p join public.organizations o on o.id = p.organization_id
  where p.id = new.person_id and p.organization_id = new.organization_id and o.slug = 'champion-life'
  on conflict (organization_id, person_id) do update set
    email = excluded.email, phone = excluded.phone,
    communications_consent = g.communications_consent and g.phone = excluded.phone
  returning * into strict guest;

  -- This row is created once per request, before the prayer row. Keep the
  -- registration as the source so that private text never enters the task log.
  assignee := private.guest_followup_assignee(new.organization_id);
  insert into private.guest_decision_task_writes
    (task_id, transaction_id, organization_id, person_id, event_id, assigned_user_id)
    values (task, txid_current(), new.organization_id, new.person_id, new.id, assignee);
  insert into public.followup_tasks
    (id, organization_id, person_id, title, assigned_user_id, created_by, guest_decision_event_id)
    values (task, new.organization_id, new.person_id, 'Follow up on a Connection Card', assignee, null, new.id);
  delete from private.guest_decision_task_writes where task_id = task;

  if new.visit_number <= guest.visit_number then
    -- A new card at the same stage needs staff follow-up. Preserve the
    -- visit ledger and do not repeat a guest invitation, gift or SMS.
    insert into private.guest_delivery_events (id, organization_id, kind, title, href, guest_person_id)
      values (new.id, new.organization_id, 'manual-follow-up', 'A Connection Card needs follow-up',
        '/staff-guests.html#follow-up', new.person_id);
    insert into private.guest_delivery_targets (event_id, recipient_key, channel)
      select new.id, recipient_key, 'email'
      from private.guest_notice_recipients(new.organization_id, 'guest_team');
    return new;
  end if;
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
    'followups', coalesce((select jsonb_agg(to_jsonb(f) order by f.submitted_at desc, f.task_id) from (
      select t.id as task_id, r.person_id, btrim(concat_ws(' ', p.first_name, p.last_name)) as name,
        'Connection Card'::text as source, r.submitted_at,
        coalesce(q.request_text, r.notes, case when q.id is not null then 'Prayer requested' end) as message,
        t.status as task_status, d.display_name as assigned_to
      from private.guest_registrations r
      join public.followup_tasks t on (t.organization_id, t.person_id, t.guest_decision_event_id)
        = (r.organization_id, r.person_id, r.id)
      join public.organization_people p on (p.organization_id, p.id) = (r.organization_id, r.person_id)
      left join private.guest_prayer_requests q on (q.organization_id, q.registration_id) = (r.organization_id, r.id)
      left join public.organization_staff_directory d
        on (d.organization_id, d.user_id) = (t.organization_id, t.assigned_user_id)
      where r.organization_id = p_org
    ) f), '[]'::jsonb),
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

-- Return only the selected person's cards to the People workspace. The
-- Guest Team check also applies to cards recorded before task creation.
create function private.guest_person_cards(p_org uuid, p_person uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(
    private.guest_team_has_access(p_org)
    and private.has_staff_permission(p_org, 'people.read')
    and private.has_staff_permission(p_org, 'followup.read')
    and exists (select 1 from public.organizations where id = p_org and slug = 'champion-life'),
    false
  ) then
    return '[]'::jsonb;
  end if;

  return (select coalesce(jsonb_agg(to_jsonb(card) - 'id' order by card.submitted_at desc, card.id desc), '[]'::jsonb)
    from (
      select r.id, r.organization_id, r.person_id, t.id as task_id, r.submitted_at, r.notes,
        q.id is not null as prayer_requested, q.request_text as prayer_text
      from private.guest_registrations r
      left join private.guest_prayer_requests q
        on (q.organization_id, q.registration_id) = (r.organization_id, r.id)
      left join public.followup_tasks t on (t.organization_id, t.person_id, t.guest_decision_event_id)
        = (r.organization_id, r.person_id, r.id)
      where r.organization_id = p_org and r.person_id = p_person
      order by r.submitted_at desc, r.id desc limit 100
    ) card);
end
$$;

create function public.guest_person_cards(p_org uuid, p_person uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.guest_person_cards(p_org, p_person)
$$;
revoke all on function private.guest_person_cards(uuid, uuid), public.guest_person_cards(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.guest_person_cards(uuid, uuid), public.guest_person_cards(uuid, uuid)
  to authenticated;
commit;
