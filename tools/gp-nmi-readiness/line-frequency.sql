-- Dedicated TEST 1376550, rypmibgtfdynbxcrdtvc only. Apply atomically
-- after ruled-funds.sql and before issuing a new checkout grant. This does
-- not create a subscription at NMI, enable auto-dispatch, grant portability,
-- change the window or migrate the historical review.
do $migration$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  target record;
  routine regprocedure;
  body text;
  edit record;
  before_report jsonb;
begin
  perform private.giving_lock(org);
  if current_user<>'postgres' or private.gp_test_fresh_ready() is not true
    or exists(select from private.gp_test_fresh_intent)
    or exists(select from public.giving_recurring_instructions where organization_id=org)
    or not exists(select from private.payments_nmi_accounts where organization_id=org and
      gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' and merchant_reference='1376550' and environment='sandbox')
    or (select count(*) from private.nmi_giving_form_funds where organization_id=org
      and form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11') not in (8,9)
  then raise exception 'Expected clean TEST 1376550 layout before new checkout'; end if;
  before_report:=private.gp_test_report_data()-'as_of';

  -- One immutable statement of consent per created leg, including once.
  -- Terms use the same composite identity as the frozen session lines.
  create table private.gp_test_line_terms(
    organization_id uuid not null check(organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'),
    session_id uuid not null,
    leg_id uuid primary key,
    frequency text not null check(frequency in ('once','weekly','biweekly','monthly')),
    foreign key(organization_id,session_id,leg_id)
      references public.giving_transaction_legs(organization_id,session_id,id)
  );
  alter table private.gp_test_line_terms enable row level security;
  revoke all on private.gp_test_line_terms from public,anon,authenticated,service_role;
  create trigger gp_test_line_terms_immutable before update or delete on private.gp_test_line_terms
    for each row execute function private.giving_immutable();
  alter table private.nmi_giving_checkouts drop constraint nmi_giving_checkouts_frequency_check,
    add constraint nmi_giving_checkouts_frequency_check check(frequency in ('once','weekly','biweekly','monthly')
      or (organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and frequency='mixed'));

  -- Only cycle zero can share a session. The primary key still enforces one
  -- reservation per instruction and cycle, and each attempt remains unique.
  alter table private.gp_test_monthly_runs drop constraint gp_test_monthly_runs_session_id_key;
  create unique index gp_test_one_due_per_session on private.gp_test_monthly_runs(session_id) where cycle>0;
  create unique index gp_test_recurring_leg on private.nmi_giving_recurring_charges(organization_id,session_id,leg_id)
    where organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10';

  create function private.gp_test_line_date(anchor date, cycle int, cadence text) returns timestamptz
  language sql immutable strict security invoker set search_path='' as $date$
    select case cadence
      when 'weekly' then (anchor+cycle*7)::timestamp at time zone 'UTC'
      when 'biweekly' then (anchor+cycle*14)::timestamp at time zone 'UTC'
      when 'monthly' then private.gp_test_monthly_date(anchor,cycle)
    end
  $date$;
  revoke all on function private.gp_test_line_date(date,int,text) from public,anon,authenticated,service_role;

  -- A partial cadence list is ambiguous. Legacy requests must retain the
  -- old one-time or single monthly shape. For a uniform request preserve the
  -- original signed-off fresh checkout digest (including amount as string).
  create function private.gp_test_normalize_lines(p jsonb) returns jsonb
  language plpgsql security invoker set search_path='' as $normalize$
  declare
    line jsonb;
    ids uuid[]:='{}';
    explicit_count int:=0;
    summary text;
  begin
    if p?'starts_on' or jsonb_typeof(p->'lines') is distinct from 'array'
      or jsonb_array_length(p->'lines') not between 1 and 9 then raise exception 'Bounded TEST gift required'; end if;
    for line in select value from jsonb_array_elements(p->'lines') loop
      perform private.giving_payload(line,array['fund_id','amount_minor','frequency']);
      if line->>'fund_id' is null or (line->>'fund_id')::uuid::text is distinct from line->>'fund_id'
        or (line->>'fund_id')::uuid=any(ids) or coalesce(line->>'amount_minor','')!~'^[1-9][0-9]{0,9}$'
      then raise exception 'Explicit unique designation and canonical amount required'; end if;
      ids:=array_append(ids,(line->>'fund_id')::uuid);
      if line?'frequency' then
        if coalesce(line->>'frequency','') not in ('once','weekly','biweekly','monthly')
        then raise exception 'Invalid line frequency'; end if;
        explicit_count:=explicit_count+1;
        summary:=case when summary is null or summary=line->>'frequency' then line->>'frequency' else 'mixed' end;
      end if;
    end loop;
    if explicit_count=0 then
      if coalesce(p->>'frequency','') not in ('once','monthly')
        or (p->>'frequency'='monthly' and cardinality(ids)<>1)
      then raise exception 'Each line needs a frequency'; end if;
    elsif explicit_count<>cardinality(ids) or summary is distinct from p->>'frequency' then
      raise exception 'Partial or inconsistent frequency consent';
    elsif summary<>'mixed' then
      p:=jsonb_set(p,'{lines}',(select jsonb_agg(line_item-'frequency' order by pos)
        from jsonb_array_elements(p->'lines') with ordinality t(line_item,pos)));
    end if;
    return p;
  end
  $normalize$;
  revoke all on function private.gp_test_normalize_lines(jsonb) from public,anon,authenticated,service_role;

  -- Reuse the installed TEST execution and recovery path. Pin the entire
  -- source of every touched function and require exact replacement counts.
  -- CREATE OR REPLACE preserves the existing owner and execution ACLs.
  for target in select * from (values
    ('nmi_giving_execution','59ed347173b13d7c60e20c13c7dc524c5ee5b8270e7f21e7907405b2cdce8105'),
    ('nmi_giving_view','5c8032966ac4783c1c6f6c4befea28a1c8d91cd3f69d383786295fea39a37eba'),
    ('gp_test_prepare_order','677988e525fb8613fe1319560f114d1005e6849487288e5bc35789d31cbdb02d'),
    ('gp_test_stop_order','2f627d6afdded0e15f810b2c38e6b83a0d9877256e179d16bf4b4b73a1dd6e74'),
    ('gp_test_monthly_record','9b2fdf7a6349ef24167ebb766669b80017b20cd14edff13ab6984e46b39930af'),
    ('gp_test_monthly_method','88ed21539518e695357a85027c420fb883f9ad26094c4ff63c1fd1d8b5e6a6db'),
    ('gp_test_monthly_due','578d9364621eeab00a528d2a8d477e235449a5a74b476636325632bc13dccfeb'),
    ('gp_test_monthly_cancel','a8dd64aa99b8f5ad3bd13ac0c3d20d3b7473b9fc3d3ca3398fc89939957d6ae7'),
    ('nmi_giving_recurring_ledger','c664142a762dcff63dca035acc8254e7803ca6b0d405b3b5d319aaa6a794a79a'),
    ('gp_test_report_data','03e1b5fd13beedd8ad3613daa39a03e72bd5ce6962395d1728dc43fb79b591a3')
    ) t(fn,sha) loop
    select p.oid::regprocedure into strict routine from pg_proc p where p.pronamespace='private'::regnamespace
      and p.proname=target.fn and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=target.sha;
    body:=pg_get_functiondef(routine);
    for edit in select * from (values
      ('nmi_giving_execution',1,
       $old$'monthly_allowed',true$old$,
       $new$'monthly_allowed',true,'line_frequencies',array['once','weekly','biweekly','monthly']$new$),
      ('nmi_giving_execution',1,
       $old$p := p || jsonb_build_object('currency',coalesce(p->>'currency','USD'),'frequency',coalesce(p->>'frequency','once'));$old$,
       $new$p := private.gp_test_normalize_lines(p || jsonb_build_object('currency',coalesce(p->>'currency','USD'),'frequency',coalesce(p->>'frequency','once')));$new$),
      ('nmi_giving_execution',1,
       $old$'lines',p->'lines','form',case when o=$old$,
       $new$'lines',case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
        then (select jsonb_agg(e order by e->>'fund_id') from jsonb_array_elements(p->'lines') e) else p->'lines' end,'form',case when o=$new$),
      ('nmi_giving_execution',1,
       $old$     and p->>'frequency'='monthly' then
    if p?'starts_on' or jsonb_array_length(p->'lines') is distinct from 1 then
      raise exception 'Monthly TEST gift needs one designation and starts today';
    end if;$old$,
       $new$     then null; -- Already validated by gp_test_normalize_lines.$new$),
      ('nmi_giving_execution',1,
       $old$perform private.giving_payload(row,array['fund_id','amount_minor']);$old$,
       $new$perform private.giving_payload(case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' then row-'frequency' else row end,array['fund_id','amount_minor']);$new$),
      ('nmi_giving_execution',1,
       $old$frozen,case when coalesce(p->>'frequency','once')='once'$old$,
       $new$frozen,case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' or coalesce(p->>'frequency','once')='once'$new$),
      ('nmi_giving_execution',1,
       $old$excluded.amount_minor returning id into rid;$old$,
       $new$excluded.amount_minor returning id into rid;
   if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' then
     insert into private.gp_test_line_terms(organization_id,session_id,leg_id,frequency)
       values(o,sid,rid,coalesce(row->>'frequency',p->>'frequency'));
   end if;$new$),
      ('nmi_giving_execution',4,
       $old$c.frequency='monthly'$old$,
       $new$c.frequency<>'once'$new$),
      ('nmi_giving_execution',1,
       $old$if kind is distinct from 'sale' or p->'save_method' is distinct from 'true'::jsonb$old$,
       $new$if kind is distinct from 'sale' or p->'save_method' is distinct from to_jsonb(not exists(
        select from private.nmi_giving_attempts va where va.session_id=sid and va.save_method and va.state='prepared'))$new$),
      ('nmi_giving_execution',1,
       $old$private.gp_test_monthly_date(i.starts_on,m.cycle)$old$,
       $new$private.gp_test_line_date(i.starts_on,m.cycle,i.frequency)$new$),
      ('nmi_giving_view',1,
       $old$'id',l.id,'fund_id',$old$,
       $new$'id',l.id,'frequency',coalesce(
     (select tm.frequency from private.gp_test_line_terms tm where tm.leg_id=l.id),
     (select c.frequency from private.nmi_giving_checkouts c where c.session_id=s.id)),'fund_id',$new$),
      ('gp_test_prepare_order',1,
       $old$count_legs>1 or checkout.frequency='monthly'$old$,
       $new$count_legs>1 or checkout.frequency<>'once'$new$),
      ('gp_test_prepare_order',1,
       $old$count_legs not between 1 and 6$old$,
       $new$count_legs not between 1 and 9$new$),
      ('gp_test_prepare_order',1,
       $old$checkout.frequency not in ('once','monthly') or (count_legs>1 and checkout.frequency<>'once')$old$,
       $new$(select count(*) from private.gp_test_line_terms where session_id=sid)<>count_legs$new$),
      ('gp_test_prepare_order',1,
       $old$'amount_minor',leg.amount_minor::text,'route_id',$old$,
       $new$'frequency',(select t.frequency from private.gp_test_line_terms t where t.leg_id=leg.id),
      'amount_minor',leg.amount_minor::text,'route_id',$new$),
      ('gp_test_stop_order',1,
       $old$and frequency='once' and capability_hash=$old$,
       $new$and exists(select from private.gp_test_line_terms t where t.session_id=sid) and capability_hash=$new$),
      ('gp_test_monthly_record',1,
       $old$credential bytea;$old$,
       $new$credential bytea;
  cadence text;$new$),
      ('gp_test_monthly_record',1,
       $old$select * into run from private.gp_test_monthly_runs where session_id=sid;$old$,
       $new$select t.frequency into strict cadence from private.gp_test_line_terms t where t.leg_id=leg.id;
  if cadence='once' then return; end if;
  select r.* into run from private.gp_test_monthly_runs r
    join private.payments_operations x on x.id=r.attempt_id and x.leg_id=leg.id where r.session_id=sid;$new$),
      ('gp_test_monthly_record',1,
       $old$x.operation='sale' and a.save_method$old$,
       $new$x.operation='sale'$new$),
      ('gp_test_monthly_record',1,
       $old$if customer is not null then credential:=sha256(convert_to(customer,'UTF8')); end if;$old$,
       $new$if sale.save_method and customer is not null then
      credential:=sha256(convert_to(customer,'UTF8'));
    elsif not sale.save_method then
      -- The first completed sale stored the method on this checkout.
      -- Revocation or absent route permission leaves a non-payable draft.
      select sha256(convert_to(v.provider_reference,'UTF8')) into credential
        from private.nmi_giving_vault_bindings v
        where v.organization_id=org and v.gateway_id=gw and v.session_id=sid and v.active
          and (v.route_id=(leg.route_snapshot->>'processor_route_id')::uuid or
             exists(select from private.gp_test_vault_permissions where gateway_id=gw))
          and exists(select from private.nmi_giving_attempts a
            join private.payments_operations x on x.id=a.id and x.gateway_id=gw and x.operation='sale'
            join public.giving_transaction_legs l on l.id=x.leg_id and l.session_id=sid
              and l.route_snapshot->>'processor_route_id'=v.route_id::text
            where a.session_id=sid and a.save_method and a.state='completed');
    end if;$new$),
      ('gp_test_monthly_record',1,
       $old$'monthly',anchor,private.gp_test_monthly_date(anchor,1)$old$,
       $new$cadence,anchor,private.gp_test_line_date(anchor,1,cadence)$new$),
      ('gp_test_monthly_record',1,
       $old$private.gp_test_monthly_date(i.starts_on,run.cycle+1)$old$,
       $new$private.gp_test_line_date(i.starts_on,run.cycle+1,i.frequency)$new$),
      ('gp_test_monthly_record',1,
       $old$private.gp_test_monthly_date(i.starts_on,run.cycle)$old$,
       $new$private.gp_test_line_date(i.starts_on,run.cycle,i.frequency)$new$),
      ('gp_test_monthly_method',1,
       $old$a.id=r.attempt_id and a.save_method and a.state='completed'$old$,
       $new$a.id=r.attempt_id and a.state='completed'$new$),
      ('gp_test_monthly_method',1,
       $old$and v.route_id=(l.route_snapshot->>'processor_route_id')::uuid and v.active$old$,
       $new$and (v.route_id=(l.route_snapshot->>'processor_route_id')::uuid or
        exists(select from private.gp_test_vault_permissions where gateway_id=gw)) and v.active$new$),
      ('gp_test_monthly_method',1,
       $old$i.frequency='monthly' and i.status='active'$old$,
       $new$i.frequency in ('weekly','biweekly','monthly') and i.status='active'
      and exists(select from private.gp_test_line_terms t where t.leg_id=l.id and t.frequency=i.frequency)
      and private.nmi_giving_route_ok(org,(l.route_snapshot->>'processor_route_id')::uuid)$new$),
      ('gp_test_monthly_method',1,
       $old$private.nmi_giving_route_fingerprint(org,v.route_id)$old$,
       $new$private.nmi_giving_route_fingerprint(org,(l.route_snapshot->>'processor_route_id')::uuid)$new$),
      ('gp_test_monthly_due',1,
       $old$private.gp_test_monthly_date(i.starts_on,cycle_no)$old$,
       $new$private.gp_test_line_date(i.starts_on,cycle_no,i.frequency)$new$),
      ('gp_test_monthly_due',1,
       $old$c.donor_name,'monthly');$old$,
       $new$c.donor_name,i.frequency);
  insert into private.gp_test_line_terms(organization_id,session_id,leg_id,frequency)
    values(org,sid,lid,i.frequency);$new$),
      ('gp_test_monthly_cancel',1,
       $old$set active=false where organization_id=org and session_id=sid;$old$,
       $new$set active=false where organization_id=org and session_id=sid
      and not exists(select from public.giving_recurring_instructions sibling
        where sibling.guest_session_id=sid and sibling.organization_id=org and sibling.status in ('draft','paused','active'));$new$),
      ('nmi_giving_recurring_ledger',1,
       $old$and session_id=new.session_id;$old$,
       $new$and session_id=new.session_id
      and (new.organization_id<>'7fd20a07-1839-40fb-a852-3a99dd2cbb10' or leg_id=new.leg_id);$new$),
      ('gp_test_report_data',1,
       $old$select coalesce(i.person_id,i.guest_session_id)::text as donor_id$old$,
       $new$select i.id as instruction_id,i.frequency,coalesce(i.person_id,i.guest_session_id)::text as donor_id$new$),
      ('gp_test_report_data',1,
       $old$where i.frequency='monthly' and exists(select from legs l where l.session_id=m.session_id and l.currency=i.currency)$old$,
       $new$where i.frequency in ('weekly','biweekly','monthly') and exists(
   select from legs l join private.payments_operations op on op.leg_id=l.id and op.id=m.attempt_id
   where l.session_id=m.session_id and l.currency=i.currency and l.fund_id=r.fund_id::text)$new$)
      ) v(fn,expected,needle,replacement) where v.fn=target.fn loop
      if cardinality(string_to_array(body,edit.needle))<>edit.expected+1 then
        raise exception 'Unexpected TEST source in % at %',target.fn,edit.needle;
      end if;
      body:=replace(body,edit.needle,edit.replacement);
    end loop;
    execute body;
  end loop;
  if private.gp_test_fresh_ready() is not true or private.gp_test_report_data()-'as_of' is distinct from before_report
  then raise exception 'Initial TEST review or report drifted'; end if;
end
$migration$;
