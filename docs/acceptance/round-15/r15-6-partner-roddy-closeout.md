# R15-6 Partner Platform, Roddy and Netlify package close-out

GitHub main was `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` for this verification. GitHub read back the Partner build at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, R14-7 at `d518db35932fc90190b4b9932b43c6716675babd`, and R14-8 at `a30b09a3eb97ecb8c4036332af064c2a4ca75f64`. Partner's application and test tree matched the build at the R14-7 evidence head. Netlify returned production deploy `6b0c4de11dd24fb07cc5c9ef`, ready and current. [Main][main] · [Partner build][partner-build] · [R14-7 record][partner-r14] · [R14-8 record][roddy-r14] · [Production deploy][production]

## Round 14 establishment and current boundary

The Round 11 record states DT approved the two immutable Netlify hosts, SowGo and package-manager destinations at 20:21 CST on November 29. The enforced proxy policy did not change. Round 13 records DT clearing the new card at 22:41 CST, with `championlifefwb.com` added. Confirmation returned “The confirmation did not complete. No settings changed.” R14-4 attempted the exact restricted scope with the package-manager preset and received `INVALID_ARGUMENT`, “Could not verify the selected instance. No settings changed.” Its readback was current, restricted and enforced, with an empty custom-host allowlist, and the unresolved confirmation became David item (f). R14-4 supplies the four-step owner procedure. [R14-4 verbatim confirmation and procedure][r14-4]

R14-7 reported `NotFoundException: Project not found` for the historical Supabase project, external CONNECT 403 before Supabase and 17 local tests passed. This is its issued final statement. [R14-7 as committed, including all case receipts and earlier baseline][partner-r14]

> **PP08–PP18 are each NOT ESTABLISHED for current hosted acceptance at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`.** The engineer reached the hosted transport gate and received CONNECT 403. The separate project read returned `NotFoundException: Project not found`. The authenticated Codex Cloud Environment owner owns the exact-host HTTPS access. The Supabase organization and Partner preview owners supply the accepted route, current project and fixture binding, with a reviewed dedicated pin from the Shared Platform build owner if using Gate 0. The R14-7 verification engineer owns the following remaining receipts once the owner dependencies are in place. PP08 and PP15 have historical hosted PASS baselines.

R14-8 ran the canonical local $205 fixture, found extra export fields at the opening source and restored reporting script blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`. It issued its hosted verdict per scope item and closed with this statement. The historical fixture, corrective code, five local `42501` receipts and exact browser or configuration blocks are in the committed record. [R14-8 as committed][roddy-r14]

> The $205 local canonical fixture passed all five scope items with the reviewed correction. Each hosted item stays open after the one-pass retest, with a named platform, managed network or scoped fixture prerequisite before the corresponding acceptance evidence can be captured.

This task's managed environment reported restricted and enforced with the package-manager preset and zero custom destinations at the opening read. Credential-free GETs from this task, with response bodies discarded, returned this output.

```text
GET https://6b0c8ebaae33973bf3155440--championlifechurch.netlify.app/staff-giving-pastor.html
curl: (56) CONNECT tunnel failed, response 403
http=000 connect=403
curl_exit=56
GET https://6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app/staff-giving-pastor.html
curl: (56) CONNECT tunnel failed, response 403
http=000 connect=403
curl_exit=56
GET https://bkbmjisprwmkptywtmih.supabase.co/auth/v1/health
curl: (56) CONNECT tunnel failed, response 403
http=000 connect=403
curl_exit=56
```

The same status and CONNECT codes came from separate root-path preflights for both immutable hosts, `sowgo.org` and `championlifefwb.com`. The CONNECT failure precedes the origin response. The Codex Cloud Environment owner owns enforced access for the already approved destinations. The Partner and Roddy backend route requires a separate owner-confirmed isolated host before requesting any new scope. The historical Supabase ref is outside the four-host approval and appears in the shared builder's denylist. [R14-4 preview procedure][r14-4] · [Gate 0 pins][pins]

