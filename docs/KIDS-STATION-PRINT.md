# Kids label station rehearsal

Use a supervised TEST desk with synthetic families. The default browser path keeps the print dialog. A dedicated Chromium window can send reviewed labels to a named CUPS queue without another dialog. No web service or printer credentials are added to the site.

On a local workstation with Node, the backend-tests Playwright dependencies and Chromium, and CUPS lp and lpstat available, run from tools/backend-tests with the approved TEST page URL and approved local queue names.

```sh
node classroom-station.mjs "$TEST_STAFF_URL" KidsDesk
```

Use the exact /staff-classroom-check-in.html path over HTTPS or loopback. Use a trusted workstation and queue with restricted access and job retention disabled. Labels contain private information. Keep the desk attended and collect all outputs.

1. Choose the volunteer station and service. Select the label printer in the desk or tag settings. Selection lasts for that tab, user, church and station. Choose browser printing to disconnect.
2. Check the queue and print a test label. Verify 4 × 2¼ inch stock, margins, color markers and QR scan. Queue availability means CUPS accepts jobs. It cannot prove paper, toner or hardware readiness.
3. Review app batches before printing. The station sends a PDF from memory after the existing print action. Roster copies still use the browser dialog. Check the physical output before marking labels printed. Verify the parent receives the ready time and the desk still requires arrival confirmation.
4. If submission is uncertain, inspect the queue and collect or cancel stray labels before retrying. No automatic retry or fallback prints a second copy.

Run the synthetic checks from tools/backend-tests with `node classroom-station.test.mjs` and `node classroom-room-logos.dom.mjs`. Set CHROMIUM_PATH for an existing Chromium executable. The browser checks use a simulated spooler and never submit to a real printer.

## Local 20-screen walkthrough

Use a local build with the remote backend blocked, the backend-tests dependencies, Chromium, Poppler and full Git history. The following commands run from the repository root. The build flags select the same Kids files as the review workflow. They only generate dist locally. Leave CLASSROOM_PREVIEW_URL and CLASSROOM_PREVIEW_ALIAS unset.

```sh
CONTEXT=deploy-preview NETLIFY=true \
  DEPLOY_PRIME_URL=https://deploy-preview-218--championlifechurch.netlify.app \
  HEAD=codex/kids-tag-scan-mockup-audit node tools/site-build/build.mjs
mkdir -p /tmp/kids-managed /tmp/kids-dialog
TEST_CHROMIUM_BIN=/usr/bin/chromium CLASSROOM_PROOF_OUTPUT=/tmp/kids-managed/walk.json \
  node tools/backend-tests/classroom-checkin-preview.browser.mjs --mockups --managed-station
TEST_CHROMIUM_BIN=/usr/bin/chromium CLASSROOM_PROOF_OUTPUT=/tmp/kids-dialog/walk.json \
  node tools/backend-tests/classroom-checkin-preview.browser.mjs --mockups
```

Both walks start fresh disposable PGlite fixtures and use synthetic sign-ins. The managed variant attaches the station binding only to loopback staff pages and replaces the CUPS commands with an in-memory queue. It verifies direct PDF submission, automatic queue recovery, label preview, saved selection, and receipt confirmation. The visible queue status refreshes every ten seconds. The parent inbox check waits for a teacher request without reloading. The dialog variant captures ordinary browser print output. Both walks exercise the same enrollment, pickup and reporting rules. A physical printer is never invoked.

The JSON contains 24 checks for the original 20 screens. Screens 15 and 16 share a single two-page job. The other checks cover prerequisite replay, two family pickup scenarios, a walk-in and the all-services list. Review every verdict and any proofError. The PDFs are the browser output for screens 15–17.
