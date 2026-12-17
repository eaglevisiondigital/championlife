-- Staff campaign email is independent of registration receipts. No recipients are queued on install.
begin;

create table private.outreach_campaign_email_batches (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.outreach_campaigns(id),
  mode text not null check (mode in ('live', 'preview')),
  subject text not null check (length(subject) between 1 and 200 and subject !~ '[[:cntrl:]]'),
  body text not null check (length(body) between 1 and 8000),
  content_digest text not null,
  recipient_count integer not null check (recipient_count > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (campaign_id, mode, content_digest)
);

create table private.outreach_campaign_email_deliveries (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references private.outreach_campaign_email_batches(id),
  email text not null,
  first_name text,
  state text not null default 'pending' check (state in ('pending', 'sending', 'sent', 'failed', 'held')),
  attempts integer not null default 0 check (attempts between 0 and 3),
  first_attempt_at timestamptz,
  had_unconfirmed_attempt boolean not null default false,
  available_at timestamptz not null default now(),
  lease uuid,
  provider_id text unique check (length(provider_id) between 1 and 200),
  reason text check (length(reason) between 1 and 200),
  updated_at timestamptz not null default now(),
  unique (batch_id, email),
  check ((state = 'sending') = (lease is not null)),
  check ((state = 'sent') = (provider_id is not null)),
  check (state not in ('failed', 'held') or reason is not null)
);

create index outreach_campaign_email_batches_list_idx
  on private.outreach_campaign_email_batches (campaign_id, mode, created_at desc, id);

create index outreach_campaign_email_deliveries_queue_idx
  on private.outreach_campaign_email_deliveries (batch_id, available_at, id)
  where state in ('pending', 'sending');

alter table private.outreach_campaign_email_batches enable row level security;
alter table private.outreach_campaign_email_deliveries enable row level security;
revoke all on private.outreach_campaign_email_batches, private.outreach_campaign_email_deliveries
  from public, anon, authenticated, service_role;

create function private.outreach_campaign_email_can(p_campaign_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.outreach_campaigns c
    join public.organizations o on o.id = c.organization_id and o.slug = 'sowgo'
    where c.id = p_campaign_id
      and private.has_staff_permission(c.organization_id, 'communications.send')
      and private.outreach_registration_can(c.id, 'registration.manage')
  )
$$;

create function private.outreach_campaign_email_address(p_email text)
returns boolean language sql immutable set search_path = ''
as $$
  select coalesce(
    length(p_email) <= 254
    and length(split_part(p_email, '@', 1)) <= 64
    and p_email ~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]{2,63}$'
    and split_part(p_email, '@', 1) !~ '(^[.]|[.]$|[.][.])'
    and p_email !~ '(^|[.@+_-])(example|test|synthetic|dummy|fake|placeholder)([.+_@-]|[0-9]*@|$)'
    and p_email !~ '[.](invalid|test|localhost|example)$'
    and p_email !~ '^dt-[0-9]+@muse[.]ai$',
    false
  )
$$;

