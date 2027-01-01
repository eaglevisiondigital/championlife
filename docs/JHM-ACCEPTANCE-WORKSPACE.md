# Jim Hockaday Ministries acceptance workspace

The workspace has its own loopback build and four routes under `/tenants/jim-hockaday-ministries/`. The usual site builder excludes these files. The pages need the Jim Hockaday Ministries acceptance tenant, the communication simulation SQL and the shared staff communication panel. Use only approved synthetic accounts on the isolated GP acceptance project. Never contact Jim.

## Build

The builder accepts only `rypmibgtfdynbxcrdtvc`. Confirm the operator is using the same isolated GP project as the reviewed SQL install. A build never installs SQL, assigns staff or deploys a site.

Set `CONTEXT=jhm-acceptance` and `JHM_ACCEPTANCE_PROJECT=rypmibgtfdynbxcrdtvc`. Supply the matching public browser key through `JHM_ACCEPTANCE_PUBLISHABLE_KEY`. No key is read from another project or committed here. Run `node tools/jhm-acceptance/build.mjs`. Serve the returned output directory only on `127.0.0.1`. Start at the returned prefix. No production fallback, email sign-in, account creation, invitation or payment action is available.

| Route | Acceptance walk |
|---|---|
| `index.html` | Use a reserved synthetic password account. The shared session supplies only that account's approved areas. |
| `people.html` | A named staff fixture needs organization-wide `people.read`. Test search, create and edit with the matching People grants. Try a duplicate and a stale save. Use a reviewed account link and tag administrator to test Partner access. Tag changes require tag read and manage permissions and portal management. |
| Contact messages | From the contact, check the 30-day history. Add `communications.send` and verified channel consent only to the test fixture. Video needs a separate reviewed destination and verified age of at least 20. Verify simulated status, named sender and unchanged delivery count after a manual action, trigger and resend. |
| `partner.html` | A reviewed account link and active Partner tag unlock published Partner Only resources. The GP course table has no tenant ownership column, so the workspace does not load that shared catalog. Confirm that removing the tag closes access on refresh. |
| `giving.html` | Try a custom amount, monthly first and once. The summary stays on this page. It creates no charge, stored card, schedule or receipt. |

## Branding

The ministry name and Partner Only wording are fixed. The neutral acceptance layout is in `tools/jhm-acceptance/theme.css`. Replace that sheet after the look is chosen. The separate `brand.json` accepts an approved, unchanged local logo filename and its reviewed SHA-256 digest. With no verified asset it renders the ministry name as plain text. There is no generated mark and no photography. Do not edit Jim or Erin's photos.

## Local verification

With the three dependencies present, run `TEST_CHROMIUM_EXECUTABLE=/usr/bin/chromium node tools/backend-tests/jhm-workspace.browser.mjs`. Chromium uses a synthetic session, local rendered files and PGlite with the real database functions. The test omits the four tenant and Partner migrations absent from GP. All network requests are intercepted. The test cannot establish that a deployed preview or a hosted sign-in works.
