-- GP acceptance or disposable database only. Wrap in BEGIN ... ROLLBACK.
-- The operator verifies the target and supplies a synthetic auth.uid() and
-- transaction-local gp.communication_environment. No Auth writes or sends.
-- A nested rollback discards even the transient staff and person fixtures.
do $verify$
declare
  actor uuid := auth.uid();
  church uuid := gen_random_uuid();
  ministry uuid;
  tenant uuid;
  adult uuid;
  teen uuid;
  task uuid;
  request_id uuid;
  receipt jsonb;
  timeline jsonb;
  proof jsonb := '[]'::jsonb;
  sender text := 'TEST Communication Staff';
  video text := 'https://media.example.test/test-clip';
begin
  if coalesce(current_setting('gp.communication_environment',true),'') not in ('offline','gp-acceptance')
    or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null
      and not coalesce(is_anonymous,false) and deleted_at is null and (banned_until is null or banned_until<=now())
      and lower(email) ~ '@example[.](test|invalid)$') then
    raise exception 'Use only a verified synthetic acceptance account on the confirmed test target';
  end if;
  select id into ministry from public.organizations where slug='jim-hockaday-ministries' and kind='ministry';
  begin
    insert into public.organizations(id,slug,name,kind)
      values(church,'test-communications-'||church,'TEST communications church','church');
    if ministry is null then
      ministry := gen_random_uuid();
      insert into public.organizations(id,slug,name,kind)
        values(ministry,'test-communications-'||ministry,'TEST communications ministry','ministry');
    end if;
    foreach tenant in array array[church,ministry] loop
      adult := gen_random_uuid();
      teen := gen_random_uuid();
      task := gen_random_uuid();
      request_id := gen_random_uuid();
      -- Never replace a prior grant, identity or assignment.
      if exists(select 1 from public.organization_staff_directory where organization_id=tenant and user_id=actor) then
        raise exception 'Choose an unused synthetic staff account';
      end if;
      insert into public.organization_staff_directory(organization_id,user_id,display_name)
        values(tenant,actor,sender);
      insert into public.organization_staff_permissions(organization_id,user_id,permission)
        select tenant,actor,unnest(array['people.read','people.create','people.update',
                                        'communications.send','followup.read','followup.manage']);
      insert into public.organization_people(id,organization_id,first_name,last_name,email,phone)
        values(adult,tenant,'TEST','Adult',adult||'@example.test','+15555550110'),
              (teen,tenant,'TEST','Teen',teen||'@example.test','+15555550111');
      insert into public.followup_tasks(id,organization_id,person_id,title)
        values(task,tenant,adult,'TEST follow-up');
      if public.contact_communication_history(tenant,adult)->'channels' is distinct from '[]'::jsonb then
        raise exception 'Contact without review must start with no channels';
      end if;
      insert into private.contact_channel_reviews
        (organization_id,person_id,channel,destination,consent_at,evidence_ref,verified_birth_date,age_verified_at)
      select tenant,p.id,k,case when k='text' then p.phone else p.email end,now(),'TEST review',
        case when k='video' then (current_date - make_interval(years=>case when p.id=adult then 20 else 19 end))::date end,
        case when k='video' then now() end
      from public.organization_people p cross join unnest(array['text','email','video']) k
      where p.organization_id=tenant and p.id in (adult,teen);

      set local role authenticated;
      if public.contact_communication_history(tenant,teen)->'channels' is distinct from '["text","email"]'::jsonb then
        raise exception 'Teen channel mismatch';
      end if;
      receipt := public.contact_communication_record(tenant,adult,request_id,'manual','text','TEST text');
      if receipt->>'delivered' is distinct from 'false' or receipt->>'simulated' is distinct from 'true'
        or receipt->'entry'->>'staff_name' is distinct from sender then
        raise exception 'Expected a named simulated action';
      end if;
      if public.contact_communication_record(tenant,adult,request_id,'manual','text','TEST text')->>'duplicate'
        is distinct from 'true' then raise exception 'Retry mismatch'; end if;
      perform public.contact_communication_record(tenant,adult,gen_random_uuid(),'manual','email','TEST email');
      perform public.contact_communication_record(tenant,adult,gen_random_uuid(),'manual','video',video);
      perform public.contact_communication_record(tenant,adult,gen_random_uuid(),'trigger','text','TEST trigger','test-step');
      perform public.contact_communication_record(tenant,adult,gen_random_uuid(),'resend','email','TEST follow-up',null,task);
      perform public.contact_communication_record(tenant,adult,gen_random_uuid(),'resend','text',null,
        null,null,null,(receipt->'entry'->>'id')::uuid);
      perform public.contact_communication_record(tenant,teen,gen_random_uuid(),'manual','text','TEST text');
      perform public.contact_communication_record(tenant,teen,gen_random_uuid(),'manual','email','TEST email');
      begin
        perform public.contact_communication_record(tenant,teen,gen_random_uuid(),'manual','video',video);
        raise exception 'Unexpected manual video for teen';
      exception when insufficient_privilege then null; end;
      begin
        perform public.contact_communication_history(case when tenant=church then ministry else church end,adult);
        raise exception 'Unexpected cross-tenant contact';
      exception when insufficient_privilege then null; end;
      reset role;
      perform private.contact_communication_workflow(tenant,adult,gen_random_uuid(),'test-flow','video',video);
      begin
        perform private.contact_communication_workflow(tenant,teen,gen_random_uuid(),'test-flow','video',video);
        raise exception 'Unexpected workflow video for teen';
      exception when insufficient_privilege then null; end;
      timeline := public.contact_communication_history(tenant,adult);
      if jsonb_array_length(timeline->'entries')<>7
        or jsonb_array_length(public.contact_communication_history(tenant,teen)->'entries')<>2
        or not exists(select 1 from jsonb_array_elements(timeline->'entries') e
          where e->>'action'='workflow' and e->>'is_workflow'='true')
        or exists(select 1 from jsonb_array_elements(timeline->'entries') e
          where e->>'staff_name' is distinct from sender or e->>'status' is distinct from 'simulated'
             or e->>'delivered' is distinct from 'false') then
        raise exception 'Communication history check failed';
      end if;
      proof := proof || jsonb_build_array(jsonb_build_object(
        'target',(select case when slug='jim-hockaday-ministries' then slug else 'test-'||kind end
                   from public.organizations where id=tenant),
        'adult_simulations',7,'teen_text_and_email',2,'teen_video_blocked',true,
        'workflow_video_blocked_for_teen',true,'cross_tenant_blocked',true,'delivered',0));
    end loop;
    raise exception 'Discard synthetic fixtures' using errcode='P7701';
  exception when sqlstate 'P7701' then null; end;
  if exists(select 1 from public.organizations where id=church)
    or exists(select 1 from private.contact_communication_log where organization_id in (church,ministry) and actor_id=actor)
    or exists(select 1 from public.organization_staff_directory where organization_id=ministry and user_id=actor) then
    raise exception 'Synthetic fixture rollback failed';
  end if;
  perform set_config('gp.communication_proof',proof::text,true);
end
$verify$;
select current_setting('gp.communication_proof')::jsonb as communication_proof;
