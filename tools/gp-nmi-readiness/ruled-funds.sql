-- Acceptance TEST 1376550 only, following routing-correction.sql.
-- Refresh the two static captions and the two ministry designation names.
-- Leave financial evidence, filters, grant checks and all privileges intact.
do $titles$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  rpt constant regprocedure:='private.gp_test_report_data()'::regprocedure;
  prior jsonb;
  changed jsonb;
  acl aclitem[];
  definition text;
  stamp text;
begin
  perform private.giving_lock(org);
  if current_user<>'postgres' or private.gp_test_fresh_ready() is not true or
    (select count(*) from public.giving_funds f
     join public.giving_destinations d on d.organization_id=f.organization_id and d.id=f.destination_id
     join private.payments_nmi_accounts a on a.organization_id=d.organization_id and a.gateway_id=d.gateway_id
     join private.payments_nmi_routes r on r.organization_id=org and r.gateway_id=gw and r.route_id=d.processor_route_id
     where f.organization_id=org and d.gateway_id=gw and d.active and r.enabled
     and a.merchant_reference='1376550' and a.environment='sandbox'
     and (f.accounting_code,f.name,d.purpose,d.checkout_label,r.processor_id) in (
       ('21131','Outreach One-Time','sowgo-outreach','SowGo Outreach','ccprocessorb'),
       ('4144','St Thomas Missions Payments','sowgo-outreach','SowGo Outreach','ccprocessorb'),
       ('1214','Kids','kids','Champion Kids','ccprocessora'),('1215','Youth','youth','Champion Youth','ccprocessora')))<>4
  then raise exception 'Expected corrected TEST 1376550 routing'; end if;
  select p.proacl,encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')
    into strict acl,stamp from pg_proc p where p.oid=rpt and not p.prosecdef;
  if stamp='03e1b5fd13beedd8ad3613daa39a03e72bd5ce6962395d1728dc43fb79b591a3' then return; end if;
  if stamp<>'71e25e133c9357bc346ecef9f7832f8867059e442ade5c96168eda7f59d9395e'
    then raise exception 'Unexpected TEST reporting definition'; end if;
  prior:=private.gp_test_report_data()-'as_of';
  definition:=pg_get_functiondef(rpt);
  definition:=replace(definition,'Outreach One Time Offering','Outreach One-Time');
  definition:=replace(definition,'St Thomas Mission Trip','St Thomas Missions Payments');
  definition:=replace(definition,$old$bb32','Youth'$old$,$new$bb32','Champion Youth'$new$);
  definition:=replace(definition,$old$bb33','Kids'$old$,$new$bb33','Champion Kids'$new$);
  execute definition;
  changed:=private.gp_test_report_data()-'as_of';
  if changed is distinct from jsonb_set(jsonb_set(prior,'{funds,3,name}','"Outreach One-Time"'),
      '{funds,7,name}','"St Thomas Missions Payments"')
    or not exists(select from pg_proc p where p.oid=rpt and not p.prosecdef and p.proacl is not distinct from acl
      and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='03e1b5fd13beedd8ad3613daa39a03e72bd5ce6962395d1728dc43fb79b591a3')
    then raise exception 'Unexpected effect on TEST reports'; end if;
end
$titles$;

