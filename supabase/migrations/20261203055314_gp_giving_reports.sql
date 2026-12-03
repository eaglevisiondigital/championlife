-- Finance reporting for the GP rehearsal ledger. Existing giving records are untouched.

create function private.gp_giving_movements(p_org uuid, p_start timestamptz, p_end timestamptz)
returns table (
  leg_id uuid, checkout_id uuid, designation_number integer, fund_id uuid,
  fund_name text, tax_eligible boolean, mid text, currency text,
  person_id uuid, household_id uuid, source text, stream_tag text,
  movement text, amount_minor bigint, occurred_at timestamptz, state text,
  transaction_reference text
)
language sql stable
set search_path = ''
as $$
  with movements as (
    select l.*, 'settlement'::text as movement, l.amount_minor as movement_minor, l.settled_at as occurred_at
    from private.gp_giving_legs l
    where l.organization_id = p_org and l.settled_at >= p_start and l.settled_at < p_end
    union all
    select l.*, 'refund'::text, -l.amount_minor, l.refunded_at
    from private.gp_giving_legs l
    where l.organization_id = p_org and l.refunded_at >= p_start and l.refunded_at < p_end
  )
  select m.id, m.checkout_id, m.designation_number, m.fund_id, m.fund_name,
    m.tax_eligible, m.mid, c.currency, c.person_id, c.household_id, c.source, c.stream_tag,
    m.movement, m.movement_minor, m.occurred_at, m.state, m.transaction_reference
  from movements m
  join private.gp_giving_checkouts c
    on c.organization_id = m.organization_id and c.id = m.checkout_id
$$;

