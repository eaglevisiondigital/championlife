-- Public member renewal stages changes for verified email and scoped staff review.
-- Its approved data uses the existing People, household, tag, and follow-up records.
alter table private.member_intake_person_details
  add column middle_name text,
  add column gender text,
  add column photo text,
  add column home_address text,
  add column contact_preference text,
  add column marital_status text,
  add column anniversary date,
  add column school text,
  add column allergies text,
  add column medical_notes text,
  add column photo_permission boolean,
  add column membership_status text,
  add column membership_date date,
  add column salvation_date date,
  add column baptism_date date,
  add column attending_since_or_duration text,
  add column previous_church text,
  add column newsletter_preference boolean,
  add column ministry_preferences text,
  add column emergency_name text,
  add column emergency_phone text,
  add column serve_tags uuid[],
  add column interest_tags uuid[];

-- Staff designate the existing tags that belong on public team and group forms.
-- Only this metadata is new. The assignments remain organization_person_tags.
alter table public.organization_tags add column member_renewal_option boolean not null default false;
alter table public.organization_person_tags add column member_renewal_assignment boolean not null default false;
alter table public.organization_tags disable trigger guard_organization_tags;
alter table public.organization_tags disable trigger audit_organization_tags;
insert into public.organization_tags(organization_id,department_id,name)
select d.organization_id,d.id,label.name
from public.organization_departments d
join public.organizations o on o.id=d.organization_id and o.slug='champion-life'
cross join (values ('FAMILY'),('INDIVIDUAL'),('Renewed 2026')) label(name)
where lower(btrim(d.name))='connect'
on conflict (organization_id,lower(btrim(name))) do nothing;
update public.organization_tags t set member_renewal_option=true
where lower(btrim(t.name))='dream team'
  and t.organization_id=(select id from public.organizations where slug='champion-life');
alter table public.organization_tags enable trigger audit_organization_tags;
alter table public.organization_tags enable trigger guard_organization_tags;

create table private.member_renewal_lookups (
  token_hash text primary key,
  organization_id uuid not null,
  person_id uuid not null,
  email text not null,
  expires_at timestamptz not null default now()+interval '30 minutes',
  submitted_at timestamptz,
  foreign key(organization_id,person_id) references public.organization_people(organization_id,id)
);
create table private.member_renewal_submissions (
  id uuid primary key,
  organization_id uuid not null references public.organizations(id),
  primary_person_id uuid,
  on_file_email boolean not null default false,
  email text not null,
  confirmation_hash text not null unique,
  payload jsonb not null,
  request_hash text not null,
  submitted_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '48 hours',
  confirmed_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  household_id uuid,
  approved_diff jsonb,
  foreign key(organization_id,primary_person_id) references public.organization_people(organization_id,id),
  foreign key(organization_id,household_id) references public.households(organization_id,id)
);
create index member_renewal_submissions_org on private.member_renewal_submissions(organization_id,id);
create table private.member_renewal_rate (
  key text not null,
  window_start timestamptz not null,
  attempts integer not null default 1,
  primary key(key,window_start)
);
create table private.member_renewal_mail (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references private.member_renewal_submissions(id),
  kind text not null check(kind in ('adult-invite','minor-invite')),
  email text not null,
  path text not null,
  available_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '7 days',
  sent_at timestamptz,
  lease uuid,
  attempts integer not null default 0,
  unique(submission_id,kind,email)
);
alter table private.member_renewal_lookups enable row level security;
alter table private.member_renewal_submissions enable row level security;
alter table private.member_renewal_rate enable row level security;
alter table private.member_renewal_mail enable row level security;
revoke all on private.member_renewal_lookups,private.member_renewal_submissions,
  private.member_renewal_rate,private.member_renewal_mail from public,anon,authenticated,service_role;

create function private.member_renewal_hash(p_value text) returns text
language sql immutable set search_path='' as $$
  select encode(sha256(convert_to(p_value,'UTF8')),'hex')
$$;

create function private.member_renewal_limit(p_key text,p_limit integer) returns boolean
language sql volatile set search_path='' as $$
  insert into private.member_renewal_rate(key,window_start)
  values(p_key,date_trunc('hour',now()))
  on conflict(key,window_start) do update set attempts=member_renewal_rate.attempts+1
  returning attempts<=p_limit
$$;

create function private.member_renewal_eligible_tags(p_org uuid)
returns table(id uuid,name text,department_name text,member_renewal_option boolean,revision integer)
language sql stable set search_path='' as $$
  select t.id,t.name,d.name,t.member_renewal_option,t.revision from public.organization_tags t
  join public.organization_departments d on (d.organization_id,d.id)=(t.organization_id,t.department_id)
  where t.organization_id=p_org and t.active and d.active
    and lower(btrim(t.name)) not in ('family','individual','renewed 2026','first-time guest','owner')
    and not exists(select 1 from private.guest_staff_access_tags g where g.tag_id=t.id)
    and not exists(select 1 from public.portal_tag_rules r where r.organization_id=p_org and r.tag_id=t.id and r.enabled)
$$;

create function private.member_renewal_options(p_org uuid) returns table(id uuid,name text)
language sql stable set search_path='' as $$
  select t.id,t.name from private.member_renewal_eligible_tags(p_org) t where t.member_renewal_option
$$;

-- Strip unknown fields and validate persisted values before any email is sent.
create function private.member_renewal_data(p_data jsonb,p_role text) returns jsonb
language plpgsql stable set search_path='' as $$
declare
  item record;
  value text;
  result jsonb;
  allowed text[] := array['first_name','last_name','email','phone','birth_date'];
