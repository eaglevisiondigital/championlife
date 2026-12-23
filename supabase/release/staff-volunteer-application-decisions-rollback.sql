-- Reverse staff-volunteer-application-decisions.sql only. Read the capture and
-- recovery procedure in docs/releases/staff-volunteer-application-decisions.md.
-- Leave decisions and audit history intact. Reconcile outstanding approvals first.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;
-- Fail if an operator would see only a subset of applications.
set local row_security = off;

do $guard$
declare
 private_oid constant oid := 'private.outreach_volunteer_workspace(text,jsonb)'::regprocedure;
 public_oid constant oid := 'public.outreach_volunteer_workspace(text,jsonb)'::regprocedure;
begin
 -- Coordinate with other workspace releases and exclude concurrent application writes.
 perform pg_advisory_xact_lock(hashtextextended('private.outreach_volunteer_workspace(text,jsonb)', 0));
 lock table public.outreach_volunteer_applications in access exclusive mode;
 if md5(pg_get_functiondef(public_oid)) is distinct from '87cbeab6ac1b92d50138c090e5d6336f'
    or (select count(*) from pg_proc where oid in (private_oid,public_oid)
        and pg_get_userbyid(proowner)='postgres'
        and proacl::text='{postgres=X/postgres,authenticated=X/postgres}') <> 2 then
  raise exception 'Unexpected volunteer wrapper, owner or grants. Check access before rollback.';
 end if;
 if md5(pg_get_functiondef(private_oid)) is distinct from 'a63ed6e349e5987e399126d075294d24'
    or (select md5(pg_get_constraintdef(oid)) from pg_constraint
        where conrelid='public.outreach_volunteer_applications'::regclass
          and conname='outreach_volunteer_applications_status_check' and contype='c' and convalidated)
      is distinct from '0594618112a8565ef9ab8f270eb29593' then
  raise exception 'Unexpected volunteer workspace or status constraint. Check the installed release before rollback.';
 end if;
 if exists (select 1 from public.outreach_volunteer_applications where status='application_approved') then
  raise exception 'Reconcile application_approved records before rollback. No decisions were changed.';
 end if;
end
$guard$;

CREATE OR REPLACE FUNCTION private.outreach_volunteer_workspace(p_action text, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

alter table public.outreach_volunteer_applications
 drop constraint outreach_volunteer_applications_status_check,
 add constraint outreach_volunteer_applications_status_check
 CHECK ((status = ANY (ARRAY['pending'::text, 'under_review'::text, 'waitlisted'::text, 'not_selected'::text, 'cancelled'::text])));

-- Both catalog definitions must match the read-only production capture.
do $verify$
begin
 if md5(pg_get_functiondef('private.outreach_volunteer_workspace(text,jsonb)'::regprocedure))
      is distinct from 'd08e144392f774e64b6d6956646b7a3b'
    or (select md5(pg_get_constraintdef(oid)) from pg_constraint
        where conrelid='public.outreach_volunteer_applications'::regclass
          and conname='outreach_volunteer_applications_status_check' and contype='c' and convalidated)
      is distinct from '81327bd34a76fa3cd85363a46a816969' then
  raise exception 'Volunteer rollback does not match the captured definitions.';
 end if;
end
$verify$;
commit;