The connected Supabase project read for `bkbmjisprwmkptywtmih` returned `{"error":{"name":"NotFoundException","message":"Project not found"}}` and `INVALID_ARGUMENT`. The current connector's visible inventory had 12 projects, with zero matching refs or Partner or Roddy named projects. This confirms R14-7's owned project record gap. The original Supabase organization administrator supplies the current project or branch ref, lifecycle and authorized preview operator access. If replaced, that owner supplies the authoritative isolated mapping and a receipt for migration `20261129160458`. The Partner preview release owner supplies the accepted application route and fixture binding. If that route uses Gate 0, the Shared Platform build owner supplies a reviewed dedicated branch pin. [R14-7 project diagnosis][partner-r14] · [Current Gate 0 pins][pins]

## Partner PP08–PP18 final hosted statement

**PP08–PP18 are each NOT PROVEN hosted on `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`.** The ordered run stopped at the HTTPS health gate before any case action. PP08 and PP15 retain the historical hosted baselines in the case definitions. The fresh local prerequisite ran `node --test tools/backend-tests/partner-platform-preview.test.mjs tools/backend-tests/partner-platform-preview.dom.mjs` at the verified build head, with system Chromium and HLS.js 1.6.13. [Partner build][partner-build] · [Authoritative case definitions][partner-cases]

```text
✔ PP11 local: same-name tags and dual links do not cross tenants
✔ local Chromium: preview opens PDF, MP4 and HLS, loads course and registers
✔ local Chromium: ordinary staff create, upload, edit lessons and publish for participants
ℹ tests 17
ℹ pass 17
ℹ fail 0
ℹ skipped 0
```

### One-pass Partner hosted procedure

1. **Reach the transport boundary.** From the authorized acceptance runner, GET `https://<owner-confirmed-project-ref>.supabase.co/auth/v1/health` and the release owner's accepted app URL. Use the configured proxy and record the ref, final HTTP status, CONNECT status and exit. The supplied historical ref is `bkbmjisprwmkptywtmih`. The Round 15 dry-run stopped at this step with the exact output above. The Supabase organization and acceptance environment owners resolve the project identity and secure exact-host egress. An app response is due before sending an authenticated request.
2. **Bind the build and migrated project.** The release owner records the immutable app build for `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, an accepted route corresponding to `/tools/partner-platform-preview/?tenant=<fixture-slug>`, the established backend project ref, migration `20261129160458`, and private bucket `partner-platform-preview-private`. The preview operator binds `PARTNER_PREVIEW_SUPABASE_URL`, `PARTNER_PREVIEW_PUBLISHABLE_KEY` and the server-only `PARTNER_PREVIEW_STORAGE_KEY` through the approved environment. The receipt includes the origin, artifact, migration and private bucket flag.
3. **Bind the synthetic fixtures.** The fixture owner supplies the A and B tenant slugs and IDs, each selected area designation and ID, required tags and IDs, linked fixture Persons, the `A_TAGGED`, `B_TAGGED`, `A_UNTAGGED`, `B_UNTAGGED`, `A_DUAL_LINKED`, `B_DUAL_LINKED` and `A_STAFF` sessions, and the restoration baseline. Read both tenants' same-name but distinct tag IDs, each tenant's draft and published controls, known private PDF, MP4 and HLS fixtures and digests, resource, course and event IDs, plus Auth, relationship and workflow baseline counts. Record only fixture labels and the minimum sanitized evidence.
4. **Run the cases in order.** The acceptance engineer records app and hosted data results for each approved fixture action below, using matched positive controls. Record UTC, immutable build and ref, case ID, fixture label, and the exact result or sanitized row counts. Record before and after for authorized disposable state changes.
5. **Restore and grade.** The fixture owner restores disposable assignments, Person links, publication and designation, and reconciles the event relationship and baseline counts. The acceptance engineer attaches restoration evidence and one separate hosted verdict per item.

| Item | Hosted verdict | Remaining receipt and responsible owner |
| --- | --- | --- |
| PP08 | NOT PROVEN | Acceptance engineer records anonymous bucket and exact object denials. Preview owner supplies the private flag and matching positive PDF and MP4 digests for the same objects. |
| PP09 | NOT PROVEN | Acceptance engineer records that each tagged and linked A and B fixture reaches its own configured designation and published rows in the accepted app and hosted data. |
| PP10 | NOT PROVEN | Acceptance engineer records denial or scoped empty results for `A_UNTAGGED` in A and `B_UNTAGGED` in B against the same tagged controls. |
| PP11 | NOT PROVEN | Acceptance engineer records four app and data decisions. `A_DUAL_LINKED` is admitted to A and denied B, and `B_DUAL_LINKED` is admitted to B and denied A. Record each tenant's distinct ID for the same-name tag. |
| PP12 | NOT PROVEN | Acceptance engineer records that `A_STAFF` can manage an A draft and is denied A participant access, with a tagged positive control. |
| PP13 | NOT PROVEN | Acceptance engineer records the approved file digests through normal app content and untagged and other-tenant denials for the same files. Preview owner verifies the private storage controls. |
| PP14 | NOT PROVEN | Fixture owner removes and restores a disposable tag. Acceptance engineer records before, after and restored app, data and protected content decisions in the same session and the disposition of any previously used application link. |
| PP15 | NOT PROVEN | Fixture owner revokes and restores a synthetic Person link. Acceptance engineer records the unchanged session's before, after and restored decisions and denial when the participant attempts a change outside its authority. |
| PP16 | NOT PROVEN | Fixture owner approves draft publication and restoration. Acceptance engineer records both tenant views at each stage, and each tenant's own and reciprocal foreign-tenant video, HLS and course outcomes. |
| PP17 | NOT PROVEN | Acceptance engineer records two attempts by the same linked fixture Person through normal registration. Preview operator verifies one stable event relationship and an unchanged synthetic Auth count. |
| PP18 | NOT PROVEN | Acceptance engineer records the two configured designations and tag rules. Preview operator verifies that workflow flags are off and counts match their baseline after the test action. |

## Roddy final hosted close-out

The five scope items below and the five restricted RPC receipts are **NOT PROVEN hosted**. Netlify site `2b2af9ba-7001-4e96-9aef-44f012cc4397` has the historical ready, unpublished Roddy deploy `6ad1c90586423e355100bf83` at `764da6988eff29ffcb56564e0ba890c431b2932f`. That historical deployment uses a different fixture and predates the corrected script. Checkout preview `6b0c8ebaae33973bf3155440` is ready and unpublished at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. Its reports blob is `c27c640a9098bc2053f0066731052f1868fec5c0`, also the main blob. Netlify returned “Failed to fetch API: 404” for `6b0c22ecd8ca064a7ef8ff5`. Ready SowGo deploy `6b0d6b934ca9d250a75ceb0c` at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` carries the SowGo preview source. The checked deploys provide no source binding for the corrected Roddy artifact. [Historical Roddy deploy][historical-roddy] · [Checkout deploy][checkout] · [SowGo deploy][sowgo] · [Corrected source][roddy-fix]