begin
  if jsonb_typeof(p_data) is distinct from 'object' then
    raise exception 'Enter valid person information' using errcode='22023';
  end if;
  if p_role='primary' then
    allowed:=allowed||array['middle_name','gender','photo','home_address','contact_preference','membership_status',
      'membership_date','salvation_date','baptism_date','attending_since_or_duration','previous_church',
      'newsletter_preference','ministry_preferences','emergency_name','emergency_phone'];
  elsif p_role='child' then
    allowed:=allowed||array['person_id','middle_name','gender','grade','school','allergies','medical_notes',
      'photo_permission','account_requested','account_disclosure_accepted'];
  end if;
  result:=jsonb_build_object('first_name',nullif(btrim(p_data->>'first_name'),''),
    'last_name',nullif(btrim(p_data->>'last_name'),''));
  perform private.member_intake_contact(p_data,p_role='primary');
  for item in select key,p_data->key as field from unnest(allowed) key where p_data ? key loop
    if item.field='null'::jsonb then
      result:=result||jsonb_build_object(item.key,null);
      continue;
    end if;
    if item.key in ('newsletter_preference','photo_permission','account_requested','account_disclosure_accepted') then
      if jsonb_typeof(item.field)<>'boolean' then raise exception 'Enter valid preferences' using errcode='22023'; end if;
      result:=result||jsonb_build_object(item.key,item.field);
      continue;
    end if;
    if jsonb_typeof(item.field)<>'string' then raise exception 'Enter valid text fields' using errcode='22023'; end if;
    value:=nullif(btrim(p_data->>item.key),'');
    if item.key in ('birth_date','membership_date','salvation_date','baptism_date') and value is not null then
      if value !~ '^\d{4}-\d{2}-\d{2}$' or value::date not between date '1900-01-01' and current_date then
        raise exception 'Enter valid dates' using errcode='22023';
      end if;
      value:=value::date::text;
    elsif item.key='person_id' then
      value:=value::uuid::text;
    elsif item.key='email' then
      value:=lower(value);
    elsif item.key='photo' then
      if length(value)>175000 or value !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$' then
        raise exception 'Choose a valid JPEG, PNG or WebP photo' using errcode='22023';
      end if;
    elsif length(value) > (case
      when item.key in ('medical_notes','allergies','ministry_preferences') then 2000
      when item.key='home_address' then 500
      when item.key='emergency_phone' then 40
      when item.key='grade' then 40
      else 200 end)
    then raise exception 'A profile field is too long' using errcode='22023';
    end if;
    if (item.key='membership_status' and value not in ('member','attending','new','inactive'))
      or (item.key='contact_preference' and value not in ('text','email','call'))
      or (item.key='emergency_phone' and private.member_intake_phone(value) !~ '^([+])?[0-9]{7,15}$')
    then raise exception 'Enter valid profile information' using errcode='22023'; end if;
    result:=result||jsonb_build_object(item.key,value);
  end loop;
  if p_role='child' and result->>'birth_date' is null then
    raise exception 'Enter the child’s birthday' using errcode='22023';
  end if;
  if result->'account_requested'='true'::jsonb and (
    result->'account_disclosure_accepted' is distinct from 'true'::jsonb
    or result->>'email' is null
    or (result->>'birth_date')::date > current_date - interval '14 years'
    or (result->>'birth_date')::date <= current_date - interval '18 years'
  ) then raise exception 'Enter a teen email and accept the parent visibility condition' using errcode='22023'; end if;
  return result;
end
$$;

create function private.member_renewal_profile(p_org uuid,p_person uuid) returns jsonb
language sql stable set search_path='' as $$
  select coalesce((
    select jsonb_strip_nulls(coalesce(to_jsonb(d),'{}')-array['organization_id','person_id','age']
      ||jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'email',p.email,'phone',p.phone))
    from public.organization_people p
    left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(p.organization_id,p.id)
    where (p.organization_id,p.id)=(p_org,p_person)
  ),'{}')
$$;

