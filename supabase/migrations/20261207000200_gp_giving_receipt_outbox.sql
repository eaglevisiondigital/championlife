-- Freeze one receipt per checkout so delivery retries reuse the same recipient,
-- itemized payload, and provider idempotency key.
create table private.gp_giving_receipt_outbox (
  organization_id uuid not null,
  checkout_id uuid not null,
  recipient text,
  checkout_snapshot jsonb,
  lease_token uuid not null,
  lease_until timestamptz not null,
  created_at timestamptz not null,
  sent_at timestamptz,
  primary key (organization_id, checkout_id),
  foreign key (organization_id, checkout_id) references private.gp_giving_checkouts(organization_id, id),
  check ((sent_at is null) = (recipient is not null)),
  check ((sent_at is null) = (checkout_snapshot is not null))
);

alter table private.gp_giving_receipt_outbox enable row level security;
revoke all on private.gp_giving_receipt_outbox from public, anon, authenticated, service_role;

create function public.gp_giving_receipt(p_action text, p_org uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  person_id_arg uuid;
  checkout_id_arg uuid;
  lease_token_arg uuid;
  checkout private.gp_giving_checkouts;
  receipt private.gp_giving_receipt_outbox;
  receipt_recipient text;
  allocation_lines jsonb;
  has_pending boolean;
  has_missing_charge_details boolean;
  charged_minor bigint;
  leased_at timestamptz;
begin
  if p_action is null or p_action not in ('claim', 'finish') then
    raise exception 'Unsupported receipt action' using errcode = '22023';
  end if;

  begin
    person_id_arg := (p_payload->>'personId')::uuid;
    checkout_id_arg := (p_payload->>'checkoutId')::uuid;
    if p_action = 'finish' then
      lease_token_arg := (p_payload->>'leaseToken')::uuid;
    end if;
  exception when invalid_text_representation then
    raise exception 'Invalid receipt scope' using errcode = '22023';
  end;

  -- Serialize across receipt workers and avoid observing a charge group mid-update.
  select * into checkout from private.gp_giving_checkouts c
    where c.organization_id = p_org and c.person_id = person_id_arg and c.id = checkout_id_arg
    for update;
  if not found then
    raise exception 'Receipt checkout unavailable' using errcode = '42501';
  end if;

  select * into receipt from private.gp_giving_receipt_outbox r
    where r.organization_id = checkout.organization_id and r.checkout_id = checkout.id;

  if p_action = 'finish' then
    if receipt.lease_token is null or receipt.lease_token is distinct from lease_token_arg then
      return 'false'::jsonb;
    end if;
    if receipt.sent_at is null then
      update private.gp_giving_receipt_outbox r
        set sent_at = clock_timestamp(), recipient = null, checkout_snapshot = null
        where r.organization_id = checkout.organization_id and r.checkout_id = checkout.id;
    end if;
    return 'true'::jsonb;
  end if;

  leased_at := clock_timestamp();
  if receipt.checkout_id is not null then
    if receipt.sent_at is not null or receipt.lease_until > leased_at then
      return null;
    end if;
    update private.gp_giving_receipt_outbox r
      set lease_token = gen_random_uuid(), lease_until = leased_at + interval '60 seconds'
      where r.organization_id = checkout.organization_id and r.checkout_id = checkout.id
      returning * into receipt;
  else
    select bool_or(l.state = 'pending'),
      bool_or(l.state in ('submitted', 'settled', 'refunded', 'voided') and (
        nullif(btrim(l.statement_descriptor), '') is null or nullif(btrim(l.transaction_reference), '') is null)),
      coalesce(sum(l.amount_minor) filter (where l.state in ('submitted', 'settled')), 0),
      jsonb_agg(jsonb_build_object(
        'id', l.id, 'fundId', l.fund_id, 'fundName', l.fund_name, 'amountMinor', l.amount_minor,
        'state', l.state, 'statementDescriptor', l.statement_descriptor, 'transactionReference', l.transaction_reference
      ) order by l.designation_number)
      into has_pending, has_missing_charge_details, charged_minor, allocation_lines
      from private.gp_giving_legs l
      where l.organization_id = checkout.organization_id and l.checkout_id = checkout.id;
    if has_pending or charged_minor = 0 or has_missing_charge_details then
      return null;
    end if;

    receipt_recipient := btrim(p_payload->>'recipient');
    if receipt_recipient is null or length(receipt_recipient) > 254
      or receipt_recipient !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
      raise exception 'Invalid receipt recipient' using errcode = '22023';
    end if;

    insert into private.gp_giving_receipt_outbox
      (organization_id, checkout_id, recipient, checkout_snapshot, lease_token, lease_until, created_at)
      values (checkout.organization_id, checkout.id, receipt_recipient, jsonb_build_object(
        'id', checkout.id, 'currency', checkout.currency, 'totalMinor', checkout.total_minor,
        'chargedMinor', charged_minor, 'legs', allocation_lines
      ), gen_random_uuid(), leased_at + interval '60 seconds', leased_at)
      returning * into receipt;
  end if;

  return jsonb_build_object(
    'leaseToken', receipt.lease_token, 'idempotencyKey', 'gp-giving-receipt-v1/' || receipt.checkout_id,
    'recipient', receipt.recipient, 'checkout', receipt.checkout_snapshot
  );
end
$$;

revoke all on function public.gp_giving_receipt(text, uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.gp_giving_receipt(text, uuid, jsonb) to service_role;
