-- Offline acceptance candidate for rypmibgtfdynbxcrdtvc / TEST merchant 1376550.
-- Install atomically after the reviewed order and adjustment code. No scheduler,
-- route, grant or switch is added. A restart owner can drain without redelivery.
do $install$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  target constant regprocedure := 'private.nmi_giving_service(text,uuid,jsonb)'::regprocedure;
  original text;
  before_acl aclitem[];
  anchor constant text := $old$ if found then if computed_digest<>p->>'digest'then raise exception 'Webhook replay conflict'using errcode='PT409';end if;return jsonb_build_object('duplicate',true);end if;$old$;
  replacement constant text := $new$ if found then
   if computed_digest is distinct from p->>'digest' then
     raise exception 'Webhook replay conflict' using errcode='PT409';
   end if;
   if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
      and account.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
      and account.merchant_reference='1376550' and p->>'kind'='transaction'
      and not (p?'subscription_reference') then
     perform private.gp_test_resolve_late_lookup(p->>'event_id',computed_digest,
                                                p->>'provider_reference',p->>'processor_id');
   end if;
   return jsonb_build_object('duplicate',true);
 end if;$new$;
  helper regprocedure;
begin
  perform private.giving_lock(org);
  select pg_get_functiondef(f.oid), f.proacl into strict original,before_acl
    from pg_proc f where f.oid=target and current_user='postgres' and f.proowner='postgres'::regrole
      and f.prosecdef and f.proconfig=array['search_path=""']
      and not has_function_privilege('anon',target,'execute')
      and not has_function_privilege('authenticated',target,'execute')
      and has_function_privilege('service_role',target,'execute')
      and encode(sha256(convert_to(f.prosrc,'UTF8')),'hex') in (
        -- Disposable 39-migration order fixture and reviewed TEST settlement package.
        'e2ca0e3349ddaed4375bd933c6f1a7edc5d331bde23d1eb6e14acd268e132ea2',
        '79c2b5222c54027e43364856643aa3bf6ca0a1a25ce8d4f8c163d2854674f16f');
  if cardinality(string_to_array(original,anchor))<>2 or not exists (
    select from private.payments_nmi_accounts a
    join public.giving_gateway_accounts g on g.organization_id=org and g.id=a.gateway_id
    join private.nmi_giving_control c on c.organization_id=org
    join private.nmi_giving_forms f on f.organization_id=org and f.id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
    where a.organization_id=org and a.gateway_id=gw and a.merchant_reference='1376550'
      and g.nonsecret_account_reference='1376550' and g.provider='nmi' and g.configuration_status='held'
      and a.environment='sandbox' and g.environment='sandbox' and c.environment='sandbox'
      and not g.enabled and not a.enabled and not c.enabled and not f.enabled
  ) then raise exception 'Expected held 1376550 and the reviewed webhook branch'; end if;

  -- Both callers already hold the organization lock used by claim/handoff.
  -- Resolve a redundant local task only. The event never proves money moved.
  create function private.gp_test_resolve_late_lookup(
    event_ref text, body_digest text, transaction_ref text, processor text
  ) returns boolean language plpgsql strict security invoker set search_path='' as $resolve$
  declare
    org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
    gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
    work record;
  begin
    -- A single stored event must identify exactly one service-created lookup.
    -- Never repurpose an adjustment, a browser action or a worker's lease.
    if body_digest !~ '^[a-f0-9]{64}$' or
       (select count(*) from private.nmi_giving_events e
          where e.gateway_id=gw and e.digest=body_digest)<>1 or
       (select count(*) from private.payments_operations op
          where op.organization_id=org and op.gateway_id=gw
            and op.operation='transaction' and op.payload_digest=body_digest)<>1
    then return false; end if;

    select a.id, a.session_id, a.parent_attempt_id, l.id leg, l.status, l.currency,
           l.amount_minor, l.route_snapshot, line.fund_id
      into work
      from private.nmi_giving_events e
      join private.payments_nmi_accounts acct on acct.organization_id=org and acct.gateway_id=gw
      join public.giving_gateway_accounts g on g.organization_id=org and g.id=gw
      join private.payments_operations op on op.organization_id=org and op.gateway_id=gw
        and op.operation='transaction' and op.payload_digest=e.digest
      join private.nmi_giving_attempts a on a.organization_id=org and a.id=op.id
      join public.giving_sessions s on s.organization_id=org and s.id=a.session_id
      join private.nmi_giving_checkouts c on c.organization_id=org and c.session_id=s.id
      join public.giving_transaction_legs l on l.organization_id=org and l.id=op.leg_id and l.session_id=s.id
      join public.giving_session_lines line on line.organization_id=org and line.session_id=s.id and line.leg_id=l.id
      join private.nmi_giving_attempts parent on parent.organization_id=org and parent.session_id=s.id
        and parent.id=a.parent_attempt_id and parent.provider_reference=e.provider_reference
      join private.payments_operations base on base.organization_id=org and base.id=parent.id
        and base.leg_id=l.id and base.gateway_id=gw
      join private.payments_nmi_routes r on r.organization_id=org and r.gateway_id=gw
        and r.route_id::text=l.route_snapshot->>'processor_route_id'
      join public.giving_processor_routes gr on gr.organization_id=org and gr.gateway_id=gw and gr.id=r.route_id
      where e.gateway_id=gw and e.organization_id=org and e.event_id=event_ref
        and e.digest=body_digest and e.kind='transaction' and e.provider_reference=transaction_ref
        and acct.environment='sandbox' and acct.merchant_reference='1376550' and acct.last_verified_at is not null
        and g.provider='nmi' and g.environment='sandbox' and g.nonsecret_account_reference='1376550'
        and s.source='nmi_sandbox' and s.currency=l.currency and l.currency in ('USD','CAD')
        and c.form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11' and c.frequency='once'
        and encode(sha256(convert_to(s.id::text,'UTF8')),'hex')<>'09dd0c1a1993384ab0cfad01c494a3c3b6d3c58c753e986f87b1700302e34e3d'
        and op.status='held' and op.refund_id is null and op.lease_token is null and op.lease_created_at is null
        and a.authority_kind='service' and a.actor_id is null and a.state='prepared' and a.lease is null
        and not a.save_method and a.instruction_id is null and a.plan_reference is null
        and a.provider_reference=transaction_ref and l.provider_reference=transaction_ref
        and parent.state='completed' and base.status='completed' and parent.parent_attempt_id is null
        and ((l.status='refunded' and base.operation='sale') or (l.status='voided' and base.operation='authorize'))
        and op.amount_minor=l.amount_minor and base.amount_minor=l.amount_minor and line.amount_minor=l.amount_minor
        and line.fund_id::text=l.route_snapshot->>'fund_id' and line.route_snapshot=l.route_snapshot
        and l.route_snapshot->>'gateway_id'=gw::text and l.route_snapshot->>'provider'='nmi'
        and l.route_snapshot->>'environment'='sandbox' and l.route_snapshot->>'currency'=l.currency
        and gr.revision::text=l.route_snapshot->>'processor_revision' and gr.environment='sandbox'
        and gr.processor_reference=processor and gr.external_processor_id=processor and r.processor_id=processor
        and ((r.route_id='7fd20a07-1839-40fb-a852-3a99dd2cbb21' and processor='ccprocessora'
              and r.proof_reference='DT-20261217-NMI-1376550-8548094')
          or (r.route_id='7fd20a07-1839-40fb-a852-3a99dd2cbb24' and processor='ccprocessorb'
              and r.proof_reference='DT-20261217-NMI-1376550-8548095'))
        and not exists(select from private.nmi_giving_results x where x.attempt_id=a.id)
        and not exists(select from public.giving_audit x where x.organization_id=org and x.subject_id=a.id
          and x.action in ('nmi.operation.dispatched','nmi.operation.late_resolved'))
        and not exists(select from public.giving_session_lines other where other.leg_id=l.id and other.id<>line.id)
      for update of a,op;
    if not found then return false; end if;

    -- The later TEST settlement package reserves its own early-sale lookups.
    if to_regclass('private.gp_test_early_lookup') is not null then
      if exists(select from private.gp_test_early_lookup k where k.lookup_id=work.id or k.digest=body_digest)
        or exists(select from private.gp_test_early_sale h where h.gateway_id=gw and h.event_id=event_ref)
      then return false; end if;
    end if;

    -- Require one recorded full adjustment with its outcome. A partial refund,
    -- missing evidence, additional adjustment or inconsistent ledger stays held.
    if (select count(*) from public.giving_refunds r where r.leg_id=work.leg)<>1
      or not exists (
        select from public.giving_refunds r join public.giving_refund_outcomes outcome
          on outcome.organization_id=org and outcome.refund_id=r.id and outcome.gateway_id=gw
        where r.organization_id=org and r.leg_id=work.leg and r.status='recorded'
          and r.amount_minor=work.amount_minor and outcome.provider_reference<>''
          and outcome.payload_digest ~ '^[a-f0-9]{64}$'
          and r.kind=case work.status when 'refunded' then 'refund' else 'void' end
      ) then return false; end if;
    if work.status='voided' then
      if exists(select from public.giving_ledger where leg_id=work.leg) then return false; end if;
    elsif (select count(*) from public.giving_ledger where leg_id=work.leg)<>2 or not exists (
      select from public.giving_ledger gift join public.giving_ledger refund
        on refund.original_id=gift.id and refund.organization_id=org and refund.leg_id=gift.leg_id
      where gift.organization_id=org and gift.leg_id=work.leg and gift.original_id is null
        and gift.kind='gift' and gift.amount_minor=work.amount_minor
        and refund.kind='refund' and refund.amount_minor=-gift.amount_minor
        and gift.session_id=work.session_id and refund.session_id=work.session_id
        and gift.currency=work.currency and refund.currency=work.currency
        and gift.fund_id=work.fund_id and refund.fund_id=work.fund_id
        and gift.source='nmi_sandbox' and refund.source='nmi_sandbox'
        and gift.route_snapshot=work.route_snapshot and refund.route_snapshot=work.route_snapshot
    ) then return false; end if;

    -- Completion here refers only to this local verification task. Never insert
    -- a provider result, claim a payment lease or update the original attempt.
    update private.nmi_giving_attempts set state='completed'
      where id=work.id and organization_id=org and state='prepared' and lease is null;
    if not found then return false; end if;
    update private.payments_operations set status='completed'
      where id=work.id and organization_id=org and operation='transaction' and status='held';
    if not found then raise exception 'TEST verification changed during resolution'; end if;
    insert into public.giving_audit(organization_id,action,subject_id,safe_detail)
      values(org,'nmi.operation.late_resolved',work.id,jsonb_build_object(
        'operation','transaction','authoritative',false,'retained',work.status,
        'reason','terminal_adjustment','sandbox',true));
    return true;
  end
  $resolve$;
  revoke all on function private.gp_test_resolve_late_lookup(text,text,text,text)
    from public,anon,authenticated,service_role;

  create function private.gp_test_drain_late_lookups()
    returns integer language plpgsql security invoker set search_path='' as $drain$
  declare
    org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
    gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
    candidate record;
    resolved integer := 0;
  begin
    perform private.giving_lock(org);
    for candidate in
      select e.event_id,e.digest,e.provider_reference,r.processor_id
        from private.nmi_giving_events e
        join private.payments_operations op on op.organization_id=org and op.gateway_id=gw
          and op.operation='transaction' and op.payload_digest=e.digest and op.status='held'
        join private.nmi_giving_attempts a on a.id=op.id and a.organization_id=org and a.state='prepared'
        join public.giving_transaction_legs l on l.id=op.leg_id and l.organization_id=org
          and l.status in ('refunded','voided')
        join private.payments_nmi_routes r on r.organization_id=org and r.gateway_id=gw
          and r.route_id::text=l.route_snapshot->>'processor_route_id'
        where e.organization_id=org and e.gateway_id=gw and e.kind='transaction'
        order by e.created_at,e.event_id
    loop
      if private.gp_test_resolve_late_lookup(candidate.event_id,candidate.digest,
                                             candidate.provider_reference,candidate.processor_id)
      then resolved:=resolved+1; end if;
    end loop;
    return resolved;
  end
  $drain$;
  revoke all on function private.gp_test_drain_late_lookups() from public,anon,authenticated,service_role;

  execute replace(original,anchor,replacement);
  if pg_get_functiondef(target) is distinct from replace(original,anchor,replacement)
    or (select f.proacl from pg_proc f where f.oid=target) is distinct from before_acl
  then raise exception 'Unexpected TEST service or permissions change'; end if;
  foreach helper in array array[
    'private.gp_test_resolve_late_lookup(text,text,text,text)'::regprocedure,
    'private.gp_test_drain_late_lookups()'::regprocedure
  ] loop
    if has_function_privilege('anon',helper,'execute') or has_function_privilege('authenticated',helper,'execute')
      or has_function_privilege('service_role',helper,'execute')
    then raise exception 'Private TEST resolver must have no client grants'; end if;
  end loop;
  -- Consume existing eligible orphans in the same transaction. An interrupted
  -- installation therefore commits both the patch and the drain, or neither.
  perform private.gp_test_drain_late_lookups();
end
$install$;
