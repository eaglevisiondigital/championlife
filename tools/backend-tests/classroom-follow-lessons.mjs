import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export default async function lessonWalk({
  open, staffPage, parentPage, staff, dbFixture, mark, shot, saveDownload, organization, otherOrganization,
  rooms, campuses, household, otherHousehold, people,
}) {
  const button = (root, name) => root.getByRole('button', { name, exact: true });
  const field = (root, name) => root.getByLabel(name, { exact: true });
  const { rows: [room] } = await dbFixture.db.query(`
    select to_char(date_trunc('week', now() at time zone c.time_zone)::date + 6, 'YYYY-MM-DD') as sunday
    from private.classroom_rooms r
    join private.classroom_campuses c on (c.organization_id,c.id)=(r.organization_id,r.campus_id)
    where (r.organization_id,r.id)=($1,$2)`, [organization, rooms.elementary]);
  const { sunday } = room;
  assert.equal(new Date(sunday + 'T00:00:00Z').getUTCDay(), 0);
  const name = 'elementary-' + sunday + '.txt';
  const bytes = Buffer.from([
    'TEST lesson | Elementary | Sunday ' + sunday,
    'Welcoming a new friend',
    '',
    'Ask the class how it feels to walk into a new place.',
    'In pairs, practice saying hello and inviting someone to play.',
    'Close by naming one way to welcome a visitor this week.',
  ].join('\n'));
  const otherName = 'pre-k-' + sunday + '.txt';
  const otherBytes = Buffer.from('TEST lesson | Pre-K | Sunday ' + sunday + '\nShare a toy.');
  const downloadFile = async (page, filename, expected, action = 'Download ' + filename) => {
    const pending = page.waitForEvent('download');
    await button(page, action).click();
    const file = await pending;
    assert.equal(file.suggestedFilename(), filename);
    const received = await readFile(await file.path());
    assert.deepEqual(received, expected);
    return { file, received };
  };

  await mark('B. Lesson upload and teacher access',
    'An administrator assigned Robin Volunteer to Elementary and uploaded ' + name + '. ' +
    'Robin signed in separately and opened the Sunday lesson. All ' + bytes.length + ' bytes matched the upload. ' +
    'SHA-256 ' + createHash('sha256').update(bytes).digest('hex') + '. Wednesday had no file. ' +
    'The administrator uploaded and downloaded a different Sunday lesson for Pre-K. The teacher could not open ' +
    'that room or download its file. The database also refused the teacher’s upload to Elementary.', async () => {
      const admin = await open('administrator', { signIn: staffPage });
      await admin.getByRole('link', { name: 'Manage', exact: true }).click();
      const heading = admin.getByText('Teacher resources and assignments', { exact: true });
      await heading.click();
      const setup = heading.locator('..');
      await field(setup, 'Classroom').selectOption(rooms.elementary);
      await setup.getByText('Teachers and main helpers', { exact: true }).click();
      await field(setup, 'Find a Person by name').fill('Robin Volunteer');
      await button(setup, 'Find people').click();
      await field(setup, 'Role for Robin Volunteer').selectOption('teacher');
      await button(setup, 'Assign').click();
      await button(setup, 'Update assignment').waitFor();

      const upload = async (filename, buffer) => {
        await button(setup, 'Lessons').click();
        await setup.getByText('No file for this category.').waitFor();
        assert.equal(await field(setup, 'Service date').inputValue(), sunday);
        await field(setup, 'File up to 5 MiB').setInputFiles({ name: filename, mimeType: 'text/plain', buffer });
        await button(setup, 'Upload file').click();
        await button(setup, 'Download ' + filename).waitFor();
      };
      await upload(name, bytes);
      // Keep the assignment and download button clear of the fixed navigation.
      await admin.setViewportSize({ width: 1350, height: 1900 });
      await setup.evaluate(node => node.scrollIntoView({ block: 'center' }));
      await shot(setup, 'lesson-admin-upload');
      // Confirm a real file exists for the same date in the unassigned room.
      await field(setup, 'Classroom').selectOption(rooms.preK);
      await upload(otherName, otherBytes);
      await downloadFile(admin, otherName, otherBytes);
      await shot(setup, 'lesson-admin-pre-k');
      await admin.close();

      const teacher = await open('volunteer', { signIn: staffPage + '?teacher=1' });
      await teacher.setViewportSize({ width: 1350, height: 1500 });
      const group = teacher.getByRole('group', { name: 'Elementary · Sunday morning', exact: true });
      await group.getByRole('link', { name: 'Lessons', exact: true }).click();
      const download = button(teacher, 'Download ' + name);
      await download.waitFor();
      assert.equal(await field(teacher, 'Service date').inputValue(), sunday);
      assert.equal(await teacher.getByRole('heading', { name: 'Pre-K', exact: true }).count(), 0);
      assert.equal(await button(teacher, 'Upload file').count(), 0);
      await shot(teacher, 'lesson-teacher-sunday');
      const { file, received } = await downloadFile(teacher, name, bytes);
      await saveDownload(file, 'lesson-sunday.txt');

      // Open the bytes that the teacher downloaded, without generating a replacement lesson.
      const reader = await teacher.context().newPage();
      const url = await reader.evaluate(values => URL.createObjectURL(new Blob([new Uint8Array(values)],
        { type: 'text/plain;charset=utf-8' })), [...received]);
      await reader.setViewportSize({ width: 700, height: 220 });
      await reader.goto(url);
      assert.equal(await reader.locator('body').innerText(), bytes.toString());
      await shot(reader, 'lesson-opened');
      await reader.close();

      await field(teacher, 'Service').selectOption('3');
      await teacher.getByText('No file for this category.').waitFor();
      assert.notEqual(await field(teacher, 'Service date').inputValue(), sunday);
      assert.equal(await download.count(), 0);
      await shot(teacher, 'lesson-wednesday');
      await field(teacher, 'Service').selectOption('0');
      await download.waitFor();
      const otherRoom = new URL(teacher.url());
      otherRoom.searchParams.set('class', rooms.preK);
      await teacher.goto(otherRoom.href);
      await teacher.getByText('This classroom is unavailable to your account.', { exact: true }).waitFor();
      assert.equal(await teacher.getByRole('button', { name: /^Download / }).count(), 0);
      assert.equal(await teacher.getByText(otherName, { exact: false }).count(), 0);
      await shot(teacher, 'lesson-teacher-pre-k-denied');
      const request = (action, overrides) => dbFixture.rpc('volunteer', 'classroom_teacher_resources', {
        p_action: action, p_payload: {
          organization_id: organization, room_id: rooms.elementary, service_date: sunday, category: 'lesson', ...overrides,
        },
      });
      for (const action of ['read', 'download']) {
        await assert.rejects(request(action, { room_id: rooms.preK }), { code: '42501' });
      }
      await assert.rejects(request('upload', { filename: name, contents: bytes.toString('base64') }), { code: '42501' });
    });

  const elementary = { room_id: rooms.elementary, household_id: household, participant_id: people.child };
  const preK = { room_id: rooms.preK, household_id: otherHousehold, participant_id: people.allergyC };
  let parent;
  let otherParent;
  await mark('Parent lesson view and download',
    'Avery and Dakota signed in separately. Avery saw only Elementary and Dakota saw only Pre-K. ' +
    'Each parent opened the lesson for ' + sunday + ' and downloaded the exact file the administrator uploaded. ' +
    'Elementary matched all ' + bytes.length + ' bytes and Pre-K matched all ' + otherBytes.length + ' bytes.', async () => {
      // Give each child a real classroom assignment. Age eligibility alone does not grant file access.
      for (const [roomName, assignment] of [['Elementary', elementary], ['Pre-K', preK]]) {
        await staff('administrator', 'save_room', {
          id: assignment.room_id, campus_id: campuses.main, name: roomName, assignment_only: true,
          requires_background_check: assignment.room_id === rooms.elementary,
        });
        await staff('administrator', 'assign_participant_to_room', assignment);
      }
      const verify = async (account, roomName, filename, expected, excluded, key) => {
        const page = await open(account, { signIn: parentPage });
        await page.setViewportSize({ width: 390, height: 844 });
        await button(page, 'Lessons for ' + roomName).click();
        await button(page, 'View lesson').waitFor();
        assert.deepEqual(await page.getByRole('button', { name: /^Lessons for / }).allTextContents(), ['Lessons for ' + roomName]);
        assert.equal(await button(page, 'Upload file').count(), 0);
        assert.equal(await button(page, 'Download lesson').count(), 1);
        assert.equal(await page.getByText(excluded, { exact: false }).count(), 0);
        await button(page, 'View lesson').click();
        const preview = page.locator('pre');
        await preview.waitFor();
        assert.equal(await preview.textContent(), expected.toString());
        const lessons = page.locator('.family-lessons');
        assert((await lessons.innerText()).includes(filename));
        await shot(lessons, 'parent-lesson-' + key);
        const { file } = await downloadFile(page, filename, expected, 'Download lesson');
        await saveDownload(file, 'parent-lesson-' + key + '.txt');
        return page;
      };
      parent = await verify('parent', 'Elementary', name, bytes, otherName, 'elementary');
      otherParent = await verify('eventGuardian', 'Pre-K', otherName, otherBytes, name, 'pre-k');
    });

  await mark('Parent lesson household and classroom checks',
    'The signed-in Pre-K parent could neither list nor download Elementary lessons using either household. ' +
    'The Elementary parent could not read Pre-K or another church. Removing the Elementary assignment ' +
    'blocked a new download on the open page and removed the room after refresh.', async () => {
      const denied = async (page, home, roomId, org = organization) => {
        for (const date of [null, sunday]) {
          const result = await page.evaluate(args =>
            window.ChampionLifeAuth.client.rpc('classroom_checkin_parent_lessons', args), {
              p_organization: org, p_household: home, p_room: roomId, p_service_date: date,
            });
          assert.equal(result.error?.code, '42501');
          assert.equal(result.data, null);
        }
      };
      await denied(otherParent, household, rooms.elementary);
      await denied(otherParent, otherHousehold, rooms.elementary);
      await denied(parent, household, rooms.preK);
      await denied(parent, household, rooms.elementary, otherOrganization);
      await staff('administrator', 'revoke_participant_from_room', elementary);
      const downloads = [];
      parent.on('download', file => downloads.push(file.suggestedFilename()));
      await button(parent, 'Download lesson').click();
      const unavailable = parent.getByText('This lesson is unavailable.', { exact: true });
      await unavailable.waitFor();
      assert.equal(await button(parent, 'Download lesson').count(), 0);
      assert.equal(await parent.locator('pre').count(), 0);
      await shot(parent.locator('.family-lessons'), 'parent-lesson-revoked');
      await denied(parent, household, rooms.elementary);
      assert.deepEqual(downloads, []);
      await parent.reload();
      await parent.getByRole('heading', { name: 'Migration Household', exact: true }).waitFor();
      assert.equal(await button(parent, 'Lessons for Elementary').count(), 0);
      assert.equal(await parent.locator('pre').count(), 0);
    });
}
