-- Acceptance rypmibgtfdynbxcrdtvc only. Install after trip-fund.sql.
-- The ninth TEST-only designation has a slug, but no accounting code.
do $link$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  frm constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  layout constant regprocedure:='private.gp_test_layout_ok(boolean,boolean)'::regprocedure;
  donor constant regprocedure:='private.nmi_giving_service(text,uuid,jsonb)'::regprocedure;
  receipt constant regprocedure:='private.nmi_giving_receipt(uuid,uuid)'::regprocedure;
  who uuid;
  prior text:=current_setting('request.jwt.claim.sub',true);
  body text;
  action regprocedure;
  trip uuid;
  prev jsonb;
  row_end constant text:=$pattern$'St Thomas Missions Payments',34,'sowgo-outreach',24)$pattern$;
  probe jsonb;
begin
  perform set_config('lock_timeout','5s',true);
  perform private.giving_lock(org);
  perform 1 from private.nmi_giving_forms where organization_id=org for update;
  perform 1 from public.giving_funds where organization_id=org order by id for update;
  if current_user<>'postgres' or private.gp_test_fresh_ready() is not true or
     private.gp_test_layout_ok(true,true) is not true or exists(select from private.gp_test_fresh_intent)
     or exists(select from public.giving_ledger where organization_id=org)
     or (select count(*) from public.giving_funds where organization_id=org)<>14
     or (select count(*) from private.nmi_giving_form_funds where organization_id=org and form_id=frm)<>8
     or exists(select from (values
       (layout,'4f9cfaa7b60313ead84538e591be478af9da06fa99727dda3b23aa060ec865e8'),
       (donor,'2391c2214075512ca55bc6f4a88adf61de9d0d9e50c5258ee9a83cb61c24bfdb'),
       (receipt,'7d715710058647bab1f20c50806be7b709cb6e7cf4a4eea4e2c4ae43e5f8c231')
     ) t(fn,pin) left join pg_proc p on p.oid=t.fn
       where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from t.pin)
  then raise exception 'Expected reviewed TEST 1376550 eight-link layout'; end if;
  prev:=private.gp_test_report_data()-'as_of';
  select f.id into strict trip from public.giving_funds f
    join public.giving_destinations d on d.organization_id=org and d.id=f.destination_id and d.gateway_id=gw
    join private.payments_nmi_accounts a on a.gateway_id=gw and a.organization_id=org
    join private.payments_nmi_routes r on r.organization_id=org and r.gateway_id=gw and r.route_id=d.processor_route_id
    where a.environment='sandbox' and a.merchant_reference='1376550' and f.organization_id=org
      and f.status='active' and not f.is_public and f.accounting_code='' and f.code='greece-lebanon-trip'
      and f.name='Support for Greece/Lebanon Trip' and f.description like '%UNASSIGNED%'
      and d.id='7fd20a07-1839-40fb-a852-3a99dd2cbb34' and d.active and d.purpose='sowgo-outreach'
      and r.enabled and r.processor_id='ccprocessorb' and r.proof_reference='DT-20261217-NMI-1376550-8548095';
  select u.id into strict who from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists(select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null) for share;
  perform set_config('request.jwt.claim.sub',who::text,true);
  if auth.uid() is distinct from who then raise exception 'Missing TEST audit context'; end if;
  update public.giving_funds set is_public=true where organization_id=org and id=trip;
  perform set_config('request.jwt.claim.sub',coalesce(prior,''),true);
  insert into private.nmi_giving_form_funds(organization_id,form_id,fund_id,purpose)
    values(org,frm,trip,'charitable_contribution');
  foreach action in array array[layout,donor,receipt] loop
    body:=pg_get_functiondef(action);
    if array_length(string_to_array(body,row_end),1)<>2 then raise exception 'Missing TEST manifest'; end if;
    body:=replace(body,row_end,row_end||format($line$,
    (9,%L,'','greece-lebanon-trip','Support for Greece/Lebanon Trip','Support for Greece/Lebanon Trip',34,'sowgo-outreach',24)$line$,trip));
    if action=layout then
      body:=replace(replace(replace(body,'where form_id=form)=8','where form_id=form)=9'),
        'then 8 else 0 end','then 9 else 0 end'),'   )=8;','   )=9;');
    elsif action=donor then
      body:=replace(body,'jsonb_array_length(result->''funds'') is distinct from 8',
        'jsonb_array_length(result->''funds'') is distinct from 9');
    end if;
    execute body;
  end loop;
  if private.gp_test_layout_ok(true,true) is not true or private.gp_test_fresh_ready() is not true
     or private.gp_test_report_data()-'as_of' is distinct from prev
    then raise exception 'TEST layout or accounting changed unexpectedly'; end if;
end
$link$;
