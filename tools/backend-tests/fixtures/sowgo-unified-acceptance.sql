-- Local PGlite only. The operational migrations contain the registration subset.
-- Include the parts of unified Outreach acceptance needed for teams and decisions.
alter table public.outreach_campaign_assignments
  drop constraint outreach_campaign_assignments_capabilities_check;
alter table public.outreach_campaign_assignments add check (
  capabilities <@ array['view','registration.view','registration.manage','team.view','team.manage',
                       'decision.view','decision.manage','followup','registration.export','checkin.manage']::text[]
  and cardinality(capabilities)>0
  and array_position(capabilities,null) is null
  and (not ('registration.manage'=any(capabilities)) or 'registration.view'=any(capabilities))
  and (not ('team.manage'=any(capabilities)) or 'team.view'=any(capabilities))
  and (not ('decision.manage'=any(capabilities)) or 'decision.view'=any(capabilities))
);
create table public.outreach_team_signups(
  id uuid primary key default gen_random_uuid(), campaign_id uuid not null references public.outreach_campaigns,
  organization_id uuid not null references public.organizations, applicant_user_id uuid not null references auth.users,
  party_label text not null, unique(campaign_id,applicant_user_id)
);
create table public.outreach_team_members(
  id uuid primary key default gen_random_uuid(), campaign_id uuid not null references public.outreach_campaigns,
  signup_id uuid not null references public.outreach_team_signups, organization_id uuid not null references public.organizations,
  primary_applicant boolean, first_name text not null, last_name text not null, email text, relationship text not null,
  age integer not null, attending boolean, volunteering boolean, status text,
  check(not volunteering or attending), check(not primary_applicant or (relationship='self' and age>=18))
);
create table public.outreach_campaign_sources(source text primary key,campaign_id uuid references public.outreach_campaigns);
create table public.outreach_campaign_followups(
  id uuid primary key default gen_random_uuid(), campaign_id uuid not null references public.outreach_campaigns,
  registrant_id uuid not null references public.outreach_campaign_registrants, title text not null, note text default '',
  assigned_user_id uuid references auth.users, status text check(status in ('open','completed','cancelled')),
  revision int default 1, created_at timestamptz default now(), updated_at timestamptz default now()
);
create function private.outreach_bridge() returns trigger language plpgsql as $$
begin
  insert into public.outreach_campaign_registrants(campaign_id,organization_id,legacy_registration_id,registered_at)
  select c.id,c.organization_id,new.id,new.created_at from public.outreach_campaign_sources s
    join public.outreach_campaigns c on c.id=s.campaign_id where s.source=new.source
    on conflict(legacy_registration_id) do nothing;
  return new;
end $$;
create trigger outreach_registration_campaign_bridge after insert on public.outreach_registrations
  for each row execute function private.outreach_bridge();
