-- Public and walk-up household registration share this intake function.
-- Preserve existing snapshots, signed waivers and exact retries.
set local lock_timeout = '3s';

do $guard$
begin
  if (select md5(prosrc) from pg_proc
      where oid='private.outreach_registration_submit(uuid,jsonb,text)'::regprocedure)
     is distinct from 'dbff6ef7253bbc660029de0e16254c74' then
    raise exception 'Review the current household submission function before release';
  end if;
end
$guard$;

alter table public.outreach_event_registrations
  add column emergency_name text not null default '' check (length(emergency_name) <= 201),
  add column emergency_relationship text not null default '' check (length(emergency_relationship) <= 100);

update public.outreach_registration_settings
set address_required=false, revision=revision+1
where address_required;

alter table public.outreach_registration_settings
  alter column address_required set default false,
  add constraint outreach_home_address_optional check (address_required is false);

CREATE OR REPLACE FUNCTION private.outreach_registration_submit(c uuid, p jsonb, mode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 declare s public.outreach_registration_settings;x public.outreach_campaigns;r public.outreach_event_registrations;v jsonb;a jsonb;key uuid;begin
 select * into x from public.outreach_campaigns where id=c for update;
 if not found then raise exception 'Registration unavailable';end if;
 select * into s from public.outreach_registration_settings where campaign_id=c;
 if not found or (mode='public' and not private.outreach_registration_open(c)) or x.status in ('closed','cancelled','completed','draft') then raise exception 'Registration unavailable';end if;
 if mode='walkup' and not private.outreach_registration_can(c,'registration.manage') then raise exception 'Registration access denied' using errcode='42501';end if;
 if jsonb_typeof(p)<>'object' or octet_length(p::text)>60000 or jsonb_typeof(p->'attendees')<>'array' or jsonb_array_length(p->'attendees') not between 1 and 30 then raise exception 'Invalid household';end if;
 if exists(select 1 from jsonb_object_keys(p) k where k not in ('request_key','first_name','last_name','email','phone','address','attendees','consents','waiver','address_details','emergency_phone','emergency_name','emergency_relationship')) then raise exception 'Unknown registration field';end if;
 key:=(p->>'request_key')::uuid;if key is null then raise exception 'Request key required';end if;
 select * into r from public.outreach_event_registrations where campaign_id=c and request_key=key;
 if found then if r.request_snapshot is distinct from p or r.source<>mode then raise exception 'Submission retry changed';end if;return jsonb_build_object('accepted',true,'reference',r.reference,'attendee_count',jsonb_array_length(p->'attendees'));end if;
 if p ? 'address_details' then
  perform private.outreach_registration_address(p->'address_details',false);
 end if;
 if (p ? 'emergency_name' and jsonb_typeof(p->'emergency_name') <> 'string')
    or (p ? 'emergency_relationship' and jsonb_typeof(p->'emergency_relationship') <> 'string') then
  raise exception 'Invalid emergency contact';
 end if;
 if s.emergency_phone_required and length(btrim(coalesce(p->>'emergency_phone','')))=0 then raise exception 'Emergency telephone required';end if;
 if s.household_limit is not null and (select count(*) from public.outreach_event_registrations where campaign_id=c and status not in ('cancelled','closed'))>=s.household_limit then raise exception 'Registration capacity reached';end if;
 if jsonb_typeof(coalesce(p->'consents','{}'))<>'object' or exists(select 1 from jsonb_each(coalesce(p->'consents','{}')) z where z.key not in ('ministry_followup','communications','marketing','media') or jsonb_typeof(z.value)<>'boolean') then raise exception 'Separate explicit consent choices required';end if;
 insert into public.outreach_event_registrations(campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email,phone,address,source,consents,address_details,emergency_phone,emergency_name,emergency_relationship)
 values(c,x.organization_id,key,p,btrim(p->>'first_name'),btrim(p->>'last_name'),lower(btrim(p->>'email')),btrim(p->>'phone'),case when p ? 'address_details' then private.outreach_registration_address(p->'address_details',false) else coalesce(p->>'address','') end,mode,coalesce(p->'consents','{}'),coalesce(p->'address_details','{}'),btrim(coalesce(p->>'emergency_phone','')),
  btrim(coalesce(p->>'emergency_name','')),btrim(coalesce(p->>'emergency_relationship',''))) returning * into r;
 for a in select value from jsonb_array_elements(p->'attendees') loop perform private.outreach_registration_attendee(c,r.id,a);end loop;
 if (select count(*) from public.outreach_event_attendees where registration_id=r.id)<>jsonb_array_length(p->'attendees') then raise exception 'Duplicate attendee keys';end if;
 if p->'waiver' is not null and p->'waiver'<>'null'::jsonb then
  if exists(select 1 from jsonb_object_keys(p->'waiver') k where k not in ('request_key','version_id','signer_name','signer_relationship','acknowledged','authority_acknowledged','covered_keys','media_consent','media_initials')) then raise exception 'Unknown waiver field';end if;
  perform private.outreach_registration_sign(c,r.id,p->'waiver');end if;
 if s.waiver_required and exists(select 1 from public.outreach_event_attendees m where m.registration_id=r.id and m.attending and not private.outreach_registration_coverage(c,m.id)) then raise exception 'Required waiver must cover attending members';end if;
 perform private.outreach_audit(c,x.organization_id,'registration.submitted',r.id,jsonb_build_object('source',mode,'attendees',jsonb_array_length(p->'attendees')));
 perform private.outreach_event(c,'outreach.registration.submitted',r.id,'registration:'||r.id);
 if mode='walkup' then perform private.outreach_event(c,'outreach.walkup.registered',r.id,'walkup:'||r.id);end if;
 return jsonb_build_object('accepted',true,'reference',r.reference,'attendee_count',jsonb_array_length(p->'attendees'));end $function$;
