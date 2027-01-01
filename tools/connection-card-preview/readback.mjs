// Synthetic PR preview only. No arbitrary person/household lookup, raw rows or contact details.
export async function readback(db, requestId, staffId, tokenHash) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId) ||
      !/^[0-9a-f]{64}$/.test(tokenHash)) return null;
  return db.transaction(async tx => {
    const { rows } = await tx.query(`
      select r.request_id as "requestId", r.id as "registrationId", r.visit_number as "visitNumber",
             r.person_id as "personId", p.first_name || ' ' || p.last_name as name, r.organization_id,
             h.id as "householdId", s.spouse_person_id as "spouseId", r.attended_class_today as "attendedClassToday"
      from private.guest_registrations r
      join public.organizations o on o.id=r.organization_id and o.slug='champion-life'
      join private.guest_intake_profiles g on (g.organization_id,g.person_id)=(r.organization_id,r.person_id)
      join public.organization_people p on (p.organization_id,p.id)=(r.organization_id,r.person_id)
      left join public.household_members own on (own.organization_id,own.person_id)=(r.organization_id,r.person_id)
        and own.active and own.relationship='adult'
      left join public.households h on (h.organization_id,h.id)=(r.organization_id,own.household_id) and h.status='active'
      left join private.member_intake_spouses s on (s.organization_id,s.household_id,s.primary_person_id)=
        (r.organization_id,h.id,r.person_id)
      where r.request_id=$1 and g.return_token_hash=$2 and p.user_id is null and (
        (p.first_name='Rowan' and p.last_name='TEST Preview' and p.email ~ '^guest-preview[+]rowan-test-[a-f0-9]{12}@example[.]invalid$')
        or (p.first_name='Casey' and p.last_name='TEST Original' and
          p.email is null)
      )`, [requestId, tokenHash]);
    if (rows.length !== 1) return null;
    const { organization_id: org, ...card } = rows[0];
    const { rows: members } = await tx.query(`
      select m.person_id as "personId", p.first_name || ' ' || p.last_name as name, m.relationship, d.age
      from public.household_members m
      join public.organization_people p on (p.organization_id,p.id)=(m.organization_id,m.person_id)
      left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(m.organization_id,m.person_id)
      where m.organization_id=$1 and m.household_id=$2 and m.active
      order by m.relationship,p.first_name`, [org, card.householdId]);
    // Execute the same dashboard RPC that the authorized staff guest view calls.
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [staffId]);
    await tx.exec('set local role authenticated');
    const { rows: staff } = await tx.query(`
      select guest->>'last_class_on' as "lastClassOn"
      from jsonb_array_elements(public.guest_flow_dashboard($1)->'guests') guest
      where guest->>'person_id'=$2`, [org, card.personId]);
    return staff.length === 1 ? { ...card, members, lastClassOn: staff[0].lastClassOn } : null;
  });
}
