-- Keep the public signup and volunteer application in a single transaction.
-- The application is the staff review record. No identity, Team or payment is inferred.
set local lock_timeout = '5s';

do $campaign$
declare
  campaign uuid;
  old_trigger record;
begin
  update public.outreach_campaigns c
  set name = 'St Thomas — February 25 to March 1, 2027', revision = revision + 1
  from public.organizations o
  where c.organization_id = o.id and o.slug = 'sowgo'
    and c.public_slug = 'st-thomas-2027' and c.code = 'st_thomas_2027'
  returning c.id into strict campaign;

  insert into public.outreach_volunteer_settings (campaign_id, event_date, enabled)
  values (campaign, date '2027-02-25', true);

  -- The coordinator worker is a separate delivery system. Leave its other routes
  -- in place, but never send a notice for a mission signup or its backfill.
  select tgfoid, tgqual is null as unfiltered, tgtype, tgenabled into old_trigger
    from pg_trigger where tgrelid = 'public.outreach_volunteer_applications'::regclass
    and tgname = 'outreach_volunteer_coordinator_enqueue';
  if found then
    if old_trigger.tgfoid <> 'private.outreach_volunteer_coordinator_enqueue()'::regprocedure
      or not old_trigger.unfiltered or old_trigger.tgtype <> 5 or old_trigger.tgenabled <> 'O' then
      raise exception 'Unexpected coordinator delivery trigger';
    end if;
    execute format('create or replace trigger outreach_volunteer_coordinator_enqueue
      after insert on public.outreach_volunteer_applications for each row
      when (new.campaign_id <> %L::uuid)
      execute function private.outreach_volunteer_coordinator_enqueue()', campaign);
  end if;
end;
$campaign$;

create function private.record_st_thomas_application(r public.outreach_registrations)
returns void language plpgsql set search_path = '' as $$
declare
  c public.outreach_campaigns;
  a public.outreach_volunteer_applications;
  snapshot jsonb;
begin
  if r.source is distinct from 'st-thomas-2027' or r.deposit_acknowledged is not true then
    raise exception 'Invalid mission signup';
  end if;
  select x.* into strict c from public.outreach_campaigns x
    join public.organizations o on o.id=x.organization_id
    join public.outreach_volunteer_settings v on v.campaign_id=x.id
    where o.slug='sowgo' and x.public_slug=r.source and x.code='st_thomas_2027'
      and v.enabled and x.status='registration_open';

  snapshot := jsonb_build_object(
    'source',r.source,'first_name',r.first_name,'last_name',r.last_name,
    'email',r.email,'phone',r.phone,'signup_type',r.signup_type,
    'deposit_acknowledged',r.deposit_acknowledged
  );
  insert into public.outreach_volunteer_applications
    (campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,
     email,phone,additional_information,submitted_at)
  values (c.id,c.organization_id,r.id,snapshot,r.first_name,r.last_name,r.email,r.phone,
    r.signup_type || '. $200 non-refundable deposit acknowledged.',r.created_at)
  on conflict do nothing returning * into a;
  if found then
    perform private.outreach_audit(c.id,c.organization_id,'volunteer.application.received',a.id,
      jsonb_build_object('reference',a.reference,'source',r.source,'identity_linked',false));
  elsif not exists (
    select 1 from public.outreach_volunteer_applications x
    where x.campaign_id=c.id and x.request_snapshot=snapshot
      and lower(btrim(x.email))=lower(btrim(r.email))
      and lower(btrim(x.first_name))=lower(btrim(r.first_name))
      and lower(btrim(x.last_name))=lower(btrim(r.last_name))
  ) then
    -- Do not report success for changed answers that cannot be saved.
    raise exception 'Application already exists with different answers' using errcode='23505';
  end if;
end;
$$;
revoke all on function private.record_st_thomas_application(public.outreach_registrations)
  from public, anon, authenticated;

create function private.st_thomas_signup_received()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_st_thomas_application(new);
  return new;
end;
$$;
revoke all on function private.st_thomas_signup_received() from public, anon, authenticated;

-- Install before reading prior submissions so no concurrent signup can fall through.
create trigger st_thomas_signup_received after insert on public.outreach_registrations
  for each row when (new.source = 'st-thomas-2027') execute function private.st_thomas_signup_received();

do $prior$
declare
  r public.outreach_registrations;
begin
  for r in select * from public.outreach_registrations where source='st-thomas-2027' order by created_at,id loop
    perform private.record_st_thomas_application(r);
  end loop;
end;
$prior$;

-- Based on the reviewed campaign-scope workspace. Restrict the picker to the
-- two supported campaigns. Use the installed role check on every request.
create or replace function private.outreach_volunteer_workspace(p_action text,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 c public.outreach_campaigns;
 a public.outreach_volunteer_applications;
 settings public.outreach_volunteer_settings;
 result jsonb;
 has_public_intake boolean;
begin
 if p_action is null or p_action not in ('campaigns','list','detail','settings','review','mail_authorize')
  or jsonb_typeof(p_data) is distinct from 'object' then
  raise exception 'Invalid volunteer workspace request' using errcode='22023';
 end if;

 if p_action='campaigns' then
  if p_data<>'{}'::jsonb then
   raise exception 'Unexpected campaign list parameters' using errcode='22023';
  end if;
  return coalesce((
   select jsonb_agg(jsonb_build_object('id',x.id,'name',x.name) order by x.name,x.id)
   from public.outreach_campaigns x
   join public.outreach_volunteer_settings v on v.campaign_id=x.id
   join public.organizations o on o.id=x.organization_id
   where o.slug='sowgo' and (x.code='minden_la_2026' or (x.code='st_thomas_2027' and x.public_slug='st-thomas-2027'))
     and private.outreach_volunteer_can(x.id)
  ),'[]'::jsonb);
 end if;

 if p_data ? 'campaign_id' then
  select x.* into c from public.outreach_campaigns x
  join public.outreach_volunteer_settings v on v.campaign_id=x.id
  join public.organizations o on o.id=x.organization_id
  where o.slug='sowgo' and (x.code='minden_la_2026' or (x.code='st_thomas_2027' and x.public_slug='st-thomas-2027'))
   and x.id=(p_data->>'campaign_id')::uuid;
 else
  -- Retain the existing signed-in Minden links and clients.
  select x.* into c from public.outreach_campaigns x
  join public.organizations o on o.id=x.organization_id
  where o.slug='sowgo' and x.code='minden_la_2026';
 end if;

 if c.id is null or private.outreach_volunteer_can(c.id) is not true then
  raise exception 'Volunteer review access unavailable' using errcode='42501';
 end if;
 has_public_intake := c.code='minden_la_2026' and exists(
  select 1 from public.organizations o where o.id=c.organization_id and o.slug='sowgo'
 );

 if p_action='list' then
  return jsonb_build_object(
   'campaign_id',c.id,'campaign_code',c.code,'name',c.name,'intake_control_available',has_public_intake,
   'settings',(select to_jsonb(v) from public.outreach_volunteer_settings v where v.campaign_id=c.id),
   'received',(select count(*) from public.outreach_volunteer_applications x where x.campaign_id=c.id),
   'applications',(
    select coalesce(jsonb_agg(v order by v.submitted_at desc,v.id),'[]') from (
     select x.id,x.reference,x.first_name,x.last_name,x.status,x.submitted_at,x.revision,
       coalesce(m.state,'not_requested') confirmation_state,m.provider_status,
       x.request_snapshot->>'signup_type' signup_type,
       x.request_snapshot->'deposit_acknowledged' deposit_acknowledged
     from public.outreach_volunteer_applications x
     left join private.outreach_volunteer_mail m on m.application_id=x.id
     where x.campaign_id=c.id and (m.application_id is not null or c.code='st_thomas_2027')
     order by x.submitted_at desc,x.id
     limit 100 offset greatest(0,least(coalesce((p_data->>'offset')::int,0),100000))
    ) v
   )
  );
 end if;

 if p_action in ('settings','mail_authorize') and not has_public_intake then
  raise exception 'This campaign has no public volunteer intake route' using errcode='42501';
 end if;
 if p_action='settings' then
  select * into strict settings from public.outreach_volunteer_settings where campaign_id=c.id for update;
  if private.outreach_volunteer_can(c.id) is not true then
   raise exception 'Access revoked' using errcode='42501';
  end if;
  if settings.revision is distinct from (p_data->>'revision')::int
   or jsonb_typeof(p_data->'enabled') is distinct from 'boolean' then
   raise exception 'Refresh settings';
  end if;
  update public.outreach_volunteer_settings set enabled=(p_data->>'enabled')::boolean,revision=revision+1
  where campaign_id=c.id;
  perform private.outreach_audit(c.id,c.organization_id,'volunteer.intake.settings',c.id,
   jsonb_build_object('enabled',p_data->'enabled'));
  return jsonb_build_object('saved',true);
 end if;

 select * into a from public.outreach_volunteer_applications
 where id=(p_data->>'id')::uuid and campaign_id=c.id for update;
 if a.id is null then
  raise exception 'Volunteer review access unavailable' using errcode='42501';
 end if;
 -- Recheck current access after acquiring the application lock.
 if private.outreach_volunteer_can(c.id) is not true then
  raise exception 'Access revoked' using errcode='42501';
 end if;

 if p_action='review' then
  if a.revision is distinct from (p_data->>'revision')::int or p_data->>'status' is null
   or p_data->>'status' not in ('pending','under_review','waitlisted','not_selected','cancelled')
   or length(coalesce(p_data->>'note',''))>2000 then
   raise exception 'Invalid or stale review';
  end if;
  update public.outreach_volunteer_applications
  set status=p_data->>'status',review_note=coalesce(p_data->>'note',''),revision=revision+1
  where id=a.id;
  perform private.outreach_audit(c.id,c.organization_id,'volunteer.application.review',a.id,
   jsonb_build_object('before',a.status,'after',p_data->>'status','note',p_data->>'note'));
 elsif p_action='mail_authorize' then
  return jsonb_build_object('id',a.id,'provider_id',(
   select provider_id from private.outreach_volunteer_mail where application_id=a.id
  ));
 end if;

 select to_jsonb(v) into result from public.outreach_volunteer_applications v where v.id=a.id;
 return (result-'request_snapshot'-'request_key')||jsonb_build_object(
  'campaign_code',c.code,
  'signup_type',a.request_snapshot->>'signup_type',
  'deposit_acknowledged',a.request_snapshot->'deposit_acknowledged',
  'confirmation',coalesce((
   select jsonb_build_object('state',m.state,'attempts',m.attempts,'provider_id',m.provider_id,
    'provider_status',m.provider_status,'last_error',m.last_error,'accepted_at',m.accepted_at)
   from private.outreach_volunteer_mail m where m.application_id=a.id
  ), jsonb_build_object('state','not_requested','attempts',0)),
  'history',(
   select coalesce(jsonb_agg(v order by v.created_at),'[]') from (
    select kind,actor_user_id,metadata,created_at from public.outreach_campaign_audit
    where campaign_id=c.id and subject_id=a.id
   ) v
  )
 );
end
$$;
