// Navigation is a projection of current access. Each destination enforces its own scope.
(() => {
  'use strict';
  const home = '/staff-home.html';
  const preference = 'staff_start_champion_life';
  const sections = [
    ['people', 'People & Follow-Up', '/staff-people.html', 'Find contacts and follow up on next steps.'],
    ['classroom', 'Classroom Check-In', '/staff-classroom-check-in.html', 'Choose a station, check in kids and open your roster.'],
    ['registration', 'Registration & Check-In', '/staff-outreach-registration.html', 'Choose a campaign and check in attendees.'],
    ['volunteers', 'Volunteer Applications', '/staff-outreach-volunteers.html', 'Review applications by campaign.'],
    ['dream', 'Dream Track', '/staff-dream-track.html', 'Review lessons and participant progress.'],
    ['serve', 'Serve Teams', '/serve-teams.html', 'View the schedules for your teams.'],
    ['financial', 'Financial Outreach Review', '/staff-outreach-partners.html?view=financial', 'Review outreach commitments.'],
    ['partners', 'Outreach Partner Review', '/staff-outreach-partners.html', 'Review intakes and connect partners with contacts.'],
    ['guests', 'Guest Team', '/staff-guests.html', 'Open your guest follow-up workspace.'],
  ].map(([id, label, href, description]) => ({ id, label, href, description }));

  async function available() {
    const client = window.ChampionLifeAuth?.client;
    if (!client || window.CHAMPION_LIFE_SUPABASE?.tenantPreview) return [];
    // A missing or denied optional module must not suppress other authorized sections.
    async function read(name, params = {}) {
      try {
        const { data, error } = await client.rpc(name, params);
        return error ? null : data;
      } catch {
        return null;
      }
    }
    const populated = rows => Array.isArray(rows) && rows.some(row => row?.id);
    const [staff, rooms, classes, campaigns, applications, schedules, guests] = await Promise.all([
      read('staff_workspace_context'),
      read('classroom_checkin_context'),
      read('classroom_teacher_resources', { p_action: 'classes', p_payload: {} }),
      read('outreach_registration_workspace', { p_action: 'campaigns', p_campaign: null, p_payload: {} }),
      read('outreach_volunteer_workspace', { p_action: 'campaigns', p_data: {} }),
      read('team_serving_workspace', { p_action: 'context' }),
      read('guest_team_context'),
    ]);
    const has = (...keys) => staff?.organizations?.some(org => keys.every(key =>
      staff.grants?.some(grant => grant.organization_id === org.id &&
        grant.permission === key && !grant.department_ids)));
    const review = has('outreach.view', 'finance.read');
    const team = schedules?.teams?.some(row => row.organization_id && row.team_key);
    const stations = new Set(Array.isArray(rooms) ? rooms.map(row => row?.id).filter(Boolean) : []);
    const teachers = Array.isArray(classes) ? classes.filter(row => row?.id && row.organization_id) : [];
    const teacherOnlyIds = [...new Set(teachers.map(row => row.organization_id).filter(id => !stations.has(id)))];
    const organizationIds = [...stations, ...teacherOnlyIds];
    // Full-calendar discovery also returns ordinary members. Check scheduling
    // rights on each calendar, including leaders without a staff-wide grant.
    const calendars = !team && await read('serve_teams_context');
    const calendar = populated(calendars) && (await Promise.all(calendars.filter(org => org?.id).map(async org => {
      const snapshot = await read('serve_teams', { p_org: org.id, p_action: 'snapshot', p_payload: {} });
      return snapshot?.can_admin === true || snapshot?.teams?.some(row => row.can_schedule === true) ? org.id : null;
    }))).find(Boolean);
    const visible = {
      people: has('people.read'),
      classroom: organizationIds.length > 0,
      registration: populated(campaigns),
      volunteers: populated(applications),
      dream: has('courses.manage'),
      serve: team || calendar,
      financial: review,
      partners: review,
      guests: Array.isArray(guests) && guests.length > 0,
    };
    return sections.filter(item => visible[item.id]).map(item => {
      if (item.id === 'classroom') return { ...item, organizationIds, teacherOnlyIds };
      if (item.id === 'serve' && team) return { ...item, href: item.href + '?schedule=team' };
      if (item.id === 'serve' && calendars.length > 1) {
        return { ...item, href: item.href + '?' + new URLSearchParams({ org: calendar }) };
      }
      return item;
    });
  }

  async function landing(user, next) {
    const routes = window.ChampionLifeTenantAccount;
    const target = routes.sanitizeNext(next);
    if (target !== routes.homePath || !user?.id) return target;
    const links = await available();
    const session = await window.ChampionLifeAuth.getSession();
    if (session?.user?.id !== user.id) throw new Error('Account changed during sign-in');
    // User-editable metadata is only a section ID. Never treat it as a grant or a URL.
    return links.find(item => item.id === user.user_metadata?.[preference])?.href ||
      (links.length ? home : target);
  }

  window.StaffSections = { home, preference, available, landing };
})();
