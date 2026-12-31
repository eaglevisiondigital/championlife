import assert from 'node:assert/strict';

export default async function roomHistoryWalk({
  open, selectedStation, staff, dbFixture, at, order, mark, shot,
  organization, otherOrganization, household, people, stations, sessions, rooms, users, campuses,
}) {
  const { db, rpc } = dbFixture;
  const args = { p_organization: organization, p_room: rooms.elementary };
  const assignment = { organization_id: organization, room_id: rooms.elementary, person_id: people.volunteer, role: 'teacher' };
  const assign = action => rpc('administrator', 'classroom_teacher_resources', { p_action: action, p_payload: assignment });
  const history = (account, fields = {}) => rpc(account, 'classroom_room_history', { ...args, ...fields });
  const historyPanel = page => page.getByRole('region', { name: 'Check-in history', exact: true });
  const visits = await staff('volunteer', 'check_in', at(stations.desk, sessions.arrival, {
    household_id: household, checkin_contact_id: people.parent,
    participants: [...order([people.child], rooms.elementary), ...order([people.young], rooms.preK)],
  }));
  for (const visit of visits.participants) {
    await staff('volunteer', 'checkout', at(visit.room_id === rooms.elementary ? stations.classroom : stations.preK,
      sessions.arrival, { attendance_id: visit.id, pickup_person_id: people.parent, credential: visits.security_code }));
  }
  // Move the completed service in the disposable fixture to the previous Sunday.
  const prior = await db.query(`
    update private.classroom_sessions set name='Previous Sunday service',
      starts_at=date_trunc('week',statement_timestamp()) - interval '1 day' + interval '9 hours',
      ends_at=date_trunc('week',statement_timestamp()) - interval '1 day' + interval '10 hours'
    where (organization_id,id)=($1,$2) returning starts_at
  `, [organization, sessions.arrival]);
  await db.query(`
    update private.classroom_attendance a set checked_in_at=s.starts_at,
      checked_out_at=s.ends_at,closed_at=s.ends_at
    from private.classroom_sessions s where (a.organization_id,a.session_id)=(s.organization_id,s.id)
      and (s.organization_id,s.id)=($1,$2)
  `, [organization, sessions.arrival]);
  const earlier = new Date(prior.rows[0].starts_at);
  const asDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(earlier);
  const verify = async page => {
    const panel = historyPanel(page);
    await panel.getByText('Sage Migration', { exact: true }).waitFor();
    const content = await panel.innerText();
    assert(content.includes('Previous Sunday service'));
    assert(content.includes('Checked in ' + asDate));
    assert(content.includes('Picked up ' + asDate));
    assert.doesNotMatch(content, /Drew Migration|Peanut/);
    assert(!content.includes(visits.security_code));
  };

  await mark('16 classroom history', 'Signed in at the Elementary tablet with no arrivals today. Opened Classroom history and verified the earlier Sunday visit and pickup for Sage. Drew in Pre-K stayed out. The wrong room, church and uncleared staff member were refused.', async () => {
    const page = await open('volunteer', { signIn: selectedStation(stations.classroom, sessions.service) });
    await page.setViewportSize({ width: 1350, height: 1500 });
    const roster = page.locator('#classroom-roster');
    await roster.getByText('No participants on the roster yet.').waitFor();
    await roster.getByText(/0 checked in · 0 picked up/).waitFor();
    await roster.getByText('Classroom history', { exact: true }).click();
    await verify(page);
    await shot(roster, '16-empty-room-history');
    await roster.getByText('Classroom history', { exact: true }).click();
    await historyPanel(page).waitFor({ state: 'detached' });
    const station = { p_station: stations.classroom, p_session: sessions.service };
    const result = await history('volunteer', station);
    assert.equal(result.visits.length, 1);
    assert.deepEqual(Object.keys(result.visits[0]).sort(), ['checked_in_at', 'checked_out_at', 'name', 'service']);
    await assert.rejects(history('volunteer', { ...station, p_room: rooms.preK }), { code: '42501' });
    await assert.rejects(history('volunteer', { ...station, p_organization: otherOrganization }), { code: '42501' });
    await assert.rejects(history('uncleared', station), { code: '42501' });
    await assert.rejects(history('parent', station), { code: '42501' });
    await assert.rejects(history('volunteer'), { code: '42501' });
  });

  await mark('16 teacher history', 'Signed in as an assigned teacher. The empty roster and the History tab were independent. The prior Sunday in Elementary showed both times. A different classroom and revoked assignment were refused.', async () => {
    await assign('assign');
    const teacher = await open('volunteer', { signIn: '/staff-classroom-check-in.html?teacher=1' });
    await teacher.setViewportSize({ width: 1350, height: 1350 });
    const tabs = teacher.getByRole('group', { name: 'Classroom views' });
    await teacher.getByText('No attendance recorded for this date.').waitFor();
    await tabs.getByRole('button', { name: 'History', exact: true }).click();
    await verify(teacher);
    await shot(teacher, '16-teacher-history');
    // Add one more page of older synthetic visits and use both paging controls.
    await db.query(`
      with services as (
        insert into private.classroom_sessions(organization_id,campus_id,name,starts_at,ends_at)
        select $1,$2,'Older Sunday '||n,$3::timestamptz-n*interval '7 days',
          $3::timestamptz-n*interval '7 days'+interval '1 hour' from generate_series(1,25) n
        returning id,starts_at,ends_at
      ), receipts as (
        insert into private.classroom_receipts(organization_id,session_id,household_id,checkin_contact_id,
          dropoff_person_id,security_code,print_mode,created_by,created_at)
        select $1,id,$4,$5,$5,upper(left(gen_random_uuid()::text,8)),'arrival',$6,starts_at from services
        returning id,session_id
      )
      insert into private.classroom_attendance(organization_id,receipt_id,session_id,household_id,participant_id,
        room_id,status,checked_in_at,checked_in_by,checked_out_at,checked_out_by,pickup_person_id,closed_at)
      select $1,r.id,s.id,$4,$7,$8,'checked_out',s.starts_at,$6,s.ends_at,$6,$5,s.ends_at
        from receipts r join services s on s.id=r.session_id
    `, [organization,campuses.main,earlier,household,people.parent,users.volunteer.id,people.sibling,rooms.elementary]);
    await tabs.getByRole('button', { name: 'History', exact: true }).click();
    const panel = historyPanel(teacher);
    await panel.getByRole('button', { name: 'Older check-ins' }).click();
    await panel.getByText('Older Sunday 25', { exact: true }).waitFor();
    assert.equal(await panel.locator('article').count(), 1);
    await panel.getByRole('button', { name: 'Newer check-ins' }).click();
    await panel.getByText('Previous Sunday service').waitFor();
    assert.equal(await panel.locator('article').count(), 25);
    await tabs.getByRole('button', { name: 'Roster', exact: true }).click();
    await teacher.getByText('No attendance recorded for this date.').waitFor();
    await assert.rejects(history('volunteer', { p_room: rooms.preK }), { code: '42501' });
    await assign('unassign');
    await assert.rejects(history('volunteer'), { code: '42501' });
  });
}
