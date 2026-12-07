-- Forward candidate for isolated preview, after the Minden outreach campaign exists.
begin;

create table private.outreach_prechecklist_instances (
  campaign_id uuid primary key references public.outreach_campaigns(id),
  enabled boolean not null default false,
  host_church_name text not null check (length(btrim(host_church_name)) between 1 and 160),
  coordinator_name text not null check (length(btrim(coordinator_name)) between 1 and 160),
  coordinator_email text not null check (
    length(coordinator_email) <= 254 and coordinator_email ~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+\.[^[:space:]@,;<>]+$'
  ),
  revision integer not null default 1 check (revision > 0)
);

create table private.outreach_prechecklist_submissions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references private.outreach_prechecklist_instances(campaign_id),
  organization_id uuid not null,
  request_key uuid not null,
  answers jsonb not null,
  campaign_snapshot jsonb not null,
  submitted_at timestamptz not null default clock_timestamp(),
  foreign key (organization_id, campaign_id) references public.outreach_campaigns(organization_id, id),
  unique (campaign_id, request_key)
);
create index outreach_prechecklist_submissions_campaign_idx
  on private.outreach_prechecklist_submissions(campaign_id, submitted_at desc, id desc);

create table private.outreach_prechecklist_limits (
  campaign_id uuid not null references private.outreach_prechecklist_instances(campaign_id),
  network_fingerprint text not null,
  window_start timestamptz not null,
  attempts integer not null,
  primary key (campaign_id, network_fingerprint, window_start)
);
create index outreach_prechecklist_limits_expiry_idx
  on private.outreach_prechecklist_limits(campaign_id, window_start);

create table private.outreach_prechecklist_mail (
  submission_id uuid primary key references private.outreach_prechecklist_submissions(id),
  state text not null default 'pending' check (state in ('pending', 'sending', 'accepted', 'failed')),
  attempts integer not null default 0,
  first_attempt_at timestamptz,
  next_attempt_at timestamptz not null default clock_timestamp(),
  lease uuid,
  provider_id text,
  last_error text,
  accepted_at timestamptz
);
create index outreach_prechecklist_mail_due_idx
  on private.outreach_prechecklist_mail(next_attempt_at, submission_id)
  where state in ('pending', 'sending');

alter table private.outreach_prechecklist_instances enable row level security;
alter table private.outreach_prechecklist_submissions enable row level security;
alter table private.outreach_prechecklist_limits enable row level security;
alter table private.outreach_prechecklist_mail enable row level security;
revoke all on private.outreach_prechecklist_instances, private.outreach_prechecklist_submissions,
  private.outreach_prechecklist_limits, private.outreach_prechecklist_mail
  from public, anon, authenticated, service_role;

create function private.outreach_prechecklist_campaign(
  p_campaign public.outreach_campaigns,
  p_instance private.outreach_prechecklist_instances
) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_campaign.id,
    'name', p_campaign.name,
    'campaign_code', p_campaign.code,
    'slug', p_campaign.public_slug,
    'host_church_name', p_instance.host_church_name,
    'city', p_campaign.city,
    'state_province', p_campaign.state_province,
    'coordinator_name', p_instance.coordinator_name,
    'coordinator_email', p_instance.coordinator_email,
    'enabled', p_instance.enabled and p_campaign.status not in ('draft', 'completed', 'closed', 'cancelled'),
    'title', format(
      'OUTREACH Pre-Checklist and Agreement - Host Church: %s, %s',
      p_instance.host_church_name,
      concat_ws(', ', p_campaign.city, nullif(btrim(p_campaign.state_province), ''))
    )
  )
$$;

