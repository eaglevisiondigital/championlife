-- The public slug is also the source on each signup. Campaign codes use underscores.
set local lock_timeout = '5s';

insert into public.outreach_campaigns
  (organization_id, code, public_slug, name, public_page, city, country, timezone, status, event_start, event_end)
values
  ((select id from public.organizations where slug = 'sowgo'), 'st_thomas_2027', 'st-thomas-2027',
   'St Thomas Mission Outreach', '/st-thomas/', 'St Thomas', 'US Virgin Islands', 'America/St_Thomas',
   'registration_open', '2027-02-25 00:00:00-04', '2027-03-01 23:59:59-04');

-- Mission signups have no faith decision, contact consent or payment status.
-- The existing decision value constraint and all other insert policies remain in force.
alter table public.outreach_registrations
  add column signup_type text,
  add column deposit_acknowledged boolean,
  alter column decision drop not null,
  add constraint outreach_registration_kind check (
    case when source = 'st-thomas-2027' then
      decision is null and prayer_request is null and user_id is null and consent is false
      and signup_type is not null and signup_type in ('Champion Life Church Member', 'Outreach Partner')
      and deposit_acknowledged is true
    else decision is not null and signup_type is null and deposit_acknowledged is null end
  );

create policy st_thomas_mission_signup on public.outreach_registrations
  for insert to anon, authenticated with check (
    source = 'st-thomas-2027'
    and length(first_name) between 1 and 160 and first_name ~ '[^[:space:]]'
    and length(last_name) <= 160
    and length(email) <= 320 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    and length(phone) <= 40 and length(regexp_replace(phone, '[^0-9]', '', 'g')) between 7 and 15
    and phone ~ '^[+()0-9 .-]+$'
    and created_at = now()
  );

create function private.outreach_mission_signups(p_campaign uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.outreach_registration_can(p_campaign, 'registration.view') is not true
    or not exists (
      select 1 from public.outreach_campaigns c join public.organizations o on o.id = c.organization_id
      where c.id = p_campaign and o.slug = 'sowgo'
        and c.code = 'st_thomas_2027' and c.public_slug = 'st-thomas-2027'
    ) then
    raise exception 'Registration access denied' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', btrim(first_name || ' ' || last_name), 'email', email, 'phone', phone,
      'signup_type', signup_type, 'deposit_acknowledged', deposit_acknowledged, 'created_at', created_at
    ) order by created_at desc, id)
    from public.outreach_registrations where source = 'st-thomas-2027'
  ), '[]'::jsonb);
end;
$$;
create function public.outreach_mission_signups(p_campaign uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.outreach_mission_signups(p_campaign)
$$;
revoke all on function private.outreach_mission_signups(uuid), public.outreach_mission_signups(uuid) from public, anon, authenticated;
grant execute on function private.outreach_mission_signups(uuid), public.outreach_mission_signups(uuid) to authenticated;