A local branch-deploy build at main using the handoff branch selection returned `files=511 context=branch-deploy backend=blocked leadership_route_present=false`. The Platform preview owner needs a reviewed dedicated route manifest and an approved isolated backend pin for a corrected immutable deployment. The corrected R14-8 branch remains retrievable. Fresh local `npm --prefix tools/backend-tests run test:giving-reports` at that exact correction exited 0 with `129 GIV-2B database/security checks passed` and `292 GIV-2B DOM/accessibility checks passed`, including `PASS reports-only leadership export stays on summary with a donor report query` and `PASS leadership CSV contains only the fund totals columns and period metadata`. The prior synthetic fixture and exact denials are local evidence from R14-8. [Build selection][builder] · [R14-8 tests and prior local fixture][roddy-r14]

### One-pass Roddy hosted procedure

1. **Bind the deploy and verify reachability.** The Platform preview owner supplies the ready, unpublished immutable deploy ID on site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, source SHA and artifact inventory including `staff-giving-pastor.html` and reviewed script blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`. The owner supplies the separate approved backend ref in build metadata. The environment owner enforces access to the owner-confirmed immutable deploy and isolated backend after destination approval. GET `https://<deploy-id>--championlifechurch.netlify.app/staff-giving-pastor.html` and `https://<approved-project-ref>.supabase.co/auth/v1/health` and record the upstream status or exact transport output. Round 15 dry-run stopped at this step with the tested historical ref and bundle-approved preview hosts returning CONNECT 403. The corrected deploy ID and approved project ref remain unestablished.
2. **Bind the canonical session and period.** Preview Supabase owner supplies the synthetic organization ID, existing scoped fixture Auth ID, current period and hosted comparison baseline through the authorized preview session, with roles permitting `finance.reports.read` and `finance.reports.export`. Read the four aggregate fixture amounts in cents, Main 14000, Youth 3000, Kids 2000 and Outreach 1500, total 20500. Record the actual hosted baseline used.
3. **Capture the scoped dashboard.** Acceptance engineer opens the bound route using that fixture, records the rendered route and date range, the four fund amounts, aggregate $205, and current, prior, difference and percentage. Compare the output with step 2.
4. **Verify the summary export.** Download the dashboard's **Export summary CSV**. Record the filename and safe headings `Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), Net (Minor Units)`. Record the four aggregate tuples and reconcile both amount columns independently to 20500. Inspect the headers and rows for donor, household and last-gift details, and retain only aggregate evidence.
5. **Verify authorization.** Under that same reports-only fixture, run the existing scoped denial cases for donor detail and refund detail via `giving_reports`, refund mutation and merchant configuration via `giving_workspace`, and staff administration via `set_staff_access` using an approved no-change fixture. Record five separate `42501` results with authorization reasons. Inspect visible dashboard and navigation for donor detail, credentials, refund, merchant or staff controls. Record only a denial code or zero-row receipt from the synthetic ledger policy check.
6. **Issue receipts.** Attach the immutable deploy ID and SHA, confirmed fixture labels and selected dates, the aggregate display and export totals, each denial, and a verdict for each row below.