create function private.outreach_campaign_email_audience(p_campaign_id uuid, p_mode text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  with source as (
    select
      r.id,
      r.registered_at,
      coalesce('person/' || p.human_id, 'user/' || coalesce(p.user_id, d.user_id), 'person/' || p.id) as identity_key,
      lower(btrim(coalesce(nullif(btrim(d.email), ''), p.email))) as email,
      coalesce(nullif(btrim(d.first_name), ''), nullif(btrim(p.first_name), '')) as first_name,
      -- A linked Person is not an independent Minden opt-in. An existing
      -- decision card can still supply its own affirmative consent.
      case when c.code = 'minden_la_2026' then d.consent is true
        else d.id is null or d.consent is distinct from false end as eligible_status
    from public.outreach_campaign_registrants r
    join public.outreach_campaigns c on c.id = r.campaign_id
    left join public.outreach_registrations d on d.id = r.legacy_registration_id
    left join public.organization_people p on p.organization_id = r.organization_id and (
      p.id = r.person_id or (r.person_id is null and p.user_id = d.user_id)
    )
    where p_mode = 'live' and r.campaign_id = p_campaign_id

    union all

    select e.id, e.submitted_at, primary_person.identity_key, lower(btrim(e.email)), nullif(btrim(e.first_name), ''),
      e.status <> 'cancelled' and (
        c.code <> 'minden_la_2026' or e.consents->'ministry_followup' = 'true'::jsonb
      )
    from public.outreach_event_registrations e
    join public.outreach_campaigns c on c.id = e.campaign_id
    left join lateral (
      select coalesce('person/' || p.human_id, 'user/' || p.user_id, 'person/' || p.id) as identity_key
      from public.outreach_event_attendees a
      join public.outreach_campaign_registrants r on r.campaign_id = a.campaign_id and r.id = a.registrant_id
      join public.organization_people p on p.organization_id = r.organization_id and p.id = r.person_id
      where a.campaign_id = e.campaign_id and a.registration_id = e.id and a.active and a.relationship = 'self'
      order by a.id
      limit 1
    ) primary_person on true
    where p_mode = 'live' and e.campaign_id = p_campaign_id

    union all

    select null::uuid, null::timestamptz, null, 'dt-58@muse.ai', null, true
    where p_mode = 'preview'
  ), eligible as (
    select *, row_number() over (
      partition by coalesce(identity_key, 'row/' || id)
      order by first_name is null, registered_at desc, id
    ) as person_rank
    from source
    where eligible_status and (p_mode = 'preview' or private.outreach_campaign_email_address(email))
  ), recipients as (
    select distinct on (email) email, first_name
    from eligible
    where person_rank = 1
    order by email, first_name is null, registered_at desc, id
  ), totals as (
    select (select count(*) from source) as linked,
      (select count(*) from eligible) as valid,
      count(*) as eligible,
      coalesce(jsonb_agg(jsonb_build_object('email', email, 'first_name', first_name) order by email), '[]') as recipients
    from recipients
  )
  select jsonb_build_object(
    'linked', linked,
    'eligible', eligible,
    'excluded', linked - valid,
    'duplicates', valid - eligible,
    'snapshot', encode(sha256(convert_to(jsonb_build_array(p_campaign_id, p_mode, linked, valid, recipients)::text, 'UTF8')), 'hex'),
    'recipients', recipients
  )
  from totals
$$;

create function private.outreach_campaign_email_batch_summary(p_batch_id uuid, p_deliveries boolean)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', b.id,
    'subject', b.subject,
    'created_at', b.created_at,
    'eligible', b.recipient_count,
    'sent', count(*) filter (where d.state = 'sent'),
    'failed', count(*) filter (where d.state = 'failed'),
    'held', count(*) filter (where d.state = 'held'),
    'pending', count(*) filter (where d.state in ('pending', 'sending')),
    'deliveries', case when p_deliveries then coalesce(jsonb_agg(jsonb_build_object(
      'email', d.email, 'state', d.state, 'provider_id', d.provider_id,
      'reason', d.reason, 'updated_at', d.updated_at
    ) order by d.email) filter (where d.id is not null), '[]') else '[]'::jsonb end
  )
  from private.outreach_campaign_email_batches b
  left join private.outreach_campaign_email_deliveries d on d.batch_id = b.id
  where b.id = p_batch_id
  group by b.id
$$;

