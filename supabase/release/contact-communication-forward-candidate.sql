-- Contact communication simulation. Apply in a single operator-owned transaction
-- on GP acceptance or in disposable fixtures. The local acknowledgement does not
-- establish database identity. Check the connected project before setting it.
do $preflight$
begin
  if current_setting('gp.communication_environment',true) is distinct from 'offline'
    and (current_setting('gp.communication_environment',true) is distinct from 'gp-acceptance'
         or current_setting('gp.communication_target',true) is distinct from 'rypmibgtfdynbxcrdtvc') then
    raise exception 'Contact communication requires explicit acceptance or offline acknowledgement';
  end if;
end
$preflight$;

-- A trusted review is tied to a specific contact, channel and destination.
-- Guest intake, a shared phone, a tag or an adult role are never a review.
-- Video uses a reviewed email destination and an independently verified DOB.
create table private.contact_channel_reviews (
  organization_id uuid not null,
  person_id uuid not null,
  channel text not null check (channel in ('text','email','video')),
  destination text not null check (length(btrim(destination)) between 1 and 320),
  consent_at timestamptz not null check (isfinite(consent_at)),
  evidence_ref text not null check (length(btrim(evidence_ref)) between 1 and 200),
  revoked_at timestamptz,
  verified_birth_date date check (isfinite(verified_birth_date)),
  age_verified_at timestamptz check (isfinite(age_verified_at)),
  primary key (organization_id,person_id,channel),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id),
  check ((verified_birth_date is null) = (age_verified_at is null)),
  check (channel='video' or verified_birth_date is null)
);

-- Every row describes a simulation. There are no pending states, credentials,
-- destinations, provider IDs, worker leases, delivery callbacks or send jobs.
create table private.contact_communication_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  request_id uuid not null,
  actor_id uuid not null references auth.users(id),
  staff_name text not null check (length(btrim(staff_name)) between 1 and 150),
  action text not null check (action in ('manual','trigger','resend','workflow')),
  channel text not null check (channel in ('text','email','video')),
  body text not null check (length(btrim(body)) between 1 and 4000),
  subject text check (length(btrim(subject)) between 1 and 200),
  workflow_key text check (workflow_key ~ '^[A-Za-z][A-Za-z0-9_.-]{0,79}$'),
  task_id uuid references public.followup_tasks(id),
  source_id uuid,
  occurred_at timestamptz not null default clock_timestamp(),
  status text not null check (status='simulated'),
  unique (organization_id,request_id),
  unique (organization_id,person_id,id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id),
  foreign key (organization_id,person_id,source_id)
    references private.contact_communication_log(organization_id,person_id,id),
  check (action not in ('trigger','workflow') or workflow_key is not null),
  check (action<>'manual' or workflow_key is null),
  check (case when action='resend' then source_id is not null or task_id is not null
              else source_id is null and task_id is null end)
);
create index contact_communication_history_idx
  on private.contact_communication_log(organization_id,person_id,occurred_at desc,id desc);
create index contact_communication_actor_idx on private.contact_communication_log(actor_id);
create index contact_communication_task_idx on private.contact_communication_log(task_id) where task_id is not null;
alter table private.contact_channel_reviews enable row level security;
alter table private.contact_communication_log enable row level security;
revoke all on private.contact_channel_reviews, private.contact_communication_log
  from public,anon,authenticated,service_role;

-- Use the same content rule at dispatch and on later history reads. When
-- video is unavailable, keep text and email plain. Never inspect a URL by
-- opening it, since links and embeds may conceal their actual media type.
create function private.contact_has_media(p_channel text,p_subject text,p_body text,p_workflow text)
returns boolean language sql immutable security invoker set search_path='' as $$
  select p_channel='video' or
    (coalesce(p_subject,'')||' '||coalesce(p_body,'')||' '||coalesce(p_workflow,'')) ~*
    '([<>]|[/]{2}|[[:alpha:]][[:alnum:]+.-]*:[^[:space:]]|[[:alnum:]-][.][[:alpha:]]{2,}|[0-9]+[.][0-9]+[.][0-9]+[.][0-9]+|%[a-f0-9]{2}|&#|&[a-z]+;|[。．｡])'
$$;

