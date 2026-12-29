import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmod, copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));

function address(user) {
  if (typeof user?.email !== 'string' ||
      !/^classroom-preview-(?:admin|volunteer|parent|event-parent|uncleared|ordinary|migration|foreign-admin)@example\.test$/.test(user.email)) {
    throw new Error('Use a synthetic Classroom account.');
  }
  return user.email;
}

// Only GoTrue and Mailpit publish HTTP on loopback. No SMTP port is exposed.
// The signed session stays here. The browser harness maps the verified email
// to the matching, pre-seeded classroom identity in its disposable SQL database.
export async function startTestAuth() {
  const project = 'kids-auth-' + randomBytes(8).toString('hex');
  const dir = await mkdtemp(join(tmpdir(), project));
  const env = {
    ...process.env,
    TENANT_EMAIL_FIXTURE_DIR: dir,
    TENANT_EMAIL_AUTH_PORT: '',
    TENANT_EMAIL_MAILPIT_PORT: '',
    TENANT_EMAIL_SITE_ORIGIN: 'https://kids-preview.example.invalid',
    TENANT_EMAIL_JWT_SECRET: randomBytes(32).toString('hex'),
    TENANT_EMAIL_JWT_EXP: '3600',
    TENANT_EMAIL_CONFIRMATION_SUBJECT: 'Kids test code',
    TENANT_EMAIL_MAGIC_LINK_SUBJECT: 'Kids test code',
    TENANT_EMAIL_INVITE_SUBJECT: 'Unused',
    TENANT_EMAIL_RECOVERY_SUBJECT: 'Unused',
  };
  function compose(...args) {
    const result = spawnSync('docker', ['compose', '--project-name', project,
      '--file', 'tenant-auth-email.compose.yml', '--file', 'classroom-preview-auth.compose.yml', ...args],
    { cwd: fixtures, env, encoding: 'utf8', timeout: 180000 });
    if (result.status !== 0) throw new Error('Classroom Auth Docker Compose failed during ' + args[0]);
    return result.stdout.trim();
  }

  function endpoint(service, port) {
    const host = compose('port', service, port);
    if (!/^127\.0\.0\.1:\d+$/.test(host)) throw new Error('Expected a loopback test service.');
    return 'http://' + host;
  }

  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    try {
      compose('down', '--volumes', '--timeout', '3');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  async function request(url, body, token) {
    if (closed) throw new Error('Test sign-in has stopped.');
    const response = await fetch(url, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: JSON.stringify(body),
    });
    if (url.endsWith('/verify') && [400, 403, 422].includes(response.status)) return null;
    if (!response.ok) throw new Error('Test sign-in request ' + new URL(url).pathname + ' failed with HTTP ' + response.status);
    return response.json();
  }

  async function waitFor(label, read) {
    const deadline = Date.now() + 30000;
    do {
      const value = await read();
      if (value) return value;
      await delay(150);
    } while (Date.now() < deadline);
    throw new Error('Timed out waiting for ' + label);
  }

  try {
    await mkdir(join(dir, 'templates'), { mode: 0o755 });
    await copyFile(join(fixtures, 'tenant-auth-email-db.sql'), join(dir, 'database.sql'));
    await chmod(join(dir, 'database.sql'), 0o644);
    await writeFile(join(dir, 'templates', 'code.html'), '<p>Kids test code: {{ .Token }}</p>');
    await chmod(join(dir, 'templates', 'code.html'), 0o644);
    await chmod(join(dir, 'templates'), 0o755);
    compose('up', '--detach');
    const auth = endpoint('auth', '9999');
    const inbox = endpoint('mailpit', '8025') + '/api/v1';
    await waitFor('GoTrue', () => request(auth + '/health').catch(() => false));
    const messages = async () => (await request(inbox + '/messages')).messages;
    await waitFor('Mailpit', () => messages().catch(() => false));
    const nextRequest = new Map();

    async function begin(user) {
      const email = address(user);
      // An earlier message for the same teacher must never fill the next form.
      const remaining = (nextRequest.get(email) || 0) - Date.now();
      if (remaining > 0) await delay(remaining);
      const previous = new Set((await messages()).map(item => item.ID));
      await request(auth + '/otp', { email, create_user: true });
      nextRequest.set(email, Date.now() + 1200);
      const incoming = await waitFor('a fresh local sign-in email', async () =>
        (await messages()).find(item => !previous.has(item.ID) && item.To?.length === 1 && item.To[0].Address === email));
      const message = await request(inbox + '/message/' + encodeURIComponent(incoming.ID));
      const code = /Kids test code: (\d{6})<\/p>/.exec(message.HTML)?.[1];
      if (!code) throw new Error('Missing sign-in code from the local test inbox.');
      return code;
    }

    async function verify(user, code) {
      const email = address(user);
      if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return false;
      const session = await request(auth + '/verify', { email, token: code, type: 'email' });
      if (!session?.access_token || session.user?.email !== email) return false;
      const account = await request(auth + '/user', undefined, session.access_token);
      return Boolean(account.id && account.id === session.user.id && account.email === email && account.email_confirmed_at);
    }

    return { begin, verify, close };
  } catch (error) {
    await close();
    throw error;
  }
}
