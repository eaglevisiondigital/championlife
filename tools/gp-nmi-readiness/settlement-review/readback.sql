-- TEST 1376550. Independent read after verify-before or verify-after.
-- Expect exactly one row. No identities, receipt addresses or message content.
with target as (
  select c.organization_id as org, c.revision as control_revision,
         f.revision as form_revision, c.enabled as checkout_open,
         f.enabled as form_open, a.enabled as account_open
  from private.nmi_giving_control c
  join private.nmi_giving_forms f using(organization_id)
  join private.payments_nmi_accounts a using(organization_id)
  where c.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
    and f.id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
    and a.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
    and a.merchant_reference='1376550' and a.environment='sandbox' and c.environment='sandbox'
), bodies as (
  select jsonb_object_agg(p.proname,encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')) as routine_sha256
  from pg_proc p where p.oid in (
    'private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure,
    'private.nmi_giving_service(text,uuid,jsonb)'::regprocedure,
    'private.gp_test_report_data()'::regprocedure)
)
select control_revision, form_revision, checkout_open, form_open, account_open,
       private.gp_test_layout_ok(false,true) as closed_layout,
       (select count(*) from private.gp_test_fresh_intent) as fresh_requests,
       (select count(*) from private.nmi_giving_attempts where organization_id=org) as attempts,
       (select encode(sha256(convert_to(to_jsonb(s)::text||to_jsonb(a)::text,'UTF8')),'hex')
          from public.giving_sessions s join private.nmi_giving_attempts a on a.session_id=s.id
         where s.organization_id=org and a.organization_id=org and a.state='review'
           and a.provider_reference is null and s.currency='USD' and s.intended_minor=500) as review_digest,
       (select count(*) from public.giving_ledger where organization_id=org) as postings,
       (select count(*) from public.giving_receipts where organization_id=org) as receipts,
       (select count(*) from private.nmi_giving_receipt_outbox where organization_id=org) as outbox,
       (select count(*) from private.nmi_giving_events where organization_id=org) as events,
       (select count(*) from unnest(array[
         to_regprocedure('private.gp_test_refund_origin(uuid,uuid,boolean)'),
         to_regprocedure('private.gp_test_delivered_refund(uuid,uuid)'),
         to_regprocedure('private.gp_test_take_refund_receipt(uuid,uuid,uuid,uuid,text,text,uuid,text,uuid)')
        ]) r where r is not null) as helpers,
       (select count(*) from pg_class where relnamespace='private'::regnamespace and
          relname in ('gp_test_early_sale','gp_test_early_lookup','gp_test_early_scope')) as event_relations,
       routine_sha256
from target cross join bodies;
