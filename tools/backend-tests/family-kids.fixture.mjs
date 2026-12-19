// Uses the disposable Serve Teams database and existing synthetic second church.
// The pilot slug is seeded by the migrations. No production IDs or records.
import { randomUUID } from 'node:crypto';
import { openServeFixture } from './serve-teams.fixture.mjs';

export async function openFamilyKidsFixture() {
  const fixture = await openServeFixture({ setupSchedule: false });
  const { as, query, scalar } = fixture;
  try {
    const slug = 'champion-life';
    const org = await scalar('select id as result from public.organizations where slug = $1', [slug]);
    const household = randomUUID();
    const pilot = { org, slug, household };
    for (const [role, firstName] of [['admin', 'Taylor'], ['parent', 'Jamie'], ['child', 'Sam']]) {
      const user = randomUUID(), person = randomUUID(), email = role + '@pilot.example.invalid';
      pilot[role] = { user, person, email, firstName };
      await query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [user, email]);
    }
    const { admin } = pilot;
    await query(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
      values ($1,$2,'Synthetic Kids Administrator')`, [org, admin.user]);
    for (const permission of ['staff.manage', 'people.read', 'people.create', 'people.update', 'households.read', 'households.manage']) {
      await query('insert into public.organization_staff_permissions(organization_id,user_id,permission) values ($1,$2,$3)',
        [org, admin.user, permission]);
    }
    await as(admin.user, 'postgres', async () => {
      await query("insert into public.households(organization_id,id,name) values ($1,$2,'Parker family')", [org, household]);
      for (const member of [admin, pilot.parent, pilot.child]) {
        const { user, person, email, firstName } = member;
        await query(`insert into public.organization_people(organization_id,id,user_id,first_name,last_name,email)
          values ($1,$2,$3,$4,'Parker',$5)`, [org, person, user, firstName, email]);
        await query(`insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
          values ($1,$2,$3,'Verified synthetic account')`, [org, person, user]);
        if (member !== admin) {
          await query(`insert into public.household_members(organization_id,household_id,person_id,relationship,is_family_manager)
            values ($1,$2,$3,$4,$5)`, [org, household, person, member === pilot.child ? 'child' : 'adult', member === pilot.parent]);
        }
      }
      await query('update public.organization_staff_directory set person_id = $3 where organization_id = $1 and user_id = $2',
        [org, admin.user, admin.person]);
    });
    return { ...fixture, pilot };
  } catch (error) {
    await fixture.db.close();
    throw error;
  }
}
