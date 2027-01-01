-- BEGIN and ROLLBACK around this script. Use the same verified target and
-- acknowledgments as the connector. No existing actor, tag or contact is used.
do $test$
declare
  org uuid := gen_random_uuid();
  actor uuid := gen_random_uuid();
  leader uuid := gen_random_uuid();
  department uuid := gen_random_uuid();
  guest_tag uuid := gen_random_uuid();
  partner_tag uuid := gen_random_uuid();
  current_tag uuid;
  person uuid;
  revision_number integer;
  original_actor uuid := auth.uid();
  scenario text;
  medium text;
  workflow text;
  message text;
  run_id uuid;
  history jsonb;
  recorded integer := 0;
  steps integer := 0;
  expected boolean;
begin
  if current_setting('gp.communication_environment',true) is distinct from 'offline'
    and (current_setting('gp.communication_environment',true) is distinct from 'gp-acceptance'
      or current_setting('gp.communication_target',true) is distinct from 'rypmibgtfdynbxcrdtvc') then
    raise exception 'Confirm the GP acceptance target or offline fixture';
  end if;
  begin
    -- No passwords, sessions, identity links, invitations or provider calls.
    insert into auth.users(id,email,email_confirmed_at,is_anonymous)
      values(actor,actor||'@example.invalid',now(),false),(leader,leader||'@example.invalid',now(),false);
    perform set_config('request.jwt.claim.sub',actor::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
    if auth.uid() is distinct from actor then raise exception 'Synthetic actor unavailable'; end if;
    insert into public.organizations(id,slug,name,kind)
      values(org,'test-tag-'||org,'TEST workflow ministry','ministry');
    insert into public.organization_staff_directory(organization_id,user_id,display_name)
      values(org,actor,'TEST Staff Sender'),(org,leader,'TEST Department Leader');
    insert into public.organization_staff_permissions(organization_id,user_id,permission)
      select org,actor,unnest(array['people.read','people.create','tags.read','tags.manage',
        'staff.manage','followup.read','followup.manage','communications.send'])
      union all select org,leader,unnest(array['people.read','followup.read']);
    insert into public.organization_departments(id,organization_id,name,leader_user_id)
      values(department,org,'TEST Connect',leader);
    insert into public.organization_tags(id,organization_id,department_id,name,task_title)
      values(guest_tag,org,department,'TEST Guest','TEST Guest follow-up'),
            (partner_tag,org,department,'TEST Partner','TEST Partner follow-up');
    -- Only these two rollback-only test tags use the native workflow.
    perform public.configure_tag_workflow(org,guest_tag,1,true,'UTC','once_per_person');
    perform public.configure_tag_workflow(org,partner_tag,1,true,'UTC','once_per_person');

    foreach scenario in array array['no-rule','disabled','stale','text','email','video',
      'teen','unknown','child','embedded','unconsented','revoked'] loop
      person := gen_random_uuid();
      current_tag := case when scenario='email' then partner_tag else guest_tag end;
      workflow := case when current_tag=partner_tag then 'partner-followup' else 'guest-followup' end;
      expected := scenario in ('text','email','video');
      medium := case when scenario in ('video','teen','unknown','child') then 'video'
                     when scenario in ('email','embedded') then 'email' else 'text' end;
      message := case when medium='video' or scenario='embedded' then 'https://media.example.test/watch'
                      else 'TEST follow-up' end;
      insert into public.organization_people(id,organization_id,first_name,last_name,email,phone,is_child)
        values(person,org,'TEST',scenario,person||'@example.invalid','+15555550121',scenario='child');
      if scenario<>'unconsented' then
        insert into private.contact_channel_reviews
          (organization_id,person_id,channel,destination,consent_at,evidence_ref,verified_birth_date,age_verified_at)
        values(org,person,medium,case when medium='text' then '+15555550121' else person||'@example.invalid' end,
          now(),'Rollback fixture only',
          case when medium='video' and scenario<>'unknown'
            then (current_date-make_interval(years=>case when scenario='teen' then 19 else 20 end))::date end,
          case when medium='video' and scenario<>'unknown' then now() end);
      end if;
      select revision into strict revision_number from public.organization_tags where id=current_tag;
      if scenario<>'no-rule' then
        insert into private.contact_tag_simulations
          (organization_id,tag_id,tag_revision,workflow_key,channel,body,review_reference,enabled)
        values(org,current_tag,revision_number+case when scenario='stale' then 1 else 0 end,
          workflow,medium,message,'Rollback test fixture',scenario<>'disabled')
        on conflict (organization_id,tag_id) do update set tag_revision=excluded.tag_revision,
          channel=excluded.channel,body=excluded.body,enabled=excluded.enabled;
      end if;
      if scenario='revoked' then
        update public.organization_staff_permissions set revoked_at=now()
          where organization_id=org and user_id=actor and permission='communications.send';
      end if;

      -- The only user action is the ordinary tag assignment. No direct calls
      -- to the workflow helper, simulation adapter or message record RPC.
      set local role authenticated;
      insert into public.organization_person_tags(organization_id,person_id,tag_id) values(org,person,current_tag);
      update public.organization_person_tags set active=true
        where organization_id=org and person_id=person and tag_id=current_tag;
      history := public.contact_communication_history(org,person);
      reset role;
      steps := steps+1;
      select r.id into strict run_id from public.tag_workflow_runs r
        join public.followup_tasks f on f.id=r.task_id and f.workflow_run_id=r.id
        where r.organization_id=org and r.person_id=person and r.tag_id=current_tag
          and r.execution_actor_user_id=actor and r.status='task_created'
          and f.assigned_user_id=leader and f.status='open';
      if jsonb_array_length(history->'entries') is distinct from (case when expected then 1 else 0 end) then
        raise exception 'Unexpected workflow result for %',scenario;
      end if;
      if expected then
        if not exists(select 1 from private.contact_communication_log l
          where l.organization_id=org and l.person_id=person and l.request_id=run_id
            and l.actor_id=actor and l.staff_name='TEST Staff Sender' and l.action='workflow'
            and l.workflow_key=workflow and l.channel=medium and l.status='simulated')
          or history#>>'{entries,0,is_workflow}' is distinct from 'true'
          or history#>>'{entries,0,delivered}' is distinct from 'false' then
          raise exception 'Missing workflow provenance for %',scenario;
        end if;
        recorded := recorded+1;
      end if;
      if scenario='video' then
        insert into private.member_intake_person_details(organization_id,person_id,age) values(org,person,17);
        history := public.contact_communication_history(org,person);
        if history#>>'{entries,0,media_hidden}' is distinct from 'true' or position(message in history::text)>0 then
          raise exception 'Past workflow media visible after age correction';
        end if;
      end if;
    end loop;
    if recorded<>3 or (select count(*) from public.tag_workflow_notifications where organization_id=org)<>steps
      or exists(select 1 from public.tag_workflow_notifications where organization_id=org and status<>'held') then
      raise exception 'Unexpected simulations or change to the native held notifications';
    end if;
    raise exception 'Discard test fixtures' using errcode='P7702';
  exception when sqlstate 'P7702' then null; end;
  if auth.uid() is distinct from original_actor or exists(select 1 from auth.users where id in (actor,leader))
    or exists(select 1 from public.organizations where id=org)
    or exists(select 1 from private.contact_communication_log where organization_id=org) then
    raise exception 'Synthetic fixture rollback failed';
  end if;
  perform set_config('gp.tag_communication_proof',jsonb_build_object(
    'native_tasks',steps,'native_notices_held',steps,'simulated',recorded,'delivered',0,
    'staff_provenance',true,'video_guards',true,'fixtures_rolled_back',true)::text,true);
end
$test$;
select current_setting('gp.tag_communication_proof')::jsonb as tag_communication_proof;
