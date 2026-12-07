-- Bind every non-enrollment dispatch to the frozen leg and its currently verified
-- processor on the same gateway that supplies the sandbox credential.
revoke all on function public.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text),
  private.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text) from public, anon, authenticated, service_role;

create function private.gp_giving_claim_nmi_sandbox_intent(
  p_org uuid, p_gateway uuid, p_operation text, p_operation_key text, p_order_reference text, p_processor_id text
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_operation = 'enroll' then
    if p_processor_id is not null then return false; end if;
  elsif p_processor_id is null or not exists (
    select 1 from private.gp_giving_submissions s
    join private.gp_giving_legs l on (l.organization_id, l.id) = (s.organization_id, s.leg_id)
    join public.giving_processor_routes r on (r.organization_id, r.id) = (l.organization_id, l.route_id)
    join private.payments_nmi_routes n on (n.organization_id, n.gateway_id, n.route_id) = (r.organization_id, r.gateway_id, r.id)
    where s.organization_id = p_org and s.idempotency_key = p_operation_key and s.operation = p_operation and s.status = 'started'
      and r.gateway_id = p_gateway and r.environment = 'sandbox' and r.active and r.currency = 'USD' and r.mid_reference = l.mid
      and n.processor_id = p_processor_id and n.enabled and n.verified_at is not null and nullif(btrim(n.proof_reference), '') is not null
  ) then
    return false;
  end if;
  return private.gp_giving_claim_nmi_sandbox_intent(p_org, p_gateway, p_operation, p_operation_key, p_order_reference);
end
$$;

create function public.gp_giving_claim_nmi_sandbox_intent(
  p_org uuid, p_gateway uuid, p_operation text, p_operation_key text, p_order_reference text, p_processor_id text
) returns boolean language sql security invoker set search_path = '' as $$
  select private.gp_giving_claim_nmi_sandbox_intent(p_org, p_gateway, p_operation, p_operation_key, p_order_reference, p_processor_id)
$$;

revoke all on function public.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text, text),
  private.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text, text),
  private.gp_giving_claim_nmi_sandbox_intent(uuid, uuid, text, text, text, text) to service_role;