create function private.gp_giving_reports(
  p_action text, p_org uuid, p_year integer, p_subject uuid
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  can_report boolean;
  can_read_donors boolean;
  can_statement boolean;
  can_export boolean;
  organization_name text;
  report_timezone text;
  year_start timestamptz;
  year_end timestamptz;
  subject_donor uuid;
  subject_household uuid;
  subject_name text;
  is_statement boolean;
  report_rows jsonb;
  totals jsonb;
begin
  if auth.uid() is null or p_org is null then
    raise exception using errcode = '42501', message = 'Finance access required';
  end if;

  can_report := private.giving_authorized(p_org, 'finance.reports.read');
  can_read_donors := can_report and private.giving_authorized(p_org, 'finance.gifts.read');
  can_statement := private.giving_authorized(p_org, 'finance.statements.generate');
  can_export := can_report and private.giving_authorized(p_org, 'finance.reports.merchant')
    and private.giving_authorized(p_org, 'finance.export');
  if not (can_report or can_statement) then
    raise exception using errcode = '42501', message = 'Finance access required';
  end if;

  select o.name, coalesce(cfg.timezone, 'UTC')
  into organization_name, report_timezone
  from public.organizations o
  left join public.giving_organization_config cfg on cfg.organization_id = o.id
  where o.id = p_org;

  if p_action = 'scope' then
    return jsonb_build_object(
      'organization', organization_name,
      'timezone', report_timezone,
      'minor_unit_scale', 2,
      'fund_totals', can_report,
      'giver_history', can_read_donors,
      'household_totals', can_read_donors,
      'statement', can_statement,
      'reconciliation_export', can_export,
      'givers', case when can_read_donors or can_statement then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'name', concat_ws(' ', p.first_name, p.last_name)
        ) order by p.last_name, p.first_name, p.id), '[]'::jsonb)
        from public.organization_people p
        where p.organization_id = p_org and exists (
          select 1 from private.gp_giving_checkouts c
          where c.organization_id = p_org and c.person_id = p.id
        )
      ) else '[]'::jsonb end,
      'households', case when can_read_donors or can_statement then (
        select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name)
          order by h.name, h.id), '[]'::jsonb)
        from public.households h
        where h.organization_id = p_org and exists (
          select 1 from private.gp_giving_checkouts c
          where c.organization_id = p_org and c.household_id = h.id
        )
      ) else '[]'::jsonb end
    );
  end if;

  is_statement := p_action in ('giver_statement', 'household_statement');
  if not coalesce(case p_action
    when 'fund_totals' then can_report
    when 'giver_history' then can_read_donors
    when 'household_totals' then can_read_donors
    when 'giver_statement' then can_statement
    when 'household_statement' then can_statement
    when 'reconciliation_export' then can_export
  end, false) then
    raise exception using errcode = '42501', message = 'Scoped finance access required';
  end if;
  if p_year is null or p_year not between 1900 and 9998 then
    raise exception using errcode = '22023', message = 'A calendar year is required';
  end if;

  year_start := make_date(p_year, 1, 1)::timestamp at time zone report_timezone;
  year_end := make_date(p_year + 1, 1, 1)::timestamp at time zone report_timezone;
  if p_action in ('giver_history', 'giver_statement') then
    select p.id, concat_ws(' ', p.first_name, p.last_name) into subject_donor, subject_name
    from public.organization_people p
    where p.organization_id = p_org and p.id = p_subject;
    if not found then
      raise exception using errcode = '22023', message = 'Giver unavailable';
    end if;
  elsif p_action = 'household_statement' then
    select h.id, h.name into subject_household, subject_name
    from public.households h
    where h.organization_id = p_org and h.id = p_subject;
    if not found then
      raise exception using errcode = '22023', message = 'Household unavailable';
    end if;
  end if;

  if p_action = 'reconciliation_export' then
    select jsonb_agg(jsonb_build_object(
      'mode', 'rehearsal', 'day', (m.occurred_at at time zone report_timezone)::date,
      'occurred_at', m.occurred_at, 'fund_id', m.fund_id, 'fund_name', m.fund_name, 'mid', m.mid,
      'currency', m.currency, 'movement', m.movement, 'amount_minor', m.amount_minor::text,
      'leg_id', m.leg_id, 'checkout_id', m.checkout_id, 'designation_number', m.designation_number,
      'transaction_reference', m.transaction_reference, 'refund_reference', refund.operation_reference,
      'state', m.state, 'source', m.source, 'stream_tag', m.stream_tag
    ) order by (m.occurred_at at time zone report_timezone)::date, m.fund_id, m.mid, m.occurred_at, m.leg_id)
    into report_rows
    from private.gp_giving_movements(p_org, year_start, year_end) m
    left join private.gp_giving_submissions refund on refund.organization_id = p_org
      and refund.leg_id = m.leg_id and refund.operation = 'refund'
      and refund.status = 'completed' and m.movement = 'refund';
  elsif p_action in ('fund_totals', 'household_totals') then
    select jsonb_agg(to_jsonb(grouped) order by grouped.name, grouped.currency, grouped.id)
    into report_rows
    from (
      select
        case p_action when 'fund_totals' then m.fund_id else m.household_id end as id,
        max(case p_action when 'fund_totals' then m.fund_name else h.name end) as name,
        m.currency,
        coalesce(sum(m.amount_minor) filter (where m.movement = 'settlement'), 0)::text as gross_minor,
        coalesce(-sum(m.amount_minor) filter (where m.movement = 'refund'), 0)::text as refund_minor,
        sum(m.amount_minor)::text as net_minor
      from private.gp_giving_movements(p_org, year_start, year_end) m
      left join public.households h on h.organization_id = p_org and h.id = m.household_id
      where p_action = 'fund_totals' or h.id is not null
      group by 1, m.currency
    ) grouped;
  else
    with eligible as (
      select m.*
      from private.gp_giving_movements(p_org, year_start, year_end) m
      where (subject_donor is null or m.person_id = subject_donor)
        and (subject_household is null or m.household_id = subject_household)
        and (not is_statement or m.tax_eligible)
    ), by_currency as (
      select currency, sum(amount_minor)::text as net_minor
      from eligible group by currency
    )
    select (
      select jsonb_agg(jsonb_build_object(
        'day', (e.occurred_at at time zone report_timezone)::date, 'fund_name', e.fund_name,
        'movement', e.movement, 'currency', e.currency, 'amount_minor', e.amount_minor::text
      ) order by e.occurred_at, e.leg_id) from eligible e
    ), (select jsonb_agg(to_jsonb(b) order by b.currency) from by_currency b)
    into report_rows, totals;
  end if;

  return jsonb_build_object(
    'mode', 'rehearsal', 'organization', organization_name, 'year', p_year,
    'timezone', report_timezone, 'minor_unit_scale', 2, 'subject', subject_name,
    'rows', coalesce(report_rows, '[]'::jsonb), 'totals', coalesce(totals, '[]'::jsonb)
  );
end
$$;

create function public.gp_giving_reports(
  p_action text, p_org uuid, p_year integer default null, p_subject uuid default null
)
returns jsonb
language sql security invoker
set search_path = ''
as $$ select private.gp_giving_reports(p_action, p_org, p_year, p_subject) $$;

revoke all on function private.gp_giving_movements(uuid, timestamptz, timestamptz)
  from public, anon, authenticated, service_role;
revoke all on function private.gp_giving_reports(text, uuid, integer, uuid),
  public.gp_giving_reports(text, uuid, integer, uuid) from public, anon, authenticated, service_role;
grant execute on function private.gp_giving_reports(text, uuid, integer, uuid),
  public.gp_giving_reports(text, uuid, integer, uuid) to authenticated;
