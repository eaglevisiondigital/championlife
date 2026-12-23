-- Called only from the authenticated family action. Add a new child without
-- resubmitting the household, changing its managers or linking existing people.
create function private.classroom_add_child(p_org uuid, p_payload jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  actor uuid := auth.uid();
  home uuid := (p_payload->>'household_id')::uuid;
  child uuid;
  profile_version text;
  grade_text text := nullif(btrim(p_payload->>'grade'),'');
begin
  if actor is null or not private.outreach_verified(actor) or p_org is null or home is null then
    raise exception 'Sign in as a family manager.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text,11606));
  perform 1 from public.households h where (h.organization_id,h.id) = (p_org,home) for update;
  if not exists (select 1 from private.classroom_family_households(actor,p_org) h
                 where h.household_id = home and h.can_edit) then
    raise exception 'Only a manager of this family can add a child.' using errcode = '42501';
  end if;
  if p_payload - array['household_id','first_name','last_name','birth_date','grade','allergies',
                        'emergency_note','medical_notes','own_treats','confirm_allergies'] <> '{}'::jsonb
     or nullif(p_payload->>'birth_date','') is null
     or not isfinite((p_payload->>'birth_date')::date)
     or (grade_text is not null and private.classroom_grade(grade_text) is null) then
    raise exception 'Check the child’s name, birthday and grade.' using errcode = '22023';
  end if;
  -- Member Intake normally reconciles names. This is a create-only form,
  -- so a duplicate (including a retried form) must never change an old profile.
  if exists (
    select 1 from public.household_members m
    join public.organization_people p on (p.organization_id,p.id) = (m.organization_id,m.person_id)
    where (m.organization_id,m.household_id) = (p_org,home)
      and lower(btrim(p.first_name)) = lower(btrim(p_payload->>'first_name'))
      and lower(btrim(p.last_name)) = lower(btrim(p_payload->>'last_name'))
  ) then
    raise exception 'This name is already in your family. Check My Family or ask at the Welcome Desk.' using errcode = '23505';
  end if;
  insert into private.member_intake_write_context(backend_id,transaction_id,organization_id,actor_user_id)
    values(pg_backend_pid(),txid_current(),p_org,actor);
  child := private.member_intake_child(p_org,home,p_payload,false,'{}'::uuid[]);
  delete from private.member_intake_write_context where (backend_id,transaction_id) = (pg_backend_pid(),txid_current());

  -- Apply the same profile validation, allergy confirmation and audit as edits.
  select concat_ws('/',p.xmin::text,d.xmin::text,'') into strict profile_version
    from public.organization_people p join private.member_intake_person_details d
    on (p.organization_id,p.id) = (d.organization_id,d.person_id)
    where (p.organization_id,p.id) = (p_org,child);
  perform private.classroom_family_actions('update_profile',
    p_payload || jsonb_build_object('person_id',child,'version',profile_version),p_org);
  return jsonb_build_object('person_id',child);
end
$$;
revoke all on function private.classroom_add_child(uuid,jsonb) from public,anon,authenticated,service_role;