-- Only the published instance's display metadata is exposed to guests.
create function public.outreach_prechecklist_config(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'slug', config->'slug',
    'host_church_name', config->'host_church_name',
    'city', config->'city',
    'state_province', config->'state_province',
    'coordinator_name', config->'coordinator_name',
    'coordinator_email', config->'coordinator_email',
    'title', config->'title'
  )
  from (
    select private.outreach_prechecklist_campaign(c, i) as config
    from public.outreach_campaigns c
    join private.outreach_prechecklist_instances i on i.campaign_id = c.id
    where c.public_slug = p_slug and i.enabled
      and c.status not in ('draft', 'completed', 'closed', 'cancelled')
  ) as instance
$$;

create function private.outreach_prechecklist_can(p_campaign uuid) returns boolean
language sql security definer set search_path = '' as $$
  select private.outreach_registration_can(p_campaign, 'registration.view')
    and exists (
      select 1 from auth.users u
      where u.id = auth.uid() and u.deleted_at is null
        and (u.banned_until is null or u.banned_until <= clock_timestamp())
    )
    and exists (
      select 1
      from public.outreach_campaigns c
      where c.id = p_campaign and (
        exists (
          select 1 from public.outreach_campaign_assignments a
          where a.campaign_id = c.id and a.user_id = auth.uid() and a.active
            and a.effective_at <= clock_timestamp()
            and (a.expires_at is null or a.expires_at > clock_timestamp())
            and a.capabilities @> array['view', 'registration.view']
        )
        or private.has_staff_permission(c.organization_id, 'registrations.view')
        or (
          private.outreach_coordinator_now(c.organization_id, auth.uid())
          and private.outreach_team_permission_now(c.organization_id, 'outreach.view')
        )
        or (
          private.staff_assignment_active(c.organization_id, auth.uid())
          and exists (
            select 1 from public.outreach_campaign_admins a
            where a.organization_id = c.organization_id and a.user_id = auth.uid() and a.active
              and a.effective_at <= clock_timestamp()
              and (a.expires_at is null or a.expires_at > clock_timestamp())
          )
        )
      )
    )
$$;

