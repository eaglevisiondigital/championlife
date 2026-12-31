# GP Kids Check-In completion audit

## Final combined local walkthrough

[20 screens with screenshots](kids-check-in-evidence/Walkthrough.pdf) · [Original screenshots, print jobs and CSV exports](kids-check-in-evidence/captures.zip)

The combined changes in #276, #277 and #280 passed all 20 local workflows. These are the same screens exercised twice. The prior matrix below records the original TEST assessment.

| Run | Passed | Failed | Evidence |
|---|---:|---:|---|
| Managed station with simulated CUPS | 24/24 | 0 | [Results](kids-check-in-evidence/managed.json) |
| Browser print dialog | 24/24 | 0 | [Results](kids-check-in-evidence/dialog.json) |
| Separate Node regressions | 62/62 | 0 | [Log](kids-check-in-evidence/regression.txt) |

Each walk includes the paired label and tag, migration replay, two family pickup checks, walk-in admission and the all-services care list. The first run passed 23/24. Screen 18 now checks the saved value and restored checkbox after the filtered row disappears. A second run caught a screen 19 screenshot selector error. Both final runs completed without API errors. The 62 regressions include 35 disposable PostgreSQL checks. The earlier seven scripts and their 20 checkpoints are separate.

These checks used synthetic accounts, simulated camera and location input and local SQL. Hardware, background phone delivery, external email and original artwork parity remain unproven. Staff review and confirmation remain required. See the combined tree’s docs/KIDS-STATION-PRINT.md for reproduction commands.

## Original TEST baseline

