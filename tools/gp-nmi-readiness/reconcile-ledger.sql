-- Read only. In champion-life-nmi-giving-acceptance, set the two UTC bounds
-- from the independent run plan. Null bounds or a wrong binding return no row.
with bounds as (
  select null::timestamptz as start_at, null::timestamptz as end_at
), target as (
  select a.organization_id, a.gateway_id, a.merchant_reference, b.*
  from private.payments_nmi_accounts a
  join public.giving_gateway_accounts g on g.organization_id=a.organization_id and g.id=a.gateway_id
  cross join bounds b
  where a.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
    and a.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
    and g.provider='nmi' and g.environment='sandbox' and a.environment='sandbox'
    and a.merchant_reference='1376550' and g.nonsecret_account_reference=a.merchant_reference
    and not a.enabled and a.last_verified_at is not null and b.start_at < b.end_at
), bindings as (
  -- Five historical funds and nine donor identities, including the unassigned trip. The receipt label
  -- Children's belongs to the Kids record. Its frozen internal label is Kids.
  select fund::uuid as fund_id, code, accounting_code, name,
    '7fd20a07-1839-40fb-a852-3a99dd2cbb'||dest as destination,
    ('7fd20a07-1839-40fb-a852-3a99dd2cbb'||route)::uuid as route_id,
    case when route=21 then 'ccprocessora' else 'ccprocessorb' end as processor_id,
    case when route=21 then 'DT-20261217-NMI-1376550-8548094'
         else 'DT-20261217-NMI-1376550-8548095' end as proof_reference
  from (values
    ('7fd20a07-1839-40fb-a852-3a99dd2cbb41','online','','Online',31,21),
    ('7fd20a07-1839-40fb-a852-3a99dd2cbb44','sowgo-outreach','','SowGo Outreach',34,24),
    ('7fd20a07-1839-40fb-a852-3a99dd2cbb45','online-b','','Online B',31,21),
    ('7fd20a07-1839-40fb-a852-3a99dd2cbb46','online-c','','Online C',31,21),
    ('7fd20a07-1839-40fb-a852-3a99dd2cbb47','8a7f8c3e-01b5-455d-87f6-fc6c0d1d8e0a','','Where Most Needed',31,21),
    ('7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432','general-offering','1211','General Offering',31,21),
    ('e8578693-9190-45b3-bb37-8ab354393313','tithe','1212','Tithe',31,21),
    ('a4de7e43-5ec3-4841-ba3d-0954fbb39f0f','outreach-monthly-partner','21132','Outreach Monthly Partner',34,24),
    ('c93bd4fe-a42c-4d37-bfa5-e98e3c32e9b1','outreach-one-time-offering','21131','Outreach One-Time',34,24),
    ('7b80c46d-59a8-4b7e-a014-cd2152a92257','guest-minister','1217','Guest Minister',31,21),
    ('7fd20a07-1839-40fb-a852-3a99dd2cbb43','kids','1214','Kids',33,21),
    ('7fd20a07-1839-40fb-a852-3a99dd2cbb42','youth','1215','Youth',32,21),
    ('da98dae1-f618-482c-935d-b963410dd935','st-thomas-mission-trip','4144','St Thomas Missions Payments',34,24),
    ('e792febc-942f-4aca-8c03-6b83e5cb34b3','greece-lebanon-trip','','Support for Greece/Lebanon Trip',34,24)
  ) as routes(fund,code,accounting_code,name,dest,route)
), sessions as (
  select s.id, c.form_id, s.currency, s.status, s.intended_minor::text,
    -- A void never posts a gift or calls giving_post_session. Only a single
    -- voided leg may lack completed_at. The comparator also requires both
    -- authoritative operations, a separate approval and no postings for that leg.
    (c.frequency in ('once','monthly') and (
      (s.completed_at>=t.start_at and s.completed_at<t.end_at) or
      (s.status='pending' and s.completed_at is null and
        (select count(*)=1 and bool_and(v.status='voided')
         from public.giving_transaction_legs v
         where v.organization_id=s.organization_id and v.session_id=s.id))
    )) as closed
  from target t join public.giving_sessions s on s.organization_id=t.organization_id
  left join private.nmi_giving_checkouts c on c.session_id=s.id and c.organization_id=s.organization_id
  where s.source='nmi_sandbox' and s.created_at>=t.start_at and s.created_at<t.end_at
), legs as (
  select l.id, l.session_id, l.currency, l.status, l.amount_minor::text, l.provider_reference,
    ln.id as line_id, ln.fund_id, r.processor_id, p.proof_reference,
    (l.route_snapshot->>'gateway_id'=t.gateway_id::text and l.route_snapshot->>'environment'='sandbox'
      and l.route_snapshot->>'provider'='nmi' and l.route_snapshot->>'fund_id'=ln.fund_id::text
      and l.route_snapshot->>'fund_label'=b.name and exists (
        select from public.giving_funds f where f.organization_id=t.organization_id
          and f.id=ln.fund_id and f.destination_id::text=b.destination and f.code=b.code and f.name=b.name
          and (f.accounting_code=b.accounting_code or (
            -- Historical TEST rehearsals predate all eight assignments.
            b.code in ('kids','youth') and f.accounting_code='' and not exists (
              select from public.giving_funds a where a.organization_id=t.organization_id and a.accounting_code<>''))))
      and l.route_snapshot->>'destination_id'=b.destination and l.route_snapshot->>'external_processor_id'=b.processor_id
      and l.route_snapshot->>'processor_revision'=gr.revision::text
      and l.route_snapshot->>'nmi_route_proof'=private.nmi_giving_route_fingerprint(t.organization_id,r.route_id)
      and l.currency in ('USD','CAD') and s.currency=l.currency
      and l.route_snapshot->>'currency'=l.currency
      and ln.amount_minor=l.amount_minor and ln.route_snapshot=l.route_snapshot
      and ln.payment_purpose='charitable_contribution'
      and p.merchant_reference=t.merchant_reference and p.proof_reference=b.proof_reference
      and r.proof_reference=b.proof_reference and r.route_id=b.route_id and r.processor_id=b.processor_id
      -- A shared TEST processor cannot prove the destination by itself.
      and d.purpose=case b.code when 'kids' then 'kids' when 'youth' then 'youth'
        when 'sowgo-outreach' then 'sowgo-outreach' when 'outreach-monthly-partner' then 'sowgo-outreach'
        when 'outreach-one-time-offering' then 'sowgo-outreach' when 'st-thomas-mission-trip' then 'sowgo-outreach'
        else 'online' end
      and d.processor_route_id=r.route_id and not d.active
      and gr.environment='sandbox' and gr.external_processor_id=r.processor_id
      -- Routes retain their USD default. The frozen leg selects presentment currency.
      and gr.processor_reference=r.processor_id and gr.currency='USD'
      and not p.enabled and not r.enabled and not gr.active
      and p.verified_at is not null and r.verified_at is not null) as route_ok
  from target t join public.giving_transaction_legs l on l.organization_id=t.organization_id
  join sessions s on s.id=l.session_id
  left join public.giving_session_lines ln on ln.leg_id=l.id and ln.session_id=l.session_id
  left join bindings b on b.fund_id=ln.fund_id
  left join public.giving_destinations d on d.id::text=b.destination and d.gateway_id=t.gateway_id and d.organization_id=t.organization_id
  left join private.payments_nmi_routes r on r.gateway_id=t.gateway_id and r.organization_id=t.organization_id
    and r.route_id::text=l.route_snapshot->>'processor_route_id'
  left join private.nmi_giving_route_proofs p on p.route_id=r.route_id and p.gateway_id=r.gateway_id and p.organization_id=t.organization_id
  left join public.giving_processor_routes gr on gr.id=r.route_id and gr.gateway_id=r.gateway_id and gr.organization_id=t.organization_id
), attempts as (
  select a.id, x.leg_id, x.operation, a.state, x.amount_minor::text, a.provider_reference,
    -- Both adjustments use giving_refund_outcomes, including voids.
    fo.provider_reference as refund_reference,
    exists (
      select 1 from private.nmi_giving_results res
      join private.nmi_giving_attempts observed on observed.id=res.attempt_id
      join private.payments_operations observed_op on observed_op.id=observed.id
      where (observed.id=a.id or observed.parent_attempt_id=a.id)
        and observed_op.leg_id=x.leg_id and observed_op.gateway_id=t.gateway_id and observed.session_id=a.session_id
        and a.created_at>=t.start_at and a.created_at<t.end_at and res.created_at>=t.start_at and res.created_at<t.end_at
        and res.authoritative and res.organization_id=t.organization_id
        and res.provider_reference is not distinct from a.provider_reference
        and ((x.operation='sale' and a.state='failed' and res.status='failed'
              and (res.processor_id is null or res.processor_id=l.processor_id)
              and (res.amount_minor is null or res.amount_minor=x.amount_minor)
              and (res.currency is null or res.currency=l.currency)) or
          (res.amount_minor=x.amount_minor and res.currency=l.currency
           and res.processor_id=l.processor_id and
           ((x.operation='sale' and res.status='settled') or
            (x.operation='authorize' and res.status='authorized' and l.status='voided') or
            (((x.operation='refund' and res.status='refunded') or
              (x.operation='void' and res.status='voided' and l.status='voided' and x.amount_minor=l.amount_minor::bigint))
              and adjustment.status='recorded' and fo.provider_reference=a.provider_reference
              and adjustment.amount_minor=x.amount_minor and approval.approved_by<>approval.requested_by
              and approval.requested_by=adjustment.created_by
              and approval.route_snapshot=original.route_snapshot
              and approval.approved_at<=fo.recorded_at and fo.recorded_at>=t.start_at and fo.recorded_at<t.end_at))))
    ) as confirmed
  from target t join private.nmi_giving_attempts a on a.organization_id=t.organization_id
  join private.payments_operations x on x.id=a.id
  join legs l on l.id=x.leg_id and l.session_id=a.session_id
  join public.giving_transaction_legs original on original.id=l.id and original.organization_id=t.organization_id
  left join public.giving_refund_outcomes fo on fo.refund_id=x.refund_id and fo.gateway_id=t.gateway_id
  left join public.giving_refunds adjustment on adjustment.id=fo.refund_id and adjustment.leg_id=l.id
    and adjustment.organization_id=t.organization_id and adjustment.kind=x.operation
  left join private.payment_ops_approvals approval on approval.refund_id=adjustment.id and approval.organization_id=t.organization_id
  where x.gateway_id=t.gateway_id and (x.operation<>'transaction' or a.state not in ('completed','failed'))
), movements as (
  select g.id, g.session_id, g.leg_id, g.line_id, g.original_id, g.kind, g.fund_id,
    g.currency, g.amount_minor::text,
    (g.source='nmi_sandbox' and g.currency=l.currency and g.route_snapshot=l.route_snapshot
     and g.posted_at>=t.start_at and g.posted_at<t.end_at) as valid
  from target t join public.giving_ledger g on g.organization_id=t.organization_id
  left join public.giving_transaction_legs l on l.id=g.leg_id and l.session_id=g.session_id
  where g.session_id in (select id from sessions)
     or (g.source='nmi_sandbox' and g.posted_at>=t.start_at and g.posted_at<t.end_at)
)
select jsonb_build_object(
  'organization_id', t.organization_id, 'gateway_id', t.gateway_id, 'merchant_id', t.merchant_reference,
  'start_at', to_char(t.start_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'end_at', to_char(t.end_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  -- A partial shutdown (e.g. hidden checkout but still-public funds) cannot match.
  'complete', private.gp_test_layout_ok(false,true) and not exists (
    select 1 from private.nmi_giving_attempts a join private.payments_operations x on x.id=a.id
    left join legs l on l.id=x.leg_id and l.session_id=a.session_id
    where a.organization_id=t.organization_id
      and ((a.created_at>=t.start_at and a.created_at<t.end_at) or a.session_id in (select id from sessions))
      and (l.id is null or x.gateway_id<>t.gateway_id or a.created_at<t.start_at or a.created_at>=t.end_at)
  ),
  'sessions', coalesce((select jsonb_agg(s order by s.id) from sessions s),'[]'),
  'legs', coalesce((select jsonb_agg(l order by l.id) from legs l),'[]'),
  'attempts', coalesce((select jsonb_agg(a order by a.id) from attempts a),'[]'),
  'movements', coalesce((select jsonb_agg(m order by m.id) from movements m),'[]')
) as ledger from target t;
