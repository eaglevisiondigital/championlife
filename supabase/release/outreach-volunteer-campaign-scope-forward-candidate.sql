-- Forward candidate after reviewed Outreach coordinator access.
-- Source only. Seeds no campaign, volunteer settings, access or delivery route.
begin;
do $guard$
begin
 if (select md5(prosrc) from pg_proc where oid='private.outreach_volunteer_workspace(text,jsonb)'::regprocedure)
    is distinct from '84d79d63764366984b7f1613e33d3cd1' then
  raise exception 'Volunteer workspace drift; reconcile before applying campaign scope';
 end if;
end
$guard$;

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
   where private.outreach_volunteer_can(x.id)
  ),'[]'::jsonb);
 end if;

 if p_data ? 'campaign_id' then
  select x.* into c from public.outreach_campaigns x
  join public.outreach_volunteer_settings v on v.campaign_id=x.id
  where x.id=(p_data->>'campaign_id')::uuid;
 else
  -- Retain the existing signed-in Minden links and clients.
  select x.* into c from public.outreach_campaigns x
  join public.organizations o on o.id=x.organization_id
  where o.slug='sowgo' and x.code='minden_la_2026';
 end if;

 if c.id is null or not private.outreach_volunteer_can(c.id) then
  raise exception 'Volunteer review access unavailable' using errcode='42501';
 end if;
 has_public_intake := c.code='minden_la_2026' and exists(
  select 1 from public.organizations o where o.id=c.organization_id and o.slug='sowgo'
 );

 if p_action='list' then
  return jsonb_build_object(
   'campaign_id',c.id,'name',c.name,'intake_control_available',has_public_intake,
   'settings',(select to_jsonb(v) from public.outreach_volunteer_settings v where v.campaign_id=c.id),
   'received',(select count(*) from public.outreach_volunteer_applications x where x.campaign_id=c.id),
   'applications',(
    select coalesce(jsonb_agg(v order by v.submitted_at desc,v.id),'[]') from (
     select x.id,x.reference,x.first_name,x.last_name,x.status,x.submitted_at,x.revision,
       m.state confirmation_state,m.provider_status
     from public.outreach_volunteer_applications x
     join private.outreach_volunteer_mail m on m.application_id=x.id
     where x.campaign_id=c.id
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
  if not private.outreach_volunteer_can(c.id) then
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
 if not private.outreach_volunteer_can(c.id) then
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
  'confirmation',(
   select jsonb_build_object('state',m.state,'attempts',m.attempts,'provider_id',m.provider_id,
    'provider_status',m.provider_status,'last_error',m.last_error,'accepted_at',m.accepted_at)
   from private.outreach_volunteer_mail m where m.application_id=a.id
  ),
  'history',(
   select coalesce(jsonb_agg(v order by v.created_at),'[]') from (
    select kind,actor_user_id,metadata,created_at from public.outreach_campaign_audit
    where campaign_id=c.id and subject_id=a.id
   ) v
  )
 );
end
$$;

-- Use the same authorization for the Team adapter and the volunteer RPC.
-- Keep all other Team behavior, owners and ACLs from the installed release.
do $scope$
declare
 src text := pg_get_functiondef('private.outreach_team_workspace(text,uuid,jsonb)'::regprocedure);
 expected text := $old$(private.outreach_team_permission_now(org,'staff.manage') or (private.outreach_coordinator_now(org,auth.uid()) and private.outreach_team_permission_now(org,'outreach.view') and private.outreach_team_permission_now(org,'outreach.manage'))) and exists(select 1 from public.outreach_campaigns e join public.organizations o on o.id=e.organization_id where e.id=c and e.code='minden_la_2026' and o.slug='sowgo')$old$;
 scoped text := $new$private.outreach_volunteer_can(c) and exists(select 1 from public.outreach_volunteer_settings vol_setting where vol_setting.campaign_id=c)$new$;
begin
 if (length(src)-length(replace(src,expected,'')))/length(expected)<>1 then
  raise exception 'Team application-review context drift; install reviewed Outreach coordinator access first';
 end if;
 execute replace(src,expected,scoped);
end
$scope$;
commit;