-- Acceptance rypmibgtfdynbxcrdtvc, TEST 1376550 only, one atomic step.
-- Replaces the seven demonstration links using the eight already-assigned TEST
-- records. No switch cycling, gateway change, order repair or historical recoding.
do $ruled$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  frm constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  layout constant regprocedure:='private.gp_test_layout_ok(boolean,boolean)'::regprocedure;
  service constant regprocedure:='private.nmi_giving_service(text,uuid,jsonb)'::regprocedure;
  fresh constant regprocedure:='private.gp_test_take_fresh(jsonb,text)'::regprocedure;
  claim constant regprocedure:='private.gp_test_take_receipt(uuid,text)'::regprocedure;
  receipt constant regprocedure:='private.nmi_giving_receipt(uuid,uuid)'::regprocedure;
  -- One ordered manifest for layout validation and donor-facing descriptions.
  funds text:=$funds$(values
    (1,'@1211@','1211','general-offering','General Offering','General Offering',31,'online',21),
    (2,'@1212@','1212','tithe','Tithe','Tithe',31,'online',21),
    (3,'@21132@','21132','outreach-monthly-partner','Outreach Monthly Partner','Outreach Monthly Partner',34,'sowgo-outreach',24),
    (4,'@21131@','21131','outreach-one-time-offering','Outreach One-Time','Outreach One-Time',34,'sowgo-outreach',24),
    (5,'@1217@','1217','guest-minister','Guest Minister','Guest Minister',31,'online',21),
    (6,'@1214@','1214','kids','Kids','Children''s',33,'kids',21),
    (7,'@1215@','1215','youth','Youth','Youth',32,'youth',21),
    (8,'@4144@','4144','st-thomas-mission-trip','St Thomas Missions Payments','St Thomas Missions Payments',34,'sowgo-outreach',24)
  ) v(pos,fid,acct,code,internal_name,label,dno,leg,rno)$funds$;
  old_lines constant text:='[{"fund_id":"7fd20a07-1839-40fb-a852-3a99dd2cbb47","amount_minor":"500"}]';
  new_lines text:='[{"fund_id":"@1211@","amount_minor":"500"}]';
  -- Match the existing currency-aware duplicate digest separately for the old
  -- evidence and new donation. Never rewrite the old digest or exempt another ID.
  digest_expr constant text:=$digest$encode(sha256(convert_to(jsonb_build_object(
    'email',lower(c.receipt_email),'lines','@lines@'::jsonb,'form',jsonb_build_array(c.form_id,'USD'),
    'frequency','once')::text,'UTF8')),'hex')$digest$;
  old_digest constant text:=replace(digest_expr,'@lines@',old_lines);
  new_digest text;
  acct text;
  resolved uuid;
  old_subject text:=current_setting('request.jwt.claim.sub',true);
  actor uuid;
  expected uuid[];
  before_report jsonb;
  old_funds jsonb;
  audit_start bigint;
  affected int;
  body text;
  needle text;
