-- Isolated GP giving rehearsal data. Existing giving sessions and ledger remain untouched.
create table private.gp_giving_checkouts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  household_id uuid,
  request_key text not null check (request_key ~ '^[A-Za-z0-9:_-]{1,120}$'),
  source text not null check (source in ('web','watch','app','sms')),
  stream_tag text check (stream_tag ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$'),
  attributed_fund_id uuid,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  total_minor bigint not null check (total_minor between 1 and 1000000000000),
  intent jsonb not null,
  vault_digest bytea,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, person_id, request_key),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id),
  foreign key (organization_id, household_id) references public.households(organization_id, id),
  foreign key (organization_id, attributed_fund_id) references public.giving_funds(organization_id, id),
  check ((stream_tag is null) = (attributed_fund_id is null))
);

create table private.gp_giving_legs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  checkout_id uuid not null,
  designation_number int not null check (designation_number between 1 and 20),
  fund_id uuid not null,
  fund_name text not null,
  tax_eligible boolean not null,
  route_id uuid not null,
  mid text not null check (mid ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$'),
  amount_minor bigint not null check (amount_minor between 1 and 1000000000000),
  state text not null default 'pending' check (state in ('pending','submitted','settled','refunded','failed','voided')),
  transaction_reference text check (transaction_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$'),
  failure_code text check (failure_code ~ '^[a-z][a-z0-9_-]{0,63}$'),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  settled_at timestamptz,
  refunded_at timestamptz,
  foreign key (organization_id, checkout_id) references private.gp_giving_checkouts(organization_id, id),
  foreign key (organization_id, fund_id) references public.giving_funds(organization_id, id),
  foreign key (organization_id, route_id) references public.giving_processor_routes(organization_id, id),
  unique (checkout_id, designation_number),
  unique (organization_id, id),
  unique (organization_id, route_id, transaction_reference),
  check (state in ('pending','failed') or (transaction_reference is not null and submitted_at is not null)),
  check ((state in ('settled','refunded')) = (settled_at is not null)),
  check ((state = 'refunded') = (refunded_at is not null))
);

create table private.gp_giving_submissions (
  organization_id uuid not null,
  leg_id uuid not null,
  operation text not null check (operation in ('charge','refund','void')),
  idempotency_key text not null,
  lease_token uuid not null,
  status text not null default 'started' check (status in ('started','completed','failed')),
  operation_reference text check (operation_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$'),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (organization_id, leg_id, operation),
  unique (organization_id, idempotency_key),
  foreign key (organization_id, leg_id) references private.gp_giving_legs(organization_id, id),
  check ((status = 'started') = (completed_at is null))
);

create index gp_giving_checkouts_household on private.gp_giving_checkouts(organization_id, household_id)
  where household_id is not null;
create index gp_giving_legs_fund on private.gp_giving_legs(organization_id, fund_id);
create index gp_giving_legs_settled on private.gp_giving_legs(organization_id, settled_at)
  where settled_at is not null;
create index gp_giving_legs_refunded on private.gp_giving_legs(organization_id, refunded_at)
  where refunded_at is not null;

alter table private.gp_giving_checkouts enable row level security;
alter table private.gp_giving_legs enable row level security;
alter table private.gp_giving_submissions enable row level security;
revoke all on private.gp_giving_checkouts, private.gp_giving_legs, private.gp_giving_submissions
  from public, anon, authenticated, service_role;

-- Reuse the existing public-fund, destination and MID configuration. Only configured NMI
-- sandbox routes with compatible currency and a MID are eligible for the fake adapter.
create function private.gp_giving_routes(p_org uuid)
returns table (fund_id uuid, fund_name text, fund_code text, tax_eligible boolean, route_id uuid, mid text, currency text)
language sql stable set search_path = '' as $$
  select f.id, f.name, f.code, f.tax_eligible, r.id, r.mid_reference, d.currency
  from public.giving_funds f
  join public.giving_destinations d on d.organization_id = f.organization_id and d.id = f.destination_id
  join public.giving_gateway_accounts g on g.organization_id = d.organization_id and g.id = d.gateway_id
  join public.giving_processor_routes r on r.organization_id = d.organization_id
    and r.id = d.processor_route_id and r.gateway_id = g.id
  join public.giving_organization_config c on c.organization_id = f.organization_id and c.currency = d.currency
  where f.organization_id = p_org and f.status = 'active' and f.is_public
    and (f.starts_on is null or f.starts_on <= current_date)
    and (f.ends_on is null or f.ends_on >= current_date)
    and d.active and g.provider = 'nmi' and g.environment = 'sandbox' and r.active
    and r.mid_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$' and c.minor_unit_scale = 2
$$;

create function private.gp_giving_checkout_json(p_checkout private.gp_giving_checkouts)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_checkout.id, 'currency', p_checkout.currency, 'totalMinor', p_checkout.total_minor,
    'source', p_checkout.source, 'streamTag', p_checkout.stream_tag,
    'attributedFundId', p_checkout.attributed_fund_id, 'legs',
    coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'fundId', l.fund_id,
        'fundName', l.fund_name, 'amountMinor', l.amount_minor, 'state', l.state) order by l.designation_number)
      from private.gp_giving_legs l
      where l.organization_id = p_checkout.organization_id and l.checkout_id = p_checkout.id
    ), '[]'::jsonb)
  )
