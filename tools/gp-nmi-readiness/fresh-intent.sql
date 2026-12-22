-- Acceptance project rypmibgtfdynbxcrdtvc only. Apply atomically after general-fund.sql.
-- No grant is issued at install. A supervised second gift has a new browser
-- request key and capability. Keep the original payment attempt in review.
do $pin$
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if exists (
    select from (values
      ('private.nmi_giving_execution(text,uuid,jsonb)','b8c5d12202d9259ecb6455ee09eaa97aeb1296781fb3f2c64415176adcbaf648'),
      ('private.nmi_giving_service(text,uuid,jsonb)','010442d923fe0fac0268ac41e67a29f9ec3c631917b72ff189b27c3cbbc72bcf'),
      ('private.gp_test_layout_ok(boolean,boolean)','b75cc0cd1419c7dcd43430158ea243f13a318f8b01df5a95f4fbaaa3ccbeceed')
    ) expected(fn,digest) left join pg_proc p on p.oid=to_regprocedure(fn)
    where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from digest
  ) then raise exception 'Unexpected TEST checkout code'; end if;
end
$pin$;

-- Singleton, one use total. Only an expired unused reservation may be replaced.
create table private.gp_test_fresh_intent (
  singleton boolean primary key default true check(singleton),
  request_key uuid not null unique,
  granted_at timestamptz not null,
  expires_at timestamptz not null check(expires_at=granted_at+interval '10 minutes'),
  used_at timestamptz check(used_at>=granted_at and used_at<expires_at)
);
alter table private.gp_test_fresh_intent enable row level security;
revoke all on private.gp_test_fresh_intent from public,anon,authenticated,service_role;

create function private.gp_test_fresh_ready() returns boolean
language sql stable security invoker set search_path='' as $ready$
 with scope as (
   select '7fd20a07-1839-40fb-a852-3a99dd2cbb10'::uuid org,
          '7fd20a07-1839-40fb-a852-3a99dd2cbb11'::uuid form,
          '7fd20a07-1839-40fb-a852-3a99dd2cbb1f'::uuid gw
 )
 select private.gp_test_layout_ok(true,true) is true
   and not exists(select from private.gp_test_fresh_intent where used_at is not null)
   and exists (
     select from scope t
     join private.nmi_giving_control ctl on ctl.organization_id=t.org
     join private.nmi_giving_forms fm on fm.organization_id=t.org and fm.id=t.form
     join private.payments_nmi_accounts ma on ma.organization_id=t.org and ma.gateway_id=t.gw
     join public.giving_sessions s on s.organization_id=t.org
     join private.nmi_giving_checkouts c on c.organization_id=t.org and c.session_id=s.id
     join public.giving_transaction_legs l on l.organization_id=t.org and l.session_id=s.id
     join public.giving_session_lines sl on sl.organization_id=t.org and sl.session_id=s.id and sl.leg_id=l.id
     join private.nmi_giving_attempts a on a.organization_id=t.org and a.session_id=s.id
     join private.payments_operations op on op.organization_id=t.org and op.gateway_id=t.gw and op.leg_id=l.id and op.id=a.id
     join private.nmi_giving_results r on r.organization_id=t.org and r.attempt_id=a.id
     where ctl.environment='sandbox' and ctl.revision=6 and fm.revision=6 and ctl.enabled and fm.enabled
       and ma.environment='sandbox' and ma.enabled and ma.merchant_reference='1376550'
       and s.id='142b386e-c88e-4e16-b0b5-cc6da822824a' and s.source='nmi_sandbox'
       and s.status='pending' and s.completed_at is null and s.currency='USD' and s.intended_minor=500
       and c.form_id=t.form and c.frequency='once' and c.starts_on is null
       and c.created_at<now()-interval '1200 seconds' and c.expires_at<now()
       and l.id='20f21860-d8a5-4120-bbfa-ef07a2049f96' and l.status='created'
       and l.amount_minor=500 and l.currency='USD' and l.provider_reference is null
       and l.route_snapshot->>'environment'='sandbox' and l.route_snapshot->>'gateway_id'=t.gw::text
       and l.route_snapshot->>'external_processor_id'='ccprocessora' and l.route_snapshot->>'fund_label'='Where Most Needed'
       and sl.fund_id='7fd20a07-1839-40fb-a852-3a99dd2cbb47' and sl.amount_minor=500
       and l.route_snapshot->>'fund_id'=sl.fund_id::text and sl.route_snapshot=l.route_snapshot
       and a.id='960c7207-aea4-4036-990f-de78fcd47573' and a.state='review' and a.provider_reference is null
       and op.operation='sale' and op.status='review' and op.amount_minor=500
       and r.status='review' and not r.authoritative and r.provider_reference is null
       and (select count(*) from public.giving_sessions where organization_id=t.org)=1
       and (select count(*) from public.giving_transaction_legs where session_id=s.id)=1
       and (select count(*) from public.giving_session_lines where session_id=s.id)=1
       and (select count(*) from private.nmi_giving_attempts where session_id=s.id)=1
       and (select count(*) from private.nmi_giving_results where attempt_id=a.id)=1
       and not exists(select from private.nmi_giving_subscriptions where session_id=s.id)
       and not exists(select from public.giving_ledger where session_id=s.id)
       and not exists(select from public.giving_receipts where session_id=s.id)
   )
