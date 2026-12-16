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
    and a.merchant_reference='1376550' and b.start_at < b.end_at
), sessions as (
  select s.id, c.form_id, s.currency, s.status, s.intended_minor::text,
    (c.frequency='once' and s.completed_at>=t.start_at and s.completed_at<t.end_at) as closed
  from target t join public.giving_sessions s on s.organization_id=t.organization_id
  left join private.nmi_giving_checkouts c on c.session_id=s.id and c.organization_id=s.organization_id
  where s.source='nmi_sandbox' and s.created_at>=t.start_at and s.created_at<t.end_at
), legs as (
  select l.id, l.session_id, l.currency, l.status, l.amount_minor::text, l.provider_reference,
    ln.id as line_id, ln.fund_id, r.processor_id, p.mid_reference as mid,
    (l.route_snapshot->>'gateway_id'=t.gateway_id::text and l.route_snapshot->>'environment'='sandbox'
      and l.route_snapshot->>'provider'='nmi' and l.route_snapshot->>'fund_id'=ln.fund_id::text
      and ln.amount_minor=l.amount_minor and ln.route_snapshot=l.route_snapshot
      and p.merchant_reference=t.merchant_reference and p.mid_reference=gr.mid_reference
      and p.verified_at is not null and r.verified_at is not null) as route_ok
  from target t join public.giving_transaction_legs l on l.organization_id=t.organization_id
  join sessions s on s.id=l.session_id
  left join public.giving_session_lines ln on ln.leg_id=l.id and ln.session_id=l.session_id
  left join private.payments_nmi_routes r on r.gateway_id=t.gateway_id and r.organization_id=t.organization_id
    and r.route_id::text=l.route_snapshot->>'processor_route_id'
  left join private.nmi_giving_route_proofs p on p.route_id=r.route_id and p.gateway_id=r.gateway_id
  left join public.giving_processor_routes gr on gr.id=r.route_id and gr.gateway_id=r.gateway_id
), attempts as (
  select a.id, x.leg_id, x.operation, a.state, x.amount_minor::text, a.provider_reference,
    fo.provider_reference as refund_reference,
    exists (
      select 1 from private.nmi_giving_results res
      join private.nmi_giving_attempts observed on observed.id=res.attempt_id
      where (observed.id=a.id or observed.parent_attempt_id=a.id)
        and res.authoritative and res.organization_id=t.organization_id
        and res.provider_reference is not distinct from a.provider_reference
        and ((a.state='failed' and res.status='failed') or
          (res.amount_minor=x.amount_minor and res.currency='USD'
           and res.processor_id=l.processor_id and
           ((x.operation='sale' and res.status in ('captured','settled')) or
            (x.operation='refund' and res.status='refunded'))))
    ) as confirmed
  from target t join private.nmi_giving_attempts a on a.organization_id=t.organization_id
  join private.payments_operations x on x.id=a.id
  join legs l on l.id=x.leg_id and l.session_id=a.session_id
  left join public.giving_refund_outcomes fo on fo.refund_id=x.refund_id and fo.gateway_id=t.gateway_id
  where x.gateway_id=t.gateway_id and (x.operation<>'transaction' or a.state not in ('completed','failed'))
), movements as (
  select g.id, g.session_id, g.leg_id, g.line_id, g.original_id, g.kind, g.fund_id,
    g.currency, g.amount_minor::text,
    (g.source='nmi_sandbox' and g.route_snapshot=l.route_snapshot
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
  'complete', not exists (
    select 1 from private.nmi_giving_attempts a where a.organization_id=t.organization_id
    and a.created_at>=t.start_at and a.created_at<t.end_at and a.session_id not in (select id from sessions)
  ),
  'sessions', coalesce((select jsonb_agg(s order by s.id) from sessions s),'[]'),
  'legs', coalesce((select jsonb_agg(l order by l.id) from legs l),'[]'),
  'attempts', coalesce((select jsonb_agg(a order by a.id) from attempts a),'[]'),
  'movements', coalesce((select jsonb_agg(m order by m.id) from movements m),'[]')
) as ledger from target t;
