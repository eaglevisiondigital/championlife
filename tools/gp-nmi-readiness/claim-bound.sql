-- Operator-only, TEST 1376550. Claim once and commit before mail handoff.
-- The surrounding transaction must set local gp.review_237 to the claim-v2 scope.
-- Bind the independently reported gateway order to its original completed sale.
-- Existing helper checks both immutable versions and the verified refund.
-- $1 revised receipt, $2 order, $3 v1, $4 adjustment, $5 sale transaction,
-- $6 refund transaction, $7 v1 mail provider, $8 channel, $9 gateway order.
with matched as materialized (
  select a.id
  from private.nmi_giving_attempts a
  join private.payments_operations op on op.id=a.id and op.organization_id=a.organization_id
  join public.giving_transaction_legs l on l.id=op.leg_id and l.organization_id=a.organization_id
    and l.session_id=a.session_id
  join private.payments_nmi_accounts g on g.gateway_id=op.gateway_id and g.organization_id=op.organization_id
  where current_setting('gp.review_237',true)='rypmibgtfdynbxcrdtvc/1376550/claim-v2'
    and current_user='postgres'
    and a.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
    and g.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
    and g.environment='sandbox' and g.merchant_reference='1376550'
    and a.session_id=$2::uuid and a.id=$9::uuid and a.parent_attempt_id is null
    and op.operation='sale' and op.status='completed' and op.amount_minor=500
    and a.state='completed' and a.provider_reference=$5::text
    and l.status='refunded' and l.provider_reference=a.provider_reference
    and l.amount_minor=500 and l.currency='USD'
    and l.route_snapshot->>'fund_id'='7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432'
    and l.route_snapshot->>'external_processor_id'='ccprocessora'
)
select private.gp_test_take_refund_receipt($1::uuid,$2::uuid,$3::uuid,$4::uuid,
    $5::text,$6::text,$7::uuid,$8::text,$9::uuid) as claim
from matched;