create function public.outreach_campaign_email_workspace(
  p_action text, p_campaign_id uuid default null, p_payload jsonb default '{}'
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  run_mode text := p_payload->>'mode';
  subject_line text := p_payload->>'subject';
  message_body text := replace(replace(p_payload->>'body', E'\r\n', E'\n'), E'\r', E'\n');
  expected_count text := p_payload->>'expected_recipient_count';
  expected_snapshot text := p_payload->>'expected_snapshot';
  audience jsonb;
  digest text;
  batch uuid;
begin
  if auth.uid() is null then
    raise exception 'Campaign email staff access required' using errcode = '42501';
  end if;

  if p_action = 'campaigns' then
    return coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'city', c.city, 'status', c.status)
        order by c.name, c.id)
      from public.outreach_campaigns c
      where private.outreach_campaign_email_can(c.id)
    ), '[]');
  end if;

  if not private.outreach_campaign_email_can(p_campaign_id) then
    raise exception 'Campaign email staff access required' using errcode = '42501';
  end if;
  if run_mode is null or run_mode not in ('live', 'preview') then
    raise exception 'Invalid campaign email mode' using errcode = '22023';
  end if;

  if p_action = 'audience' then
    return private.outreach_campaign_email_audience(p_campaign_id, run_mode) - 'recipients';
  end if;

  if p_action in ('batch', 'history') then
    if p_payload ? 'batch_id' then
      if p_payload->>'batch_id' is null or p_payload->>'batch_id' !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
        raise exception 'Invalid campaign email batch ID' using errcode = '22023';
      end if;
      batch := (p_payload->>'batch_id')::uuid;
    end if;

    if p_action = 'batch' then
      if batch is null or not exists (
        select 1 from private.outreach_campaign_email_batches b
        where b.id = batch and b.campaign_id = p_campaign_id and b.mode = run_mode
      ) then
        raise exception 'Campaign email batch unavailable' using errcode = '42501';
      end if;
      return private.outreach_campaign_email_batch_summary(batch, false);
    end if;

    return jsonb_build_object('batches', coalesce((
      select jsonb_agg(private.outreach_campaign_email_batch_summary(b.id, true) order by b.created_at desc, b.id)
      from private.outreach_campaign_email_batches b
      where b.campaign_id = p_campaign_id and b.mode = run_mode
        and (batch is null or b.id = batch)
    ), '[]'));
  end if;

  if p_action = 'prepare' then
    if jsonb_typeof(p_payload->'subject') is distinct from 'string'
      or subject_line !~ '[^[:space:]]' or length(subject_line) > 200 or subject_line ~ U&'[[:cntrl:]\2028\2029]'
      or jsonb_typeof(p_payload->'body') is distinct from 'string'
      or message_body !~ '[^[:space:]]' or length(message_body) > 8000
      or translate(message_body, E'\t\n', '') ~ '[[:cntrl:]]'
      or jsonb_typeof(p_payload->'expected_recipient_count') is distinct from 'number'
      or expected_count !~ '^([1-9][0-9]{0,3}|10000)$'
      or expected_snapshot is null or expected_snapshot !~ '^[a-f0-9]{64}$' then
      raise exception 'Invalid campaign email content or recipient count' using errcode = '22023';
    end if;

    digest := encode(sha256(convert_to(jsonb_build_array(subject_line, message_body)::text, 'UTF8')), 'hex');
    select b.id into batch from private.outreach_campaign_email_batches b
    where b.campaign_id = p_campaign_id and b.mode = run_mode and b.content_digest = digest;
    if found then
      return jsonb_build_object('batch_id', batch);
    end if;

    audience := private.outreach_campaign_email_audience(p_campaign_id, run_mode);
    if expected_count::integer <> (audience->>'eligible')::integer
      or expected_snapshot <> audience->>'snapshot' then
      raise exception 'Campaign email audience changed' using errcode = '40001';
    end if;

    insert into private.outreach_campaign_email_batches (
      campaign_id, mode, subject, body, content_digest, recipient_count, created_by
    ) values (p_campaign_id, run_mode, subject_line, message_body, digest, expected_count::integer, auth.uid())
    on conflict (campaign_id, mode, content_digest) do nothing
    returning id into batch;

    if found then
      insert into private.outreach_campaign_email_deliveries (batch_id, email, first_name)
      select batch, r.email, r.first_name
      from jsonb_to_recordset(audience->'recipients') as r(email text, first_name text);
    else
      select b.id into strict batch from private.outreach_campaign_email_batches b
      where b.campaign_id = p_campaign_id and b.mode = run_mode and b.content_digest = digest;
    end if;

    return jsonb_build_object('batch_id', batch);
  end if;

  raise exception 'Unknown campaign email action' using errcode = '22023';
end;
$$;