The reference build is [TEST draft #270](https://github.com/eaglevisiondigital/championlife/pull/270) at `1ec85550`. Main at `b65b5a4` lacks the December 28–29 classroom follow-ons, including the parent lesson migration. These results describe the draft and local tests. No remote database installation is inferred. David Fowler retains the production parent migration decision.

## Feature evidence

Done means working in the scoped TEST code with local evidence. Unproven means the stated outcome needs evidence outside these local checks. The ten rows each own one separate test in `tools/backend-tests/classroom-visit.test.mjs` (V). The counts exclude the additional regression suites below.

| Feature | Before | Result and local evidence | Tests |
|---|---|---|---|
| Parents and guardians | Done | V line 23 checks the linked household pickup list and excludes another guardian. Staff intake and trusted adult rules also run in classroom-checkin-participant.test.mjs. | 1/1 |
| Children | Done | V 29 exercises family manager creation, duplicate refusal and another household's denial. See assets/js/family-hub.js addChild and the 20261228192337 family details migration. | 1/1 |
| Secure check-in | Done | V 43 denies a parent the staff action and rejects a duplicate admission. Family self-service precheck is separate in classroom-checkin-family.test.mjs. | 1/1 |
| Authorized checkout | Done | V 92 refuses a blocked adult with the right tag, accepts the trusted adult and prevents repeat release. Wrong-code refusal is in classroom-checkin-participant.test.mjs. The desk must identify the person presenting the tag. | 1/1 |
| Labels | Done for dialog printing. Direct queue submission and status not done | V 50 verifies the receipt, room, code and QR token. [#276](https://github.com/eaglevisiondigital/championlife/pull/276) adds direct submission after review. Physical print quality and scan are unproven. | 1/1 |
| Classroom assignment | Done | V 37 rejects a room at another campus. classroom-checkin-family.test.mjs also checks assignment-only access and revocation before arrival. | 1/1 |
| Attendance | Done | V 83 verifies classroom-only totals, allergy count and live occupancy. V 100 checks the pickup transition. | 1/1 |
| Teacher allergies and notes | Done | V 58 checks the actual teacher_roster action for allergy, emergency, medical and visit notes. The restricted classroom_roster intentionally omits medical notes. See classroom-checkin-staff.js readRoster and classroom-checkin-print.js safetyDetails. | 1/1 |
| Parent notifications | Done for account inbox and email queue. Open-page updates not done | V 74 checks recipient scope, retry deduplication and queued email. [#277](https://github.com/eaglevisiondigital/championlife/pull/277) refreshes visible pages every 15 seconds. Real inbox and physical phone delivery remain unproven. | 1/1 |
| Reporting | Done | V 100 checks historical peak, first family, allergies and daily arrivals after pickup. See 20261228192356_classroom_labels_and_report.sql and classroom-checkin-staff.js renderAttendanceSummary for service rows and CSV. | 1/1 |

## Twenty screens

No original Kids mockup PDF or design files were found in the checked main or TEST trees. This comparison uses the numbered acceptance scripts under tools/backend-tests and the adjusted screen matrix in #270. Its earlier review recorded 16 matches and four gaps. Screen numbers below use that original sequence, as later follow-up notes use different numbers. The reference column gives the suffix and line in classroom-audit-*.mjs. These are source references, not newly executed hosted browser walks. Visual parity remains unproven.

| Screen | Expected behavior | TEST assessment including follow-ons | Reference |
|---|---|---|---|
| 1 | Nearby prompt with children selected | Done in foreground. Android background emulator evidence in #270 and tools/kids-arrival/android/ArrivalAlerts.java. Real devices, force-stop and iOS unproven. | family 20 |
| 2 | Precheck receipt, code and reminders | Done | family 46 |
| 3 | Phone QR at arrival | Done in code. Physical camera unproven. | family 74 |
| 4 | Labels ready before arrival | Done for reviewed jobs and ready timestamp. #276 removes the extra dialog. Fully unattended printing not done. | family 95 |
| 5 | Child profiles, rooms, pickup and care | Done | family 123 |
| 6 | Station and service selection with printer readiness | Done for service locks. #276 adds queue status. Paper and hardware state unproven. | station 29 |
| 7 | Live family lookup | Done | station 48 |
| 8 | Select the adult checking in | Done | station 65 |
| 9 | Select children and eligible rooms | Done | station 79 |
| 10 | New family and care details | Done | station 103 |
| 11 | Edit batch before printing and reprint | Done | station 159 |
| 12 | Tag or manual pickup review | Done | print 141 |
| 13 | Teacher roster and parent contact | Done | roster 59 |
| 14 | Live attendance board | Done | roster 40 |
| 15 | Child label with care markers | Done in code. Stock and color unproven. | print 116 |
| 16 | Separate nameless parent security tag | Done in code. Physical scan unproven. | print 116 |
| 17 | Marked paper roster | Done in code | roster 100 |
| 18 | Four care lists and room copies | Done in code | roster 125, 165 |
| 19 | Mode, printer, service, code, test and reset | #276 adds a named queue per user, church, station and tab. Fully unattended mode and four-digit sample not implemented. | print 24 |
| 20 | Daily report and CSV | Done. Local SQL verified totals. CSV walk recorded in #270. | print 126 |

The review requirement in supabase/migrations/20261210110000_classroom_immediate_label_review.sql checks the reviewing actor against the print claimant. Direct printing preserves that rule. A spooler accepting a job does not establish that paper came out. Only staff confirmation marks it ready. Full codes stay at eight or twelve characters. The four-character suffix on a roster is for comparison only.

## Local verification

Run from tools/backend-tests with the repository dependencies, full Git history, TEST_POSTGRES_BIN pointing to disposable-test PostgreSQL 17 binaries and CHROMIUM_PATH pointing to Chromium. The launcher tests intercept CUPS calls. No real labels or email were sent.

| Suite on the combined local tree | Passed |
|---|---:|
| classroom-visit.test.mjs | 10/10 |
| classroom-station.test.mjs | 5/5 |
| classroom-room-logos.dom.mjs (four existing, one station selection) | 5/5 |
| classroom-notices.dom.mjs | 4/4 |
| classroom-family-brand.dom.mjs | 3/3 |
| classroom-release.test.mjs (fresh and adoption rehearsals in temporary databases) | 35/35 |
| Total Node tests | 62/62 |

Seven additional baseline scripts ran successfully. They use grouped PASS output. The 20 checkpoints are listed separately from Node test counts. The release pack checks its own 19 sources. It does not certify any production migration.

| Script under tools/backend-tests | Passed checkpoints |
|---|---:|
| classroom-checkin-family.test.mjs | 8/8 |
| classroom-checkin-participant.test.mjs | 5/5 |
| classroom-contact-email-worker.test.mjs | 1/1 |
| classroom-pickup-receipt.test.mjs | 1/1 |
| classroom-planning-center-import.test.mjs | 3/3 |
| classroom-platform-events.test.mjs | 1/1 |
| classroom-staff-password.test.mjs | 1/1 |

No deployment, publication, remote install, payment or giving change was performed. The three child PRs are now consolidated into draft #270. The counts above refer to the archived walkthrough. The current CI workflow also runs two new notice regressions covering a failed response during an account change and a rejected request during sign-out.
