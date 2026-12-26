-- Acceptance rypmibgtfdynbxcrdtvc only. Run once after orders.sql and TEST key staging.
-- The external General Fund code belongs to TEST merchant 1376550. The fixture
-- assigns its own local ID and uses the existing church Online destination.
-- This operation changes neither window switch, processor proof nor grant.
do $general$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  form constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  fund constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb47';
  code_value constant text := '8a7f8c3e-01b5-455d-87f6-fc6c0d1d8e0a';
  layout constant regprocedure := 'private.gp_test_layout_ok(boolean,boolean)'::regprocedure;
  service constant regprocedure := 'private.nmi_giving_service(text,uuid,jsonb)'::regprocedure;
  opened boolean;
  actor uuid;
  prior_subject text := current_setting('request.jwt.claim.sub',true);
  body text;
  edit record;
  anchor constant text := $old$ if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' then
  if a='create' then$old$;
  -- Keep the original RPC's authority, payload, public-fund and route checks.
  -- The donor client uses the first eligible row in the absence of a fund link.
  ordered constant text := $new$ if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' then
  if a='form' and (p->>'form_id')::uuid='7fd20a07-1839-40fb-a852-3a99dd2cbb11' then
    result:=private.nmi_giving_execution(a,o,p);
    if result->>'available' is distinct from 'true' then return result; end if;
    if jsonb_array_length(result->'funds') is distinct from 7 or
       not (result->'funds' @> '[{"id":"7fd20a07-1839-40fb-a852-3a99dd2cbb47","label":"Where Most Needed"}]'::jsonb)
    then return jsonb_build_object('available',false,'sandbox',true); end if;
    return jsonb_set(result,'{funds}',(
      select jsonb_agg(f.entry order by
        (f.entry->>'id'='7fd20a07-1839-40fb-a852-3a99dd2cbb47') desc, f.entry->>'id')
      from jsonb_array_elements(result->'funds') f(entry)));
  end if;
  if a='create' then$new$;
begin
  perform private.giving_lock(org);
  select c.enabled into strict opened from private.nmi_giving_control c
    where c.organization_id=org and c.environment='sandbox' for update;
  if private.gp_test_layout_ok(opened,true) is not true
     or exists(select from public.giving_sessions where organization_id=org)
     or exists(select from private.nmi_giving_attempts where organization_id=org)
     or exists(select from public.giving_funds f where f.organization_id=org
        and (f.id=fund or f.code=code_value or lower(trim(f.name))='where most needed'))
     or exists(select from (values
       (layout,'fe66ffcaa2882b8b4a2622fd035e7d56072065228aac2e23d5431d10c115a27e'),
       (service,'e2ca0e3349ddaed4375bd933c6f1a7edc5d331bde23d1eb6e14acd268e132ea2'),
       ('private.gp_test_window(text,boolean)'::regprocedure,'eaf9b13e93d548ab2b3974e3c9aa43a417e8cc475c14e0bac950273ed999617e')
     ) expected(fn,digest) left join pg_proc p on p.oid=expected.fn
       where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from digest)
  then raise exception 'Expected original unused TEST 1376550 layout'; end if;

  -- Use the same unprivileged, synthetic audit context as gp_test_window.
  select u.id into strict actor from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists(select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null);
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if auth.uid() is distinct from actor then raise exception 'Synthetic audit context unavailable'; end if;
  insert into public.giving_funds(id,organization_id,destination_id,name,code,description,display_order,is_public)
    values(fund,org,'7fd20a07-1839-40fb-a852-3a99dd2cbb31','Where Most Needed',code_value,'General Fund',1,opened);
  perform set_config('request.jwt.claim.sub',coalesce(prior_subject,''),true);
  insert into private.nmi_giving_form_funds(organization_id,form_id,fund_id,purpose)
    values(org,form,fund,'charitable_contribution');

  -- Require all seven exact mappings in both open and recovery states.
  body:=pg_get_functiondef(layout);
  for edit in select * from (values
    ('where form_id=form)=6','where form_id=form)=7'),
    ($old$(46,'online-c',31,'online',21)$old$,
     $new$(46,'online-c',31,'online',21),
     (47,'8a7f8c3e-01b5-455d-87f6-fc6c0d1d8e0a',31,'online',21)$new$),
    ('and f.code=v.code',$new$and f.code=v.code
      and (v.fno<>47 or (f.name='Where Most Needed' and f.display_order=1))$new$),
    ('   )=6;', '   )=7;')
  ) changes(needle,replacement) loop
    if array_length(string_to_array(body,edit.needle),1) is distinct from 2
      then raise exception 'Unexpected TEST layout definition'; end if;
    body:=replace(body,edit.needle,edit.replacement);
  end loop;
  execute body;
  body:=pg_get_functiondef(service);
  if array_length(string_to_array(body,anchor),1) is distinct from 2
    then raise exception 'Unexpected TEST service definition'; end if;
  execute replace(body,anchor,ordered);

  if private.gp_test_layout_ok(opened,true) is not true or
    (opened and (select count(*) from public.giving_processor_routes r
       where r.organization_id=org and r.active and private.nmi_giving_route_ok(org,r.id))<>2)
    then raise exception 'General Fund TEST route validation failed'; end if;
end
$general$;
