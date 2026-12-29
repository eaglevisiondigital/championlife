-- Private rehearsal only, acceptance TEST 1376550. No payment request,
-- RPC execution beyond 'create', dispatch, email or persisted checkout.
-- Run as one owner transaction. The exception block intentionally discards
-- every test write before returning the safe evidence record.
do $proof$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  original constant uuid:='142b386e-c88e-4e16-b0b5-cc6da822824a';
  browser_key constant uuid:=gen_random_uuid();
  payload jsonb;
  created jsonb;
  new_id uuid;
  issued timestamptz;
  protected_before text;
  protected_after text;
  protected_read constant text:=$query$
    select encode(sha256(convert_to(jsonb_build_array(s,l,sl,c,a,op,r)::text,'UTF8')),'hex')
    from public.giving_sessions s
    join public.giving_transaction_legs l on l.session_id=s.id
    join public.giving_session_lines sl on sl.leg_id=l.id
    join private.nmi_giving_checkouts c on c.session_id=s.id
    join private.nmi_giving_attempts a on a.session_id=s.id
    join private.payments_operations op on op.id=a.id
    join private.nmi_giving_results r on r.attempt_id=a.id
    where s.id=$1
  $query$;
begin
  perform private.giving_lock(org);
  if private.gp_test_fresh_ready() is not true or exists(select from private.gp_test_fresh_intent)
  then raise exception 'Requires unused supervised capture approval'; end if;
  execute protected_read into strict protected_before using original;
  select jsonb_build_object('form_id',c.form_id,'request_key',browser_key,
    'capability_hash',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),
    'network_hash',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),
    'currency','USD','frequency','once','receipt_email',c.receipt_email,'donor_name',c.donor_name,
    'actor_id',c.actor_id,'lines','[{"fund_id":"7fd20a07-1839-40fb-a852-3a99dd2cbb47","amount_minor":"500"}]'::jsonb)
    into strict payload from private.nmi_giving_checkouts c where c.session_id=original;
  begin
    execute 'set local role service_role';
    begin
      perform public.nmi_giving_service('create',org,payload);
      raise exception 'Unapproved gift was accepted';
    exception when sqlstate 'PT409' then
      if sqlerrm not like 'Existing payment must be reviewed%' then raise; end if;
    end;
    execute 'reset role';
    issued:=private.gp_test_allow_fresh(browser_key);
    execute 'set local role service_role';
    created:=public.nmi_giving_service('create',org,payload);
    new_id:=(created->>'session_id')::uuid;
    if new_id is null or new_id=original or (created->>'order_ready')::boolean is not true
      or public.nmi_giving_service('create',org,payload)->>'session_id' is distinct from new_id::text
    then raise exception 'New checkout or same-request idempotency failed'; end if;
    begin
      perform public.nmi_giving_service('create',org,payload||jsonb_build_object('request_key',gen_random_uuid()));
      raise exception 'Duplicate admitted';
    exception when sqlstate 'PT409' then
      if sqlerrm not like 'Existing payment must be reviewed%' then raise; end if;
    end;
    execute 'reset role';
    if private.gp_test_fresh_ready() or (select count(*) from public.giving_sessions where organization_id=org)<>2
      or not exists(
        select from public.giving_sessions s join private.gp_test_fresh_intent g on g.request_key=s.request_key
        join public.giving_transaction_legs l on l.session_id=s.id
        where s.id=new_id and s.organization_id=org and s.source='nmi_sandbox' and s.currency='USD'
          and s.status='pending' and s.intended_minor=500 and g.request_key=browser_key and g.used_at is not null
          and l.status='created' and l.route_snapshot->>'fund_label'='Where Most Needed'
          and l.route_snapshot->>'external_processor_id'='ccprocessora')
      or exists(select from private.nmi_giving_attempts where session_id=new_id)
      or exists(select from public.giving_ledger where session_id=new_id)
      or exists(select from public.giving_receipts where session_id=new_id)
    then raise exception 'Unexpected new checkout state'; end if;
    execute protected_read into strict protected_after using original;
    if protected_before is distinct from protected_after then raise exception 'Review changed'; end if;
    raise exception using errcode='GP001',message='Rollback fresh TEST rehearsal';
  exception when sqlstate 'GP001' then
    if sqlerrm<>'Rollback fresh TEST rehearsal' then raise; end if;
  end;
  execute protected_read into strict protected_after using original;
  if private.gp_test_fresh_ready() is not true or protected_before is distinct from protected_after
    or exists(select from private.gp_test_fresh_intent) or exists(select from public.giving_sessions where id=new_id)
  then raise exception 'Rehearsal rollback failed'; end if;
  perform set_config('gp.fresh_test_proof',jsonb_build_object(
    'merchant','1376550','currency','USD','minor',500,'processor','8548094',
    'unapproved','PT409','new_session_rolled_back',new_id,'order_ready',true,
    'same_request_returns_same_session',true,'second_duplicate','PT409','new_attempts',0,
    'review_7_rows_unchanged',true,'approval_rolled_back',true,'checked_at',clock_timestamp())::text,true);
end
$proof$;
select current_setting('gp.fresh_test_proof')::jsonb as rehearsal;