$ready$;
revoke all on function private.gp_test_fresh_ready() from public,anon,authenticated,service_role;

-- Owner only. Use the new UUID generated by the supervised browser. Do not
-- reuse a session, session request, leg, operation or gateway reference.
create function private.gp_test_allow_fresh(p_request uuid) returns timestamptz
language plpgsql security invoker set search_path='' as $allow$
declare
  opened timestamptz;
  deadline timestamptz;
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if p_request is null or p_request::text!~'^[a-f0-9-]{14}4[a-f0-9-]{4}[89ab]'
    or private.gp_test_fresh_ready() is not true
    or exists(select from public.giving_sessions where request_key=p_request or id=p_request)
    or exists(select from public.giving_transaction_legs where id=p_request)
    or exists(select from private.payments_operations where request_key=p_request or id=p_request)
  then raise exception 'Fresh TEST approval unavailable'; end if;
  opened:=clock_timestamp();
  insert into private.gp_test_fresh_intent as g(request_key,granted_at,expires_at)
    values(p_request,opened,opened+interval '10 minutes')
    on conflict(singleton) do update set request_key=excluded.request_key,
      granted_at=excluded.granted_at,expires_at=excluded.expires_at
    where g.used_at is null and g.expires_at<=opened and g.request_key<>p_request
    returning expires_at into deadline;
  if not found then raise exception 'Fresh TEST approval already issued'; end if;
  return deadline;
end
$allow$;
revoke all on function private.gp_test_allow_fresh(uuid) from public,anon,authenticated,service_role;

-- Invoked once inside create, after request replay handling, while holding
-- the normal organization lock. A failed checkout rolls back consumption.
create function private.gp_test_take_fresh(p jsonb,digest text) returns uuid
language plpgsql security invoker set search_path='' as $take$
declare
  original constant uuid:='142b386e-c88e-4e16-b0b5-cc6da822824a';
  browser_key uuid:=(p->>'request_key')::uuid;
  instant timestamptz;
begin
  if not exists(select from private.gp_test_fresh_intent where request_key=browser_key) then return null; end if;
  if private.gp_test_fresh_ready() is not true or not exists(
    select from private.nmi_giving_checkouts c
    where c.session_id=original and c.form_id::text=p->>'form_id' and c.duplicate_digest=digest
      and c.receipt_email=lower(p->>'receipt_email') and c.donor_name=coalesce(p->>'donor_name','')
      and c.actor_id is not distinct from (p->>'actor_id')::uuid
      and c.capability_hash<>p->>'capability_hash' and p->>'starts_on' is null
      and p->>'currency'='USD' and p->>'frequency'='once'
      and p->'lines'='[{"fund_id":"7fd20a07-1839-40fb-a852-3a99dd2cbb47","amount_minor":"500"}]'::jsonb
  ) then raise exception 'Fresh TEST intent mismatch' using errcode='PT409'; end if;
  instant:=clock_timestamp();
  update private.gp_test_fresh_intent set used_at=instant
    where request_key=browser_key and used_at is null and instant>=granted_at and instant<expires_at;
  if not found then raise exception 'Fresh TEST approval unavailable' using errcode='PT409'; end if;
  return original;
end
$take$;
revoke all on function private.gp_test_take_fresh(jsonb,text) from public,anon,authenticated,service_role;

do $patch$
declare
  target constant regprocedure:='private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure;
  body text:=pg_get_functiondef(target);
  declarations constant text:='key uuid;sid uuid;identifier uuid;';
  duplicate constant text:='  if exists(select 1 from private.nmi_giving_checkouts cc join public.giving_sessions ss on ss.id=cc.session_id where cc.organization_id=o and cc.duplicate_digest=cap';
begin
  if private.gp_test_fresh_ready() is not true then raise exception 'Expected single protected expired TEST review at revision 6'; end if;
  if cardinality(string_to_array(body,declarations))<>2 or cardinality(string_to_array(body,duplicate))<>2
  then raise exception 'Unexpected duplicate predicate'; end if;
  body:=replace(body,declarations,'excluded_review uuid;'||declarations);
  body:=replace(body,duplicate,
    $new$  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and form.id='7fd20a07-1839-40fb-a852-3a99dd2cbb11' then
    excluded_review:=private.gp_test_take_fresh(p,cap);
  end if;
$new$||duplicate||' and cc.session_id is distinct from excluded_review');
  execute body;
  if pg_get_functiondef(target) is distinct from body
    or has_function_privilege('anon',target,'execute')
    or has_function_privilege('authenticated',target,'execute')
    or has_function_privilege('service_role',target,'execute')
  then raise exception 'Unsafe TEST execution change'; end if;
end
$patch$;