create function private.member_renewal_prefill(p_org uuid,p_person uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare
  family uuid:=private.member_intake_household_of(p_org,p_person);
  own_profile jsonb:=private.member_renewal_profile(p_org,p_person);
  spouse uuid;
  managed boolean;
  protected_fields text[]:=array['medical_notes','allergies','serve_tags','interest_tags','marital_status','anniversary'];
begin
  select exists(select 1 from public.household_members m where m.household_id=family and m.person_id=p_person
    and m.active and m.relationship='adult' and m.is_family_manager) into managed;
  select case when s.primary_person_id=p_person then s.spouse_person_id else s.primary_person_id end into spouse
  from private.member_intake_spouses s where s.organization_id=p_org and s.household_id=family
    and p_person in (s.primary_person_id,s.spouse_person_id) and managed;
  if managed and not (own_profile ? 'home_address') then
    own_profile:=own_profile||coalesce((select jsonb_strip_nulls(jsonb_build_object('home_address',h.home_address))
      from public.households h where h.id=family),'{}');
  end if;
  return jsonb_build_object(
    'can_manage',family is null or managed,
    'primary',own_profile-protected_fields,
    'spouse',case when spouse is not null then private.member_renewal_profile(p_org,spouse)-protected_fields
      -array['photo','home_address','contact_preference','membership_status','membership_date','salvation_date','baptism_date',
        'attending_since_or_duration','previous_church','newsletter_preference','ministry_preferences','emergency_name','emergency_phone'] end,
    'household',coalesce((select jsonb_strip_nulls(jsonb_build_object('marital_status',h.marital_status,'anniversary',h.anniversary))
      from public.households h where h.id=family and managed),'{}'),
    'children',(select coalesce(jsonb_agg(private.member_renewal_profile(p_org,m.person_id)-protected_fields
      -array['photo','home_address','contact_preference','membership_status','membership_date','salvation_date','baptism_date',
        'attending_since_or_duration','previous_church','newsletter_preference','ministry_preferences','emergency_name','emergency_phone']
      ||jsonb_build_object('person_id',m.person_id,'account_status',case when p.user_id is not null then 'existing' end)
      order by p.first_name,p.last_name,p.id),'[]')
      from public.household_members m join public.organization_people p on p.id=m.person_id
      where m.household_id=family and m.active and m.relationship='child' and managed),
    'serve_tags',coalesce(own_profile->'serve_tags','[]'),
    'interest_tags',coalesce(own_profile->'interest_tags','[]'));
end
$$;

create function public.member_renewal(p_action text,p_payload jsonb,p_network text) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
  org uuid:=(select id from public.organizations where slug='champion-life');
  token text:=p_payload->>'delivery_token';
  identifier text:=lower(nullif(btrim(p_payload->>'identifier'),''));
  lookup private.member_renewal_lookups;
  submission private.member_renewal_submissions;
  request_id uuid;
  target uuid;
  verified_email text;
  has_on_file_email boolean:=false;
  primary_data jsonb;
  spouse_data jsonb;
  child jsonb;
  household_data jsonb:=coalesce(nullif(p_payload->'household','null'),'{}');
  children jsonb:='[]';
  tags jsonb;
  serve_tags jsonb;
  interest_tags jsonb;
  prayer text:=nullif(btrim(p_payload->>'prayer_request'),'');
  signature text;
  neutral jsonb:='{"accepted":true}';
begin
  if org is null or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>220000
  then raise exception 'Invalid member renewal request' using errcode='22023'; end if;
  if p_action='catalog' then
    return jsonb_build_object('options',(select coalesce(jsonb_agg(to_jsonb(t) order by t.name,t.id),'[]')
      from private.member_renewal_options(org) t));
  end if;
  if coalesce(length(p_network),0) not between 32 and 160
    or not private.member_renewal_limit('network:'||p_network,120) then
    return '{"accepted":false,"reason":"rate"}';
  end if;
  if p_action='prefill' then
    select * into lookup from private.member_renewal_lookups l
    where l.token_hash=private.member_renewal_hash(p_payload->>'token') and l.organization_id=org
      and l.expires_at>now() and l.submitted_at is null;
    if not found or not exists(select 1 from public.organization_people p
      where p.id=lookup.person_id and lower(btrim(p.email))=lookup.email) then return '{"accepted":false}'; end if;
    return private.member_renewal_prefill(org,lookup.person_id)||neutral;
  elsif p_action='confirm' then
    update private.member_renewal_submissions s set confirmed_at=coalesce(s.confirmed_at,now())
    where s.organization_id=org and s.confirmation_hash=private.member_renewal_hash(p_payload->>'token')
      and (s.confirmed_at is not null or (s.expires_at>now() and (not s.on_file_email or exists (
        select 1 from public.organization_people p where p.id=s.primary_person_id and lower(btrim(p.email))=s.email))))
    returning * into submission;
    if not found then return '{"accepted":false}'; end if;
    return neutral;
  end if;
  if token is null or token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid delivery' using errcode='22023'; end if;
  if p_action='find' then
    if identifier is null or length(identifier)>320 then raise exception 'Enter a valid email or mobile' using errcode='22023'; end if;
    if not private.member_renewal_limit('lookup:'||private.member_renewal_hash(identifier),8) then return neutral; end if;
    select case when count(*)=1 then min(p.id::text)::uuid end, min(lower(btrim(p.email)))
    into target,verified_email
    from public.organization_people p where p.organization_id=org and
      ((identifier like '%@%' and lower(btrim(p.email))=identifier)
        or (identifier not like '%@%' and private.member_intake_phone(identifier)=private.member_intake_phone(p.phone)));
    if target is null or verified_email is null then return neutral; end if;
    insert into private.member_renewal_lookups(token_hash,organization_id,person_id,email)
    values(private.member_renewal_hash(token),org,target,verified_email) on conflict(token_hash) do nothing;
    if not exists(select 1 from private.member_renewal_lookups l
      where l.token_hash=private.member_renewal_hash(token) and l.person_id=target
        and l.email=verified_email and l.expires_at>now() and l.submitted_at is null) then return neutral; end if;
    return neutral||jsonb_build_object('delivery',jsonb_build_object('email',verified_email,'token',token,'kind','lookup'));
  elsif p_action<>'submit' then raise exception 'Invalid member renewal request' using errcode='22023';
  end if;

  request_id:=(p_payload->>'request_id')::uuid;
  if request_id is null then raise exception 'Missing request ID' using errcode='22023'; end if;
  signature:=private.member_renewal_hash((p_payload-'delivery_token')::text);
  perform pg_advisory_xact_lock(hashtextextended(request_id::text,0));
  select * into submission from private.member_renewal_submissions s where s.id=request_id and s.organization_id=org;
  if found then
    if submission.request_hash<>signature or submission.confirmation_hash<>private.member_renewal_hash(token) then
      return '{"accepted":false,"reason":"conflict"}';
    end if;
    if submission.confirmed_at is not null or submission.expires_at<=now() then return neutral; end if;
    return neutral||jsonb_build_object('delivery',jsonb_build_object('email',submission.email,'token',token,'kind','confirm'));
  end if;

  primary_data:=private.member_renewal_data(p_payload->'primary','primary');
  if p_payload->'spouse' is not null and p_payload->'spouse'<>'null'::jsonb then
    spouse_data:=private.member_renewal_data(p_payload->'spouse','spouse');
    if spouse_data->>'email'=primary_data->>'email' then raise exception 'Enter distinct spouse emails' using errcode='22023'; end if;
  end if;
  if jsonb_typeof(coalesce(p_payload->'children','[]'))<>'array' or jsonb_array_length(p_payload->'children')>20
    or jsonb_typeof(household_data)<>'object' or length(prayer)>4000 then
    raise exception 'Enter valid household details' using errcode='22023';
  end if;
  if household_data->>'marital_status' not in ('married','not_married')
    or (spouse_data is not null and household_data->>'marital_status' is distinct from 'married')
    or (household_data->>'anniversary' is not null and
      (household_data->>'marital_status' is distinct from 'married' or
       (household_data->>'anniversary')::date not between date '1900-01-01' and current_date))
  then raise exception 'Enter a valid marital status and anniversary' using errcode='22023'; end if;
  household_data:=coalesce((select jsonb_object_agg(key,value) from jsonb_each(household_data)
    where key in ('marital_status','anniversary')),'{}');
  for child in select value from jsonb_array_elements(coalesce(p_payload->'children','[]')) loop
    children:=children||jsonb_build_array(private.member_renewal_data(child,'child'));
  end loop;
  serve_tags:=coalesce(p_payload->'serve_tags','[]');
  interest_tags:=coalesce(p_payload->'interest_tags','[]');
  if jsonb_typeof(serve_tags)<>'array' or jsonb_typeof(interest_tags)<>'array'
    or jsonb_array_length(serve_tags)>100 or jsonb_array_length(interest_tags)>100 then
    raise exception 'Choose listed teams and groups' using errcode='22023';
  end if;
  tags:=serve_tags||interest_tags;
  if exists(select 1 from jsonb_array_elements_text(tags) tag
    where not exists(select 1 from private.member_renewal_options(org) t where t.id::text=tag))
  then raise exception 'Choose available teams and groups' using errcode='22023'; end if;

  if p_payload->>'lookup_token' is not null then
    select * into lookup from private.member_renewal_lookups l
    where l.token_hash=private.member_renewal_hash(p_payload->>'lookup_token') and l.organization_id=org
      and l.expires_at>now() and l.submitted_at is null for update;
    if not found then return '{"accepted":false,"reason":"expired"}'; end if;
    target:=lookup.person_id;
    has_on_file_email:=true;
    select lower(btrim(p.email)) into verified_email from public.organization_people p where p.id=target;
    if verified_email is distinct from lookup.email then return '{"accepted":false,"reason":"expired"}'; end if;
  else
    begin
      target:=private.member_intake_match(org,primary_data,null,null,null);
    exception when unique_violation then
      -- Confirm the entered address while holding conflicting matches for staff.
      target:=null;
    end;
    select lower(btrim(p.email)) into verified_email from public.organization_people p where p.id=target;
    has_on_file_email:=verified_email is not null;
    verified_email:=coalesce(verified_email,primary_data->>'email');
  end if;
  if verified_email is null or not private.member_renewal_limit('confirm:'||private.member_renewal_hash(verified_email),15)
  then return neutral; end if;
  insert into private.member_renewal_submissions(id,organization_id,primary_person_id,on_file_email,email,confirmation_hash,payload,request_hash)
  values(request_id,org,target,has_on_file_email,verified_email,private.member_renewal_hash(token),jsonb_build_object(
    'primary',primary_data,'spouse',spouse_data,'household',household_data,'children',children,
    'serve_tags',serve_tags,'interest_tags',interest_tags,'prayer_request',prayer),signature);
  update private.member_renewal_lookups l set submitted_at=now() where l.token_hash=lookup.token_hash;
  return neutral||jsonb_build_object('delivery',jsonb_build_object('email',verified_email,'token',token,'kind','confirm'));
end
$$;

-- Resolve exact contact matches first, then name and birthday in the household.
-- An unattached child can be a reviewed match when the pair is unique.
create function private.member_renewal_plan(p_submission private.member_renewal_submissions)
returns jsonb language plpgsql stable set search_path='' as $$
declare
  org uuid:=p_submission.organization_id;
  primary_data jsonb:=p_submission.payload->'primary';
  spouse_data jsonb:=nullif(p_submission.payload->'spouse','null');
  family_data jsonb:=p_submission.payload->'household';
  child jsonb;
  primary_id uuid:=p_submission.primary_person_id;
  spouse_id uuid;
  former_spouse_id uuid;
  child_id uuid;
  family uuid;
  candidate uuid;
  candidate_count integer;
  ids uuid[]:='{}';
  members jsonb:='[]';
  old_family jsonb;
  can_manage boolean:=true;
  conflict text;
begin
  if primary_id is null then
    candidate:=private.member_intake_match(org,primary_data,null,null,null);
    if candidate is not null then
      -- A previously unknown Person may have been added after confirmation.
      if not exists(select 1 from public.organization_people p where p.id=candidate and lower(btrim(p.email))=p_submission.email)
      then raise exception 'Contact details require staff reconciliation' using errcode='23505'; end if;
      primary_id:=candidate;
    end if;
  elsif private.member_intake_match(org,primary_data,null,null,primary_id) not in (primary_id) then
    raise exception 'Primary contact details require staff reconciliation' using errcode='23505';
  end if;
  if coalesce((primary_data->>'birth_date')::date,date '1900-01-01')>current_date-interval '18 years'
    or exists(select 1 from private.member_intake_person_details d
      where (d.organization_id,d.person_id)=(org,primary_id) and d.birth_date>current_date-interval '18 years')
  then raise exception 'An adult must submit household renewal' using errcode='23505'; end if;
  family:=private.member_intake_household_of(org,primary_id);
  if family is not null then
    select exists(select 1 from public.household_members m where m.household_id=family
      and m.person_id=primary_id and m.active and m.relationship='adult' and m.is_family_manager) into can_manage;
    if not can_manage and (spouse_data is not null or jsonb_array_length(p_submission.payload->'children')>0
      or family_data<>'{}') then
      raise exception 'Household management permissions require staff reconciliation' using errcode='23505';
    end if;
  end if;
  if can_manage and family_data->>'marital_status'='not_married' then
    select case when primary_id=s.primary_person_id then s.spouse_person_id else s.primary_person_id end into former_spouse_id
    from private.member_intake_spouses s where s.organization_id=org and s.household_id=family
      and primary_id in (s.primary_person_id,s.spouse_person_id);
    family_data:=family_data||jsonb_build_object('anniversary',null);
  end if;
  if spouse_data is not null then
    select case when primary_id=s.primary_person_id then s.spouse_person_id else s.primary_person_id end into spouse_id
    from private.member_intake_spouses s where s.organization_id=org and s.household_id=family
      and primary_id in (s.primary_person_id,s.spouse_person_id);
    candidate:=private.member_intake_match(org,spouse_data,primary_id,family,spouse_id);
    if candidate is not null and spouse_id is not null and candidate<>spouse_id
    then raise exception 'Spouse details require staff reconciliation' using errcode='23505'; end if;
    spouse_id:=coalesce(spouse_id,candidate);
    if spouse_id is null and spouse_data->>'birth_date' is not null then
      select count(*),min(p.id::text)::uuid into candidate_count,spouse_id
      from public.organization_people p join private.member_intake_person_details d
        on (d.organization_id,d.person_id)=(p.organization_id,p.id)
      join public.household_members m on m.person_id=p.id and m.household_id=family and m.active and m.relationship='adult'
      where p.organization_id=org and p.id is distinct from primary_id and d.birth_date=(spouse_data->>'birth_date')::date
        and lower(btrim(p.first_name))=lower(spouse_data->>'first_name')
        and lower(btrim(p.last_name))=lower(spouse_data->>'last_name');
      if candidate_count>1 then raise exception 'Spouse details require staff reconciliation' using errcode='23505'; end if;
    end if;
    if coalesce((spouse_data->>'birth_date')::date,date '1900-01-01')>current_date-interval '18 years'
      or exists(select 1 from private.member_intake_person_details d
        where (d.organization_id,d.person_id)=(org,spouse_id) and d.birth_date>current_date-interval '18 years')
    then raise exception 'Spouse details require staff reconciliation' using errcode='23505'; end if;
    if family is null then family:=private.member_intake_household_of(org,spouse_id); end if;
    if private.member_intake_household_of(org,spouse_id)<>family then
      raise exception 'Spouse household requires staff reconciliation' using errcode='23505';
    end if;
    if exists(select 1 from private.member_intake_spouses s where s.organization_id=org and s.household_id=family
      and (primary_id is null or spouse_id is null or primary_id not in (s.primary_person_id,s.spouse_person_id)
        or spouse_id not in (s.primary_person_id,s.spouse_person_id))) then
      raise exception 'Household spouse details require staff reconciliation' using errcode='23505';
    end if;
    if exists(select 1 from public.household_members m where m.household_id=family and m.active
      and ((m.person_id in (primary_id,spouse_id) and m.relationship<>'adult')
        or (m.is_family_manager and m.person_id is distinct from primary_id and m.person_id is distinct from spouse_id)))
    then raise exception 'Household adults require staff reconciliation' using errcode='23505'; end if;
  end if;
  select jsonb_strip_nulls(jsonb_build_object('marital_status',h.marital_status,'anniversary',h.anniversary,
    'home_address',h.home_address,'revision',h.revision)) into old_family
  from public.households h where h.id=family;

  if spouse_data is not null and not (family_data ? 'anniversary') and old_family ? 'anniversary' then
    family_data:=family_data||jsonb_build_object('anniversary',old_family->'anniversary');
  end if;
  primary_data:=primary_data||family_data||jsonb_build_object(
    'serve_tags',p_submission.payload->'serve_tags','interest_tags',p_submission.payload->'interest_tags');
  members:=jsonb_build_array(jsonb_build_object('role','primary','person_id',primary_id,
    'old',private.member_renewal_profile(org,primary_id),'new',primary_data));
  if spouse_data is not null then
    members:=members||jsonb_build_array(jsonb_build_object('role','spouse','person_id',spouse_id,
      'old',private.member_renewal_profile(org,spouse_id),'new',spouse_data||family_data));
  end if;
  if former_spouse_id is not null then
    members:=members||jsonb_build_array(jsonb_build_object('role','former_spouse','person_id',former_spouse_id,
      'old',private.member_renewal_profile(org,former_spouse_id)||jsonb_build_object('spouse_relationship','spouse'),
      'new',family_data||jsonb_build_object('first_name',private.member_renewal_profile(org,former_spouse_id)->>'first_name',
        'last_name',private.member_renewal_profile(org,former_spouse_id)->>'last_name','spouse_relationship',null)));
  end if;
  ids:=array_remove(array[primary_id,spouse_id,former_spouse_id],null::uuid);

  for child in select value from jsonb_array_elements(p_submission.payload->'children') loop
    child_id:=(child->>'person_id')::uuid;
    if child_id is not null and not exists(select 1 from public.household_members m
      where m.household_id=family and m.organization_id=org and m.person_id=child_id and m.active and m.relationship='child')
    then raise exception 'Child household requires staff reconciliation' using errcode='23505'; end if;
    if child->>'email' is not null or child->>'phone' is not null then
      candidate:=private.member_intake_match(org,child,null,family,child_id);
      if child_id is not null and candidate is not null and child_id<>candidate then
        raise exception 'Child contact details require staff reconciliation' using errcode='23505';
      end if;
      child_id:=coalesce(child_id,candidate);
    end if;
    if child_id is null then
      select count(*),min(p.id::text)::uuid into candidate_count,child_id
      from public.organization_people p join private.member_intake_person_details d
        on (d.organization_id,d.person_id)=(p.organization_id,p.id)
      join public.household_members m on m.person_id=p.id and m.household_id=family and m.active and m.relationship='child'
      where p.organization_id=org and d.birth_date=(child->>'birth_date')::date
        and lower(btrim(p.first_name))=lower(child->>'first_name')
        and lower(btrim(p.last_name))=lower(child->>'last_name');
      if candidate_count>1 then raise exception 'Child details require staff reconciliation' using errcode='23505'; end if;
    end if;
    if child_id is null and exists(
      select 1 from public.organization_people p
      join public.household_members m on m.person_id=p.id and m.household_id=family and m.active and m.relationship='child'
      left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(p.organization_id,p.id)
      where p.organization_id=org and d.birth_date is null
        and lower(btrim(p.first_name))=lower(child->>'first_name')
        and lower(btrim(p.last_name))=lower(child->>'last_name')
    ) then raise exception 'A matching household child needs birthday reconciliation' using errcode='23505'; end if;
    if child_id is null then
      select count(*),min(p.id::text)::uuid into candidate_count,child_id
      from public.organization_people p join private.member_intake_person_details d
        on (d.organization_id,d.person_id)=(p.organization_id,p.id)
      where p.organization_id=org and d.birth_date=(child->>'birth_date')::date
        and lower(btrim(p.first_name))=lower(child->>'first_name')
        and lower(btrim(p.last_name))=lower(child->>'last_name')
        and not exists(select 1 from public.household_members m where m.person_id=p.id and m.active);
      if candidate_count>1 then raise exception 'Child details require staff reconciliation' using errcode='23505'; end if;
    end if;
    if child_id=any(ids) or private.member_intake_household_of(org,child_id)<>family
      or (family is null and private.member_intake_household_of(org,child_id) is not null)
      or exists(select 1 from public.household_members m where m.household_id=family and m.active
        and m.person_id=child_id and m.relationship<>'child')
      or exists(select 1 from jsonb_array_elements(members) r where r->>'role'='child'
        and lower(r->'new'->>'first_name')=lower(child->>'first_name')
        and lower(r->'new'->>'last_name')=lower(child->>'last_name')
        and r->'new'->>'birth_date'=child->>'birth_date')
    then raise exception 'Child details require staff reconciliation' using errcode='23505'; end if;
    ids:=array_remove(array_append(ids,child_id),null::uuid);
    members:=members||jsonb_build_array(jsonb_build_object('role','child','person_id',child_id,
      'old',private.member_renewal_profile(org,child_id),'new',child-'person_id'));
  end loop;

  if exists (
    select 1 from jsonb_array_elements(members) a join jsonb_array_elements(members) b
      on a->'new'->>'email'=b->'new'->>'email' and a<>b
  ) then raise exception 'Household emails require staff reconciliation' using errcode='23505'; end if;
  if family is not null and exists(select 1 from public.household_members m where m.household_id=family
    and m.person_id=primary_id and m.active and m.relationship<>'adult')
  then raise exception 'An adult must submit household renewal' using errcode='23505'; end if;
  return jsonb_build_object('household_id',family,'household',old_family,'members',members,
    'can_manage',can_manage,'former_spouse_id',former_spouse_id);
exception when unique_violation then
  get stacked diagnostics conflict=message_text;
  return jsonb_build_object('conflict',conflict);
end
$$;

create function private.member_renewal_diff(p_org uuid,p_plan jsonb) returns jsonb
language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'role',member.data->>'role',
    'name',concat_ws(' ',member.data->'new'->>'first_name',member.data->'new'->>'last_name'),
    'person_id',member.data->'person_id',
    'action',case when member.data->>'person_id' is null then 'add' else 'update' end,
    'fields',fields.changes) order by member.ordinality),'[]')
  from jsonb_array_elements(coalesce(p_plan->'members','[]')) with ordinality member(data, ordinality)
  cross join lateral (
    select coalesce(jsonb_agg(jsonb_build_object('field',item.key,
      'old',case when item.key='photo' and member.data->'old' ? 'photo' then to_jsonb('Photo on file'::text)
        when item.key in ('serve_tags','interest_tags') then (
          select coalesce(jsonb_agg(t.name order by t.name),'[]') from public.organization_tags t
          where t.organization_id=p_org and (member.data->'old'->item.key) ? t.id::text)
        else member.data->'old'->item.key end,
      'new',case when item.key='photo' and item.value<>'null'::jsonb then to_jsonb('Photo supplied'::text)
        when item.key in ('serve_tags','interest_tags') then (
          select coalesce(jsonb_agg(t.name order by t.name),'[]') from public.organization_tags t
          where t.organization_id=p_org and item.value ? t.id::text)
        else item.value end,
      'flag',case when item.key in ('first_name','middle_name','last_name') and member.data->>'person_id' is not null
        then 'Name change requires staff review' end) order by item.key),'[]') as changes
    from jsonb_each(member.data->'new') item
    where (member.data->>'person_id' is null or nullif(item.value,'null') is distinct from member.data->'old'->item.key)
      and item.key<>'account_disclosure_accepted'
  ) fields