-- The only adapter is a local simulation. No client parameter selects a
-- provider. Future transports require a separate review and release.
create function private.contact_simulate(p_channel text,p_subject text,p_body text)
returns jsonb language plpgsql immutable security invoker set search_path='' as $$
begin
  if p_channel is null or p_channel not in ('text','email','video')
     or p_body is null or p_body !~ '[^[:space:]]' or length(p_body) not between 1 and 4000
     or length(p_subject)>200 or p_subject ~ '[[:cntrl:]]'
     or (p_channel='video' and p_body !~ '^https://[^[:space:]/]+(/[^[:space:]]*)?$') then
    raise exception 'Invalid channel or message' using errcode='22023';
  end if;
  -- Do not classify recognizable video content as an ordinary text or email.
  -- A real provider would need its own approved media and destination controls.
  if p_channel<>'video' and concat_ws(' ',p_subject,p_body) ~*
      '(<[[:space:]]*(video|iframe)([[:space:]>]|$)|data:video/|(^|[^a-z0-9-])(youtube[.]com|youtube-nocookie[.]com|youtu[.]be|vimeo[.]com)([/[:space:]]|$)|[.](mp4|m4v|mov|avi|webm|m3u8)([^a-z0-9]|$))' then
    raise exception 'Video requires the approved video channel' using errcode='22023';
  end if;
  return jsonb_build_object('status','simulated','simulated',true,'delivered',false);
end $$;

