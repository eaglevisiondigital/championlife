const navigation = [
  ['home', '', 'Home'],
  ['courses', 'courses.html', 'Courses'],
  ['watch', 'watch.html', 'Watch Live'],
  ['notes', 'sermon-notes.html', 'Sermon Notes'],
  ['give', 'give.html', 'Quick Giving']
];

export function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

export function renderTenantPage(tenant, { title, active, content, styles = [], scripts = [], head = '' }) {
  const base = `/tenants/${tenant.slug}/`;
  const name = escapeHtml(tenant.name);
  const items = tenant.partnerContent ? [...navigation, ['partner', 'partner-platform.html', 'Partner Platform']] : navigation;
  const links = items.map(([key, path, label]) => `
        <a href="${base}${path}"${active === key ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>${escapeHtml(title)} | ${name}</title>
  <link rel="stylesheet" href="/assets/css/tenant-preview-site.css">
  ${styles.map(file => `<link rel="stylesheet" href="${file}">`).join('\n  ')}
  ${head}
</head>
<body class="tenant-site" data-tenant-slug="${tenant.slug}" style="--tenant-accent: ${tenant.brandColor}">
  <a class="tenant-skip-link" href="#tenant-main">Skip to content</a>
  <header class="tenant-site-header">
    <div class="tenant-site-header-inner">
      <a class="tenant-wordmark" href="${base}">${name}</a>
      <nav class="tenant-site-nav" aria-label="Main navigation">${links}
      </nav>
    </div>
  </header>
  <main id="tenant-main" tabindex="-1">${content}</main>
  <footer class="tenant-site-footer"><span>${name}</span><span>Global Propel preview</span></footer>
  ${scripts.map(file => `<script type="module" src="${file}"></script>`).join('\n  ')}
</body>
</html>
`;
}

export function renderTenantHome(tenant) {
  const base = `/tenants/${tenant.slug}/`;
  const links = [
    ['courses.html', 'Courses', 'Explore lessons and save your progress on this device.'],
    ['watch.html', 'Watch Live', 'Open the watch page, sermon notes, and Bible.'],
    ['give.html', 'Quick Giving', 'Review suggested donation amounts. Payments are disabled in preview.']
  ];
  if (tenant.partnerContent) links.unshift(['partner-platform.html', 'Partner Platform', 'Open partner courses, books, and resources.']);
  return renderTenantPage(tenant, {
    title: 'Home', active: 'home', content: `
    <section class="tenant-home-hero"><h1>${escapeHtml(tenant.name)}</h1></section>
    <div class="tenant-home-links">${links.map(([path, title, description]) => `
      <a href="${base}${path}">
        <h2>${title} <span aria-hidden="true">&rarr;</span></h2>
        <p>${description}</p>
      </a>`).join('')}
    </div>`
  });
}
