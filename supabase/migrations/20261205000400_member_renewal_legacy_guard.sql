-- Keep the reviewed staff editor and other tenants' existing intake actions.
-- Champion Life member submissions use the confirmation and staff review queue.
alter function private.member_household_intake(uuid, text, jsonb) rename to member_household_intake_legacy;

revoke all on function private.member_household_intake_legacy(uuid, text, jsonb)
  from public, anon, authenticated, service_role;

create function private.member_household_intake(p_org uuid, p_action text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_action = 'self_save' and (p_org is null or exists (
    select 1 from public.organizations where id = p_org and slug = 'champion-life'
  )) then
    raise exception 'Use the Champion Life member renewal form to submit changes' using errcode = '42501';
  end if;
  return private.member_household_intake_legacy(p_org, p_action, p_payload);
end
$$;

create or replace function public.member_household_intake(p_org uuid, p_action text, p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path = '' as $$
  select private.member_household_intake(p_org, p_action, p_payload)
$$;

revoke all on function private.member_household_intake(uuid, text, jsonb),
  public.member_household_intake(uuid, text, jsonb) from public, anon, authenticated, service_role;
grant execute on function private.member_household_intake(uuid, text, jsonb),
  public.member_household_intake(uuid, text, jsonb) to authenticated;

notify pgrst, 'reload schema';