| Scope item | Hosted verdict | Remaining receipt and responsible owner |
| --- | --- | --- |
| Leadership dashboard rendering | NOT PROVEN | Platform preview owner supplies corrected ready deploy and binding, environment owner enables its exact approved hosts, and acceptance engineer records scoped route and view. |
| Giving by fund | NOT PROVEN | Preview Supabase owner supplies the approved fixture. Acceptance engineer records all four rendered fund amounts under that session. |
| Period comparisons | NOT PROVEN | Preview Supabase owner supplies the bound current and prior periods. Acceptance engineer records displayed current, prior, difference and percentage. |
| Fund totals | NOT PROVEN | Acceptance engineer reconciles the four scoped amounts to the fixture's 20500 cents after the deploy and fixture are established. |
| Summary export | NOT PROVEN | Acceptance engineer records the hosted CSV headers and four aggregate rows, reconciles both columns to 20500 and verifies the absence of donor fields. |
| Donor detail, refund detail, refund mutation, merchant configuration, staff administration | NOT PROVEN | Preview Supabase owner supplies the scoped session. Acceptance engineer records five individual `42501` denials and the absence of restricted controls and donor details. |

## Netlify package and GitHub visibility

GitHub reports `eaglevisiondigital/championlife` as **public**, settling the earlier private panel record. [GitHub metadata][repo]

The retained Round 13 archive was recovered from GitHub, matched the Round 4 ZIP byte for byte, and matched a rebuild using the retained builder's original source. The current-main build and original archive were compared in full. The archived manifest records `c50b2eafa66a0de36b643efdb0c263828c6d60e1` as source. Rebuilding current main changes that field only. Netlify returned the isolated project `champion-life-unified-outreach-acceptance` at site `d0881861-fcf6-4b7a-99ce-57802983f986`. Its ready deploy list showed three prior `outreach-gate1` deploy previews and no verified deployment of this package. An apparent variant ID `6b0dba68e01e643072fe97e3` in project metadata returned `Failed to fetch API: 404` for a site-scoped read. The draft upload remains David's session step. [Retained archive][archive] · [Pinned builder][zip-builder] · [Round 4 archive][round4-archive] · [Isolated Netlify project][acceptance]

```text
current_main=34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
archive_bytes=1637959 full_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601
round4_archive_and_pinned_builder_byte_identity=PASS
archive_integrity=PASS ordered_regular_entries=18 manifest_payload_hashes=17/17 main_git_blob_matches=13/13 isolated_controls=PASS
main_compare: matched=17 changed=1 missing=0 manifest_diff=source_only
No errors detected in compressed data of /workspace/work/r15-6-scratch/global-propel-registration-draft.zip.
```

