-- Report the most recent checked card, even if a later visit omitted the answer.
-- Keep the dashboard's existing access check and grants. Do not expose relatives.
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
        guest.gift_received, max(visit.service_date) as last_visit_on,
        (select (max(card.submitted_at) at time zone 'America/Chicago')::date
         from private.guest_registrations card
         where card.organization_id = guest.organization_id and card.person_id = guest.person_id
           and card.attended_class_today) as last_class_on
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
