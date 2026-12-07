-- Record the outbound handoff before dispatch. A failed or expired app lease cannot
-- authorize another mutation. Reconcile an uncertain result by NMI order reference.
create table private.gp_giving_nmi_sandbox_intents (
  organization_id uuid not null,
  gateway_id uuid not null,
  operation text not null check (operation in ('enroll', 'charge', 'refund', 'void')),
  operation_digest bytea not null check (pg_catalog.octet_length(operation_digest) = 32),
  order_reference text not null check (order_reference ~ '^GP[0-9a-f]{60}$'),
  dispatched_at timestamptz not null default clock_timestamp(),
  primary key (gateway_id, operation, operation_digest),
  unique (gateway_id, order_reference),
  foreign key (organization_id, gateway_id) references public.giving_gateway_accounts (organization_id, id)
);
alter table private.gp_giving_nmi_sandbox_intents enable row level security;
revoke all on private.gp_giving_nmi_sandbox_intents from public, anon, authenticated, service_role;

create function private.gp_giving_claim_nmi_sandbox_intent(
  p_org uuid, p_gateway uuid, p_operation text, p_operation_key text, p_order_reference text
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_org is null or p_gateway is null or p_operation is null or
      p_operation not in ('enroll', 'charge', 'refund', 'void') or
      p_operation_key is null or p_operation_key !~ '^[A-Za-z0-9_:-]{1,120}$' or
      p_operation_key ~ '^[0-9]{13,19}$' or
      p_order_reference is null or p_order_reference !~ '^GP[0-9a-f]{60}$' then
    return false;
  end if;
  if not exists (
    select 1 from public.giving_gateway_accounts g
    join private.payments_nmi_accounts a on (a.organization_id, a.gateway_id) = (g.organization_id, g.id)
    where (g.organization_id, g.id) = (p_org, p_gateway) and g.provider = 'nmi' and
      g.environment = 'sandbox' and a.environment = 'sandbox' and a.enabled and a.last_verified_at is not null
  ) then
    return false;
  end if;
  insert into private.gp_giving_nmi_sandbox_intents
    (organization_id, gateway_id, operation, operation_digest, order_reference)
  values (p_org, p_gateway, p_operation, pg_catalog.sha256(pg_catalog.convert_to(p_operation_key, 'UTF8')), p_order_reference)
  on conflict do nothing;
  return found;
end
$$;

create function public.gp_giving_claim_nmi_sandbox_intent(
  p_org uuid, p_gateway uuid, p_operation text, p_operation_key text, p_order_reference text
) returns boolean language sql security invoker set search_path = '' as $$
  select private.gp_giving_claim_nmi_sandbox_intent(p_org, p_gateway, p_operation, p_operation_key, p_order_reference)
$$;

revoke all on function public.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text),
  private.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text),
  private.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text) to service_role;