$$;

create function private.gp_giving_create_checkout(p_org uuid, p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  checkout private.gp_giving_checkouts;
  person uuid := (p->>'personId')::uuid;
  household uuid := (p->>'householdId')::uuid;
  checkout_key text := p->>'requestKey';
  entry_source text := p->>'source';
  entry_stream text := p->>'streamTag';
  entry_fund uuid := (p->>'attributedFundId')::uuid;
  line jsonb;
  fund uuid;
  amount bigint;
  total bigint := 0;
  checkout_currency text;
  routed_count int;
  intent jsonb := '[]';
  frozen_legs jsonb;
begin
  perform private.giving_payload(p, array['personId','householdId','requestKey','source','streamTag','attributedFundId','designations']);
  if person is null or not exists (select 1 from public.organization_people
    where organization_id = p_org and id = person) then
    raise exception 'Giver unavailable' using errcode = '42501';
  end if;
  perform private.giving_identity(p_org, person, household);
  if checkout_key is null or checkout_key !~ '^[A-Za-z0-9:_-]{1,120}$'
    or entry_source is null or entry_source not in ('web','watch','app','sms')
    or (entry_stream is not null and entry_stream !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$')
    or ((entry_stream is null) <> (entry_fund is null))
    or jsonb_typeof(p->'designations') is distinct from 'array' then
    raise exception 'Invalid checkout request' using errcode = '22023';
  end if;
  if jsonb_array_length(p->'designations') not between 1 and 20 then
    raise exception 'Choose one to twenty designations' using errcode = '22023';
  end if;

  for line in select value from jsonb_array_elements(p->'designations') loop
    perform private.giving_payload(line, array['fundId','amountCents']);
    fund := (line->>'fundId')::uuid;
    if fund is null or jsonb_typeof(line->'amountCents') is distinct from 'number'
      or (line->>'amountCents') !~ '^[1-9][0-9]{0,12}$' then
      raise exception 'Choose a fund and an amount in whole cents' using errcode = '22023';
    end if;
    amount := (line->>'amountCents')::bigint;
    total := total + amount;
    intent := intent || jsonb_build_object('fundId', fund, 'amountCents', amount);
  end loop;
  if total > 1000000000000 then
    raise exception 'Checkout amount exceeds the maximum' using errcode = '22023';
  end if;
  if entry_fund is not null and not intent @> jsonb_build_array(jsonb_build_object('fundId', entry_fund)) then
    raise exception 'Stream attribution must match a designation' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(concat('gp-giving:', p_org, ':', person, ':', checkout_key), 0));
  select * into checkout from private.gp_giving_checkouts c
    where c.organization_id = p_org and c.person_id = person and c.request_key = checkout_key;
  if found then
    if checkout.intent is distinct from intent or checkout.household_id is distinct from household
      or checkout.source is distinct from entry_source or checkout.stream_tag is distinct from entry_stream
      or checkout.attributed_fund_id is distinct from entry_fund then
      raise exception 'Checkout request key was already used' using errcode = '23505';
    end if;
    return private.gp_giving_checkout_json(checkout);
  end if;

  select count(r.fund_id), min(r.currency), jsonb_agg(
    to_jsonb(r) || jsonb_build_object('amount_minor', (d.value->>'amountCents')::bigint) order by d.ordinality
  )
  into routed_count, checkout_currency, frozen_legs
  from jsonb_array_elements(intent) with ordinality as d
  left join private.gp_giving_routes(p_org) r on r.fund_id = (d.value->>'fundId')::uuid;
  if routed_count <> jsonb_array_length(intent) then
    raise exception 'Fund has no compatible rehearsal MID' using errcode = '22023';
  end if;

  insert into private.gp_giving_checkouts
    (organization_id, person_id, household_id, request_key, source, stream_tag, attributed_fund_id, currency, total_minor, intent)
    values (p_org, person, household, checkout_key, entry_source, entry_stream, entry_fund, checkout_currency, total, intent)
    returning * into checkout;
  insert into private.gp_giving_legs
    (organization_id, checkout_id, designation_number, fund_id, fund_name, tax_eligible, route_id, mid, amount_minor)
    select p_org, checkout.id, ordinality, (value->>'fund_id')::uuid, value->>'fund_name',
      (value->>'tax_eligible')::boolean, (value->>'route_id')::uuid, value->>'mid', (value->>'amount_minor')::bigint
    from jsonb_array_elements(frozen_legs) with ordinality;
  return private.gp_giving_checkout_json(checkout);
end
$$;

create function private.gp_giving_ledger(p_action text, p_org uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  checkout private.gp_giving_checkouts;
  leg private.gp_giving_legs;
  submission private.gp_giving_submissions;
  operation_name text := p->>'operation';
  next_state text := p->>'state';
  transaction_ref text := p->>'transactionReference';
  operation_ref text := p->>'operationReference';
  result_failure text := p->>'failureCode';
  vault_ref text := p->>'vaultReference';
  arrived_at timestamptz := now();
begin
  if p_action = 'funds' then
    return coalesce((
      select jsonb_agg(jsonb_build_object('id', fund_id, 'name', fund_name, 'code', fund_code, 'currency', currency)
        order by fund_name, fund_id)
      from private.gp_giving_routes(p_org)
    ), '[]'::jsonb);
  end if;
  if p_action = 'create' then
    return private.gp_giving_create_checkout(p_org, p);
  end if;

  select * into checkout from private.gp_giving_checkouts c
    where c.organization_id = p_org and c.person_id = (p->>'personId')::uuid and c.id = (p->>'checkoutId')::uuid;
  if not found then
    raise exception 'Checkout unavailable' using errcode = '42501';
  end if;
  if p_action = 'get' then
    return private.gp_giving_checkout_json(checkout);
  end if;

  -- Lock the checkout first when pinning a vault identity shared across all designations.
  if p_action = 'claim' and operation_name = 'charge' then
    select * into checkout from private.gp_giving_checkouts where id = checkout.id for update;
  end if;
  select * into leg from private.gp_giving_legs
    where organization_id = p_org and checkout_id = checkout.id and id = (p->>'legId')::uuid
    for update;
  if not found then
    raise exception 'Designation unavailable' using errcode = '42501';
  end if;

  if p_action = 'leg' then
    return jsonb_build_object('mid', leg.mid, 'transactionReference', leg.transaction_reference,
      'state', leg.state, 'amountCents', leg.amount_minor);
  elsif p_action = 'claim' then
    if operation_name is null or operation_name not in ('charge','refund','void') then
      raise exception 'Unsupported processor operation' using errcode = '22023';
    end if;
    if (operation_name = 'charge' and leg.state <> 'pending')
      or (operation_name = 'refund' and leg.state <> 'settled')
      or (operation_name = 'void' and leg.state <> 'submitted') then
      return null;
    end if;
    if operation_name = 'charge' then
      if vault_ref is null or vault_ref !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$' then
        raise exception 'Vault enrollment required' using errcode = '22023';
      end if;
      if checkout.vault_digest is null then
        update private.gp_giving_checkouts set vault_digest = sha256(convert_to(vault_ref, 'UTF8')) where id = checkout.id;
      elsif checkout.vault_digest <> sha256(convert_to(vault_ref, 'UTF8')) then
        raise exception 'Checkout uses an earlier vault enrollment' using errcode = '23505';
      end if;
    end if;
    -- A worker owns a short lease. A rehearsal replay must reuse the same operation key.
    insert into private.gp_giving_submissions as previous
      (organization_id, leg_id, operation, idempotency_key, lease_token)
      values (p_org, leg.id, operation_name, concat(leg.id, '_', operation_name), gen_random_uuid())
      on conflict (organization_id, leg_id, operation) do update
        set lease_token = excluded.lease_token, started_at = excluded.started_at
        where previous.status = 'started' and previous.started_at <= arrived_at - interval '30 seconds'
      returning * into submission;
    if not found then
      return null;
    end if;
    return jsonb_build_object('leaseToken', submission.lease_token, 'idempotencyKey', submission.idempotency_key,
      'mid', leg.mid, 'amountCents', leg.amount_minor, 'transactionReference', leg.transaction_reference);
  elsif p_action = 'finish' then
    select * into submission from private.gp_giving_submissions
      where organization_id = p_org and leg_id = leg.id and operation = operation_name
        and lease_token = (p->>'leaseToken')::uuid and status = 'started'
      for update;
    if not found then
      return null;
    end if;
    if next_state is null
      or (operation_name = 'charge' and next_state not in ('submitted','failed'))
      or (operation_name = 'refund' and next_state <> 'refunded')
      or (operation_name = 'void' and next_state <> 'voided')
      or (operation_name <> 'charge' and transaction_ref is distinct from leg.transaction_reference)
      or (next_state <> 'failed' and operation_ref is null) then
      raise exception 'Unexpected rehearsal processor result' using errcode = '22023';
    end if;
    update private.gp_giving_submissions set
      status = case when next_state = 'failed' then 'failed' else 'completed' end,
      operation_reference = operation_ref, completed_at = arrived_at
      where organization_id = p_org and leg_id = leg.id and operation = operation_name;
  elsif p_action = 'observe' then
    if transaction_ref is distinct from leg.transaction_reference
      or not coalesce((leg.state = 'submitted' and next_state in ('settled','failed','voided'))
        or (leg.state = 'settled' and next_state = 'refunded'), false)
      or exists (select 1 from private.gp_giving_submissions
        where organization_id = p_org and leg_id = leg.id and status = 'started') then
      return null;
    end if;
  else
    raise exception 'Unsupported rehearsal ledger action' using errcode = '22023';
  end if;

  update private.gp_giving_legs set state = next_state,
    transaction_reference = coalesce(transaction_ref, leg.transaction_reference),
    failure_code = case when next_state = 'failed' then result_failure end,
    submitted_at = case when next_state = 'submitted' then arrived_at else leg.submitted_at end,
    settled_at = case when next_state = 'settled' then arrived_at else leg.settled_at end,
    refunded_at = case when next_state = 'refunded' then arrived_at else leg.refunded_at end
    where id = leg.id;
  return null;
end
$$;

create function public.gp_giving_ledger(p_action text, p_org uuid, p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path = '' as $$
  select private.gp_giving_ledger(p_action, p_org, p_payload)
$$;

revoke all on function private.gp_giving_routes(uuid), private.gp_giving_checkout_json(private.gp_giving_checkouts),
  private.gp_giving_create_checkout(uuid,jsonb), private.gp_giving_ledger(text,uuid,jsonb),
  public.gp_giving_ledger(text,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.gp_giving_ledger(text,uuid,jsonb), private.gp_giving_ledger(text,uuid,jsonb)
  to service_role;