create function private.outreach_prechecklist_validate(p_payload jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  responsibilities constant text[] := array[
    'candy', 'ice', 'water_cups', 'igloo_water', 'social_promotion', 'school_flyers', 'event_flyers',
    'design_notice', 'design_yes', 'design_no', 'church_information', 'food', 'send_location', 'permits',
    'inflatables_insurance'
  ];
  worker_fields constant text[] := array[
    'registration', 'bike_distribution', 'temporary_tattoos_face_painting', 'medical', 'inflatables',
    'water_stations', 'setup', 'altar_care'
  ];
  supply_fields constant text[] := array[
    'tables_8ft', 'tables_6ft', 'tables_4ft', 'igloos', 'coolers', 'bibles', 'folding_chairs',
    'bottled_water', 'trash_cans', 'tents'
  ];
  demographic_choices constant text[] := array[
    'spanish_population_yes', 'spanish_population_no', 'spanish_materials_yes', 'spanish_materials_no',
    'spanish_translators_yes', 'spanish_translators_no'
  ];
begin
  if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text) > 12000
    or jsonb_typeof(p_payload->'responsibilities') is distinct from 'array'
    or jsonb_typeof(p_payload->'workers') is distinct from 'object'
    or jsonb_typeof(p_payload->'supplies') is distinct from 'object'
    or jsonb_typeof(p_payload->'demographics') is distinct from 'string'
  then
    raise exception 'Invalid pre-checklist submission' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_object_keys(p_payload) as field
    where field not in ('responsibilities', 'workers', 'supplies', 'demographics')
  ) or (p_payload->>'demographics') <> all(demographic_choices)
    or jsonb_array_length(p_payload->'responsibilities') not between 1 and cardinality(responsibilities)
    or exists (
      select 1 from jsonb_array_elements(p_payload->'responsibilities') as item
      where jsonb_typeof(item) <> 'string' or (item #>> '{}') <> all(responsibilities)
    )
    or jsonb_array_length(p_payload->'responsibilities') <> (
      select count(distinct item) from jsonb_array_elements(p_payload->'responsibilities') as item
    )
    or not (p_payload->'workers' ?& worker_fields)
    or not (p_payload->'supplies' ?& supply_fields)
    or exists (
      select 1 from (
        select key, value, worker_fields as allowed from jsonb_each(p_payload->'workers')
        union all
        select key, value, supply_fields as allowed from jsonb_each(p_payload->'supplies')
      ) as entry
      where entry.key <> all(entry.allowed)
        or jsonb_typeof(entry.value) <> 'string'
        or char_length(entry.value #>> '{}') > 100
        or (entry.value #>> '{}') !~ '[^[:space:]]'
    )
  then
    raise exception 'Complete each required pre-checklist section' using errcode = '22023';
  end if;

  -- Canonicalize checkbox order so a retry with the same choices compares equally.
  return jsonb_set(p_payload, '{responsibilities}', (
    select jsonb_agg(key order by position)
    from unnest(responsibilities) with ordinality as item(key, position)
    where p_payload->'responsibilities' ? key
  ));
end
$$;

create function private.outreach_prechecklist_submit(
  p_slug text, p_request_key uuid, p_payload jsonb, p_network text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  campaign public.outreach_campaigns%rowtype;
  instance private.outreach_prechecklist_instances%rowtype;
  normalized jsonb;
  existing_answers jsonb;
  saved_id uuid;
  rate_attempts integer;
begin
  if p_request_key is null or p_network is null or p_network !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid pre-checklist request' using errcode = '22023';
  end if;

  select c.* into campaign
  from public.outreach_campaigns c
  where c.public_slug = p_slug and c.status not in ('draft', 'completed', 'closed', 'cancelled')
  for share;
  if not found then
    return jsonb_build_object('accepted', false, 'reason', 'closed');
  end if;
  select * into instance
  from private.outreach_prechecklist_instances
  where campaign_id = campaign.id and enabled
  for share;
  if not found then
    return jsonb_build_object('accepted', false, 'reason', 'closed');
  end if;

  normalized := private.outreach_prechecklist_validate(p_payload);
  delete from private.outreach_prechecklist_limits
  where campaign_id = campaign.id and window_start < now() - interval '2 days';
  insert into private.outreach_prechecklist_limits as rate(campaign_id, network_fingerprint, window_start, attempts)
  values (campaign.id, p_network, date_trunc('hour', now()), 1)
  on conflict (campaign_id, network_fingerprint, window_start)
  do update set attempts = least(rate.attempts + 1, 31)
  returning attempts into rate_attempts;
  if rate_attempts > 30 then
    return jsonb_build_object('accepted', false, 'reason', 'rate');
  end if;

  insert into private.outreach_prechecklist_submissions(
    campaign_id, organization_id, request_key, answers, campaign_snapshot
  ) values (
    campaign.id, campaign.organization_id, p_request_key, normalized,
    private.outreach_prechecklist_campaign(campaign, instance)
  )
  on conflict (campaign_id, request_key) do nothing
  returning id into saved_id;
  if found then
    insert into private.outreach_prechecklist_mail(submission_id) values (saved_id);
  else
    select id, answers into strict saved_id, existing_answers
    from private.outreach_prechecklist_submissions
    where campaign_id = campaign.id and request_key = p_request_key;
    if normalized is distinct from existing_answers then
      return jsonb_build_object('accepted', false, 'reason', 'conflict');
    end if;
  end if;

  return jsonb_build_object('accepted', true, 'submission_id', saved_id);
end
$$;

create function public.outreach_prechecklist_submit(
  p_slug text, p_request_key uuid, p_payload jsonb, p_network text
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.outreach_prechecklist_submit(p_slug, p_request_key, p_payload, p_network)
$$;

create function private.outreach_prechecklist_delivery(
  p_action text, p_id uuid default null, p_lease uuid default null, p_data jsonb default '{}'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  message private.outreach_prechecklist_mail%rowtype;
  snapshot jsonb;
  result_state text;
  retry_after_seconds integer := 60;
  current_time_at_call timestamptz := clock_timestamp();
begin
  if p_action = 'claim' then
    if p_id is null then
      select * into message
      from private.outreach_prechecklist_mail
      where state in ('pending', 'sending') and next_attempt_at <= current_time_at_call
      order by next_attempt_at, submission_id
      limit 1 for update skip locked;
    else
      select * into message from private.outreach_prechecklist_mail
      where submission_id = p_id for update;
    end if;
    if not found then
      return jsonb_build_object('state', 'idle');
    end if;
    if message.state in ('accepted', 'failed') or message.next_attempt_at > current_time_at_call then
      return jsonb_build_object('state', message.state);
    end if;
    if message.attempts >= 5 or message.first_attempt_at <= current_time_at_call - interval '23 hours' then
      update private.outreach_prechecklist_mail
      set state = 'failed', lease = null, last_error = 'Delivery retry limit reached'
      where submission_id = message.submission_id;
      return jsonb_build_object('state', 'failed');
    end if;
    update private.outreach_prechecklist_mail
    set state = 'sending', attempts = attempts + 1, lease = gen_random_uuid(),
      first_attempt_at = coalesce(first_attempt_at, current_time_at_call),
      next_attempt_at = current_time_at_call + interval '2 minutes'
    where submission_id = message.submission_id returning * into message;
    select campaign_snapshot into strict snapshot from private.outreach_prechecklist_submissions
    where id = message.submission_id;
    return jsonb_build_object(
      'state', 'claimed', 'submission_id', message.submission_id, 'lease', message.lease,
      'key', 'outreach-prechecklist-v1/' || message.submission_id,
      'payload', jsonb_build_object('coordinator_email', snapshot->>'coordinator_email', 'title', snapshot->>'title')
    );
  elsif p_action = 'result' then
    result_state := p_data->>'state';
    if result_state is null or result_state not in ('accepted', 'pending', 'failed')
      or (result_state = 'accepted' and coalesce(length(btrim(p_data->>'provider_id')), 0) not between 1 and 160)
    then
      raise exception 'Invalid notification result' using errcode = '22023';
    end if;
    if result_state = 'pending' and jsonb_typeof(p_data->'retry_after') = 'number' then
      retry_after_seconds := greatest(60, least(3600, (p_data->>'retry_after')::numeric))::integer;
    end if;
    update private.outreach_prechecklist_mail
    set state = result_state, lease = null,
      provider_id = case when result_state = 'accepted' then p_data->>'provider_id' end,
      accepted_at = case when result_state = 'accepted' then current_time_at_call end,
      last_error = case when result_state <> 'accepted' then left(p_data->>'error', 200) end,
      next_attempt_at = current_time_at_call + make_interval(secs => retry_after_seconds)
    where submission_id = p_id and state = 'sending'
      and lease = p_lease and next_attempt_at > current_time_at_call;
    if not found then
      raise exception 'Stale notification lease' using errcode = '42501';
    end if;
    return jsonb_build_object('state', result_state);
  end if;

  raise exception 'Invalid notification action' using errcode = '22023';
end
$$;

create function public.outreach_prechecklist_delivery(
  p_action text, p_id uuid default null, p_lease uuid default null, p_data jsonb default '{}'
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.outreach_prechecklist_delivery(p_action, p_id, p_lease, p_data)
$$;

create function private.outreach_prechecklist_workspace(
  p_action text, p_campaign uuid default null, p_submission uuid default null, p_offset integer default 0
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  campaign_config jsonb;
  result jsonb;
begin
  if p_action = 'campaigns' then
    return jsonb_build_object('campaigns', coalesce((
      select jsonb_agg(private.outreach_prechecklist_campaign(c, i) order by c.name, c.id)
      from public.outreach_campaigns c
      join private.outreach_prechecklist_instances i on i.campaign_id = c.id
      where private.outreach_prechecklist_can(c.id)
    ), '[]'::jsonb));
  end if;

  if not private.outreach_prechecklist_can(p_campaign) then
    raise exception 'Pre-checklist access denied' using errcode = '42501';
  end if;
  select private.outreach_prechecklist_campaign(c, i) into campaign_config
  from public.outreach_campaigns c
  join private.outreach_prechecklist_instances i on i.campaign_id = c.id
  where c.id = p_campaign;
  if not found then
    raise exception 'Pre-checklist access denied' using errcode = '42501';
  end if;

  if p_action = 'list' then
    with page as (
      select s.id, s.submitted_at, m.state as notification_state
      from private.outreach_prechecklist_submissions s
      join private.outreach_prechecklist_mail m on m.submission_id = s.id
      where s.campaign_id = p_campaign
      order by s.submitted_at desc, s.id desc
      limit 51 offset greatest(p_offset, 0)
    )
    select jsonb_build_object(
      'campaign', campaign_config, 'has_more', (select count(*) > 50 from page),
      'submissions', coalesce((
        select jsonb_agg(item order by item.submitted_at desc, item.id desc)
        from (select * from page order by submitted_at desc, id desc limit 50) as item
      ), '[]'::jsonb)
    ) into result;
  elsif p_action = 'detail' then
    select jsonb_build_object(
      'id', s.id, 'submitted_at', s.submitted_at, 'answers', s.answers,
      'campaign', s.campaign_snapshot, 'notification_state', m.state
    ) into result
    from private.outreach_prechecklist_submissions s
    join private.outreach_prechecklist_mail m on m.submission_id = s.id
    where s.campaign_id = p_campaign and s.id = p_submission;
    if not found then
      raise exception 'Pre-checklist submission unavailable' using errcode = '42501';
    end if;
  else
    raise exception 'Invalid pre-checklist action' using errcode = '22023';
  end if;

  return result;
end
$$;

create function public.outreach_prechecklist_workspace(
  p_action text, p_campaign uuid default null, p_submission uuid default null, p_offset integer default 0
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.outreach_prechecklist_workspace(p_action, p_campaign, p_submission, p_offset)
$$;

create function private.outreach_prechecklist_setup(p_campaign uuid, p_action text, p_payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.outreach_campaigns;
  instance private.outreach_prechecklist_instances;
begin
  if p_action is null or p_action not in ('get','save') or jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Invalid Pre-Checklist setup request' using errcode = '22023';
  end if;

  -- Setup can change the destination of confidential responses.
  -- Require organization staff administration, independent of review rights.
  select x.* into c from public.outreach_campaigns x where x.id = p_campaign;
  if c.id is null or not private.outreach_prechecklist_can(c.id)
    or not private.outreach_team_permission_now(c.organization_id, 'staff.manage') then
    raise exception 'Pre-Checklist setup access denied' using errcode = '42501';
  end if;

  if p_action = 'save' then
    perform 1 from public.outreach_campaigns x where x.id = p_campaign for update;
    select x.* into strict c from public.outreach_campaigns x where x.id = p_campaign;
    if not private.outreach_prechecklist_can(c.id)
      or not private.outreach_team_permission_now(c.organization_id, 'staff.manage') then
      raise exception 'Pre-Checklist setup access revoked' using errcode = '42501';
    end if;
  end if;

  select i.* into instance from private.outreach_prechecklist_instances i where i.campaign_id = c.id;
  if p_action = 'save' then
    if (p_payload->>'revision')::integer is distinct from coalesce(instance.revision, 0) then
      raise exception 'Pre-Checklist setup changed' using errcode = '40001';
    end if;
    if jsonb_typeof(p_payload->'enabled') is distinct from 'boolean'
      or jsonb_typeof(p_payload->'host_church_name') is distinct from 'string'
      or jsonb_typeof(p_payload->'coordinator_name') is distinct from 'string'
      or jsonb_typeof(p_payload->'coordinator_email') is distinct from 'string'
      or exists (select 1 from jsonb_object_keys(p_payload) k
        where k not in ('revision','enabled','host_church_name','coordinator_name','coordinator_email')) then
      raise exception 'Invalid Pre-Checklist instance details' using errcode = '22023';
    end if;
    if (p_payload->>'enabled')::boolean and
      (c.public_slug is null or c.status in ('draft','completed','closed','cancelled')) then
      raise exception 'Publish the campaign details before enabling its Pre-Checklist' using errcode = '22023';
    end if;
    insert into private.outreach_prechecklist_instances(campaign_id, enabled, host_church_name, coordinator_name, coordinator_email)
    values(c.id, (p_payload->>'enabled')::boolean, btrim(p_payload->>'host_church_name'),
      btrim(p_payload->>'coordinator_name'), lower(btrim(p_payload->>'coordinator_email')))
    on conflict (campaign_id) do update set enabled = excluded.enabled,
      host_church_name = excluded.host_church_name, coordinator_name = excluded.coordinator_name,
      coordinator_email = excluded.coordinator_email, revision = outreach_prechecklist_instances.revision + 1
    returning * into instance;
    perform private.outreach_audit(c.id, c.organization_id, 'prechecklist.instance.saved', c.id,
      jsonb_build_object('revision', instance.revision, 'enabled', instance.enabled));
  end if;
  return jsonb_build_object('name', c.name, 'slug', c.public_slug, 'instance',
    case when instance.campaign_id is not null then to_jsonb(instance) end);
end
$$;

create function public.outreach_prechecklist_setup(p_campaign uuid, p_action text, p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path = '' as $$
  select private.outreach_prechecklist_setup(p_campaign, p_action, p_payload)
$$;

revoke all on function private.outreach_prechecklist_campaign(public.outreach_campaigns, private.outreach_prechecklist_instances),
  public.outreach_prechecklist_config(text),
  private.outreach_prechecklist_can(uuid),
  private.outreach_prechecklist_validate(jsonb),
  private.outreach_prechecklist_submit(text, uuid, jsonb, text),
  public.outreach_prechecklist_submit(text, uuid, jsonb, text),
  private.outreach_prechecklist_delivery(text, uuid, uuid, jsonb),
  public.outreach_prechecklist_delivery(text, uuid, uuid, jsonb),
  private.outreach_prechecklist_workspace(text, uuid, uuid, integer),
  public.outreach_prechecklist_workspace(text, uuid, uuid, integer),
  private.outreach_prechecklist_setup(uuid, text, jsonb),
  public.outreach_prechecklist_setup(uuid, text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.outreach_prechecklist_config(text) to anon, authenticated;
grant execute on function private.outreach_prechecklist_submit(text, uuid, jsonb, text),
  public.outreach_prechecklist_submit(text, uuid, jsonb, text),
  private.outreach_prechecklist_delivery(text, uuid, uuid, jsonb),
  public.outreach_prechecklist_delivery(text, uuid, uuid, jsonb) to service_role;
grant execute on function private.outreach_prechecklist_workspace(text, uuid, uuid, integer),
  public.outreach_prechecklist_workspace(text, uuid, uuid, integer),
  private.outreach_prechecklist_setup(uuid, text, jsonb),
  public.outreach_prechecklist_setup(uuid, text, jsonb) to authenticated;

do $$
declare
  campaign_id uuid;
begin
  select c.id into strict campaign_id
  from public.outreach_campaigns c
  join public.organizations o on o.id = c.organization_id
  where o.slug = 'sowgo' and c.code = 'minden_la_2026' and c.public_slug = 'minden-2026';

  insert into private.outreach_prechecklist_instances(campaign_id, enabled, host_church_name, coordinator_name, coordinator_email)
  values (campaign_id, true, 'Living Word Church of Minden', 'Kelsea Johnson', 'outreach@championlifefwb.com');
end
$$;

commit;
