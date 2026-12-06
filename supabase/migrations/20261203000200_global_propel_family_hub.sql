-- Resolve a verified member through the tenant contact and reviewed portal link.
-- Existing explicit staff-directory links must agree, but membership confers no staff role.
create function private.verified_member_person(p_org uuid, p_actor uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select p.id
  from public.portal_account_links l
  join public.organization_people p
    on p.organization_id = l.organization_id and p.id = l.person_id and p.user_id = l.user_id
  where l.organization_id = p_org and l.user_id = p_actor and l.active
    and private.outreach_verified(p_actor)
    and not exists (
      select 1
      from public.organization_staff_directory d
      where d.organization_id = p_org and (
        (d.user_id = p_actor and d.person_id is distinct from p.id)
        or (d.person_id = p.id and d.user_id <> p_actor)
      )
    )
$$;

create function private.family_hub(p_organization text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tenant uuid;
  viewer_id uuid;
  result jsonb;
begin
  select o.id into tenant from public.organizations o where o.slug = p_organization;
  viewer_id := private.verified_member_person(tenant, auth.uid());
  if viewer_id is null then
    raise exception 'Family Hub access requires a verified linked member account' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(household_summary.view order by h.name, h.id), '[]'::jsonb)
  into result
  from public.households h
  join public.household_members viewer
    on viewer.organization_id = h.organization_id and viewer.household_id = h.id
    and viewer.person_id = viewer_id and viewer.active
  cross join lateral (
    select jsonb_build_object(
      'name', h.name,
      'is_family_manager', viewer.is_family_manager,
      'members', (
        select coalesce(jsonb_agg(
          jsonb_build_object(
            'first_name', p.first_name, 'last_name', p.last_name, 'email', p.email, 'phone', p.phone,
            'relationship', m.relationship, 'is_viewer', p.id = viewer_id,
            'birth_date', case when m.relationship = 'child' then d.birth_date end,
            'age', case when m.relationship = 'child' then
              coalesce(extract(year from age(current_date, d.birth_date))::integer, d.age) end,
            'grade', case when m.relationship = 'child' then d.grade end,
            'serving', private.person_serving_schedule(tenant, p.id)
          ) order by p.id <> viewer_id, m.relationship = 'child', p.last_name, p.first_name, p.id
        ), '[]'::jsonb)
        from public.household_members m
        join public.organization_people p on p.organization_id = m.organization_id and p.id = m.person_id
        left join private.member_intake_person_details d on d.organization_id = p.organization_id and d.person_id = p.id
        where m.organization_id = tenant and m.household_id = h.id and m.active
          and (viewer.is_family_manager or m.person_id = viewer_id)
      )
    ) || case when viewer.is_family_manager then jsonb_build_object(
      'home_address', h.home_address,
      'marital_status', h.marital_status,
      'anniversary', h.anniversary,
      'giving_totals', (
        -- Explicit ledger attribution wins. An individual gift with no household can be
        -- combined only when its donor belongs to one unambiguous active household.
        with household_ledger as (
          select g.currency, g.amount_minor
          from public.giving_ledger g
          where g.organization_id = tenant and g.household_id = h.id
          union all
          select g.currency, g.amount_minor
          from public.household_members m
          join public.giving_ledger g on g.organization_id = m.organization_id and g.person_id = m.person_id
          where m.organization_id = tenant and m.household_id = h.id and m.active and g.household_id is null
            and not exists (
              select 1
              from public.household_members other
              join public.households home
                on home.organization_id = other.organization_id and home.id = other.household_id and home.status = 'active'
              where other.organization_id = tenant and other.person_id = m.person_id
                and other.household_id <> h.id and other.active
            )
        ), totals as (
          select currency, sum(amount_minor)::text as amount_minor
          from household_ledger
          group by currency
        )
        select coalesce(jsonb_agg(jsonb_build_object(
          'currency', totals.currency, 'amount_minor', totals.amount_minor,
          'minor_unit_scale', config.minor_unit_scale
        ) order by totals.currency), '[]'::jsonb)
        from totals
        left join public.giving_organization_config config
          on config.organization_id = tenant and config.currency = totals.currency
      )
    ) else '{}'::jsonb end as view
  ) household_summary
  where h.organization_id = tenant and h.status = 'active';

  return result;
end
$$;

create function public.family_hub(p_organization text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.family_hub(p_organization)
$$;

revoke all on function private.verified_member_person(uuid, uuid), private.family_hub(text), public.family_hub(text)
  from public, anon, authenticated, service_role;
grant execute on function private.family_hub(text), public.family_hub(text) to authenticated;

notify pgrst, 'reload schema';
