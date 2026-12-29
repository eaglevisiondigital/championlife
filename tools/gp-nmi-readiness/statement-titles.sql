-- rypmibgtfdynbxcrdtvc only. After line-frequency.sql, before new activity.
-- Update four TEST fund names and their projections atomically. Preserve
-- the open window, all nine links, codes, route evidence and historical order.
do $titles$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  frm constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  layout constant regprocedure:='private.gp_test_layout_ok(boolean,boolean)'::regprocedure;
  donor constant regprocedure:='private.nmi_giving_service(text,uuid,jsonb)'::regprocedure;
  receipt constant regprocedure:='private.nmi_giving_receipt(uuid,uuid)'::regprocedure;
  report constant regprocedure:='private.gp_test_report_data()'::regprocedure;
  subject text:=current_setting('request.jwt.claim.sub',true);
  actor uuid;
  history bigint;
  manifest jsonb;
  inventory jsonb;
  expected_report jsonb;
  item record;
  action regprocedure;
  body text;
  needle text;
  replacement text;
  permissions aclitem[];
  changed integer;
begin
  perform set_config('lock_timeout','4s',true);
  perform private.giving_lock(org);
  perform 1 from private.nmi_giving_control where organization_id=org for update;
  perform 1 from private.nmi_giving_forms where organization_id=org for update;
  perform 1 from public.giving_funds where organization_id=org order by id for update;
  perform 1 from private.nmi_giving_form_funds where organization_id=org for update;
  perform 1 from public.giving_destinations where organization_id=org order by id for share;
  if current_user<>'postgres' or not exists(
      select from private.payments_nmi_accounts a join public.giving_gateway_accounts g
        on (g.organization_id,g.id)=(a.organization_id,a.gateway_id)
      where a.organization_id=org and a.gateway_id=gw and a.merchant_reference='1376550'
        and a.enabled and g.provider='nmi' and a.environment='sandbox' and g.environment='sandbox'
        and g.nonsecret_account_reference='1376550')
    or exists(select from (values
      (layout,'e264d16af5c393dc86abc1e496509a32e2762f4832a1e159447c22eb90a75d38'),
      (donor,'6aab211662dd3764233fa167f0499aeb9936e5e2156d3203c783f4aa8f14425f'),
      (receipt,'ead235b8cd42135aa7818525131d2742d60e190b2914faaa438d34fb98ff0d67'),
      (report,'e7c6860e475625a0eae4b0bf41a25cf40388fb9b86167be269a9a5c64d299445'),
      ('private.gp_test_window(text,boolean)'::regprocedure,'eaf9b13e93d548ab2b3974e3c9aa43a417e8cc475c14e0bac950273ed999617e'),
      ('private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure,'aa07c0d6511a342932f44926a9f0df7db0fdc6305c21d1a8d8e8f7a0f67e26fa'),
      ('private.gp_test_normalize_lines(jsonb)'::regprocedure,'9d17bbe34d6197b9334fb91ee2fc485142fdb6db1010be1bbcf2d55c0474fccc'),
      ('private.gp_test_fresh_ready()'::regprocedure,'a50d893bdc55b144d9ac56eb938cb86bcd5cf3d7807913a24b3d4ea5a1909f06')
     ) t(fn,pin) left join pg_proc p on p.oid=t.fn
       where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from t.pin)
    or private.gp_test_fresh_ready() is not true or private.gp_test_layout_ok(true,true) is not true
    or exists(select from private.gp_test_fresh_intent)
    or exists(select from public.giving_ledger where organization_id=org)
    or exists(select from private.gp_test_line_terms where organization_id=org)
    or exists(select from public.giving_recurring_instructions where organization_id=org)
    or exists(select from private.nmi_giving_receipt_outbox where organization_id=org)
    or (select count(*) from public.giving_funds where organization_id=org)<>14
    or (select count(*) from public.giving_funds where organization_id=org and accounting_code<>'')<>8
    or (select count(*) from private.nmi_giving_form_funds where organization_id=org and form_id=frm)<>9
  then raise exception 'Expected TEST 1376550 nine-link per-line installation at revision 6 before new activity'; end if;

  select jsonb_agg(to_jsonb(v) order by v.pos) into manifest from (values
    (3,'21132','outreach-monthly-partner','Outreach Monthly Partner','Outreach Monthly Partner',1,'34','SowGo Outreach Monthly Partner'),
    (4,'21131','outreach-one-time-offering','Outreach One-Time','Outreach One-Time',2,'34','SowGo Outreach One Time'),
    (6,'1214','kids','Kids','Children''s',2,'33','Champion Kids'),
    (7,'1215','youth','Youth','Youth',2,'32','Champion Youth')
  ) v(pos,acct,slug,stored,label,rev,dest,title);
  expected_report:=private.gp_test_report_data()-'as_of';
  select jsonb_agg(to_jsonb(f)-array['name','revision','updated_at'] order by f.id)
    into inventory from public.giving_funds f where f.organization_id=org;
  select count(*) into history from public.giving_configuration_events where organization_id=org and entity_type='fund';
  select u.id into strict actor from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists(select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null)
    for share;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if auth.uid() is distinct from actor then raise exception 'Missing TEST audit context'; end if;
  update public.giving_funds f set name=v.title,revision=f.revision+1,updated_at=clock_timestamp()
    from jsonb_to_recordset(manifest) v(acct text,slug text,stored text,rev int,dest text,title text)
    where f.organization_id=org and f.accounting_code=v.acct and f.code=v.slug and f.name=v.stored
      and f.revision=v.rev and f.is_public and f.status='active'
      and f.destination_id=('7fd20a07-1839-40fb-a852-3a99dd2cbb'||v.dest)::uuid
      and exists(select from private.nmi_giving_form_funds ff where ff.organization_id=org and ff.form_id=frm
        and ff.fund_id=f.id and ff.purpose='charitable_contribution')
      and not exists(select from public.giving_session_lines sl where sl.organization_id=org and sl.fund_id=f.id);
  get diagnostics changed=row_count;
  perform set_config('request.jwt.claim.sub',coalesce(subject,''),true);
  if changed<>4 then raise exception 'Expected four unchanged public TEST funds'; end if;

  -- Replace only the exact quoted title fields. Leave designation labels,
  -- processor conditions, line terms, aliases, grant checks and ordering intact.
  foreach action in array array[layout,donor,receipt,report] loop
    select proacl,pg_get_functiondef(oid) into strict permissions,body from pg_proc where oid=action;
    for item in select * from jsonb_to_recordset(manifest)
        v(pos int,acct text,slug text,stored text,label text,title text) loop
      if action=report then
        needle:=format('(%s,%L,%L)',item.pos,item.acct,item.label);
        replacement:=format('(%s,%L,%L)',item.pos,item.acct,item.title);
        expected_report:=jsonb_set(expected_report,array['funds',(item.pos-1)::text,'name'],to_jsonb(item.title));
      else
        needle:=format('%L,%L,%L,%L',item.acct,item.slug,item.stored,item.label);
        replacement:=format('%L,%L,%L,%L',item.acct,item.slug,item.title,item.title);
      end if;
      if cardinality(string_to_array(body,needle))<>2 then
        raise exception 'Unexpected title occurrence in % for %',action,item.acct;
      end if;
      body:=replace(body,needle,replacement);
    end loop;
    execute body;
    if (select proacl from pg_proc where oid=action) is distinct from permissions then
      raise exception 'Routine permissions changed'; end if;
  end loop;

  if private.gp_test_layout_ok(true,true) is not true or private.gp_test_fresh_ready() is not true
    or private.gp_test_report_data()-'as_of' is distinct from expected_report
    or (select jsonb_agg(to_jsonb(f)-array['name','revision','updated_at'] order by f.id)
        from public.giving_funds f where f.organization_id=org) is distinct from inventory
    or (select count(*) from public.giving_configuration_events where organization_id=org and entity_type='fund')<>history+4
    or (select count(distinct e.subject_id) from public.giving_configuration_events e
        join public.giving_funds f on f.organization_id=org and e.subject_id=f.id
        join jsonb_to_recordset(manifest) v(acct text,stored text,rev int,title text)
          on v.acct=f.accounting_code and f.name=v.title and f.revision=v.rev+1
        where e.organization_id=org and e.entity_type='fund' and e.actor_user_id=actor and e.action='updated'
          and e.before_state->>'name'=v.stored and e.after_state->>'name'=v.title)<>4
  then raise exception 'Unexpected TEST title, report, audit or protected order drift'; end if;
end
$titles$;
