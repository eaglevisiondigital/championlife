import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const project = 'exdocjbmylgxssanymjk';
const endpoint = `https://api.supabase.com/v1/projects/${project}/config/auth`;
const origin = 'https://championlifefwb.com';
const finish = '/account/champion-life/finish';
const actions = ['invite', 'recovery', 'confirmation', 'magic_link'];
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const release = JSON.parse(read('docs/releases/gp-tenant-auth-email.json'));

// Only reviewed repository files can supply a patch. Never merge a provider response into it.
export function emailPatch() {
  if (release.canonicalOrigin !== origin || release.finishPaths.championLife !== finish ||
      release.finishPaths.sowgo !== finish + '/sowgo' ||
      Object.keys(release.authSettings).length !== actions.length ||
      Object.keys(release.templateFiles).length !== actions.length) {
    throw new Error('Check the Auth email release manifest.');
  }
  const patch = {};
  for (const action of actions) {
    const subject = `mailer_subjects_${action}`;
    const template = `mailer_templates_${action}_content`;
    const path = `supabase/templates/tenant-${action.replace('_', '-')}.html`;
    const value = release.authSettings[subject];
    if (typeof value !== 'string' || !value.trim() || /[\r\n]/.test(value) ||
        release.templateFiles[template] !== path) {
      throw new Error('Check the Auth email subject and template file.');
    }
    patch[subject] = value;
    patch[template] = read(path);
    if (!patch[template].includes('{{ .ConfirmationURL }}')) {
      throw new Error('The Auth email template needs its provider link.');
    }
  }
  return patch;
}

const flag = value => value === true ? 'enabled' : value === false ? 'disabled' : 'unknown';
function limit(value) {
  if (value === null || value === 0 || value === '' || value === '0' || value === '0s') return 'unset';
  if (typeof value === 'number' && value > 0) return 'set';
  if (typeof value === 'string' && /^(?:\d+|(?:\d+(?:\.\d+)?(?:h|m|s|ms|us|µs|ns))+)$/.test(value)) {
    return /[1-9]/.test(value) ? 'set' : 'unset';
  }
  return 'unknown';
}

export function compareAuth(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid Auth configuration.');
  const fields = {};
  for (const [key, value] of Object.entries(emailPatch())) {
    fields[key] = !Object.hasOwn(config, key) ? 'missing' : config[key] === value ? 'match' : 'different';
  }
  const siteMatches = config.site_url === origin;
  const entries = typeof config.uri_allow_list === 'string'
    ? config.uri_allow_list.split(',').map(entry => entry.trim()) : null;
  // The pinned GoTrue rule accepts the Site URL origin with or without a query.
  // Literal allow-list membership is separate. Do not guess how globs match.
  const callbacks = {};
  for (const path of [finish, finish + '/sowgo']) {
    callbacks[path] = {
      sameOriginWithQuery: siteMatches,
      exactAllowListEntry: entries?.includes(origin + path) ?? null,
    };
  }
  return {
    project,
    matches: siteMatches && Object.values(fields).every(status => status === 'match'),
    siteMatches, callbacks, fields,
    sessions: {
      timebox: limit(config.sessions_timebox),
      inactivityTimeout: limit(config.sessions_inactivity_timeout),
      singlePerUser: flag(config.sessions_single_per_user),
    },
    sendEmailHook: flag(config.hook_send_email_enabled),
  };
}

export async function checkProduction(token, request = fetch) {
  if (!token || /\s/.test(token)) throw new Error('Supply SUPABASE_ACCESS_TOKEN through the operator environment.');
  let response;
  try {
    response = await request(endpoint, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
  } catch {
    throw new Error('Could not read the production Auth configuration.');
  }
  if (!response.ok) throw new Error('The production Auth configuration request was refused.');
  try {
    return compareAuth(await response.json());
  } catch {
    throw new Error('Could not compare the production Auth configuration with the release.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [mode, ...extra] = process.argv.slice(2);
    if (extra.length || !['--check', '--export-patch'].includes(mode)) {
      throw new Error('Use --check or --export-patch alone.');
    }
    const result = mode === '--check' ? await checkProduction(process.env.SUPABASE_ACCESS_TOKEN) : emailPatch();
    console.log(JSON.stringify(result, null, 2));
    if (mode === '--check' && !result.matches) process.exitCode = 2;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
