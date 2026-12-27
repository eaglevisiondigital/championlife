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

  async function available(organizationId) {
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
    // A member account is bound to one organization. The staff portal can switch organizations.
    const matches = id => id && (!organizationId || id === organizationId);
    const permitted = (...keys) => (staff?.organizations || []).filter(org => matches(org?.id) && keys.every(key =>
      staff.grants?.some(grant => grant.organization_id === org.id &&
        grant.permission === key && !grant.department_ids))).map(org => org.id);
    const has = (...keys) => permitted(...keys).length > 0;
    const review = has('outreach.view', 'finance.read');
    const team = schedules?.teams?.some(row => matches(row.organization_id) && row.team_key);
    const stations = new Set(Array.isArray(rooms) ? rooms.map(row => row?.id).filter(matches) : []);
    const teachers = Array.isArray(classes) ? classes.filter(row => row?.id && matches(row.organization_id)) : [];
    const teacherOnlyIds = [...new Set(teachers.map(row => row.organization_id).filter(id => !stations.has(id)))];
    const organizationIds = [...stations, ...teacherOnlyIds];
    // Full-calendar discovery also returns ordinary members. Check scheduling
    // rights on each calendar, including leaders without a staff-wide grant.
    const calendars = !team && await read('serve_teams_context');
    const calendar = populated(calendars) && (await Promise.all(calendars.filter(org => matches(org?.id)).map(async org => {
      const snapshot = await read('serve_teams', { p_org: org.id, p_action: 'snapshot', p_payload: {} });
      return snapshot?.can_admin === true || snapshot?.teams?.some(row => row.can_schedule === true) ? org.id : null;
    }))).find(Boolean);
    const visible = {
      people: has('people.read') || has('staff.manage'),
      classroom: organizationIds.length > 0,
      registration: populated(campaigns),
      volunteers: populated(applications),
      dream: has('courses.manage'),
      serve: team || calendar,
      financial: review,
      partners: review,
      guests: Array.isArray(guests) && guests.some(row => matches(row?.id)),
    };
    return sections.filter(item => visible[item.id]).map(item => {
      if (item.id === 'people') {
        const organizationIds = [...new Set([...permitted('people.read'), ...permitted('staff.manage')])];
        const sowgo = staff.organizations.find(org => org.slug === 'sowgo' && organizationIds.includes(org.id));
        return { ...item, organizationIds, sowgoId: sowgo?.id };
      }
      if (item.id === 'partners' || item.id === 'financial') {
        return { ...item, organizationIds: permitted('outreach.view', 'finance.read') };
      }
      if (item.id === 'registration') return { ...item, campaignIds: campaigns.filter(row => !row?.organization_id || matches(row.organization_id)).map(row => row?.id).filter(Boolean) };
      if (item.id === 'classroom') return {
        ...item, organizationIds, teacherOnlyIds, stationIds: [...stations],
        adminIds: Array.isArray(rooms) ? rooms.filter(row => row?.id && row.role === 'admin').map(row => row.id) : [],
        teacherIds: [...new Set(teachers.map(row => row.organization_id))]
      };
      if (item.id === 'serve' && team) return {
        ...item, href: item.href + '?schedule=team',
        teamOrganizationIds: schedules.teams.filter(row => row?.team_key).map(row => row.organization_id),
        youthOrganizationIds: schedules.teams.filter(row => row?.team_key === 'youth').map(row => row.organization_id)
      };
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

  const icons = {
    menu: 'M3 6h18M3 12h18M3 18h18',
    close: 'M5 5l14 14M5 19 19 5',
    more: 'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h6v6h-6z',
    home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
    people: 'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M16 3a4 4 0 0 1 0 7m1 4a5 5 0 0 1 4 5',
    classroom: 'M8 5H4v16h16V5h-4M8 3h8v4H8zM8 14l3 3 5-6',
    registration: 'M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4zM14 5v2m0 4v2m0 4v2',
    volunteers: 'M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6Z',
    dream: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    serve: 'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M7 15h2m4 0h4',
    financial: 'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
    partners: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
    guests: 'M3 20a7 7 0 0 1 14 0M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m9-4v6m-3-3h6',
  };

  function node(tag, text, attrs = {}) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    for (const [name, value] of Object.entries(attrs)) item.setAttribute(name, value);
    return item;
  }

  function icon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', icons[id] || icons.home);
    svg.append(path);
    return svg;
  }

  function brandImages(brand) {
    const images = node('span', '', { class: 'portal-brand' });
    const logo = (file, alt) => images.append(node('img', '', { src: '/assets/images/' + file, alt }));
    if (brand === 'youth') {
      images.append(node('img', '', {
        src: '/brand-assets/champion-life/youth/champion-youth-logo.jpg', alt: 'Champion Youth'
      }));
    } else if (brand === 'kids') {
      images.append(node('img', '', {
        src: '/brand-assets/champion-life/kids/champion-kids-logo-crown-color.jpg', alt: 'Champion Kids'
      }));
    } else if (brand === 'sowgo') logo('sowgo-logo-light.png', 'SowGo');
    else logo('logo-gold.png', 'Champion Life');
    return images;
  }

  // Both menus are native dialogs so focus stays inside and Escape returns to the opener.
  function navigation({ groups, active, actions, current, prefix }) {
    const menu = node('button', 'Menu', { type: 'button', class: 'portal-menu' });
    menu.prepend(icon('menu'));
    function dialog(opener, title, type) {
      const panel = node('dialog', '', { class: 'portal-' + type, id: prefix + '-' + type, 'aria-label': title });
      const heading = node('header');
      const close = node('button', '', { type: 'button', 'aria-label': 'Close ' + title });
      close.append(icon('close'));
      heading.append(close, node('strong', title));
      panel.append(heading);
      opener.setAttribute('aria-haspopup', 'dialog');
      opener.setAttribute('aria-controls', panel.id);
      opener.onclick = () => panel.showModal();
      close.onclick = () => panel.close();
      panel.addEventListener('click', event => {
        if (event.target.closest('a')) panel.close();
        if (event.target !== panel) return;
        const box = panel.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) panel.close();
      });
      return panel;
    }

    function link(item, selected, compact = false) {
      const anchor = node('a', '', { href: item.href });
      anchor.append(icon(item.icon || item.id), node('span', compact && item.short || item.label));
      if (selected) anchor.setAttribute('aria-current', 'page');
      return anchor;
    }

    const drawer = dialog(menu, 'Menu', 'drawer');
    const links = node('nav', '', { id: prefix + '-links', 'aria-label': 'Sections' });
    for (const group of groups) links.append(link(group, group.id === active.id));
    drawer.append(links);
    const dock = node('nav', '', { id: prefix + '-dock', class: 'portal-dock', 'aria-label': active.label + ' shortcuts' });
    const row = node('div');
    dock.append(row);
    for (const item of actions.slice(0, 4)) row.append(link(item, item.id === current, true));
    const panels = [drawer, dock];
    if (actions.length > 4) {
      const more = node('button', '', { type: 'button' });
      more.append(icon('more'), node('span', 'More'));
      row.append(more);
      const extra = dialog(more, active.label + ' shortcuts', 'more');
      for (const item of actions.slice(4)) {
        const selected = item.id === current;
        if (selected) more.classList.add('is-current');
        extra.append(link(item, selected));
      }
      panels.push(extra);
    }
    return { menu, drawer, links, dock, panels };
  }

  window.StaffSections = { home, preference, available, landing, node, icon, brandImages, navigation };
})();
