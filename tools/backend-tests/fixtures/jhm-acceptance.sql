-- In a separate rollback-only transaction after provisioning, with the same
-- confirmed target and a verified synthetic account unused by this ministry.
-- No Auth records are created. All temporary records roll back internally.
do $check$
declare
  org uuid;
  actor uuid := auth.uid();
  person uuid;
  tag uuid;
  area uuid;
  resource uuid;
  original jsonb;
  home jsonb;
  details jsonb;
  test_email text := gen_random_uuid()::text || '@example.invalid';
begin
  if coalesce(current_setting('gp.jhm_acceptance_target',true),'') not in ('gp-acceptance','offline')
     or not exists (select 1 from auth.users where id=actor and email_confirmed_at is not null
       and not coalesce(is_anonymous,false) and deleted_at is null and (banned_until is null or banned_until<=now())
       and lower(email) ~ '@example[.](test|invalid)$') then
    raise exception 'Use a verified synthetic acceptance account and the confirmed test target';
  end if;
  select id into strict org from public.organizations where slug='jim-hockaday-ministries' and kind='ministry';
  select id into strict tag from public.organization_tags where organization_id=org and name='Partner' and active;
  select id into strict area from public.portal_areas where organization_id=org and area_key='partner_platform';
  if exists(select 1 from public.organization_staff_directory where organization_id=org and user_id=actor)
     or exists(select 1 from public.portal_account_links where organization_id=org and user_id=actor)
     or exists(select 1 from public.organization_people where organization_id=org and user_id=actor)
     or exists(select 1 from public.organization_staff_permissions where organization_id=org and user_id=actor)
     or exists(select 1 from public.giving_sessions where organization_id=org) then
    raise exception 'Expected unused synthetic identity and zero gift sessions';
  end if;
  begin
    insert into public.organization_staff_directory(organization_id,user_id,display_name)
      values(org,actor,'TEST contact administrator');
    insert into public.organization_staff_permissions(organization_id,user_id,permission)
      select org,actor,unnest(array['people.read','people.create','people.update','tags.read','tags.manage','portal.manage']);
    original := jsonb_build_object('first_name','TEST','last_name','Contact','email',test_email);
    person := public.jhm_save_contact(org,original);
    details := public.people_workspace(org,'detail',jsonb_build_object('person_id',person));
    if (details#>>'{person,organization_id}')::uuid is distinct from org then raise exception 'Incorrect organization'; end if;
    perform public.jhm_save_contact(org,original || '{"first_name":"Updated"}'::jsonb,person,
      (details#>>'{person,updated_at}')::timestamptz);
    if public.people_workspace(org,'list',jsonb_build_object('search',test_email))#>>'{0,first_name}' is distinct from 'Updated'
    then raise exception 'Updated contact not found'; end if;
    begin
      perform public.jhm_save_contact(org,original);
      raise exception 'Duplicate was accepted';
    exception when unique_violation then null; end;
    insert into public.portal_resources(organization_id,area_id,title,body)
      values(org,area,'Test resource',test_email) returning id into resource;
    update public.portal_resources set status='published' where id=resource;
    insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
      values(org,person,actor,'Synthetic identity reviewed for this rollback test');
    if public.jhm_partner_home() is not null then raise exception 'Partner tag was required'; end if;
    insert into public.organization_person_tags(organization_id,person_id,tag_id) values(org,person,tag);
    home := public.jhm_partner_home();
    if (home->>'organization_id')::uuid is distinct from org
      or not exists(select 1 from jsonb_array_elements(home->'resources') r where r->>'body'=test_email)
      or home->'giving' is distinct from '{"label":"Partner Giving","currency":"USD","frequencies":["monthly","once"],"payments_enabled":false}'::jsonb
      or not exists(select 1 from jsonb_array_elements(public.partner_platform_context()) c
        where c->>'id'=org::text and c->>'giving' is null) then
      raise exception 'Partner content or draft giving differs from expected state';
    end if;
    perform public.partner_course_catalog(org);
    update public.organization_person_tags set active=false where organization_id=org and tag_id=tag and person_id=person;
    if public.jhm_partner_home() is not null then raise exception 'Revocation failed'; end if;
    raise exception 'Discard test data' using errcode='P7702';
  exception when sqlstate 'P7702' then null;
  end;
  if exists(select 1 from public.organization_people where organization_id=org and id=person)
    or exists(select 1 from public.organization_staff_directory where organization_id=org and user_id=actor)
    or exists(select 1 from public.portal_resources where organization_id=org and id=resource)
    or exists(select 1 from public.giving_sessions where organization_id=org) then
    raise exception 'Unexpected persistent records';
  end if;
  perform set_config('gp.jhm_proof',jsonb_build_object(
    'organization_id',org,'contact_create_edit_and_dedup',true,'partner_tag_and_revocation',true,
    'published_resource',true,'giving_preview_only',true,'gift_sessions',0,'fixtures_discarded',true
  )::text,true);
end
$check$;
select current_setting('gp.jhm_proof')::jsonb as jhm_acceptance_proof;
