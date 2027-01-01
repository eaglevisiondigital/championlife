-- GP acceptance or disposable database only. Wrap in BEGIN ... ROLLBACK.
-- Verify the GP target and set the transaction-local acknowledgements.
-- Do not set a user ID. A nested rollback removes the new nonlogin fixture,
-- the local claim, grants, people, consent reviews, messages and TEST tenants.
do $verify$
declare
  actor uuid := gen_random_uuid();
  original_actor uuid := auth.uid();
  church uuid := gen_random_uuid();
  ministry uuid;
  tenant uuid;
  adult uuid;
  teen uuid;
  unknown_age uuid;
  original_video uuid;
  task uuid;
  request_id uuid;
  receipt jsonb;
  timeline jsonb;
  proof jsonb := '[]'::jsonb;
  sender text := 'TEST Communication Staff';
  video text := 'https://media.example.test/test-clip';
begin
  if current_setting('gp.communication_environment',true) is distinct from 'offline'
    and (current_setting('gp.communication_environment',true) is distinct from 'gp-acceptance'
         or current_setting('gp.communication_target',true) is distinct from 'rypmibgtfdynbxcrdtvc') then
    raise exception 'Confirm the isolated GP acceptance project or offline fixture';
  end if;
  select id into ministry from public.organizations where slug='jim-hockaday-ministries' and kind='ministry';
  begin
    -- No password, provider identity, login, token, invitation or session.
    insert into auth.users(id,email,email_confirmed_at,is_anonymous)
      values(actor,'test-communication-'||actor||'@example.invalid',now(),false);
    perform set_config('request.jwt.claim.sub',actor::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
    if auth.uid() is distinct from actor then raise exception 'Synthetic actor unavailable'; end if;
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
      unknown_age := gen_random_uuid();
      task := gen_random_uuid();
      request_id := gen_random_uuid();
      -- Never replace a prior grant, identity or assignment.
      if exists(select 1 from public.organization_staff_directory where organization_id=tenant and user_id=actor) then
        raise exception 'Unexpected staff assignment for a fresh fixture';
      end if;
      insert into public.organization_staff_directory(organization_id,user_id,display_name)
        values(tenant,actor,sender);
      insert into public.organization_staff_permissions(organization_id,user_id,permission)
        select tenant,actor,unnest(array['people.read','people.create','people.update',
                                        'communications.send','followup.read','followup.manage']);
      insert into public.organization_people(id,organization_id,first_name,last_name,email,phone)
        values(adult,tenant,'TEST','Adult',adult||'@example.test','+15555550110'),
              (teen,tenant,'TEST','Teen',teen||'@example.test','+15555550111'),
              (unknown_age,tenant,'TEST','Unknown',unknown_age||'@example.test','+15555550112');
      insert into public.followup_tasks(id,organization_id,person_id,title)
        values(task,tenant,adult,'TEST follow-up');
      if public.contact_communication_history(tenant,adult)->'channels' is distinct from '[]'::jsonb then
        raise exception 'Contact without review must start with no channels';
      end if;
      insert into private.contact_channel_reviews
        (organization_id,person_id,channel,destination,consent_at,evidence_ref,verified_birth_date,age_verified_at)
      select tenant,p.id,k,case when k='text' then p.phone else p.email end,now(),'TEST review',
        case when k='video' and p.id<>unknown_age then (current_date - make_interval(years=>case when p.id=adult then 20 else 19 end))::date end,
        case when k='video' and p.id<>unknown_age then now() end
      from public.organization_people p cross join unnest(array['text','email','video']) k
      where p.organization_id=tenant and p.id in (adult,teen,unknown_age);

      set local role authenticated;
      if public.contact_communication_history(tenant,teen)->'channels' is distinct from '["text","email"]'::jsonb then
        raise exception 'Teen channel mismatch';
      end if;
      if public.contact_communication_history(tenant,unknown_age)->'channels' is distinct from '["text","email"]'::jsonb then
        raise exception 'Unknown age must not permit video';
      end if;
      receipt := public.contact_communication_record(tenant,adult,request_id,'manual','text','TEST text');
      if receipt->>'delivered' is distinct from 'false' or receipt->>'simulated' is distinct from 'true'
        or receipt->'entry'->>'staff_name' is distinct from sender then
        raise exception 'Expected a named simulated action';
      end if;
      if public.contact_communication_record(tenant,adult,request_id,'manual','text','TEST text')->>'duplicate'
        is distinct from 'true' then raise exception 'Retry mismatch'; end if;
      perform public.contact_communication_record(tenant,adult,gen_random_uuid(),'manual','email','TEST email');
      original_video := (public.contact_communication_record(
        tenant,adult,gen_random_uuid(),'manual','video',video)->'entry'->>'id')::uuid;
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
        perform public.contact_communication_record(tenant,unknown_age,gen_random_uuid(),'manual','video',video);
        raise exception 'Unexpected manual video for unknown age';
      exception when insufficient_privilege then null; end;
      begin
        perform public.contact_communication_record(tenant,teen,gen_random_uuid(),'trigger','email',video,'test-step');
        raise exception 'Unexpected media link in teen trigger';
      exception when invalid_parameter_value then null; end;
      begin
        perform public.contact_communication_record(tenant,unknown_age,gen_random_uuid(),'manual','text','<video src="test">');
        raise exception 'Unexpected media embedded in text';
      exception when invalid_parameter_value then null; end;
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
      begin
        perform private.contact_communication_workflow(tenant,unknown_age,gen_random_uuid(),'test-flow','email',video);
        raise exception 'Unexpected workflow media link for unknown age';
      exception when invalid_parameter_value then null; end;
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
      -- Simulate a correction to the profile after two prior video entries.
      insert into private.member_intake_person_details(organization_id,person_id,age)
        values(tenant,adult,16);
      set local role authenticated;
      timeline := public.contact_communication_history(tenant,adult);
      if timeline->>'video_allowed' is distinct from 'false'
        or position(video in timeline::text)>0
        or (select count(*) from jsonb_array_elements(timeline->'entries') e
            where e->>'channel'='video' and e->>'media_hidden'='true'
              and e->>'body' is null and e->>'subject' is null)<>2 then
        raise exception 'Past video must be hidden after a corrected age';
      end if;
      begin
        perform public.contact_communication_record(tenant,adult,gen_random_uuid(),'resend','video',null,
          null,null,null,original_video);
        raise exception 'Unexpected resend after corrected age';
      exception when insufficient_privilege then null; end;
      reset role;
      proof := proof || jsonb_build_array(jsonb_build_object(
        'target',(select case when slug='jim-hockaday-ministries' then slug else 'test-'||kind end
                   from public.organizations where id=tenant),
        'adult_simulations',7,'teen_text_and_email',2,'teen_video_blocked',true,
        'workflow_video_blocked_for_teen',true,'unknown_age_blocked',true,'embedded_media_blocked',true,
        'history_media_hidden_after_correction',true,'resend_after_correction_blocked',true,
        'cross_tenant_blocked',true,'delivered',0));
    end loop;
    raise exception 'Discard synthetic fixtures' using errcode='P7701';
  exception when sqlstate 'P7701' then null; end;
  if auth.uid() is distinct from original_actor
    or exists(select 1 from auth.users where id=actor)
    or exists(select 1 from public.organizations where id=church)
    or exists(select 1 from private.contact_communication_log where organization_id in (church,ministry) and actor_id=actor)
    or exists(select 1 from public.organization_staff_directory where organization_id=ministry and user_id=actor) then
    raise exception 'Synthetic fixture rollback failed';
  end if;
  perform set_config('gp.communication_proof',proof::text,true);
end
$verify$;
select current_setting('gp.communication_proof')::jsonb as communication_proof;
