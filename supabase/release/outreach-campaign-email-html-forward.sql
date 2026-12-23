-- Apply after outreach-campaign-email-forward.sql. Existing batches retain their text-only payload.
begin;
set local lock_timeout = '5s';

alter table private.outreach_campaign_email_batches
  add column html text check (length(html) between 1 and 90000);

-- Replace the two existing RPCs in place to preserve their grants.
create or replace function public.outreach_campaign_email_workspace(
  p_action text, p_campaign_id uuid default null, p_payload jsonb default '{}'
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  run_mode text := p_payload->>'mode';
  subject_line text := p_payload->>'subject';
  message_body text := replace(replace(p_payload->>'body', E'\r\n', E'\n'), E'\r', E'\n');
  message_html text := p_payload->>'html';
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

  if p_action in ('prepare', 'prepare_html') then
    if jsonb_typeof(p_payload->'subject') is distinct from 'string'
      or subject_line !~ '[^[:space:]]' or length(subject_line) > 200 or subject_line ~ U&'[[:cntrl:]\2028\2029]'
      or jsonb_typeof(p_payload->'body') is distinct from 'string'
      or message_body !~ '[^[:space:]]' or length(message_body) > 8000
      or translate(message_body, E'\t\n', '') ~ '[[:cntrl:]]'
      or (p_action = 'prepare_html') <> (p_payload ? 'html')
      or (p_payload ? 'html' and (
        jsonb_typeof(p_payload->'html') is distinct from 'string'
        or message_html !~ '[^[:space:]]' or length(message_html) > 90000
        or translate(message_html, E'\t\r\n', '') ~ '[[:cntrl:]]'
      ))
      or jsonb_typeof(p_payload->'expected_recipient_count') is distinct from 'number'
      or expected_count !~ '^([1-9][0-9]{0,3}|10000)$'
      or expected_snapshot is null or expected_snapshot !~ '^[a-f0-9]{64}$' then
      raise exception 'Invalid campaign email content or recipient count' using errcode = '22023';
    end if;

    -- Retain the original digest for text-only batches, including retries after this upgrade.
    digest := encode(sha256(convert_to((case when message_html is null
      then jsonb_build_array(subject_line, message_body)
      else jsonb_build_array(subject_line, message_body, message_html)
    end)::text, 'UTF8')), 'hex');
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
      campaign_id, mode, subject, body, html, content_digest, recipient_count, created_by
    ) values (p_campaign_id, run_mode, subject_line, message_body, message_html, digest, expected_count::integer, auth.uid())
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

create or replace function public.outreach_campaign_email_claim(p_batch_id uuid, p_mode text)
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
  ) || case when batch.html is null then '{}'::jsonb else jsonb_build_object('html', batch.html) end;
end;
$$;

-- Only the server can check the address for an isolated test send. The existing
-- effective permissions view checks both grant and staff assignment validity.
create function public.outreach_campaign_email_test_allowed(p_email text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join private.effective_staff_permissions p on p.user_id = u.id
    join public.organizations o on o.id = p.organization_id
    where u.email = p_email and u.email_confirmed_at is not null
      and o.slug = 'sowgo' and p.permission = 'communications.send'
  )
$$;

revoke all on function public.outreach_campaign_email_test_allowed(text)
  from public, anon, authenticated, service_role;
grant execute on function public.outreach_campaign_email_test_allowed(text) to service_role;

commit;