create function public.outreach_campaign_email_claim(p_batch_id uuid, p_mode text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  now_at timestamptz := statement_timestamp();
  batch private.outreach_campaign_email_batches;
  delivery private.outreach_campaign_email_deliveries;
begin
  select * into batch from private.outreach_campaign_email_batches b
  where b.id = p_batch_id and b.mode = p_mode;
  if not found then
    raise exception 'Campaign email batch unavailable' using errcode = '42501';
  end if;

  -- Recheck Minden on resume and retries. Keep the original batch and
  -- receipt history, but never claim an address that lost eligibility.
  if p_mode = 'live' and exists (
    select 1 from public.outreach_campaigns c where c.id = batch.campaign_id and c.code = 'minden_la_2026'
  ) then
    update private.outreach_campaign_email_deliveries d
    set state = 'held', reason = 'followup_permission_unconfirmed', lease = null, updated_at = now_at
    where d.batch_id = p_batch_id and d.state in ('pending', 'sending')
      and d.available_at <= now_at and not exists (
        select 1 from jsonb_to_recordset(
          private.outreach_campaign_email_audience(batch.campaign_id, p_mode)->'recipients'
        ) as eligible(email text) where eligible.email = d.email
      );
  end if;

  update private.outreach_campaign_email_deliveries d
  set state = 'held', lease = null, reason = 'provider_outcome_unconfirmed', updated_at = now_at
  where d.batch_id = p_batch_id and d.state = 'sending' and d.available_at <= now_at
    and (d.attempts >= 3 or d.first_attempt_at <= now_at - interval '1 hour');

  update private.outreach_campaign_email_deliveries d
  set state = case when d.had_unconfirmed_attempt then 'held' else 'failed' end,
    reason = case when d.had_unconfirmed_attempt then 'provider_outcome_unconfirmed'
      else coalesce(d.reason, 'retry_window_expired') end,
    updated_at = now_at
  where d.batch_id = p_batch_id and d.state = 'pending'
    and d.first_attempt_at <= now_at - interval '1 hour';

  with next_delivery as (
    select d.id
    from private.outreach_campaign_email_deliveries d
    where d.batch_id = p_batch_id and d.state in ('pending', 'sending')
      and d.available_at <= now_at and d.attempts < 3
      and (d.first_attempt_at is null or d.first_attempt_at > now_at - interval '1 hour')
    order by d.available_at, d.id
    limit 1 for update skip locked
  )
  update private.outreach_campaign_email_deliveries d
  set state = 'sending', lease = gen_random_uuid(), attempts = d.attempts + 1,
    had_unconfirmed_attempt = d.had_unconfirmed_attempt or d.state = 'sending',
    first_attempt_at = coalesce(d.first_attempt_at, now_at), available_at = now_at + interval '2 minutes',
    reason = null, updated_at = now_at
  from next_delivery
  where d.id = next_delivery.id
  returning d.* into delivery;

  if not found then
    return jsonb_build_object('state', 'empty');
  end if;
  return jsonb_build_object(
    'state', 'claimed', 'delivery_id', delivery.id, 'lease', delivery.lease,
    'key', 'sowgo-campaign-email-v1/' || delivery.id,
    'email', delivery.email, 'first_name', delivery.first_name, 'subject', batch.subject, 'body', batch.body
  );
end;
$$;

create function public.outreach_campaign_email_result(
  p_delivery_id uuid, p_lease uuid, p_state text, p_provider_id text default null, p_error text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  now_at timestamptz := statement_timestamp();
  next_state text;
begin
  if p_delivery_id is null or p_lease is null or p_state is null
    or p_state not in ('sent', 'failed', 'held', 'pending')
    or (p_state = 'sent') <> (p_provider_id is not null)
    or (p_state = 'sent') <> (p_error is null)
    or (p_provider_id is not null and p_provider_id !~ '^[A-Za-z0-9_.:-]{1,200}$')
    or (p_error is not null and (length(btrim(p_error)) not between 1 and 200 or p_error ~ '[[:cntrl:]]')) then
    raise exception 'Invalid campaign email result' using errcode = '22023';
  end if;

  update private.outreach_campaign_email_deliveries d
  set state = case
      when d.had_unconfirmed_attempt and (p_state = 'failed' or (p_state = 'pending' and d.attempts >= 3)) then 'held'
      when p_state = 'pending' and d.attempts >= 3 then 'failed'
      else p_state end,
    reason = case when d.had_unconfirmed_attempt and (p_state = 'failed' or (p_state = 'pending' and d.attempts >= 3))
      then 'provider_outcome_unconfirmed' else p_error end,
    lease = null, provider_id = p_provider_id, updated_at = now_at,
    available_at = now_at + case d.attempts when 1 then interval '10 seconds' else interval '30 seconds' end
  where d.id = p_delivery_id and d.lease = p_lease and d.state = 'sending'
  returning d.state into next_state;

  if not found then
    raise exception 'Stale campaign email delivery lease' using errcode = '22023';
  end if;
  return jsonb_build_object('state', next_state);
end;
$$;

revoke all on function private.outreach_campaign_email_can(uuid), private.outreach_campaign_email_address(text),
  private.outreach_campaign_email_audience(uuid, text), private.outreach_campaign_email_batch_summary(uuid, boolean),
  public.outreach_campaign_email_workspace(text, uuid, jsonb), public.outreach_campaign_email_claim(uuid, text),
  public.outreach_campaign_email_result(uuid, uuid, text, text, text)
  from public, anon, authenticated, service_role;

grant execute on function public.outreach_campaign_email_workspace(text, uuid, jsonb) to authenticated;
grant execute on function public.outreach_campaign_email_claim(uuid, text),
  public.outreach_campaign_email_result(uuid, uuid, text, text, text) to service_role;

commit;
