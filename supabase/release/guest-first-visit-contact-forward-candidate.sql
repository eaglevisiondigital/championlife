-- Review candidate only. A repeated first visit may arrive with a new request
-- identifier and a changed phone or email. Reuse the existing intake error so
-- the guest can ask the team for help without claiming someone else's record.
begin;
set local lock_timeout = '2s';

create function private.guest_first_visit_contact_check() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- The intake writer already holds the organization lock. At this point it
  -- has provisionally created a review person. Raising rolls back the whole
  -- card, including that person and any interest tags. A different name can
  -- still share a family contact. Name alone never links two people.
  if exists (
    select 1 from public.organization_people p
    where p.organization_id = new.organization_id and p.id <> new.person_id
      and lower(btrim(p.first_name)) = lower(btrim(new.first_name))
      and lower(btrim(p.last_name)) = lower(btrim(new.last_name))
      and (
        lower(btrim(p.email)) = lower(btrim(new.email))
        or (private.member_intake_phone(new.phone) ~ '^[+]?[0-9]{7,15}$'
          and private.member_intake_phone(p.phone) = private.member_intake_phone(new.phone))
      )
  ) then
    raise exception 'Guest match required' using errcode = '42501';
  end if;
  return new;
end
$$;

revoke all on function private.guest_first_visit_contact_check()
  from public, anon, authenticated, service_role;
create trigger guest_first_visit_contact_check
  before insert on private.guest_registrations
  for each row when (new.requested_visit = 1 and new.identity_resolution = 'review')
  execute function private.guest_first_visit_contact_check();
commit;