$$;

create function private.member_renewal_public_diff(p_org uuid,p_diff jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
begin
  return (select coalesce(jsonb_agg(change.data||jsonb_build_object('fields',fields.redacted) order by change.ordinality),'[]')
  from jsonb_array_elements(coalesce(nullif(p_diff,'null'),'[]')) with ordinality change(data,ordinality)
  cross join lateral (
    select coalesce(jsonb_agg(field.data order by field.ordinality),'[]') as redacted
    from jsonb_array_elements(change.data->'fields') with ordinality field(data,ordinality)
    where field.data->>'field' not in ('allergies','medical_notes')
      or (change.data->>'person_id' is not null
        and private.member_medical_read(p_org,(change.data->>'person_id')::uuid))
  ) fields);
end
$$;

create function private.member_renewal_staff(p_org uuid,p_write boolean) returns boolean
language sql stable set search_path='' as $$
  select private.people_chain_staff_consistent(p_org,auth.uid())
    and private.has_staff_permission(p_org,'people.read')
    and private.has_staff_permission(p_org,'followup.read')
    and private.has_staff_permission(p_org,'households.read')
    and (private.has_staff_permission(p_org,'people.create') or private.has_staff_permission(p_org,'people.update'))
    and (not p_write or (
      private.has_staff_permission(p_org,'households.manage')
      and private.has_staff_permission(p_org,'followup.manage')
      and private.has_staff_permission(p_org,'tags.read')
      and private.has_staff_permission(p_org,'tags.manage')))
    and exists(select 1 from public.organizations o where o.id=p_org and o.slug='champion-life')
$$;

create function private.member_renewal_save_profile(p_org uuid,p_person uuid,p_data jsonb) returns uuid
language plpgsql set search_path='' as $$
declare
  result uuid:=p_person;
  profile private.member_intake_person_details;
begin
  if result is null then
    if not private.has_staff_permission(p_org,'people.create') then raise exception 'People create permission required' using errcode='42501'; end if;
    insert into public.organization_people(organization_id,first_name,last_name,email,phone)
    values(p_org,p_data->>'first_name',p_data->>'last_name',p_data->>'email',p_data->>'phone') returning id into result;
  else
    if not private.person_permission(p_org,result,'people.update') then
      raise exception 'People update permission required' using errcode='42501';
    end if;
    update public.organization_people p
    set first_name=p_data->>'first_name',last_name=p_data->>'last_name',
      email=case when p_data ? 'email' then p_data->>'email' else p.email end,
      phone=case when p_data ? 'phone' then p_data->>'phone' else p.phone end
    where p.id=result and p.organization_id=p_org
      and (p.first_name,p.last_name,p.email,p.phone) is distinct from (
        p_data->>'first_name',p_data->>'last_name',
        case when p_data ? 'email' then p_data->>'email' else p.email end,
        case when p_data ? 'phone' then p_data->>'phone' else p.phone end);
  end if;
  select * into profile from private.member_intake_person_details d where (d.organization_id,d.person_id)=(p_org,result);
  profile:=jsonb_populate_record(profile,p_data||jsonb_build_object('organization_id',p_org,'person_id',result));
  insert into private.member_intake_person_details select (profile).*
  on conflict(organization_id,person_id) do update set
    middle_name=excluded.middle_name,birth_date=excluded.birth_date,gender=excluded.gender,photo=excluded.photo,
    home_address=excluded.home_address,contact_preference=excluded.contact_preference,
    marital_status=excluded.marital_status,anniversary=excluded.anniversary,grade=excluded.grade,school=excluded.school,
    allergies=excluded.allergies,medical_notes=excluded.medical_notes,photo_permission=excluded.photo_permission,
    membership_status=excluded.membership_status,membership_date=excluded.membership_date,
    salvation_date=excluded.salvation_date,baptism_date=excluded.baptism_date,
    attending_since_or_duration=excluded.attending_since_or_duration,previous_church=excluded.previous_church,
    newsletter_preference=excluded.newsletter_preference,ministry_preferences=excluded.ministry_preferences,
    emergency_name=excluded.emergency_name,emergency_phone=excluded.emergency_phone,
    serve_tags=excluded.serve_tags,interest_tags=excluded.interest_tags;
  return result;
end
$$;

create function private.member_renewal_status_tag(p_org uuid,p_person uuid,p_name text) returns void
language plpgsql set search_path='' as $$
declare
  status_tag_id uuid;
begin
  select t.id into strict status_tag_id from public.organization_tags t
  join public.organization_departments d on (d.organization_id,d.id)=(t.organization_id,t.department_id)
  where t.organization_id=p_org and lower(btrim(t.name))=lower(p_name) and t.active and d.active
    and not exists(select 1 from public.portal_tag_rules r where r.organization_id=p_org and r.tag_id=t.id and r.enabled);
  insert into public.organization_person_tags as assignment(organization_id,person_id,tag_id)
  values(p_org,p_person,status_tag_id) on conflict(person_id,tag_id) do update set active=true
  where not assignment.active;
end
$$;

create function private.member_renewal_invite_adult(p_org uuid,p_family uuid,p_person uuid,p_submission uuid) returns void
language plpgsql set search_path='' as $$
declare
  contact_email text;
begin
  select lower(btrim(p.email)) into contact_email from public.organization_people p
  where p.organization_id=p_org and p.id=p_person;
  if contact_email is null then return; end if;
  perform private.member_intake_invite(p_org,p_family,p_person,auth.uid());
  update private.member_intake_invitations i set designate_manager=true
  where (i.organization_id,i.household_id,i.person_id)=(p_org,p_family,p_person)
    and i.email=contact_email and i.declined_at is null;
  if found then
    insert into private.member_renewal_mail(submission_id,kind,email,path)
    values(p_submission,'adult-invite',contact_email,'/family-hub.html?invite=adult') on conflict do nothing;
  end if;
end
$$;

create function private.member_renewal_apply(p_submission private.member_renewal_submissions,p_plan jsonb) returns uuid
language plpgsql set search_path='' as $$
#variable_conflict use_variable
declare
  org uuid:=p_submission.organization_id;
  family uuid:=(p_plan->>'household_id')::uuid;
  former_spouse_id uuid:=(p_plan->>'former_spouse_id')::uuid;
  family_data jsonb:=p_submission.payload->'household';
  actor uuid:=auth.uid();
  member jsonb;
  person uuid;
  primary_id uuid;
  spouse_id uuid;
  child_ids uuid[]:='{}';
  serve_tag uuid;
  list_tags jsonb:=(p_submission.payload->'serve_tags')||(p_submission.payload->'interest_tags');
  primary_data jsonb:=p_submission.payload->'primary';
  prayer text:=p_submission.payload->>'prayer_request';
  invite jsonb;
  connect_leader uuid;
  is_family boolean:=family is not null or jsonb_array_length(p_plan->'members')>1;
  can_manage boolean:=(p_plan->>'can_manage')::boolean;
begin
  if exists(select 1 from jsonb_array_elements_text(list_tags) proposed
    where not exists(select 1 from private.member_renewal_options(org) t where t.id::text=proposed))
  then raise exception 'Selected teams or groups changed. Review their availability before approval.' using errcode='40001'; end if;
  if family_data->>'marital_status'='not_married' then
    family_data:=family_data||jsonb_build_object('anniversary',null);
  end if;
  if is_family and family is null then
    insert into public.households(organization_id,name,marital_status,anniversary,home_address)
    values(org,(primary_data->>'last_name')||' Household',family_data->>'marital_status',
      (family_data->>'anniversary')::date,primary_data->>'home_address') returning id into family;
  elsif family is not null and can_manage then
    update public.households h
    set marital_status=case when family_data ? 'marital_status' then family_data->>'marital_status' else h.marital_status end,
      anniversary=case when family_data ? 'anniversary' then (family_data->>'anniversary')::date else h.anniversary end,
      home_address=case when primary_data ? 'home_address' then primary_data->>'home_address' else h.home_address end
    where h.organization_id=org and h.id=family;
  end if;
  for member in select value from jsonb_array_elements(p_plan->'members') loop
    person:=private.member_renewal_save_profile(org,(member->>'person_id')::uuid,member->'new');
    if member->>'role'='former_spouse' then
      continue;
    elsif member->>'role'='child' then
      insert into public.household_members(organization_id,household_id,person_id,relationship,active)
      values(org,family,person,'child',true) on conflict(household_id,person_id)
        do update set active=true where not household_members.active and household_members.relationship='child';
      child_ids:=array_append(child_ids,person);
    else
      if member->>'role'='primary' then primary_id:=person; else spouse_id:=person; end if;
      if family is not null and can_manage then
        perform private.member_intake_ensure_adult(org,family,person,true);
        update public.household_members m set is_family_manager=true
        where (m.organization_id,m.household_id,m.person_id)=(org,family,person) and not m.is_family_manager
          and (spouse_id is not null or jsonb_array_length(p_plan->'members')>1
            or not exists(select 1 from public.household_members existing
              where existing.household_id=family and existing.id<>m.id and existing.is_family_manager));
        perform private.member_renewal_invite_adult(org,family,person,p_submission.id);
      end if;
      perform private.member_renewal_status_tag(org,person,case when family is not null then 'FAMILY' else 'INDIVIDUAL' end);
      update public.organization_person_tags a set active=false from public.organization_tags t
      where (a.organization_id,a.tag_id)=(t.organization_id,t.id) and a.organization_id=org and a.person_id=person and a.active
        and lower(btrim(t.name))=case when family is not null then 'individual' else 'family' end;
    end if;
    perform private.member_renewal_status_tag(org,person,'Renewed 2026');
  end loop;
  if former_spouse_id is not null then
    delete from private.member_intake_spouses s where s.organization_id=org and s.household_id=family
      and former_spouse_id in (s.primary_person_id,s.spouse_person_id);
  elsif spouse_id is not null then
    insert into private.member_intake_spouses(organization_id,household_id,primary_person_id,spouse_person_id)
    values(org,family,primary_id,spouse_id) on conflict do nothing;
  end if;
  for member in select value from jsonb_array_elements(p_plan->'members') where value->>'role'='child' loop
    person:=child_ids[1];
    child_ids:=child_ids[2:];
    if member->'new'->'account_requested'='true'::jsonb then
      invite:=private.family_hub_invite_minor(org,family,person,member->'new'->>'email',actor);
      if invite->>'email' is not null and invite->>'invite_url_path' is not null then
        insert into private.member_renewal_mail(submission_id,kind,email,path)
        values(p_submission.id,'minor-invite',invite->>'email',invite->>'invite_url_path') on conflict do nothing;
      end if;
    end if;
  end loop;
  -- A later renewal can withdraw earlier choices made through this form.
  -- Active assignments already maintained by staff retain their original source.
  update public.organization_person_tags assignment set active=false
  where assignment.organization_id=org and assignment.person_id=primary_id
    and assignment.member_renewal_assignment and assignment.active
    and not (list_tags ? assignment.tag_id::text)
    and exists(select 1 from private.member_renewal_options(org) option where option.id=assignment.tag_id);
  for serve_tag in select distinct tag::uuid from jsonb_array_elements_text(list_tags) tag order by 1 loop
    insert into public.organization_person_tags as assignment(organization_id,person_id,tag_id,member_renewal_assignment)
    values(org,primary_id,serve_tag,true) on conflict(person_id,tag_id)
      do update set active=true,member_renewal_assignment=true where not assignment.active;
  end loop;
  if jsonb_array_length(p_submission.payload->'interest_tags')>0 then
    select d.leader_user_id into connect_leader from public.organization_departments d
    where d.organization_id=org and lower(btrim(d.name))='connect' and d.active
      and private.people_chain_staff_consistent(org,d.leader_user_id)
      and (select count(*) from private.effective_staff_permissions g where g.organization_id=org
        and g.user_id=d.leader_user_id and g.permission in ('people.read','followup.read'))=2;
    insert into public.followup_tasks(organization_id,person_id,title,assigned_user_id,created_by)
    select org,primary_id,'Connect about interest in '||t.name,connect_leader,actor
    from private.member_renewal_options(org) t where (p_submission.payload->'interest_tags') ? t.id::text;

  end if;
  if prayer is not null then
    insert into private.guest_flow_prayers(organization_id,id,name,email,phone,message)
    values(org,p_submission.id,concat_ws(' ',primary_data->>'first_name',primary_data->>'last_name'),
      primary_data->>'email',primary_data->>'phone',prayer);
    perform private.enqueue_guest_flow_event(org,p_submission.id,'prayer-request','{}');
  end if;
  return family;
end
$$;

create function public.staff_member_renewal(p_org uuid,p_action text,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
  result jsonb:='[]';
  after_id uuid:=(p_payload->>'after_id')::uuid;
  batch_size integer:=least(200,greatest(1,coalesce((p_payload->>'limit')::integer,100)));
  next_cursor uuid;
  record_count integer:=0;
  requested_id uuid:=(p_payload->>'id')::uuid;
  submission private.member_renewal_submissions;
  plan jsonb;
  current_revision text;
  approved_family uuid;
  status_value text;
begin
  if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>10000 then
    raise exception 'Invalid staff renewal request' using errcode='22023';
  end if;
  if p_action='organizations' and p_org is null then
    return jsonb_build_object('organizations',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',o.id,'name',o.name,'can_approve',private.member_renewal_staff(o.id,true),
      'can_export',private.has_staff_permission(o.id,'people.export'),
      'can_manage_tags',private.has_staff_permission(o.id,'tags.read') and private.has_staff_permission(o.id,'tags.manage'))
      order by o.name),'[]')
      from public.organizations o where private.member_renewal_staff(o.id,false)));
  end if;
  if not private.member_renewal_staff(p_org,p_action='approve') then
    raise exception 'Member renewal staff permissions required' using errcode='42501';
  end if;
  if p_action in ('tag_options','set_tag_option') then
    if not private.has_staff_permission(p_org,'tags.read') or not private.has_staff_permission(p_org,'tags.manage') then
      raise exception 'Tag management permission required' using errcode='42501';
    end if;
    if p_action='tag_options' then
      return jsonb_build_object('tags',(select coalesce(jsonb_agg(to_jsonb(t) order by t.department_name,t.name),'[]')
        from private.member_renewal_eligible_tags(p_org) t));
    end if;
    if jsonb_typeof(p_payload->'enabled') is distinct from 'boolean' then
      raise exception 'Choose valid form eligibility' using errcode='22023';
    end if;
    update public.organization_tags tag set member_renewal_option=(p_payload->>'enabled')::boolean
    where tag.organization_id=p_org and tag.id=requested_id and tag.revision=(p_payload->>'revision')::integer
      and exists(select 1 from private.member_renewal_eligible_tags(p_org) t where t.id=tag.id);
    if not found then raise exception 'The tag changed. Refresh before saving.' using errcode='40001'; end if;
    return (select to_jsonb(t) from private.member_renewal_eligible_tags(p_org) t where t.id=requested_id);
  elsif p_action in ('report','report_export') then
    if p_action='report_export' and not private.has_staff_permission(p_org,'people.export') then
      raise exception 'People export permission required' using errcode='42501';
    end if;
    with unrenewed as (
      select p.id,p.first_name,p.last_name,p.email,p.phone,h.id as household_id,h.name as household_name,
        d.membership_status,private.member_renewal_profile(p_org,p.id)
          -array['photo','medical_notes','allergies','emergency_name','emergency_phone','serve_tags','interest_tags'] as fields,
        (select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'name',t.name) order by t.name),'[]')
          from public.organization_person_tags a join public.organization_tags t
            on (t.organization_id,t.id)=(a.organization_id,a.tag_id)
          join public.organization_departments department
            on (department.organization_id,department.id)=(t.organization_id,t.department_id)
          where a.organization_id=p_org and a.person_id=p.id and a.active and t.active and department.active) as tags
      from public.organization_people p
      left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(p.organization_id,p.id)
      left join lateral (select family.id,family.name from public.household_members m
        join public.households family on (family.organization_id,family.id)=(m.organization_id,m.household_id)
        where m.organization_id=p_org and m.person_id=p.id and m.active and family.status='active'
        order by family.id limit 1) h on true
      where p.organization_id=p_org and (after_id is null or p.id>after_id)
        and private.person_permission(p_org,p.id,'people.read')
        and (d.membership_status='member' or (d.membership_status is null and (
          exists(select 1 from public.organization_affiliations a where a.organization_id=p_org
            and a.user_id=p.user_id and a.affiliation='church_member')
          or exists(select 1 from public.organization_person_tags a
            join public.organization_tags t on (t.organization_id,t.id)=(a.organization_id,a.tag_id)
            join public.organization_departments department on (department.organization_id,department.id)=(t.organization_id,t.department_id)
            where a.organization_id=p_org and a.person_id=p.id and a.active and t.active and department.active
              and lower(btrim(t.name)) in ('member','church member')))))
        and not exists(select 1 from public.organization_person_tags a
          join public.organization_tags t on (t.organization_id,t.id)=(a.organization_id,a.tag_id)
          join public.organization_departments department on (department.organization_id,department.id)=(t.organization_id,t.department_id)
          where a.organization_id=p_org and a.person_id=p.id and a.active and t.active and department.active
            and lower(btrim(t.name))='renewed 2026')
      order by p.id limit batch_size+1
    ), page as (select * from unrenewed order by id limit batch_size)
    select coalesce(jsonb_agg(to_jsonb(page) order by id),'[]'),
      case when (select count(*) from unrenewed)>batch_size then max(id::text)::uuid end
      into result,next_cursor from page;
    return jsonb_build_object('people',result,'next_cursor',next_cursor);
  elsif p_action='queue' then
    for submission in select * from private.member_renewal_submissions s
      where s.organization_id=p_org and (after_id is null or s.id>after_id)
      order by s.id limit batch_size+1 loop
      if record_count>=batch_size then
        return jsonb_build_object('submissions',result,'next_cursor',next_cursor);
      end if;
      record_count:=record_count+1;
      next_cursor:=submission.id;
      plan:=null;
      current_revision:=null;
      status_value:=case when submission.approved_at is not null then 'approved'
        when submission.confirmed_at is not null then 'review' else 'awaiting_confirmation' end;
      if status_value='review' then
        plan:=private.member_renewal_plan(submission);
        current_revision:=private.member_renewal_hash(plan::text);
      end if;
      result:=result||jsonb_build_array(jsonb_build_object(
        'id',submission.id,'status',status_value,'submitted_at',submission.submitted_at,
        'confirmed_at',submission.confirmed_at,'approved_at',submission.approved_at,
        'display_name',case when submission.confirmed_at is not null then
          concat_ws(' ',submission.payload->'primary'->>'first_name',submission.payload->'primary'->>'last_name') end,
        'household_id',submission.household_id,
        'revision',current_revision,'review_blocker',plan->>'conflict',
        'invite_pending',status_value='approved' and private.member_renewal_staff(p_org,true)
          and exists(select 1 from private.member_renewal_mail m where m.submission_id=submission.id
            and m.sent_at is null and m.attempts<8 and m.expires_at>now()),
        'changes',private.member_renewal_public_diff(p_org,case when status_value='approved' then submission.approved_diff
          when status_value='review' then private.member_renewal_diff(p_org,plan) end)));
    end loop;
    return jsonb_build_object('submissions',result,'next_cursor',null);
  elsif p_action='approve' then
    -- Same tenant lock as the legacy household editor. Table locks also
    -- serialize contact and tag edits that do not use the editor RPC.
    perform pg_advisory_xact_lock(hashtextextended(p_org::text,0));
    perform pg_advisory_xact_lock(hashtextextended(p_org::text||':portal',0));
    lock table public.organization_people,public.households,public.household_members,
      private.member_intake_person_details,public.organization_tags,public.organization_person_tags,
      public.portal_tag_rules in share row exclusive mode;
    if not private.member_renewal_staff(p_org,true) then
      raise exception 'Member renewal approval permission required' using errcode='42501';
    end if;
    select * into submission from private.member_renewal_submissions s
    where s.id=requested_id and s.organization_id=p_org for update;
    if not found or submission.confirmed_at is null then
      raise exception 'Confirmed submission unavailable' using errcode='42501';
    end if;
    if submission.approved_at is not null then
      return jsonb_build_object('id',submission.id,'status','approved','household_id',submission.household_id);
    end if;
    plan:=private.member_renewal_plan(submission);
    if plan ? 'conflict' then raise exception 'Resolve the listed matching conflict before approval' using errcode='23505'; end if;
    if private.member_renewal_hash(plan::text) is distinct from p_payload->>'revision' then
      raise exception 'Profile information changed. Refresh and review the current changes before approval.' using errcode='40001';
    end if;
    approved_family:=private.member_renewal_apply(submission,plan);
    update private.member_renewal_submissions s set approved_at=now(),approved_by=auth.uid(),
      household_id=approved_family,approved_diff=private.member_renewal_diff(p_org,plan)
    where s.id=submission.id;
    return jsonb_build_object('id',submission.id,'status','approved','household_id',approved_family);
  end if;
  raise exception 'Invalid staff renewal action' using errcode='22023';
