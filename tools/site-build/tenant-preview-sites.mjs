import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { previewCourse } from './tenant-course-content.mjs';
import { renderTenantCourses } from './tenant-courses.mjs';
import { renderTenantHome, renderTenantPage } from './tenant-page.mjs';
import { renderTenantQuickGiving, validateTenantQuickGiving } from './tenant-quick-giving.mjs';
import { renderTenantSermonNotes, renderTenantWatch, validateTenantWatch } from './tenant-watch.mjs';

export const tenantSitesPath = 'config/platform/tenant-preview-sites.json';
const repository = fileURLToPath(new URL('../../', import.meta.url));
const catalog = new Map([[previewCourse.slug, previewCourse]]);
const siteKeys = new Set(['slug', 'name', 'kind', 'brandColor', 'givingLabel', 'courseSlugs', 'watch', 'quickGiving', 'partnerContent']);

export function isTenantSlug(slug) {
  return typeof slug === 'string' && slug.length <= 63 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

function validLabel(value, limit) {
  return typeof value === 'string' && value.length > 0 && value.length <= limit && value === value.trim();
}

function validPartnerEntries(entries, limit) {
  return Array.isArray(entries) && entries.length <= limit &&
    entries.every(entry => entry && Object.keys(entry).length === 3 && isTenantSlug(entry.id) &&
      validLabel(entry.title, 150) && validLabel(entry.approval, 150)) &&
    new Set(entries.map(entry => entry.id)).size === entries.length;
}

function validPartnerContent(config) {
  return config && Object.keys(config).length === 4 && config.videoCourse === 'getting-a-grip-on-the-basics' &&
    validPartnerEntries(config.studies, 5) && validPartnerEntries(config.books, 5) &&
    Array.isArray(config.valueAdds) && new Set(config.valueAdds).size === config.valueAdds.length &&
    config.valueAdds.every(key => ['prayer-zoom', 'prayer-covering', 'fruit-report'].includes(key));
}

export async function readTenantPreviewSites(root = repository) {
  const records = JSON.parse(await readFile(path.join(root, tenantSitesPath), 'utf8'));
  if (!Array.isArray(records) || !records.length) throw new Error('Tenant preview requires at least one site configuration.');
  const sites = new Map();
  for (const record of records) {
    if (!record || Object.keys(record).some(key => !siteKeys.has(key)) ||
        !isTenantSlug(record.slug) || sites.has(record.slug) || !validLabel(record.name, 150) ||
        !['church', 'ministry'].includes(record.kind) || !/^#[0-9a-f]{6}$/.test(record.brandColor) ||
        !validLabel(record.givingLabel, 100) || !Array.isArray(record.courseSlugs) ||
        new Set(record.courseSlugs).size !== record.courseSlugs.length ||
        !record.courseSlugs.every(slug => catalog.has(slug)) ||
        (Object.hasOwn(record, 'partnerContent') && !validPartnerContent(record.partnerContent))) {
      throw new Error('Invalid or duplicate tenant preview site configuration.');
    }
    validateTenantQuickGiving(record.quickGiving);
    const { courseSlugs, ...site } = record;
    sites.set(site.slug, {
      ...site, watch: validateTenantWatch(site.watch), courses: courseSlugs.map(slug => catalog.get(slug))
    });
  }
  return sites;
}

export function renderTenantPreviewSites(sites, partnerShell) {
  const pages = new Map();
  for (const tenant of sites.values()) {
    const base = `tenants/${tenant.slug}`;
    pages.set(`${base}/index.html`, renderTenantHome(tenant));
    if (tenant.partnerContent && partnerShell) {
      const config = JSON.stringify({ slug: tenant.slug, ...tenant.partnerContent }).replaceAll('<', '\\u003c');
      pages.set(`${base}/partner-platform.html`, partnerShell.replace('</head>', `  <link rel="stylesheet" href="/assets/css/partner-book-study.css">
  <link rel="stylesheet" href="/assets/css/partner-value-adds.css">
  <script type="application/json" id="partner-preview-config">${config}</script>
</head>`));
    }
    pages.set(`${base}/courses.html`, renderTenantCourses(tenant));
    pages.set(`${base}/watch.html`, renderTenantWatch(tenant));
    pages.set(`${base}/sermon-notes.html`, renderTenantSermonNotes(tenant));
    pages.set(`${base}/give.html`, renderTenantPage(tenant, {
      title: 'Quick Giving', active: 'give', content: renderTenantQuickGiving(tenant),
      styles: ['/assets/css/tenant-quick-giving.css']
    }));
  }
  return pages;
}

export async function writeTenantPreviewSites(output, pages) {
  for (const [file, html] of pages) {
    const destination = path.join(output, file);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, html);
  }
}