begin
  perform set_config('lock_timeout','4s',true);
  perform private.giving_lock(org);
  perform 1 from private.nmi_giving_control where organization_id=org for update;
  perform 1 from private.nmi_giving_forms where organization_id=org for update;
  perform 1 from public.giving_funds where organization_id=org order by id for update;
  perform 1 from private.nmi_giving_form_funds where organization_id=org for update;

  if current_user<>'postgres' or not exists(
      select from private.payments_nmi_accounts a join public.giving_gateway_accounts g
        on (g.organization_id,g.id)=(a.organization_id,a.gateway_id)
      where a.organization_id=org and a.gateway_id=gw and a.merchant_reference='1376550'
        and a.enabled and g.provider='nmi' and a.environment='sandbox' and g.environment='sandbox'
        and g.nonsecret_account_reference='1376550')
     or exists(select from (values
       (layout,'b75cc0cd1419c7dcd43430158ea243f13a318f8b01df5a95f4fbaaa3ccbeceed'),
       (service,'010442d923fe0fac0268ac41e67a29f9ec3c631917b72ff189b27c3cbbc72bcf'),
       (fresh,'05b686b592ec60300b1475a8434029cc447939b7cb4ee150af35a370e0035f8b'),
       (claim,'2737fe7fbc4abfd9603579d38bd81b193da5ad39abf475cf2a05d6519733928f'),
       (receipt,'3b3249a04f95f55c439ad4ea1684ec2487230e7a595d220827804d0130b80e82'),
       ('private.gp_test_fresh_ready()'::regprocedure,'a50d893bdc55b144d9ac56eb938cb86bcd5cf3d7807913a24b3d4ea5a1909f06'),
       ('private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure,'59ed347173b13d7c60e20c13c7dc524c5ee5b8270e7f21e7907405b2cdce8105'),
       ('private.gp_test_window(text,boolean)'::regprocedure,'eaf9b13e93d548ab2b3974e3c9aa43a417e8cc475c14e0bac950273ed999617e')
       ) pins(fn,h) left join pg_proc p on p.oid=pins.fn
       where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from pins.h)
     or private.gp_test_fresh_ready() is not true
     or exists(select from private.gp_test_fresh_intent)
     or exists(select from public.giving_ledger where organization_id=org)
     or exists(select from private.nmi_giving_receipt_outbox where organization_id=org)
     or (select count(*) from public.giving_funds where organization_id=org)<>13
     or (select count(*) from public.giving_funds where organization_id=org and is_public)<>7
     or (select count(*) from public.giving_funds where organization_id=org and accounting_code<>'')<>8
  then raise exception 'Expected original TEST 1376550 revision 6, eight assignments and one protected review'; end if;

  -- Resolve existing accounting records under the locks above. Only UUIDs
  -- from these records enter the fixed procedure templates.
  foreach acct in array array['1211','1212','21132','21131','1217','1214','1215','4144'] loop
    select f.id into strict resolved from public.giving_funds f
      where f.organization_id=org and f.accounting_code=acct and f.status='active';
    funds:=replace(funds,'@'||acct||'@',resolved::text);
    if acct='1211' then new_lines:=replace(new_lines,'@1211@',resolved::text); end if;
  end loop;
  new_digest:=replace(digest_expr,'@lines@',new_lines);
  execute 'select array_agg(v.fid::uuid order by v.pos) from '||funds into expected;
  if encode(sha256(convert_to(array_to_string(expected,','),'UTF8')),'hex')
       is distinct from '3637aff0f50f175511a68371aca2627ee44ba4badc4816cb646fb4631548da9d' then
    raise exception 'TEST donor preview IDs changed';
  end if;
  select jsonb_agg(to_jsonb(f)-'is_public' order by f.id) into old_funds from public.giving_funds f where f.organization_id=org;
  before_report:=private.gp_test_report_data()-'as_of';
  select count(*) into audit_start from public.giving_configuration_events where organization_id=org and entity_type='fund';
  select u.id into strict actor from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists(select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null) for share;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if auth.uid() is distinct from actor then raise exception 'Missing TEST audit context'; end if;
  update public.giving_funds set is_public=(id=any(expected))
    where organization_id=org and is_public is distinct from (id=any(expected));
  get diagnostics affected=row_count;
  if affected<>11 then raise exception 'Unexpected TEST visibility change'; end if;
  perform set_config('request.jwt.claim.sub',coalesce(old_subject,''),true);
  delete from private.nmi_giving_form_funds
    where organization_id=org and form_id=frm and not fund_id=any(expected);
  get diagnostics affected=row_count;
  if affected<>5 then raise exception 'Unexpected legacy link count'; end if;
  insert into private.nmi_giving_form_funds(organization_id,form_id,fund_id,purpose)
    select org,frm,f.id,'charitable_contribution' from public.giving_funds f
     where f.organization_id=org and f.id=any(expected)
       and not exists(select from private.nmi_giving_form_funds l where l.form_id=frm and l.fund_id=f.id);
  get diagnostics affected=row_count;
  if affected<>6 then raise exception 'Unexpected new link count'; end if;

  -- Replace only the inventory portion. Retain the installed processor proof,
  -- destination, currency, actor, revision and recovery conditions.
  body:=pg_get_functiondef(layout);
  needle:=substring(body from '  and \(select count\(\*\) from \(values.*?    join public\.giving_destinations d');
  if needle is null or strpos(needle,'8a7f8c3e-01b5-455d-87f6-fc6c0d1d8e0a')=0
    then raise exception 'Unexpected TEST link manifest'; end if;
  body:=replace(body,needle,$part$  and (select count(*) from public.giving_funds where organization_id=org and is_public)=case when opened then 8 else 0 end
  and (select count(*) from $part$||funds||$part$
    join private.nmi_giving_form_funds ff on ff.form_id=form and ff.organization_id=org and ff.fund_id=v.fid::uuid
    join public.giving_funds f on f.organization_id=org and f.id=ff.fund_id and f.code=v.code
      and f.accounting_code=v.acct and f.name=v.internal_name
    join public.giving_destinations d$part$);
  body:=replace(replace(body,'where form_id=form)=7','where form_id=form)=8'),'   )=7;','   )=8;');
  body:=replace(body,'and d.purpose=v.leg and d.active=opened',
    $part$and d.purpose=v.leg and d.active=opened
      and d.checkout_label=case v.leg when 'kids' then 'Champion Kids' when 'youth' then 'Champion Youth'
        when 'sowgo-outreach' then 'SowGo Outreach' when 'online' then 'Online' end
      and d.settlement_label='' and d.deposit_label=''$part$);
  execute body;

  -- Reorder only verified options returned by the underlying donor RPC.
  -- Preserve the immutable receipts of any previous session.
  body:=pg_get_functiondef(service);
  needle:=substring(body from '    if jsonb_array_length\(result->''funds''\).*?  if a=''create'' then');
  if needle is null or strpos(needle,'Where Most Needed')=0 then raise exception 'Unexpected TEST service projection'; end if;
  execute replace(body,needle,$part$    if private.gp_test_layout_ok(true,true) is not true
       or jsonb_array_length(result->'funds') is distinct from 8
    then return jsonb_build_object('available',false,'sandbox',true); end if;
    return jsonb_set(result,'{funds}',(
      select jsonb_agg(jsonb_set(f.entry,'{label}',to_jsonb(v.label)) order by v.pos)
      from jsonb_array_elements(result->'funds') f(entry)
      join $part$||funds||$part$ on v.fid=f.entry->>'id'));
  end if;
  if a='create' then
    if private.gp_test_layout_ok(true,true) is not true then raise exception 'TEST checkout layout unavailable'; end if;
$part$);
  body:=pg_get_functiondef(receipt);
  execute replace(body,$old$'fund',f.name,'amount_minor'$old$,
    $part$'fund',case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
      then coalesce((select v.label from $part$||funds||$part$ where v.fid=f.id::text),f.name)
      else f.name end,'amount_minor'$part$);

  -- The original session remains pinned to its own historical bb47 digest.
  -- For the designated donor, require exactly one prior supervised reservation
  -- even though switching to 1211 would create a different duplicate digest.
  body:=replace(pg_get_functiondef(fresh),old_lines,new_lines);
  body:=replace(body,
    $old$  if not exists(select from private.gp_test_fresh_intent where request_key=browser_key) then return null; end if;$old$,
    $part$  if not exists(select from private.gp_test_fresh_intent where request_key=browser_key) then
    if p->>'currency'='USD' and p->>'frequency'='once' and p->'lines'='$part$||new_lines||$part$'::jsonb
       and exists(select from private.nmi_giving_checkouts c
         where c.session_id=original and c.receipt_email=lower(p->>'receipt_email'))
    then raise exception 'Fresh TEST approval required' using errcode='PT409'; end if;
    return null;
  end if;$part$);
  body:=replace(body,'and c.duplicate_digest=digest','and c.duplicate_digest='||old_digest||' and digest='||new_digest);
  -- No review is exempt from the normal duplicate check for this new fund.
  execute replace(body,'  return original;', '  return null;');

  body:=replace(replace(pg_get_functiondef(claim),'Where Most Needed','General Offering'),
    '7fd20a07-1839-40fb-a852-3a99dd2cbb47',expected[1]::text);
  body:=replace(body,$old$e->>'kind'='gift'$old$,
    $part$e->>'fund_code'='1211' and e->>'designation'='Online' and e->>'kind'='gift'$part$);
  execute replace(body,'and oldc.duplicate_digest=c.duplicate_digest',
    'and oldc.duplicate_digest='||replace(old_digest,'c.','oldc.')||' and c.duplicate_digest='||new_digest);

  if private.gp_test_fresh_ready() is not true
     or (select jsonb_agg(to_jsonb(f)-'is_public' order by f.id) from public.giving_funds f
         where f.organization_id=org) is distinct from old_funds
     or private.gp_test_report_data()-'as_of' is distinct from before_report
     or (select count(*) from public.giving_configuration_events where organization_id=org and entity_type='fund')<>audit_start+11
  then raise exception 'TEST visibility, protected review or accounting check failed'; end if;
end
$ruled$;
