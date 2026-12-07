-- Keep each fund allocation while making its first allocation the anchor for a shared MID sale.
alter table private.gp_giving_legs
  add column charge_leg_id uuid,
  add column statement_descriptor text check (statement_descriptor is null or
    (length(statement_descriptor) <= 120 and length(btrim(statement_descriptor)) > 0
      and statement_descriptor !~ '[[:cntrl:]]')),
  add foreign key (organization_id, charge_leg_id) references private.gp_giving_legs(organization_id, id);

alter table private.gp_giving_legs drop constraint gp_giving_legs_organization_id_route_id_transaction_referen_key;
create unique index gp_giving_charge_reference on private.gp_giving_legs(organization_id, route_id, transaction_reference)
  where charge_leg_id is null or charge_leg_id = id;

create or replace function private.gp_giving_checkout_json(p_checkout private.gp_giving_checkouts)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_checkout.id, 'currency', p_checkout.currency, 'totalMinor', p_checkout.total_minor,
    'source', p_checkout.source, 'streamTag', p_checkout.stream_tag,
    'attributedFundId', p_checkout.attributed_fund_id, 'legs',
    coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', l.id, 'fundId', l.fund_id,
        'fundName', l.fund_name, 'amountMinor', l.amount_minor, 'state', l.state,
        'transactionReference', l.transaction_reference, 'statementDescriptor', l.statement_descriptor))
        order by l.designation_number)
      from private.gp_giving_legs l
      where l.organization_id = p_checkout.organization_id and l.checkout_id = p_checkout.id
    ), '[]'::jsonb)
  )
$$;

-- Call while holding the checkout row lock. A pre-upgrade attempted sale keeps its original
-- allocation and operation key. Untouched historical MIDs can safely be grouped on first use.
create function private.gp_giving_group_sales(p_org uuid, p_checkout uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from private.gp_giving_legs
    where organization_id = p_org and checkout_id = p_checkout and charge_leg_id is null) then
    return;
  end if;
  if exists (select 1 from private.gp_giving_legs
    where organization_id = p_org and checkout_id = p_checkout
    group by mid having count(distinct route_id) > 1) then
    raise exception 'A MID must identify one processor route for the checkout' using errcode = '22023';
  end if;
  with route_groups as (
    select l.mid, (array_agg(l.id order by l.designation_number))[1] as first_id,
      bool_and(l.state = 'pending' and s.leg_id is null) as can_consolidate
    from private.gp_giving_legs l
    left join private.gp_giving_submissions s
      on s.organization_id = l.organization_id and s.leg_id = l.id and s.operation = 'charge'
    where l.organization_id = p_org and l.checkout_id = p_checkout
    group by l.mid
  )
  update private.gp_giving_legs l
  set charge_leg_id = case when g.can_consolidate then g.first_id else l.id end
  from route_groups g
  where l.organization_id = p_org and l.checkout_id = p_checkout and l.charge_leg_id is null and l.mid = g.mid;
end
$$;

alter function private.gp_giving_ledger(text,uuid,jsonb) rename to gp_giving_allocation_ledger;

