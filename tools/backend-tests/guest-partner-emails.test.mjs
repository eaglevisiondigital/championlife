import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { JSDOM } from 'jsdom';
import { runGuestPartnerEmailProof } from './guest-partner-emails.mjs';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const native = process.env.TEST_NATIVE_PG === '1';
const proofDir = process.env.GUEST_PARTNER_EMAIL_PROOF_DIR;
const db = native ? await localPostgres() : new PGlite();

try {
  const { emails } = await runGuestPartnerEmailProof({
    db,
    readFile: (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'),
    migrationOrder: nmiMigrationOrder,
    siteOrigin: process.env.GUEST_PARTNER_EMAIL_PROOF_ORIGIN,
    firstVisitVideoPending: Boolean(proofDir)
  });

  for (const { renderedHtml, headline, firstName, links } of emails) {
    const { window } = new JSDOM(renderedHtml);
    try {
      const { document } = window;
      assert.equal(document.querySelector('h1')?.textContent, headline);
      assert.ok([...document.querySelectorAll('p')].some((p) => p.textContent === `Dear ${firstName},`));
      assert.ok(document.body.textContent.includes('Pastor Roddy and Pastor Danielle Shaffer'));
      assert.deepEqual([...document.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]), links);
    } finally {
      window.close();
    }
  }

  if (proofDir) {
    mkdirSync(proofDir, { recursive: true });
    const manifest = emails.map(({ renderedHtml, ...record }) => {
      const path = `${record.kind}.html`;
      writeFileSync(join(proofDir, path), renderedHtml);
      return { ...record, renderedHtml: path };
    });
    writeFileSync(join(proofDir, 'proof.json'), `${JSON.stringify({
      database: native ? 'Disposable PostgreSQL' : 'Disposable PGlite PostgreSQL',
      sourceCommit: process.env.COMMIT_REF || null,
      transport: 'Mock Cloudflare Turnstile and Resend APIs', emails: manifest
    }, null, 2)}\n`);
  }
  console.log(`PASS guest and partner email delivery (${native ? 'native PostgreSQL' : 'PGlite'}): canonical intake, merge fields, provider payloads, links, replay, rollback and legacy delivery.`);
} finally {
  await db.close();
}