end
$$;

create function public.member_renewal_can_deliver(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.member_renewal_submissions s
    where s.id=p_id and s.approved_at is not null and private.member_renewal_staff(s.organization_id,true))
$$;

create function public.member_renewal_claim_mail(p_id uuid default null,p_submission uuid default null) returns jsonb
language sql security definer set search_path='' as $$
  with next_mail as (
    select m.id from private.member_renewal_mail m where m.sent_at is null and m.expires_at>now()
      and m.available_at<=now() and m.attempts<8 and (p_id is null or m.id=p_id)
      and (p_submission is null or m.submission_id=p_submission)
    order by m.available_at,m.id limit 1 for update skip locked
  ), claimed as (
    update private.member_renewal_mail m set attempts=m.attempts+1,lease=gen_random_uuid(),available_at=now()+interval '90 seconds'
    from next_mail n where m.id=n.id returning m.id,m.lease,m.email,m.kind,m.path
  )
  select to_jsonb(claimed) from claimed
$$;

create function public.member_renewal_finish_mail(p_id uuid,p_lease uuid,p_sent boolean) returns boolean
language sql security definer set search_path='' as $$
  with finished as (
    update private.member_renewal_mail m set lease=null,sent_at=case when p_sent then now() end,
      available_at=now()+make_interval(secs=>least(600,15*power(2,m.attempts-1))::integer)
    where m.id=p_id and m.lease=p_lease and m.sent_at is null returning m.id
  )
  select exists(select 1 from finished)
