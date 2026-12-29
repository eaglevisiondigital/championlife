-- Dedicated acceptance only (rypmibgtfdynbxcrdtvc). Apply once with checkout held.
-- Only the existing execution function changes. No route, key, grant or window changes.
do $migration$
declare
  target constant regprocedure := 'private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure;
  definition text := pg_get_functiondef(target);
  anchor constant text := $sql$  if op.operation='transaction'and st in('authorized','captured','settled','failed','refunded','voided','active','paused','cancelled')and coalesce((p->>'authoritative')::boolean,false)then$sql$;
  guard constant text := $sql$  -- The lookup result is evidence about the original payment. Keep the
  -- adjustment, ledger, receipt and parent attempts exactly as they were.
  -- The organization lock precedes the leg read. Refund/void completion
  -- has a separate path so a later approved partial refund can still post.
  if kind in ('sale','authorize','capture','transaction')
     and st in ('authorized','captured','settled','failed')
     and l.status in ('partially_refunded','refunded','voided','disputed') then
    if l.provider_reference is not null and p->>'provider_reference' is not null
       and l.provider_reference <> p->>'provider_reference' then
      raise exception 'Original transaction identity conflict';
    end if;
    insert into public.giving_audit(organization_id,actor_user_id,action,subject_id,safe_detail)
      values (o,attempt.actor_id,'nmi.operation.late_ignored',attempt.id,
        jsonb_build_object('operation',op.operation,'observed',st,'retained',l.status,'sandbox',true));
    return private.nmi_giving_view(o,sid) || jsonb_build_object('operation_status',st);
  end if;
$sql$;
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if not exists (
    select from private.payments_nmi_accounts a
    join public.giving_gateway_accounts g on g.id=a.gateway_id and g.organization_id=a.organization_id
    join private.nmi_giving_control c on c.organization_id=a.organization_id
    where a.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
      and a.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
      and a.merchant_reference='1376550' and a.environment='sandbox' and not a.enabled
      and g.environment='sandbox' and g.provider='nmi' and g.configuration_status='held'
      and g.nonsecret_account_reference='1376550' and not c.enabled
  ) or exists (select from private.nmi_giving_forms
    where organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and enabled)
  then raise exception 'Expected held Champion Life Giving TEST fixture'; end if;

  if (select encode(sha256(convert_to(prosrc,'UTF8')),'hex') from pg_proc where oid=target)
       is distinct from 'fe46cdcef39ad6ef9d64c5dc3ecdeaab9f5741dc1a93557a08cad2b72a37b6d3'
     or cardinality(string_to_array(definition,anchor)) <> 2 then
    raise exception 'Unexpected NMI execution function or guard already applied';
  end if;
  execute replace(definition,anchor,guard || anchor);
  if pg_get_functiondef(target) is distinct from replace(definition,anchor,guard || anchor)
     or has_function_privilege('anon',target,'execute')
     or has_function_privilege('authenticated',target,'execute')
     or has_function_privilege('service_role',target,'execute') then
    raise exception 'NMI execution guard or permission mismatch';
  end if;
end
$migration$;