| Ordered ZIP entry | Current-main rebuild comparison |
| --- | --- |
| `_headers` | matched |
| `assets/css/styles-base-20260915.css` | matched |
| `assets/css/styles.css` | matched |
| `assets/images/bessemer-qr.svg` | matched |
| `assets/images/footer-raise-reign-reach.png` | matched |
| `assets/images/king-kind-cover.svg` | matched |
| `assets/images/lockliel-powered-logo.webp` | matched |
| `assets/images/logo-gold.png` | matched |
| `assets/images/sowgo-go-qr.svg` | matched |
| `assets/js/champion-life-auth.js` | matched |
| `assets/js/site.js` | matched |
| `assets/js/supabase-config.js` | matched |
| `bessemer/index.html` | matched |
| `huntsville/es/index.html` | matched |
| `huntsville/index.html` | matched |
| `index.html` | matched |
| `robots.txt` | matched |
| `source-manifest.json` | changed, source SHA only |

### David item (b) · Production-build hold readback

The production deploy readback returned site `2b2af9ba-7001-4e96-9aef-44f012cc4397` and current ready production deploy `6b0c4de11dd24fb07cc5c9ef`, with commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1` in the R14-4 evidence. The project connector omits build settings. Environment GETs to the site API and project deploy settings returned `curl: (56) CONNECT tunnel failed, response 403`, `http=000 connect=403`, exit `56`. David's authenticated Netlify session owns the four-step readback issued by R14-4. [R14-4 verbatim procedure][hold-record]

1. Open Netlify project `championlifechurch`, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, and filter Deploys to Production. Record the live published deploy ID and commit SHA.
2. Open Project configuration → Developer settings → Continuous deployment. Record Build settings and Branches and deploy contexts, including production branch, Deploy Previews status and the current value of any main-only production build suppression control. Record if the control is absent.
3. If the control is unavailable, filter Deploys to Production and Unsuccessful and inspect main candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record the deploy URL, context, full commit SHA and exact skipped-for-`[skip netlify]` reason where present. Record if no matching entry exists.
4. Return the project name, production branch, Deploy Previews status, and suppression control value or matching skip evidence. Include the Production list showing the live deploy and whether a new production build appears, with screen values or log text for unreadable fields.

### David item (c) · Isolated registration draft upload

1. Download the retained ZIP using GitHub's Download raw file control. With Node.js 22.13.0 or later, run `npx --yes netlify-cli@27.20.1 status`. If necessary, authenticate with `npx --yes netlify-cli@27.20.1 login` in David's Netlify session. [Retained ZIP][archive]
2. Open the isolated project and confirm `champion-life-unified-outreach-acceptance` and site `d0881861-fcf6-4b7a-99ce-57802983f986`. [Project Deploys][acceptance]
3. From the download directory, check the exact hash and unpack into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. From that directory, use the explicit draft upload.

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "R13-8 registration acceptance 34b1bdce 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and `logs` from the response. Confirm Ready and draft in Deploys and open the unique deploy URL. If the response lacks an ID or reports an error, check Deploys for the exact message before retrying.
6. Open `/bessemer/`, `/huntsville/` and `/huntsville/es/` on the draft permalink. At desktop and mobile widths verify the form display and language links. Check for `X-Robots-Tag: noindex, nofollow` and `connect-src 'none'`. An optional synthetic submit should render the localized failure and make zero Auth and registration requests. Record the draft ID and all route outcomes and leave the deploy in draft. [R14-4 verbatim upload procedure][upload-record]

[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[partner-build]: https://github.com/eaglevisiondigital/championlife/tree/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview
[partner-r14]: https://github.com/eaglevisiondigital/championlife/blob/d518db35932fc90190b4b9932b43c6716675babd/tools/partner-platform-preview/acceptance/R14-HOSTED-ACCEPTANCE.md
[partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[roddy-r14]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[roddy-fix]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/assets/js/giving-reports.js
[r14-4]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#2-preview-access-confirmation
[hold-record]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#3-production-build-hold-readback
[upload-record]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#4-draft-package-for-site-d0881861-fcf6-4b7a-99ce-57802983f986
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[historical-roddy]: https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83
[checkout]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440
[sowgo]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[pins]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/config/platform/acceptance-targets.json
[builder]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/site-build/build.mjs#L120
[repo]: https://github.com/eaglevisiondigital/championlife
[archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[zip-builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[round4-archive]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[acceptance]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