create function private.contact_staff_name(p_org uuid,p_person uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare staff_name text;
begin
  select btrim(d.display_name) into staff_name
  from public.organization_staff_directory d join auth.users u on u.id=d.user_id
  where d.organization_id=p_org and d.user_id=auth.uid()
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
    and private.person_permission(p_org,p_person,'people.read');
  if nullif(staff_name,'') is null then
    raise exception 'Staff permission needed' using errcode='42501';
  end if;
  return staff_name;
end $$;

create function private.contact_channels(p_org uuid,p_person uuid)
returns text[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(c.channel order by case c.channel when 'text' then 1 when 'email' then 2 else 3 end),'{}'::text[])
  from private.contact_channel_reviews c
  join public.organization_people p on (p.organization_id,p.id)=(c.organization_id,c.person_id)
  left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(p.organization_id,p.id)
  left join private.guest_flow_people g on (g.organization_id,g.person_id)=(p.organization_id,p.id)
  where c.organization_id=p_org and c.person_id=p_person
    and private.person_permission(p_org,p_person,'communications.send')
    and c.consent_at<=now() and c.revoked_at is null
    and (g.person_id is null or g.communications_consent is true)
    and case when c.channel='text' then
      c.destination=btrim(p.phone) and btrim(p.phone) ~ '^[+()0-9 .-]+$'
        and length(regexp_replace(p.phone,'[^0-9]','','g')) between 7 and 15
    else lower(c.destination)=lower(btrim(p.email))
        and btrim(p.email) ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' end
    and (c.channel<>'video' or (
      p.is_child is false and c.age_verified_at<=now()
      and c.verified_birth_date between (current_date - interval '120 years')::date
                                    and (current_date - interval '20 years')::date
      and (d.birth_date is null or d.birth_date=c.verified_birth_date)
      and (d.age is null or d.age>=20)
      and not exists(select 1 from public.household_members m
        where (m.organization_id,m.person_id)=(p_org,p_person) and m.active and m.relationship='child')
    ))
$$;

-- Apply the existing staff, finance and guest boundaries to task selection.
-- The optional visit field is present only after the guest workflow release.
create function private.contact_tasks(p_org uuid,p_person uuid)
returns table(id uuid,title text) language sql stable security definer set search_path='' as $$
  select t.id,t.title from public.followup_tasks t
  where t.organization_id=p_org and t.person_id=p_person and t.status='open'
    and private.has_staff_permission(p_org,'followup.manage')
    and private.operational_followup_visible(p_org,t.id)
    and ((t.guest_decision_event_id is null and to_jsonb(t)->>'guest_visit_event_id' is null)
         or private.guest_team_has_access(p_org))
$$;

create function private.contact_log_entry(e private.contact_communication_log,p_video_allowed boolean)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('id',e.id,'staff_name',e.staff_name,'occurred_at',e.occurred_at,
    'action',e.action,'channel',e.channel,'media_hidden',hidden,
    'subject',case when not hidden then e.subject end,
    'body',case when not hidden then e.body end,
    'is_workflow',e.action in ('trigger','workflow'),
    'workflow_key',case when not hidden then e.workflow_key end,
    'task_id',e.task_id,'source_id',e.source_id,'status',e.status,'simulated',true,'delivered',false)
  from (select p_video_allowed is not true and
     private.contact_has_media(e.channel,e.subject,e.body,e.workflow_key) as hidden) as visibility
$$;

create function private.contact_communication_history(p_organization_id uuid,p_person_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  as_of timestamptz := clock_timestamp();
  staff_name text := private.contact_staff_name(p_organization_id,p_person_id);
  channels text[] := private.contact_channels(p_organization_id,p_person_id);
begin
  return jsonb_build_object(
    'staff_name',staff_name,'channels',channels,'can_send',cardinality(channels)>0,
    'video_allowed','video'=any(channels),'simulated',true,
    'blocked_reason',case
      when not private.person_permission(p_organization_id,p_person_id,'communications.send') then 'Staff permission needed'
      when cardinality(channels)=0 then 'No current consent for an available channel' end,
    'tasks',coalesce((select jsonb_agg(to_jsonb(t) order by t.title,t.id)
      from private.contact_tasks(p_organization_id,p_person_id) t),'[]'::jsonb),
    'entries',coalesce((select jsonb_agg(private.contact_log_entry(e,'video'=any(channels)) order by e.occurred_at desc,e.id desc)
      from private.contact_communication_log e where e.organization_id=p_organization_id and e.person_id=p_person_id
      and e.occurred_at between as_of-interval '720 hours' and as_of),'[]'::jsonb));
end $$;

-- Single write path for manual requests and trusted automation. No caller
-- can supply a sender, timestamp, delivery state or unreviewed destination.
create function private.contact_dispatch(
  p_organization_id uuid,p_person_id uuid,p_request_id uuid,p_action text,p_channel text,
  p_body text,p_workflow_key text,p_task_id uuid,p_subject text,p_source_id uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  staff_name text := private.contact_staff_name(p_organization_id,p_person_id);
  prior private.contact_communication_log;
  saved private.contact_communication_log;
  message text := nullif(btrim(p_body),'');
  heading text := nullif(btrim(p_subject),'');
  workflow text := nullif(btrim(p_workflow_key),'');
  task uuid := p_task_id;
  receipt jsonb;
  replay boolean;
  channels text[];
begin
  if p_request_id is null or p_action is null or p_action not in ('manual','trigger','resend','workflow')
     or (p_action in ('trigger','workflow')) is distinct from (workflow is not null)
     or workflow !~ '^[A-Za-z][A-Za-z0-9_.-]{0,79}$'
     or (p_action='resend' and num_nonnulls(p_source_id,p_task_id)<>1)
     or (p_action<>'resend' and num_nonnulls(p_source_id,p_task_id)<>0) then
    raise exception 'Invalid communication request' using errcode='22023';
  end if;

  -- Serialize on the same canonical contact as the guest editor. An edited
  -- address, withdrawn consent or newly identified minor blocks all actions.
  perform 1 from public.organization_people p
    where p.organization_id=p_organization_id and p.id=p_person_id for update;
  perform 1 from private.contact_channel_reviews c
    where c.organization_id=p_organization_id and c.person_id=p_person_id and c.channel=p_channel for share;
  perform 1 from private.member_intake_person_details d
    where d.organization_id=p_organization_id and d.person_id=p_person_id for share;
  perform 1 from private.guest_flow_people g
    where g.organization_id=p_organization_id and g.person_id=p_person_id for share;
  channels := private.contact_channels(p_organization_id,p_person_id);
  if p_channel is null or not (p_channel=any(channels)) then
    raise exception 'Channel unavailable for this contact' using errcode='42501';
  end if;

  if p_source_id is not null then
    select * into prior from private.contact_communication_log e
      where e.organization_id=p_organization_id and e.person_id=p_person_id and e.id=p_source_id
        and e.occurred_at>=clock_timestamp()-interval '720 hours';
    if not found or prior.channel<>p_channel or (message is not null and message<>prior.body)
       or (heading is not null and heading is distinct from prior.subject) then
      raise exception 'Choose an unchanged recent message' using errcode='22023';
    end if;
    message := prior.body;
    heading := prior.subject;
    workflow := prior.workflow_key;
    task := prior.task_id;
  end if;
  if task is not null and not exists (
    select 1 from private.contact_tasks(p_organization_id,p_person_id) t where t.id=task
  ) then
    raise exception 'Open follow-up unavailable' using errcode='42501';
  end if;

  -- Check the original stored message too on every resend and retry. An age
  -- correction must take effect even for an earlier accepted simulation.
  if not ('video'=any(channels)) and private.contact_has_media(p_channel,heading,message,workflow) then
    raise exception 'Use plain text without links or media for this contact' using errcode='22023';
  end if;

  -- Reservation occurs in the same transaction as simulation. A repeated
  -- request returns the original receipt and never invokes the adapter again.
  insert into private.contact_communication_log
    (organization_id,person_id,request_id,actor_id,staff_name,action,channel,body,
     subject,workflow_key,task_id,source_id,status)
  values
    (p_organization_id,p_person_id,p_request_id,auth.uid(),staff_name,p_action,p_channel,message,
     heading,workflow,task,p_source_id,'simulated')
  on conflict (organization_id,request_id) do nothing returning * into saved;
  replay := not found;
  if replay then
    select * into saved from private.contact_communication_log e
      where e.organization_id=p_organization_id and e.request_id=p_request_id;
    if not found or
       (saved.person_id,saved.actor_id,saved.action,saved.channel,saved.body,saved.subject,
        saved.workflow_key,saved.task_id,saved.source_id) is distinct from
       (p_person_id,auth.uid(),p_action,p_channel,message,heading,workflow,task,p_source_id) then
      raise exception 'Request ID already used' using errcode='22023';
    end if;
  else
    receipt := private.contact_simulate(p_channel,heading,message);
    if receipt is distinct from '{"status":"simulated","simulated":true,"delivered":false}'::jsonb then
      raise exception 'Only simulated communication is available';
    end if;
  end if;
  return jsonb_build_object('entry',private.contact_log_entry(saved,'video'=any(channels)),
                           'duplicate',replay,'simulated',true,'delivered',false);
end $$;

-- Owner-only workflow adapter for an authenticated initiating staff session.
-- The stable event UUID doubles as the retry key. No job is scheduled here.
create function private.contact_communication_workflow(
  p_organization_id uuid,p_person_id uuid,p_event_id uuid,p_workflow_key text,
  p_channel text,p_body text,p_subject text default null
) returns jsonb language sql security invoker set search_path='' as $$
  select private.contact_dispatch(p_organization_id,p_person_id,p_event_id,'workflow',
    p_channel,p_body,p_workflow_key,null,p_subject,null)
$$;

-- A staff trigger simulates one named workflow step. Only the internal adapter
-- may mark an entry as an automatically initiated workflow.
create function private.contact_communication_record(
  p_organization_id uuid,p_person_id uuid,p_request_id uuid,p_action text,p_channel text,
  p_body text,p_workflow_key text,p_task_id uuid,p_subject text,p_source_id uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if p_action is null or p_action not in ('manual','trigger','resend') then
    raise exception 'Choose a staff action' using errcode='22023';
  end if;
  return private.contact_dispatch(p_organization_id,p_person_id,p_request_id,p_action,
    p_channel,p_body,p_workflow_key,p_task_id,p_subject,p_source_id);
end $$;
create function public.contact_communication_history(p_organization_id uuid,p_person_id uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select private.contact_communication_history(p_organization_id,p_person_id)
$$;
create function public.contact_communication_record(
  p_organization_id uuid,p_person_id uuid,p_request_id uuid,p_action text,p_channel text,
  p_body text,p_workflow_key text default null,p_task_id uuid default null,
  p_subject text default null,p_source_id uuid default null
) returns jsonb language sql security invoker set search_path='' as $$
  select private.contact_communication_record(p_organization_id,p_person_id,p_request_id,
    p_action,p_channel,p_body,p_workflow_key,p_task_id,p_subject,p_source_id)
$$;

revoke all on function
  private.contact_has_media(text,text,text,text),
  private.contact_simulate(text,text,text),
  private.contact_staff_name(uuid,uuid),
  private.contact_channels(uuid,uuid),
  private.contact_tasks(uuid,uuid),
  private.contact_log_entry(private.contact_communication_log,boolean),
  private.contact_dispatch(uuid,uuid,uuid,text,text,text,text,uuid,text,uuid),
  private.contact_communication_workflow(uuid,uuid,uuid,text,text,text,text),
  private.contact_communication_record(uuid,uuid,uuid,text,text,text,text,uuid,text,uuid),
  private.contact_communication_history(uuid,uuid),
  public.contact_communication_record(uuid,uuid,uuid,text,text,text,text,uuid,text,uuid),
  public.contact_communication_history(uuid,uuid)
from public,anon,authenticated,service_role;
grant execute on function
  private.contact_communication_record(uuid,uuid,uuid,text,text,text,text,uuid,text,uuid),
  private.contact_communication_history(uuid,uuid),
  public.contact_communication_record(uuid,uuid,uuid,text,text,text,text,uuid,text,uuid),
  public.contact_communication_history(uuid,uuid)
to authenticated;
