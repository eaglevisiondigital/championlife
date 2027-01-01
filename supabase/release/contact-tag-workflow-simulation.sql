-- GP acceptance only, in one operator-owned transaction. Verify the project
-- independently before setting the two local acknowledgments used by #292.
do $guard$
begin
  if current_setting('gp.communication_environment',true) is distinct from 'offline'
    and (current_setting('gp.communication_environment',true) is distinct from 'gp-acceptance'
      or current_setting('gp.communication_target',true) is distinct from 'rypmibgtfdynbxcrdtvc') then
    raise exception 'Confirm the GP acceptance target or offline fixture';
  end if;
end
$guard$;

-- One explicit review per tenant, tag and revision. No existing tag, task,
-- enrollment or delivery setting is changed. There are no seeded rules.
create table private.contact_tag_simulations (
  organization_id uuid not null,
  tag_id uuid not null,
  tag_revision integer not null check (tag_revision>0),
  workflow_key text not null check (workflow_key ~ '^[A-Za-z][A-Za-z0-9_.-]{0,79}$'),
  channel text not null check (channel in ('text','email','video')),
  subject text check (length(btrim(subject)) between 1 and 200),
  body text not null check (length(btrim(body)) between 1 and 4000),
  review_reference text not null check (length(btrim(review_reference)) between 1 and 200),
  enabled boolean not null default false,
  primary key (organization_id,tag_id),
  foreign key (organization_id,tag_id) references public.organization_tags(organization_id,id)
);
alter table private.contact_tag_simulations enable row level security;
revoke all on private.contact_tag_simulations from public,anon,authenticated,service_role;

-- Listen only to the native engine's completed task event, after it has
-- recorded the actual staff executor. The notification created by the engine
-- stays held. This observer never touches notifications or delivery workers.
create function private.observe_contact_tag_workflow()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  step record;
  receipt jsonb;
begin
  if auth.uid() is null or new.actor_user_id is distinct from auth.uid() then return null; end if;
  select r.person_id,s.workflow_key,s.channel,s.body,s.subject into step
    from public.tag_workflow_runs r
    join private.contact_tag_simulations s
      on (s.organization_id,s.tag_id)=(r.organization_id,r.tag_id) and s.enabled
    join public.organization_tags t on (t.organization_id,t.id)=(r.organization_id,r.tag_id)
      and t.active and t.workflow_enabled and t.department_id=r.department_id
      and t.revision=s.tag_revision and t.revision::text=r.rule_snapshot->>'tag_revision'
    join public.organization_person_tags a on (a.organization_id,a.id)=(r.organization_id,r.assignment_id)
      and a.active and a.tag_id=r.tag_id and a.person_id=r.person_id
      and a.revision::text=r.rule_snapshot->>'assignment_revision'
    join public.followup_tasks f on (f.organization_id,f.id)=(r.organization_id,r.task_id)
      and f.status='open' and f.workflow_run_id=r.id and f.person_id=r.person_id
      and f.created_by=new.actor_user_id and f.id::text=new.details->>'task_id'
    where (r.organization_id,r.id)=(new.organization_id,new.run_id)
      and r.status='task_created' and r.execution_actor_user_id=new.actor_user_id
    for share of s;
  if not found then return null; end if;

  -- The connector can be installed before #292. Without its reviewed
  -- simulation adapter there is no alternative action or outbound fallback.
  if to_regprocedure('private.contact_communication_workflow(uuid,uuid,uuid,text,text,text,text)') is null then
    raise warning 'Contact simulation is unavailable until the communication core is installed';
    return null;
  end if;
  receipt := private.contact_communication_workflow(
    new.organization_id,step.person_id,new.run_id,step.workflow_key,step.channel,step.body,step.subject);
  if receipt->>'simulated' is distinct from 'true' or receipt->>'delivered' is distinct from 'false'
    or receipt->'entry'->>'status' is distinct from 'simulated'
    or receipt->'entry'->>'action' is distinct from 'workflow' then
    raise exception 'No valid simulation receipt';
  end if;
  return null;
exception
  -- Rejected consent, age, role or content checks roll back only the
  -- simulation. Never disrupt the original assignment or claim it was sent.
  when insufficient_privilege or invalid_parameter_value then return null;
  when others then
    raise warning 'Contact workflow simulation skipped (SQLSTATE %)',sqlstate;
    return null;
end $$;
revoke all on function private.observe_contact_tag_workflow() from public,anon,authenticated,service_role;
create trigger observe_contact_tag_workflow after insert on public.tag_workflow_events
  for each row when (new.action='processed' and new.details->>'status'='task_created')
  execute function private.observe_contact_tag_workflow();
