-- Acceptance rypmibgtfdynbxcrdtvc only, after test-currencies.sql. Apply atomically.
-- GP schedules one designation in USD or CAD. NMI subscriptions cannot select a
-- processor, so no provider subscription or automatic collection is enabled.
do $pin$
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if not (private.gp_test_layout_ok(false,false) or private.gp_test_layout_ok(false,true))
    or to_regprocedure('private.gp_test_currency_route(uuid,uuid,uuid,text,text)') is null
    or exists(select from private.nmi_giving_checkouts where organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10')
  then raise exception 'Expected unused, held TEST 1376550 currency fixture'; end if;
end
$pin$;

-- Cycle 0 is the donor's sale. A later installment has exactly one supervised
-- attempt, including when the outcome is unknown. The original credential stays
-- private. A changed or revoked binding cannot be used for subsequent sales.
create table private.gp_test_monthly_runs (
  instruction_id uuid not null references public.giving_recurring_instructions(id),
  cycle int not null check (cycle>=0),
  session_id uuid unique not null references private.nmi_giving_checkouts(session_id),
  attempt_id uuid unique not null references private.nmi_giving_attempts(id),
  supervisor uuid references auth.users(id),
  vault_digest bytea,
  primary key(instruction_id,cycle),
  check ((cycle=0)=(supervisor is null)),
  check (cycle=0 or vault_digest is null)
);
alter table private.gp_test_monthly_runs enable row level security;
revoke all on private.gp_test_monthly_runs from public,anon,authenticated,service_role;
create trigger gp_test_monthly_runs_immutable before update or delete on private.gp_test_monthly_runs
  for each row execute function private.giving_immutable();

-- Always calculate from the first UTC calendar date. Jan 31 -> Feb 28/29 -> Mar 31.
create function private.gp_test_monthly_date(anchor date,cycle int) returns timestamptz
language sql immutable strict security invoker set search_path='' as $date$
  select (anchor::timestamp+make_interval(months=>cycle)) at time zone 'UTC'
$date$;

-- Called only in the verified completion branch, after amount, currency, processor,
-- reference and late-event checks, before immutable ledger insertion.
create function private.gp_test_monthly_record(sid uuid,st text,ref text,customer text)
returns void language plpgsql security invoker set search_path='' as $record$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  run private.gp_test_monthly_runs;
  sale private.nmi_giving_attempts;
  leg public.giving_transaction_legs;
  anchor date;
  credential bytea;
begin
  select * into strict leg from public.giving_transaction_legs
    where session_id=sid and organization_id=org and provider_reference=ref
      and route_snapshot->>'gateway_id'=gw::text;
  select * into run from private.gp_test_monthly_runs where session_id=sid;
  if not found then
    select a.* into strict sale from private.nmi_giving_attempts a join private.payments_operations x on x.id=a.id
      where x.leg_id=leg.id and a.session_id=sid and x.operation='sale' and a.save_method
        and a.provider_reference=ref and a.state='completed';
    -- Anchor the anniversary to the actual initial handoff, even if the donor
    -- prepared before midnight or settlement arrived on a later date.
    select (audit.created_at at time zone 'UTC')::date into strict anchor from public.giving_audit audit
      where audit.organization_id=org and audit.subject_id=sale.id and audit.action='nmi.operation.dispatched';
    if customer is not null then credential:=sha256(convert_to(customer,'UTF8')); end if;
    insert into public.giving_recurring_instructions
      (organization_id,person_id,household_id,guest_session_id,currency,frequency,starts_on,next_run_at)
      select org,s.person_id,s.household_id,sid,s.currency,'monthly',anchor,private.gp_test_monthly_date(anchor,1)
        from public.giving_sessions s where s.id=sid and s.organization_id=org and s.source='nmi_sandbox'
      returning id into run.instruction_id;
    insert into public.giving_recurring_lines(organization_id,instruction_id,fund_id,amount_minor,route_snapshot,nmi_tax_eligible)
      select org,run.instruction_id,fund_id,amount_minor,route_snapshot,tax_eligible from public.giving_session_lines
        where session_id=sid and leg_id=leg.id and organization_id=org;
    insert into private.gp_test_monthly_runs(instruction_id,cycle,session_id,attempt_id,vault_digest)
      values(run.instruction_id,0,sid,sale.id,credential) returning * into run;
    perform private.giving_audit_event(org,'nmi.monthly.consent',run.instruction_id);
  end if;
  insert into private.nmi_giving_recurring_charges(organization_id,gateway_id,provider_reference,instruction_id,session_id,leg_id)
    values(org,gw,ref,run.instruction_id,sid,leg.id) on conflict(gateway_id,provider_reference) do nothing;
  if not exists (select from private.nmi_giving_recurring_charges where gateway_id=gw and provider_reference=ref
               and instruction_id=run.instruction_id and session_id=sid and leg_id=leg.id)
  then raise exception 'Monthly charge identity mismatch'; end if;
  -- A captured gift is recorded, but cannot permit a second sale. Missing vault
  -- evidence leaves a draft requiring review. Never charge again to fill a gap.
  if st='settled' then
    update public.giving_recurring_instructions i set status='active',
      next_run_at=private.gp_test_monthly_date(i.starts_on,run.cycle+1),revision=revision+1
      where i.organization_id=org and i.id=run.instruction_id and
      ((run.cycle=0 and run.vault_digest is not null and i.status='draft') or
       (run.cycle>0 and i.status='active' and i.next_run_at=private.gp_test_monthly_date(i.starts_on,run.cycle)));
    if found then
      update private.payment_ops_recurring set status='active',last_payment_at=now(),revision=revision+1
        where instruction_id=run.instruction_id and organization_id=org;
      perform private.giving_audit_event(org,'nmi.monthly.settled',run.instruction_id);
    end if;
  end if;
end
$record$;

create function private.gp_test_monthly_cancel(sid uuid,lid uuid,iid uuid,actor uuid,cap text)
returns jsonb language plpgsql security invoker set search_path='' as $cancel$
declare org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
begin
  if not exists(
    select from private.gp_test_monthly_runs r
    join private.nmi_giving_checkouts c on c.session_id=r.session_id and c.organization_id=org
    join public.giving_sessions s on s.id=c.session_id and s.organization_id=org
    join private.payments_operations x on x.id=r.attempt_id and x.leg_id=lid
    where r.session_id=sid and r.instruction_id=iid and r.cycle=0
      and ((c.capability_hash=cap and c.expires_at>now()) or
        private.nmi_giving_actor(org,actor,'payments.recurring.manage') or
        exists(select from private.giving_donor_account_links d where d.organization_id=org and d.user_id=actor
          and d.person_id=s.person_id and d.active and private.outreach_verified(actor)))
  ) then raise exception 'Monthly cancellation authority required' using errcode='42501'; end if;
  update public.giving_recurring_instructions set status='cancelled',revision=revision+1
    where organization_id=org and id=iid and guest_session_id=sid and status<>'cancelled';
  if found then
    update private.nmi_giving_vault_bindings set active=false where organization_id=org and session_id=sid;
    update private.payment_ops_recurring set status='cancelled',revision=revision+1
      where organization_id=org and instruction_id=iid;
    insert into public.giving_audit(organization_id,actor_user_id,action,subject_id)
      values(org,actor,'nmi.monthly.cancelled',iid);
  end if;
  return jsonb_build_object('state','completed');
end
$cancel$;

-- Revalidated on prepare, claim and handoff. Never expose this object in status
-- or any browser response. A missed UTC date needs review, never a catch-up run.
create function private.gp_test_monthly_method(iid uuid,actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $method$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  method jsonb;
begin
  if not private.nmi_giving_actor(org,actor,'payments.recurring.manage') or not private.gp_test_layout_ok(true,true)
    then raise exception 'Monthly supervisor and open TEST window required' using errcode='42501'; end if;
  select jsonb_build_object('vault_reference',v.provider_reference,'initial_transaction_id',a.provider_reference,
    'initiated_by','merchant') into method
    from public.giving_recurring_instructions i
    join private.gp_test_monthly_runs r on r.instruction_id=i.id and r.cycle=0 and i.guest_session_id=r.session_id
    join private.nmi_giving_attempts a on a.id=r.attempt_id and a.save_method and a.state='completed'
    join private.payments_operations x on x.id=a.id and x.gateway_id=gw and x.operation='sale'
    join public.giving_transaction_legs l on l.session_id=r.session_id and l.id=x.leg_id and l.status='settled'
      and l.provider_reference=a.provider_reference and l.currency=i.currency
    join public.giving_recurring_lines ln on ln.instruction_id=i.id and ln.route_snapshot=l.route_snapshot
      and ln.organization_id=org and ln.amount_minor=l.amount_minor and ln.amount_minor=x.amount_minor
    join private.nmi_giving_vault_bindings v on v.organization_id=org and v.session_id=r.session_id and v.gateway_id=gw
      and v.route_id=(l.route_snapshot->>'processor_route_id')::uuid and v.active
      and sha256(convert_to(v.provider_reference,'UTF8'))=r.vault_digest
    where i.organization_id=org and i.id=iid and i.frequency='monthly' and i.status='active'
      and not exists(select from private.payment_ops_recurring cfg where cfg.organization_id=org
          and cfg.instruction_id=i.id and cfg.status<>'active')
      and i.next_run_at=date_trunc('day',now(),'UTC') and (i.ends_on is null or i.ends_on>=(now() at time zone 'UTC')::date)
      and private.nmi_giving_route_ok(org,v.route_id)
      and l.route_snapshot->>'nmi_route_proof'=private.nmi_giving_route_fingerprint(org,v.route_id)
      and l.route_snapshot-'nmi_route_proof'=private.gp_test_currency_route(org,ln.fund_id,null,'charitable_contribution',l.currency);
  if method is null then raise exception 'Monthly gift not due or consent, route or vault unavailable'; end if;
  return method;
end
$method$;

-- Manually requested only, under the same organization lock as cancellation.
create function private.gp_test_monthly_due(p jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $due$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  actor uuid:=(p->>'actor_id')::uuid;
  iid uuid:=(p->>'instruction_id')::uuid;
  i public.giving_recurring_instructions;
  ln public.giving_recurring_lines;
  c private.nmi_giving_checkouts;
  cycle_no int;
  sid uuid; lid uuid; op_id uuid;
  digest text:=encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
begin
  perform private.giving_payload(p,array['instruction_id','actor_id']);
  perform private.gp_test_monthly_method(iid,actor);
  select * into strict i from public.giving_recurring_instructions where id=iid and organization_id=org;
  select count(*)::int into cycle_no from private.gp_test_monthly_runs where instruction_id=iid;
  if i.next_run_at<>private.gp_test_monthly_date(i.starts_on,cycle_no) then
    raise exception 'Installment already reserved or date changed' using errcode='PT409';
  end if;
  select * into strict ln from public.giving_recurring_lines where instruction_id=iid and organization_id=org;
  select * into strict c from private.nmi_giving_checkouts where session_id=i.guest_session_id and organization_id=org;
  insert into public.giving_sessions(organization_id,person_id,household_id,currency,intended_minor,source,request_key)
    values(org,i.person_id,i.household_id,i.currency,ln.amount_minor,'nmi_sandbox',gen_random_uuid()) returning id into sid;
  insert into public.giving_transaction_legs(organization_id,session_id,amount_minor,route_snapshot,route_key,currency)
    values(org,sid,ln.amount_minor,ln.route_snapshot,ln.route_snapshot->>'processor_route_id',i.currency) returning id into lid;
  insert into public.giving_session_lines(organization_id,session_id,leg_id,fund_id,amount_minor,route_snapshot,tax_eligible,payment_purpose)
    values(org,sid,lid,ln.fund_id,ln.amount_minor,ln.route_snapshot,ln.nmi_tax_eligible,'charitable_contribution');
  insert into private.nmi_giving_checkouts(organization_id,session_id,form_id,capability_hash,payload_digest,duplicate_digest,
    network_hash,receipt_email,donor_name,frequency)
    values(org,sid,c.form_id,digest,digest,digest,c.network_hash,c.receipt_email,c.donor_name,'monthly');
  insert into private.payments_operations(organization_id,leg_id,gateway_id,operation,request_key,payload_digest,amount_minor)
    values(org,lid,gw,'sale',gen_random_uuid(),digest,ln.amount_minor) returning id into op_id;
  -- Keep the original donor linkage for the executor's revocation check, and
  -- independently verify the current supervisor on both sides of the claim.
  insert into private.nmi_giving_attempts(id,organization_id,session_id,actor_id,instruction_id,authority_kind)
    values(op_id,org,sid,c.actor_id,iid,'service');
  insert into private.gp_test_monthly_runs(instruction_id,cycle,session_id,attempt_id,supervisor)
    values(iid,cycle_no,sid,op_id,actor);
  insert into public.giving_audit(organization_id,actor_user_id,action,subject_id,safe_detail)
    values(org,actor,'nmi.monthly.prepared',op_id,jsonb_build_object('instruction_id',iid,'cycle',cycle_no));
  return jsonb_build_object('session_id',sid,'id',op_id);
end
$due$;

revoke all on function private.gp_test_monthly_date(date,int),
  private.gp_test_monthly_record(uuid,text,text,text),
  private.gp_test_monthly_cancel(uuid,uuid,uuid,uuid,text),
  private.gp_test_monthly_method(uuid,uuid),
  private.gp_test_monthly_due(jsonb) from public,anon,authenticated,service_role;

do $patch$
declare
  executor constant regprocedure:='private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure;
  projection constant regprocedure:='private.nmi_giving_view(uuid,uuid)'::regprocedure;
  body text:=pg_get_functiondef(executor);
  view_body text:=pg_get_functiondef(projection);
  edit record;
  fields constant text:=$old$'next_run_at',null,'next_date_verification','required from NMI')$old$;
begin
  if (select encode(sha256(convert_to(prosrc,'UTF8')),'hex') from pg_proc where oid=executor)
       is distinct from '28b9177de594c161d42b607ea4b9c8dbc21bf2ebc3239841cdb0a9d7fd682a82'
    or cardinality(string_to_array(view_body,fields))<>2
  then raise exception 'Monthly checkout requires reviewed currency support'; end if;
  for edit in select * from (values
    ($old$ if a='form'then$old$,
     $new$ if a='monthly_due' and o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' then
   return private.gp_test_monthly_due(p);
 end if;
 if a='form'then$new$),
    ($old$'currencies',array['USD','CAD']$old$,
     $new$'currencies',array['USD','CAD'],'monthly_allowed',true$new$),
    ($old$  if coalesce(p->>'frequency','once')not in$old$,
     $new$  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and form.id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
     and p->>'frequency'='monthly' then
    if p?'starts_on' or jsonb_array_length(p->'lines') is distinct from 1 then
      raise exception 'Monthly TEST gift needs one designation and starts today';
    end if;
  elsif coalesce(p->>'frequency','once')not in$new$),
    ($old$or exists(select 1 from private.nmi_giving_subscriptions sub where sub.session_id=cc.session_id$old$,
     $new$or (o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and exists(
       select from public.giving_recurring_instructions i where i.organization_id=o and i.guest_session_id=cc.session_id
         and i.status in ('draft','active','paused')))
     or exists(select 1 from private.nmi_giving_subscriptions sub where sub.session_id=cc.session_id$new$),
    -- Revoking the platform mandate never dispatches a provider request. It must
    -- still work if a processor route has been disabled or changed.
    ($old$  kind:=p->>'operation';key:=(p->>'request_key')::uuid;$old$,
     $new$  kind:=p->>'operation';key:=(p->>'request_key')::uuid;
  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and kind='recurring_cancel' and c.frequency='monthly' then
    return private.gp_test_monthly_cancel(sid,(p->>'leg_id')::uuid,(p->>'instruction_id')::uuid,actor,p->>'capability_hash');
  end if;$new$),
    ($old$  if kind not in('sale','authorize'$old$,
     $new$  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' then
    if kind like 'recurring_%' or p?'instruction_id' then raise exception 'Provider subscriptions disabled'; end if;
    if c.frequency='monthly' and kind not in ('transaction','refund','void') then
      if kind is distinct from 'sale' or p->'save_method' is distinct from 'true'::jsonb
        or exists(select from private.gp_test_monthly_runs m where m.session_id=sid and m.cycle>0)
      then raise exception 'Monthly gift requires initial sale and explicit storage consent'; end if;
    end if;
  end if;
  if kind not in('sale','authorize'$new$),
    ($old$  return jsonb_build_object('claimed',true,'lease',token$old$,
     $new$  result:=jsonb_build_object('claimed',true,'lease',token$new$),
    ($old$'merchant_reference',proof.merchant_reference));
 elsif a='complete'then$old$,
     $new$'merchant_reference',proof.merchant_reference));
  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and op.operation='sale' and c.frequency='monthly'
    and attempt.instruction_id is not null then
    select m.supervisor into strict actor from private.gp_test_monthly_runs m
      join public.giving_recurring_instructions i on i.id=m.instruction_id and i.organization_id=o
      join public.giving_recurring_lines ln on ln.instruction_id=i.id and ln.organization_id=o
      where m.session_id=sid and m.attempt_id=attempt.id and m.instruction_id=attempt.instruction_id and m.cycle>0
        and i.next_run_at=private.gp_test_monthly_date(i.starts_on,m.cycle)
        and op.amount_minor=ln.amount_minor and l.amount_minor=ln.amount_minor
        and l.currency=i.currency and l.route_snapshot=ln.route_snapshot and not attempt.save_method;
    result:=jsonb_set(result,'{scope,vault_route_authorized}','true') ||
      private.gp_test_monthly_method(attempt.instruction_id,actor);
  end if;
  return result;
 elsif a='complete'then$new$),
    ($old$   if st in('captured','settled')then perform private.giving_post_session(o,sid);$old$,
     $new$   if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and c.frequency='monthly' and st in ('captured','settled') then
     perform private.gp_test_monthly_record(sid,st,p->>'provider_reference',
       case when attempt.save_method and op.operation='sale' then p->>'customer_reference' end);
   end if;
   if st in('captured','settled')then perform private.giving_post_session(o,sid);$new$)
  ) changes(needle,replacement) loop
    if cardinality(string_to_array(body,edit.needle))<>2 then raise exception 'Unexpected monthly checkout anchor %',edit.needle; end if;
    body:=replace(body,edit.needle,edit.replacement);
  end loop;
  -- Preserve the legacy provider projection outside the pinned synthetic org.
  view_body:=replace(view_body,fields,$new$'next_run_at',case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
     and i.status='active' then to_char(i.next_run_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') end) || case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' then
      (select jsonb_build_object('currency',i.currency,'amount_minor',ln.amount_minor::text,'fund_id',ln.fund_id,
         'designation',d.purpose,'leg_id',x.leg_id,'managed_by','platform')
       from public.giving_recurring_lines ln
       join private.gp_test_monthly_runs r on r.instruction_id=ln.instruction_id and r.cycle=0
       join private.payments_operations x on x.id=r.attempt_id
       join public.giving_destinations d on d.id=(ln.route_snapshot->>'destination_id')::uuid and d.organization_id=o
       where ln.instruction_id=i.id and ln.organization_id=o)
     else jsonb_build_object('next_date_verification','required from NMI') end$new$);
  execute body;
  execute view_body;
  if pg_get_functiondef(executor) is distinct from body or pg_get_functiondef(projection) is distinct from view_body
    or exists (select from unnest(array['anon','authenticated','service_role']) u
      where has_function_privilege(u,executor,'execute') or has_function_privilege(u,projection,'execute'))
  then raise exception 'Unexpected monthly checkout change'; end if;
end
$patch$;
