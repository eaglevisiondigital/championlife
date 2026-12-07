import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createSandboxDriver } from './sandbox-driver.mjs';
import { readJson, runSandbox, validateApproval, verifyEvidence } from './sandbox.mjs';

function table(title, rows) {
  console.log(`# ${title}\n\n| Case | Expected | Actual | Result |\n| --- | --- | --- | --- |`);
  for (const { case: testCase, expected, actual, status } of rows) {
    console.log(`| ${testCase} | ${expected} | ${actual} | ${status} |`);
  }
}

async function approvedRun(approvalFile, sourceFile) {
  const approval = await readJson(approvalFile);
  validateApproval(approval);
  if (!sourceFile || sourceFile.startsWith('-') || !sourceFile.endsWith('.mjs')) {
    throw Error('Supply the exact reviewed local sandbox evidence-source module (.mjs).');
  }
  let module;
  try {
    module = await import(pathToFileURL(resolve(sourceFile)).href);
  } catch {
    throw Error('Could not open the reviewed sandbox evidence-source module.');
  }
  const driver = createSandboxDriver(module.sandboxSources);
  return runSandbox(approval, driver);
}

const [mode, file, sourceFile] = process.argv.slice(2);
try {
  if (mode === 'plan') {
    const { emptyRun } = await import('./sandbox-fixture.mjs');
    table('Genuine sandbox results pending', verifyEvidence(emptyRun));
    console.log('\nHOLD until the reviewed candidate, dedicated gateway and all four sandbox routes are verified under DT GO.');
  } else {
    let evidence;
    if (mode === 'fixture' || mode === 'fixture-evidence' || mode === 'fixture-settlement') {
      const { createFixtureEvidence } = await import('./sandbox-fixture.mjs');
      evidence = await createFixtureEvidence();
    } else if (mode === 'verify') {
      evidence = await readJson(file);
    } else if (mode === 'run') {
      evidence = await approvedRun(file, sourceFile);
    } else {
      throw Error('Usage: node check.mjs plan|fixture|fixture-evidence|fixture-settlement|verify <evidence.json>|run <approval.json> <reviewed-sources.mjs>');
    }

    const rows = verifyEvidence(evidence);
    if (mode === 'fixture-evidence') {
      console.log(JSON.stringify(evidence, null, 2));
    } else if (mode === 'fixture-settlement') {
      const { fixtureSettlementEvidence } = await import('./sandbox-fixture.mjs');
      console.log(JSON.stringify(fixtureSettlementEvidence(evidence), null, 2));
    } else {
      const title = evidence.evidence_mode === 'synthetic_fixture'
        ? 'Synthetic fixture evidence' : 'NMI sandbox evidence supplied for verification';
      table(title, rows);
    }
    if (!rows.every(row => row.status === 'PASS')) process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Invalid JSON input.' : error.message);
  process.exitCode = 1;
}