create function private.gp_giving_ledger(p_action text, p_org uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  checkout private.gp_giving_checkouts;
  allocation private.gp_giving_legs;
  sale private.gp_giving_legs;
  operation_name text := p->>'operation';
  descriptor text := p->>'statementDescriptor';
  payload jsonb;
  result jsonb;
  group_amount bigint;
  group_count int;
  earlier_attempts int;
begin
  if p_action in ('funds', 'get') then
    return private.gp_giving_allocation_ledger(p_action, p_org, p);
  elsif p_action = 'create' then
    result := private.gp_giving_create_checkout(p_org, p);
    select * into checkout from private.gp_giving_checkouts
      where organization_id = p_org and id = (result->>'id')::uuid for update;
    perform private.gp_giving_group_sales(p_org, checkout.id);
    return result;
  end if;

  select * into checkout from private.gp_giving_checkouts
    where organization_id = p_org and person_id = (p->>'personId')::uuid and id = (p->>'checkoutId')::uuid
    for update;
  if not found then
    raise exception 'Checkout unavailable' using errcode = '42501';
  end if;
  if p_action = 'claim' and operation_name = 'charge' then
    perform private.gp_giving_group_sales(p_org, checkout.id);
  end if;
  select * into allocation from private.gp_giving_legs
    where organization_id = p_org and checkout_id = checkout.id and id = (p->>'legId')::uuid;
  if not found then
    raise exception 'Designation unavailable' using errcode = '42501';
  end if;
  if operation_name = 'refund' then
    return private.gp_giving_allocation_ledger(p_action, p_org, p);
  end if;

  select * into sale from private.gp_giving_legs
    where organization_id = p_org and checkout_id = checkout.id and id = coalesce(allocation.charge_leg_id, allocation.id);
  select sum(amount_minor), count(*) into group_amount, group_count from private.gp_giving_legs
    where organization_id = p_org and checkout_id = checkout.id and coalesce(charge_leg_id, id) = sale.id;
  if p_action = 'leg' then
    return jsonb_build_object('mid', sale.mid, 'transactionReference', sale.transaction_reference,
      'state', allocation.state, 'amountCents', group_amount);
  end if;

  payload := p || jsonb_build_object('legId', sale.id);
  if p_action = 'claim' then
    if operation_name = 'charge' and sale.state = 'pending' and exists (
      select 1 from private.gp_giving_legs where organization_id = p_org and checkout_id = checkout.id
        and mid = sale.mid and coalesce(charge_leg_id, id) <> sale.id
    ) then
      -- Resume one known attempt using its original idempotency key. Hold unattempted
      -- allocations on that MID for review, allowing unrelated MIDs to proceed.
      select count(*) into earlier_attempts from private.gp_giving_submissions s
        join private.gp_giving_legs l on l.organization_id = s.organization_id and l.id = s.leg_id
        where l.organization_id = p_org and l.checkout_id = checkout.id and l.mid = sale.mid and s.operation = 'charge';
      if earlier_attempts <> 1 or not exists (
        select 1 from private.gp_giving_submissions where organization_id = p_org
          and leg_id = sale.id and operation = 'charge' and status = 'started'
      ) then
        return null;
      end if;
    end if;
    result := private.gp_giving_allocation_ledger(p_action, p_org, payload);
    if result is not null then
      return result || jsonb_build_object('amountCents', group_amount);
    end if;
    return null;
  end if;

  if p_action = 'finish' then
    if not exists (select 1 from private.gp_giving_submissions
      where organization_id = p_org and leg_id = sale.id and operation = operation_name
        and lease_token = (p->>'leaseToken')::uuid and status = 'started') then
      return null;
    end if;
  elsif p_action = 'observe' then
    if (p->>'transactionReference') is distinct from sale.transaction_reference or sale.transaction_reference is null
      or (group_count > 1 and p->>'state' = 'refunded') then
      return null;
    end if;
  end if;

  perform private.gp_giving_allocation_ledger(p_action, p_org, payload);
  if (p_action = 'finish' and operation_name = 'charge') or p_action = 'observe' then
    -- Keep the sale even if its observed descriptor is unavailable. Receipt dispatch waits
    -- for the verified descriptor. Preserve exact characters and never substitute a label.
    if descriptor is not null and length(descriptor) <= 120 and length(btrim(descriptor)) > 0
      and descriptor !~ '[[:cntrl:]]' then
      update private.gp_giving_legs set statement_descriptor = descriptor
        where id = sale.id and transaction_reference is not null and statement_descriptor is null;
    end if;
  end if;
  if p_action in ('finish', 'observe') then
    update private.gp_giving_legs l set state = case when l.state in ('pending', 'submitted') then current_sale.state else l.state end,
      transaction_reference = coalesce(l.transaction_reference, current_sale.transaction_reference),
      failure_code = case when l.state in ('pending', 'submitted') then current_sale.failure_code else l.failure_code end,
      statement_descriptor = coalesce(l.statement_descriptor, current_sale.statement_descriptor),
      submitted_at = coalesce(l.submitted_at, current_sale.submitted_at),
      settled_at = coalesce(l.settled_at, current_sale.settled_at)
    from private.gp_giving_legs current_sale
    where current_sale.id = sale.id and l.charge_leg_id = current_sale.id and l.id <> current_sale.id
      and l.organization_id = p_org and l.checkout_id = checkout.id;
  end if;
  return null;
end
$$;

create or replace function public.gp_giving_ledger(p_action text, p_org uuid, p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path = '' as $$
  select private.gp_giving_ledger(p_action, p_org, p_payload)
$$;

revoke all on function private.gp_giving_allocation_ledger(text,uuid,jsonb), private.gp_giving_group_sales(uuid,uuid),
  private.gp_giving_ledger(text,uuid,jsonb), public.gp_giving_ledger(text,uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.gp_giving_ledger(text,uuid,jsonb), private.gp_giving_ledger(text,uuid,jsonb) to service_role;