$$;

create function public.member_renewal_mail_pending(p_submission uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.member_renewal_mail m where m.submission_id=p_submission
    and m.sent_at is null and m.attempts<8 and m.expires_at>now())
$$;

revoke all on function private.member_renewal_hash(text),private.member_renewal_limit(text,integer),
  private.member_renewal_eligible_tags(uuid),private.member_renewal_options(uuid),private.member_renewal_data(jsonb,text),private.member_renewal_profile(uuid,uuid),
  private.member_renewal_prefill(uuid,uuid),private.member_renewal_plan(private.member_renewal_submissions),
  private.member_renewal_diff(uuid,jsonb),private.member_renewal_public_diff(uuid,jsonb),
  private.member_renewal_staff(uuid,boolean),private.member_renewal_save_profile(uuid,uuid,jsonb),
  private.member_renewal_status_tag(uuid,uuid,text),private.member_renewal_invite_adult(uuid,uuid,uuid,uuid),
  private.member_renewal_apply(private.member_renewal_submissions,jsonb),
  public.member_renewal(text,jsonb,text),public.staff_member_renewal(uuid,text,jsonb),
  public.member_renewal_can_deliver(uuid),public.member_renewal_claim_mail(uuid,uuid),
  public.member_renewal_finish_mail(uuid,uuid,boolean),public.member_renewal_mail_pending(uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.staff_member_renewal(uuid,text,jsonb),public.member_renewal_can_deliver(uuid) to authenticated;
grant execute on function public.member_renewal(text,jsonb,text),public.member_renewal_claim_mail(uuid,uuid),
  public.member_renewal_finish_mail(uuid,uuid,boolean),public.member_renewal_mail_pending(uuid) to service_role;
