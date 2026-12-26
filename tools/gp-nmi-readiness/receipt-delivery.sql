-- Acceptance rypmibgtfdynbxcrdtvc only, after reports.sql and fresh-intent.sql.
-- The financial receipt is immutable. Only the private queue's transport state
-- can advance, with a corresponding immutable event. No public dispatcher.
do $scope$
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if private.gp_test_fresh_ready() is not true
    or exists(select from private.nmi_giving_receipt_outbox where organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10')
    or exists(select from (values
      ('private.gp_test_report_data()','71e25e133c9357bc346ecef9f7832f8867059e442ade5c96168eda7f59d9395e'),
      ('private.nmi_giving_receipt(uuid,uuid)','3b3249a04f95f55c439ad4ea1684ec2487230e7a595d220827804d0130b80e82'),
      ('private.nmi_giving_view(uuid,uuid)','36f7f502bfa6d18511083e80461a91d03ba5e42c4bcd1e67826a125d16d81d32')
    ) pins(fn,digest) left join pg_proc p on p.oid=to_regprocedure(fn)
    where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from digest)
    or not exists(select from pg_trigger where tgrelid='private.nmi_giving_receipt_outbox'::regclass
      and tgname='nmi_giving_receipts_immutable' and tgfoid='private.giving_immutable()'::regprocedure and tgenabled='O')
  then raise exception 'Expected the reviewed 1376550 TEST receipt path'; end if;
end
$scope$;

create table private.gp_test_receipt_events (
  receipt_id uuid not null references public.giving_receipts(id),
  phase text not null check(phase in ('claimed','sent','delivered','failed')),
  channel text not null check(channel in ('simulator','supervised')),
  provider_id uuid, observed_at timestamptz not null default clock_timestamp(),
  primary key(receipt_id,phase), check ((phase='claimed')=(provider_id is null))
);
create unique index gp_test_one_provider_message on private.gp_test_receipt_events(provider_id) where phase='sent';
create unique index gp_test_one_terminal_event on private.gp_test_receipt_events(receipt_id) where phase in ('failed','delivered');
alter table private.gp_test_receipt_events enable row level security;
revoke all on private.gp_test_receipt_events from public,anon,authenticated,service_role;
create trigger gp_test_receipt_event_immutable before update or delete on private.gp_test_receipt_events
  for each row execute function private.giving_immutable();

alter table private.nmi_giving_receipt_outbox drop constraint nmi_giving_receipt_outbox_state_check,
  add constraint nmi_giving_receipt_outbox_state_check check(state in ('held','claimed','sent','delivered','failed'));

create function private.gp_test_outbox_guard() returns trigger language plpgsql security invoker set search_path='' as $guard$
begin
  if tg_op='INSERT' and new.state='held' then return new; end if;
  if tg_op='UPDATE' and old.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
     and (to_jsonb(old)-'state')=(to_jsonb(new)-'state')
     and (old.state,new.state) in (('held','claimed'),('claimed','sent'),('sent','delivered'),('sent','failed'))
     and exists (select from private.gp_test_receipt_events where receipt_id=old.receipt_id and phase=new.state)
  then return new; end if;
  raise exception 'Immutable receipt or invalid transition' using errcode='23514';
end
$guard$;
revoke all on function private.gp_test_outbox_guard() from public,anon,authenticated,service_role;
drop trigger nmi_giving_receipts_immutable on private.nmi_giving_receipt_outbox;
create trigger gp_test_receipt_queue before insert or update or delete on private.nmi_giving_receipt_outbox
  for each row execute function private.gp_test_outbox_guard();

-- Only the protected checkout's designated TEST address can receive the
-- supervised proof. A synthetic transaction can only go to the Resend sink.
create function private.gp_test_take_receipt(p_receipt uuid,p_channel text)
returns jsonb language plpgsql security invoker set search_path='' as $take$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  original constant uuid:='142b386e-c88e-4e16-b0b5-cc6da822824a';
  dest text; sid uuid; tx text;
begin
  perform private.giving_lock(org);
  if p_channel is null or p_channel not in ('simulator','supervised') or not private.gp_test_layout_ok(true,true)
    then raise exception 'Wrong TEST context' using errcode='PT409'; end if;
  select b.recipient,s.id,l.provider_reference into dest,sid,tx
  from private.nmi_giving_receipt_outbox b
  join public.giving_receipts r on r.id=b.receipt_id and r.organization_id=b.organization_id
  join public.giving_sessions s on s.id=r.session_id and s.organization_id=org
  join private.nmi_giving_checkouts c on c.session_id=s.id and c.organization_id=org
  join public.giving_transaction_legs l on l.session_id=s.id and l.organization_id=org
  join private.payments_nmi_accounts a on a.organization_id=org and a.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
  where b.receipt_id=p_receipt and b.organization_id=org and b.state='held'
    and a.environment='sandbox' and a.merchant_reference='1376550' and a.enabled
    and s.id<>original and s.source='nmi_sandbox' and s.status='completed' and s.currency='USD' and s.intended_minor=500
    and c.frequency='once' and c.form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
    and b.recipient=c.receipt_email and r.version=1 and b.snapshot=r.snapshot
    and (select count(*) from public.giving_receipts where session_id=s.id)=1
    and r.snapshot->>'session_id'=s.id::text and r.snapshot->>'session_status'='completed'
    and r.snapshot->>'currency'='USD' and r.snapshot->>'sandbox'='true' and r.snapshot->>'total_minor'='500'
    and r.snapshot->>'intended_minor'='500' and jsonb_array_length(r.snapshot->'funds')=1
    and r.snapshot#>>'{funds,0,fund}'='Where Most Needed' and r.snapshot#>>'{funds,0,amount_minor}'='500'
    and l.status='settled' and l.amount_minor=500 and l.currency='USD'
    and l.route_snapshot->>'fund_id'='7fd20a07-1839-40fb-a852-3a99dd2cbb47'
    and l.route_snapshot->>'external_processor_id'='ccprocessora'
    and l.provider_reference ~ '^[a-zA-Z0-9_-]{1,64}$'
    and (select count(*) from public.giving_transaction_legs where session_id=s.id)=1
    and (select count(*) from public.giving_ledger where session_id=s.id)=1
    and not exists(select from private.nmi_giving_attempts where session_id=s.id and state<>'completed')
    and not exists(select from public.giving_refunds where leg_id=l.id)
    and exists(select from jsonb_array_elements(private.gp_test_report_data()->'entries') e
      where e->>'session_id'=s.id::text and e->>'transaction_id'=l.provider_reference and e->>'amount_minor'='500'
        and e->>'kind'='gift' and e->>'currency'='USD' and e->>'settlement_verified'='true')
    and ((p_channel='simulator' and b.recipient='delivered@resend.dev' and l.provider_reference like 'fixture-%')
       or (p_channel='supervised' and l.provider_reference !~* '^(fixture|synthetic|mock|pending)'
          and exists(select from private.gp_test_fresh_intent f join private.nmi_giving_checkouts oldc
            on oldc.session_id=original and oldc.organization_id=org
            where f.used_at is not null and f.request_key=s.request_key and oldc.receipt_email=b.recipient
             and oldc.duplicate_digest=c.duplicate_digest)))
  for update of b;
  if not found then raise exception 'No eligible unclaimed TEST receipt' using errcode='PT409'; end if;
  insert into private.gp_test_receipt_events(receipt_id,phase,channel) values(p_receipt,'claimed',p_channel);
  update private.nmi_giving_receipt_outbox set state='claimed' where receipt_id=p_receipt and state='held';
  if not found then raise exception 'Receipt already claimed'; end if;
  return jsonb_build_object('channel',p_channel,'merchant','1376550','order_id',sid,'receipt_id',p_receipt,
    'transaction_id',tx,'recipient',dest,'currency','USD','amount_minor',500,'fund','Where Most Needed',
    'idempotency_key','gp-test-1376550-'||p_receipt);
end
$take$;
revoke all on function private.gp_test_take_receipt(uuid,text) from public,anon,authenticated,service_role;

-- Record a provider acknowledgement, then a separate delivery or failure
-- observation. Unknown outcomes stay claimed for independent review, no resend.
create function private.gp_test_note_receipt(p_receipt uuid,p_provider uuid,p_phase text)
returns text language plpgsql security invoker set search_path='' as $note$
declare current_phase text; mode text;
begin
  select b.state, e.channel into current_phase,mode from private.nmi_giving_receipt_outbox b
    join private.gp_test_receipt_events e on e.receipt_id=b.receipt_id and e.phase='claimed'
    where b.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and b.receipt_id=p_receipt for update of b;
  if not found or p_provider is null or p_phase is null or p_phase not in ('sent','delivered','failed')
    then raise exception 'Invalid TEST delivery' using errcode='PT409'; end if;
  if exists (select from private.gp_test_receipt_events where receipt_id=p_receipt and phase=p_phase and provider_id=p_provider)
    then return current_phase; end if;
  if not ((current_phase='claimed' and p_phase='sent') or (current_phase='sent' and p_phase in ('delivered','failed')
    and exists(select from private.gp_test_receipt_events where receipt_id=p_receipt and phase='sent' and provider_id=p_provider)))
    then raise exception 'Invalid TEST provider event' using errcode='PT409'; end if;
  insert into private.gp_test_receipt_events(receipt_id,phase,channel,provider_id) values(p_receipt,p_phase,mode,p_provider);
  update private.nmi_giving_receipt_outbox set state=p_phase where receipt_id=p_receipt and state=current_phase;
  if not found then raise exception 'Concurrent delivery change'; end if;
  return p_phase;
end
$note$;
revoke all on function private.gp_test_note_receipt(uuid,uuid,text) from public,anon,authenticated,service_role;

-- Project current delivery state for this receipt without modifying the
-- original snapshot, exposing a recipient or exposing provider identifiers.
do $view$
declare
  target constant regprocedure:='private.nmi_giving_view(uuid,uuid)'::regprocedure;
  body text:=pg_get_functiondef(target);
  old_text text:=$find$snapshot||jsonb_build_object('delivery','held','sandbox',true)$find$;
begin
  if cardinality(string_to_array(body,old_text))<>2 then raise exception 'Unexpected TEST receipt projection'; end if;
  execute replace(body,old_text,$new$snapshot||jsonb_build_object('delivery',coalesce((select b.state from private.nmi_giving_receipt_outbox b
     where b.organization_id=o and b.receipt_id=giving_receipts.id),'held'),'sandbox',true)$new$);
end
$view$;
