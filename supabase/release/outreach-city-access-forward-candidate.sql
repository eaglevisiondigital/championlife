begin;

create function private.outreach_champion_staff(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations o
    where o.slug = 'champion-life' and private.staff_assignment_active(o.id, p_user)
  )
$$;

revoke all on function private.outreach_champion_staff(uuid) from public, anon, authenticated, service_role;

-- A local operator can hold successive city assignments and multiple campaigns
-- in the same city. Only current Champion Life staff can be assigned overlapping
-- campaigns in different cities. The rule applies when provisioning or extending
-- an assignment and leaves existing grants intact.
create function private.outreach_city_assignment_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target public.outreach_campaigns;
  previous_campaign uuid;
begin
  if not new.active or not ('view' = any(new.capabilities)) then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.user_id = old.user_id then
      previous_campaign := old.campaign_id;
    end if;
    if new.user_id = old.user_id and new.campaign_id = old.campaign_id
      and old.active and 'view' = any(old.capabilities)
      and tstzrange(new.effective_at, new.expires_at)
        <@ tstzrange(old.effective_at, old.expires_at) then
      return new;
    end if;
  end if;
  if private.outreach_champion_staff(new.user_id) then
    return new;
  end if;

  select * into target from public.outreach_campaigns where id = new.campaign_id;
  if not found or target.settings->>'release_fixture' = 'true' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('outreach-city:' || new.user_id::text, 0));
  if exists (
    select 1 from public.outreach_campaign_assignments a
    join public.outreach_campaigns c on c.id = a.campaign_id
    where a.user_id = new.user_id and a.active and 'view' = any(a.capabilities)
      and a.campaign_id <> target.id and a.campaign_id is distinct from previous_campaign
      and c.settings->>'release_fixture' is distinct from 'true'
      and (lower(btrim(c.city)), lower(btrim(c.state_province)), lower(btrim(c.country)))
        <> (lower(btrim(target.city)), lower(btrim(target.state_province)), lower(btrim(target.country)))
      and tstzrange(a.effective_at, a.expires_at) && tstzrange(new.effective_at, new.expires_at)
  ) then
    raise exception 'Local outreach access is limited to one city at a time' using errcode = '23514';
  end if;
  return new;
end
$$;

revoke all on function private.outreach_city_assignment_guard() from public, anon, authenticated, service_role;

create trigger outreach_city_assignment_guard
before insert or update of campaign_id, user_id, active, capabilities, effective_at, expires_at
on public.outreach_campaign_assignments
for each row execute function private.outreach_city_assignment_guard();

-- Team/Travel is an optional workspace. Preserve the installed authorizer and
-- add the explicit local assignment path to the two reviewed definitions.
do $migration$
declare
  team_authorizer regprocedure := to_regprocedure('private.outreach_team_can(uuid,text)');
  body text;
begin
  if team_authorizer is null then
    return;
  end if;
  select prosrc into strict body from pg_proc where oid = team_authorizer;
  if md5(body) not in ('97e74a0873c8947a23ed058d78148da1', '1bd73b8e4c59425d0c1e84be5fd1dad8') then
    raise exception 'Team/Travel authorizer changed. Reconcile the city access migration.';
  end if;
  body := body || $local_assignment$
    or (
      cap in ('team.view','team.manage','team.export','travel.view','travel.manage','travel.export')
      and exists (
        select 1 from public.outreach_campaign_assignments a
        join auth.users u on u.id = a.user_id
        where a.campaign_id = c and a.user_id = auth.uid() and a.active
          and a.role_key in ('host_pastor', 'local_coordinator', 'local_leader')
          and a.effective_at <= clock_timestamp()
          and (a.expires_at is null or a.expires_at > clock_timestamp())
          and a.capabilities @> array['view', cap]
          and private.outreach_verified(u.id) and u.deleted_at is null
          and (u.banned_until is null or u.banned_until <= clock_timestamp())
      )
    )
  $local_assignment$;
  execute format(
    'create or replace function private.outreach_team_can(c uuid, cap text) returns boolean '
    'language sql volatile security definer set search_path = '''' as %L',
    body
  );
end
$migration$;

create function private.outreach_city_scope(p_campaign uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  campaign public.outreach_campaigns;
  campaigns jsonb := '[]';
  modules text[];
  can_use_team boolean;
  has_team boolean := to_regprocedure('private.outreach_team_can(uuid,text)') is not null;
  prechecklists jsonb := '[]';
  volunteers jsonb := '[]';
begin
  if not private.outreach_verified(actor) or not exists (
    select 1 from auth.users u where u.id = actor and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= clock_timestamp())
  ) then
    raise exception 'Outreach access unavailable' using errcode = '42501';
  end if;

  if to_regprocedure('public.outreach_prechecklist_workspace(text,uuid,uuid,integer)') is not null then
    execute 'select public.outreach_prechecklist_workspace(''campaigns'',null,null,0)->''campaigns'''
      into prechecklists;
  end if;
  if to_regprocedure('public.outreach_volunteer_workspace(text,jsonb)') is not null then
    begin
      execute 'select public.outreach_volunteer_workspace(''campaigns'',''{}''::jsonb)' into volunteers;
    exception
      when no_data_found or insufficient_privilege then
        volunteers := '[]';
    end;
  end if;

  for campaign in
    select * from public.outreach_campaigns c
    where c.settings->>'release_fixture' is distinct from 'true'
    order by c.name, c.id
  loop
    modules := '{}';
    if private.outreach_registration_can(campaign.id, 'registration.view') then
      modules := array_append(modules, 'registration');
    end if;
    if has_team then
      execute 'select private.outreach_team_can($1,''team.view'') or private.outreach_team_can($1,''travel.view'')'
        into can_use_team using campaign.id;
      if can_use_team then
        modules := array_append(modules, 'team');
      end if;
    end if;
    if prechecklists @> jsonb_build_array(jsonb_build_object('id', campaign.id)) then
      modules := array_append(modules, 'prechecklist');
    end if;
    if volunteers @> jsonb_build_array(jsonb_build_object('id', campaign.id)) then
      modules := array_append(modules, 'volunteers');
    end if;
    if cardinality(modules) > 0 then
      campaigns := campaigns || jsonb_build_array(jsonb_build_object(
        'id', campaign.id,
        'name', campaign.name,
        'city', case when campaign.code = 'huntsville_al_2026' then 'Huntsville' else campaign.city end,
        'code', campaign.code,
        'modules', modules
      ));
    end if;
  end loop;

  if p_campaign is not null and not campaigns @> jsonb_build_array(jsonb_build_object('id', p_campaign)) then
    raise exception 'Outreach access unavailable' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'campaigns', campaigns,
    'can_switch', jsonb_array_length(campaigns) > 1 and private.outreach_champion_staff(actor)
  );
end
$$;

create function public.outreach_city_scope(p_campaign uuid default null) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.outreach_city_scope(p_campaign)
$$;

revoke all on function private.outreach_city_scope(uuid), public.outreach_city_scope(uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.outreach_city_scope(uuid), public.outreach_city_scope(uuid)
  to authenticated;

commit;
