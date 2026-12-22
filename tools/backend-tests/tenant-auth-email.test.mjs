// Check the files loaded into Auth. The separate mail preview exercises GoTrue delivery.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const release = JSON.parse(read('docs/releases/gp-tenant-auth-email.json'));
const flows = [
  { action: 'magic_link', button: 'Sign in', code: true },
  { action: 'confirmation', button: 'Confirm email', code: true },
  { action: 'invite', button: 'Accept invitation', code: false },
  { action: 'recovery', button: 'Reset password', code: false }
];

for (const { action, button, code } of flows) {
  test(`${action} has both tenant brands and the expected account action`, () => {
    const subject = release.authSettings[`mailer_subjects_${action}`];
    assert.ok(subject?.trim());
    const html = read(release.templateFiles[`mailer_templates_${action}_content`]);
    assert.doesNotMatch(subject + html, /Supabase|GoTrue|\u2014|\.Data\b/i);
    assert.ok(html.includes(`printf "%s${release.finishPaths.sowgo}" .SiteURL`));
    assert.ok(html.includes('eq $redirect $sowgoFinish'));
    assert.ok(html.includes('printf "%s?" $sowgoFinish'));
    const logo = file => `src="${release.canonicalOrigin}/assets/images/${file}"`;
    const header = html.match(/{{ if \$sowgo }}\s*<tr>(.*?){{ else }}(.*?){{ end }}/s);
    assert.ok(header?.[1].includes(logo('sowgo-logo.png')));
    assert.ok(header[1].includes('#e65313'));
    assert.ok(header[2].includes(logo('logo-gold.png')));
    assert.ok(header[2].includes('#252323') && header[2].includes('#d0a650'));
    assert.equal(html.match(/<img\b/g)?.length, 2);
    assert.equal(html.match(/<a\b/g)?.length, 1);
    assert.equal(html.match(/<a href="{{ \.ConfirmationURL }}"[^>]*>([^<]+)<\/a>/)?.[1], button);
    assert.equal(html.split('{{ .Token }}').length - 1, code ? 1 : 0);
    if (code) {
      const style = html.match(/<\/h1>\s*<p[^>]*style="([^"]+)">{{ \.Token }}<\/p>/)?.[1];
      assert.ok(parseFloat(style?.match(/font-size:([\d.]+)px/)?.[1]) >= 32);
      assert.ok(html.indexOf('{{ .Token }}') < html.indexOf('{{ .ConfirmationURL }}'));
      assert.match(html, /Enter this code on the sign-in page, or use the link below/);
    } else {
      assert.match(html, /choose a (new )?password/i);
    }
  });
}
