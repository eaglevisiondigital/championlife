-- Reuse the existing Giving reports and compare recorded processor settlements.
begin;

create function private.reports_giving_available(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.giving_authorized(p_org, 'finance.reports.read');
$$;

create function private.reports_giving_can_read(p_org uuid, p_report text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.reports_giving_available(p_org) and case p_report
    when 'giving-fund' then true
    when 'giving-mid' then private.giving_authorized(p_org, 'finance.reports.merchant')
    when 'giving-donor' then private.giving_authorized(p_org, 'finance.gifts.read')
    when 'giving-recurring' then private.giving_authorized(p_org, 'finance.gifts.read')
    else false
  end;
$$;

create function private.reports_giving_can_export(p_org uuid, p_report text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.reports_giving_can_read(p_org, p_report) and (
    private.giving_authorized(p_org, 'finance.export') or (
      p_report = 'giving-fund'
      and private.giving_authorized(p_org, 'finance.reports.export')
      and not private.giving_authorized(p_org, 'finance.reports.merchant')
    )
  );
$$;

create function private.reports_giving_fund_rows(p_org uuid, p_base jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  with bounds as (
    select (p_base->'period'->>'starts_at')::timestamptz as starts_at,
           (p_base->'period'->>'ends_at')::timestamptz as ends_at,
           p_base->'period'->>'timezone' as timezone,
           p_base->>'currency' as currency
  ), eligible_batches as (
    select batch.id, reconciliation.settlement_minor
    from public.giving_batches batch
    join public.giving_reconciliations reconciliation
      on (reconciliation.organization_id, reconciliation.batch_id) = (batch.organization_id, batch.id)
    cross join bounds
    where batch.organization_id = p_org
      and batch.currency = bounds.currency
      and batch.kind = 'processor_settlement'
      and batch.batch_date >= (bounds.starts_at at time zone bounds.timezone)::date
      and batch.batch_date < (bounds.ends_at at time zone bounds.timezone)::date
  ), batch_members as (
    select eligible_batches.id as batch_id, ledger.id as ledger_id
    from eligible_batches
    join public.giving_ledger ledger
      on (ledger.organization_id, ledger.batch_id) = (p_org, eligible_batches.id)
    union
    select eligible_batches.id, entry.ledger_id
    from eligible_batches
    join public.giving_batch_entries entry
      on (entry.organization_id, entry.batch_id) = (p_org, eligible_batches.id)
  ), single_fund_batches as (
    select batch.id, min(ledger.fund_id::text)::uuid as fund_id,
           count(*) as ledger_rows, sum(ledger.amount_minor) as platform_minor,
           batch.settlement_minor as gateway_minor
    from eligible_batches batch
    join batch_members members on members.batch_id = batch.id
    join public.giving_ledger ledger on (ledger.organization_id, ledger.id) = (p_org, members.ledger_id)
    left join public.giving_batch_entries entry on (entry.organization_id, entry.ledger_id) = (p_org, ledger.id)
    cross join bounds
    group by batch.id, batch.settlement_minor
    having count(distinct ledger.fund_id) = 1
      and bool_and(ledger.currency = bounds.currency and ledger.gift_at >= bounds.starts_at
                   and ledger.gift_at < bounds.ends_at
                   and (ledger.batch_id is null or ledger.batch_id = batch.id)
                   and (entry.batch_id is null or entry.batch_id = batch.id))
  ), gateway as (
    select fund_id, sum(ledger_rows) as ledger_rows, sum(platform_minor) as platform_minor,
           sum(gateway_minor) as gateway_minor,
           count(*) filter (where platform_minor <> gateway_minor) as mismatched_batches
    from single_fund_batches group by fund_id
  ), ledger_coverage as (
    select ledger.fund_id, count(*) as ledger_rows
    from public.giving_ledger ledger cross join bounds
    where ledger.organization_id = p_org and ledger.currency = bounds.currency
      and ledger.gift_at >= bounds.starts_at and ledger.gift_at < bounds.ends_at
    group by ledger.fund_id
  ), recorded_funds as (
    select distinct ledger.fund_id
    from batch_members members
    join public.giving_ledger ledger on (ledger.organization_id, ledger.id) = (p_org, members.ledger_id)
  ), fund_rows as (
    select fund->>'label' as fund, fund->>'net_minor' as platform_minor,
           gateway.platform_minor::text as matched_platform_minor,
           gateway.gateway_minor::text as gateway_minor,
           (gateway.platform_minor - gateway.gateway_minor)::text as difference_minor,
           gateway.mismatched_batches,
           case
             when gateway.ledger_rows is null and recorded_funds.fund_id is null then 'No gateway total recorded'
             when gateway.ledger_rows is null then 'No complete fund match'
             when gateway.mismatched_batches > 0 and gateway.ledger_rows < coverage.ledger_rows
               then 'Mismatch (partial coverage)'
             when gateway.mismatched_batches > 0 then 'Mismatch'
             when gateway.ledger_rows < coverage.ledger_rows then 'Partial coverage'
             else 'Matched'
           end as reconciliation
    from jsonb_array_elements(p_base->'rows') fund
    left join gateway on gateway.fund_id = (fund->>'bucket')::uuid
    left join ledger_coverage coverage on coverage.fund_id = (fund->>'bucket')::uuid
    left join recorded_funds on recorded_funds.fund_id = (fund->>'bucket')::uuid
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(to_jsonb(fund_rows) order by fund) from fund_rows), '[]'::jsonb),
    'unallocated_batches', (select count(*) from eligible_batches) - (select count(*) from single_fund_batches)
  );
$$;

create function private.reports_giving(p_org uuid, p_report text, p_start date, p_end date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  report_kind text;
  report_title text;
  report_detail text := 'Amounts reflect the platform giving ledger. GiveHub gifts appear after they are posted to the ledger.';
  report_columns jsonb;
  report_rows jsonb;
  report_count jsonb;
  base jsonb;
  fund_comparison jsonb;
begin
  if not private.reports_giving_can_read(p_org, p_report) then
    raise exception 'Report access denied' using errcode = '42501';
  end if;

  case p_report
    when 'giving-fund' then report_kind := 'fund'; report_title := 'Giving by Fund';
    when 'giving-mid' then report_kind := 'mid'; report_title := 'Processor / MID';
    when 'giving-donor' then report_kind := 'donor'; report_title := 'Donor Giving';
    when 'giving-recurring' then report_kind := 'recurring'; report_title := 'Recurring Giving';
  end case;
  if not exists (select 1 from public.giving_organization_config where organization_id = p_org) then
    return jsonb_build_object('id', p_report, 'title', report_title, 'state', 'not-tracked',
      'detail', 'Giving is not tracked yet for this organization.',
      'count', null, 'columns', '[]'::jsonb, 'rows', '[]'::jsonb);
  end if;

  base := private.giving_reporting(p_org, jsonb_build_object(
    'report', report_kind, 'period', 'custom', 'starts_on', p_start, 'ends_on', p_end));

  case p_report
    when 'giving-fund' then
      report_count := base->'summary'->'net_minor';
      report_columns := '[{"key":"fund","label":"Fund / designation"},
        {"key":"platform_minor","label":"Platform total"}]';
      if private.giving_authorized(p_org, 'finance.reports.merchant') then
        fund_comparison := private.reports_giving_fund_rows(p_org, base);
        report_rows := fund_comparison->'rows';
        report_columns := report_columns || '[{"key":"matched_platform_minor","label":"Comparable platform total"},
          {"key":"gateway_minor","label":"Recorded gateway total"},
          {"key":"difference_minor","label":"Platform less gateway"},
          {"key":"mismatched_batches","label":"Batches with differences"},
          {"key":"reconciliation","label":"Reconciliation"}]'::jsonb;
        report_detail := report_detail || ' Gateway totals come from recorded, single-fund processor settlements whose ledger entries fall within the selected dates.';
        if (fund_comparison->>'unallocated_batches')::integer > 0 then
          report_detail := report_detail || format(' Processor settlement batches without a complete single-fund match: %s.',
            fund_comparison->>'unallocated_batches');
        end if;
      else
        select jsonb_agg(jsonb_build_object('fund', row->'label', 'platform_minor', row->'net_minor'))
        into report_rows from jsonb_array_elements(base->'rows') row;
      end if;
    when 'giving-mid' then
      report_columns := '[{"key":"mid","label":"Processor / MID"},{"key":"platform_minor","label":"Platform total"},
        {"key":"gifts","label":"Gifts"}]';
      select jsonb_agg(jsonb_build_object('mid', row->'label', 'platform_minor', row->'net_minor', 'gifts', row->'gift_count'))
      into report_rows from jsonb_array_elements(base->'rows') row;
    when 'giving-donor' then
      report_columns := '[{"key":"donor","label":"Donor"},{"key":"platform_minor","label":"Platform total"},
        {"key":"gifts","label":"Gifts"}]';
      select jsonb_agg(jsonb_build_object('donor', row->'label', 'platform_minor', row->'net_minor', 'gifts', row->'gift_count'))
      into report_rows from jsonb_array_elements(base->'rows') row;
    when 'giving-recurring' then
      report_detail := 'Recurring schedules recorded by the platform. Amounts are per occurrence. GiveHub schedules require platform records to appear here.';
      report_columns := '[{"key":"donor","label":"Donor"},{"key":"schedule_minor","label":"Amount per occurrence"},
        {"key":"frequency","label":"Frequency"},{"key":"status","label":"Status"},
        {"key":"next_run_at","label":"Next scheduled run"}]';
      select jsonb_agg(jsonb_build_object('donor', row->'label', 'schedule_minor', row->'amount_minor',
        'frequency', row->'frequency', 'status', row->'status', 'next_run_at', row->'next_run_at'))
      into report_rows from jsonb_array_elements(base->'rows') row;
  end case;

  return jsonb_build_object('id', p_report, 'title', report_title, 'state', 'tracked',
    'count', report_count, 'currency', base->'currency', 'minor_unit_scale', base->'minor_unit_scale',
    'detail', report_detail, 'columns', report_columns, 'rows', coalesce(report_rows, '[]'::jsonb));
end;
$$;

revoke all on function private.reports_giving_available(uuid), private.reports_giving_can_read(uuid, text),
  private.reports_giving_can_export(uuid, text), private.reports_giving_fund_rows(uuid, jsonb),
  private.reports_giving(uuid, text, date, date) from public, anon, authenticated, service_role;

commit;
