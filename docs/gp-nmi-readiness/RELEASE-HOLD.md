# GP Giving release hold · 17 December 2026

**HOLD.** Keep [#237](https://github.com/eaglevisiondigital/championlife/pull/237) draft and unmerged. GiveHub continues to handle public giving and existing recurring gifts. David alone can authorize a switch. The acceptance preview, its credentials and its synthetic routes must never be promoted to production.

The [round 2 TEST plan](ROUND-2.md) uses four logical destinations on two existing processors in permanent TEST merchant **1376550**. It cannot prove four distinct MIDs or settlement destinations. Follow [held staging](OWNER-STAGING.md) and [David’s seven entries](OWNER-KEY-PASS.md). Keep checkout closed until DT confirms the completed pass and the [hosted prerequisites](HOSTED-PREP.md#after-the-key-pass) are met.

## Frozen source and offline evidence

The comparison used clean Git archives of the incoming PR head `87171ed` and both round 1 main revisions. It covers the existing code shared with main. It predates the late-webhook guard, shared TEST processors and 1,200-second duplicate window. Review the acceptance-only changes separately and repeat the comparison at any future release revision.

| Check | Against both `56fbec3` and `ac99ebf` |
| --- | --- |
| [NMI preview manifest](../../tools/site-build/nmi-preview-files.json) | All 73 listed files matched byte for byte. |
| [Acceptance worksheet](../NMI-CUTOVER-ACCEPTANCE-MIGRATIONS.json) | All 39 source files matched. `node tools/backend-tests/nmi-acceptance-package.test.mjs` verified all 39 source and staged hashes on each revision. |
| Edge sources | All 12 files under `supabase/functions/{nmi-giving,nmi-giving-webhook,_shared/payments}` matched. |
| Public and registration safeguards | 24 files matched, including the three giving pages, Minden registration page and dependencies, both registration functions, Netlify functions, redirects and site configuration. |

For each main revision, the local site builder and #237's builder both ran with that same revision's source root, `CONTEXT=production`, `NETLIFY=true`, `BRANCH=main` and no public key overrides. Every output path and byte matched between builders. None of the 73 NMI preview paths appeared. The digests cover sorted, root-relative file paths in `sha256sum` format, hashed again with SHA-256.

| Source root | Matching files | Output digest |
| --- | ---: | --- |
| `56fbec3` | 588 | `dfed998551496a57517b11310f69290f96798f874d19420b9befdcc8321df146` |
| `ac99ebf` | 589 | `0f8e3cd3f9f1d4c6421771fc901fdd8440b75be4c0fa6574aec02f8409027510` |

**Do not release the branch tree.** Its own production-context build contains 567 files. Compared with `ac99ebf`, it lacks 22 files and differs on seven more. A read-only three-way comparison from `5a2bdd4` found conflicts in `tools/site-build/build.mjs` and `tools/backend-tests/nmi-integration-inventory.test.mjs`. Preserve the current classroom and Serve Teams behavior and guest-flow checks during any future reconciliation. These offline checks establish neither a merged build nor the state of the live site.

## Release procedure for a separately authorized window

1. Require the four TEST destinations verified against both processors, DT’s confirmation of the owner key pass, [hosted proof and reconciliation](RECONCILIATION.md), and Finance sign-off. Include delivered receipt evidence, void and refund history, the decline and webhook replay safety. Require independent Finance evidence of the intended MID and settlement destination for each production route. A held receipt or local rehearsal leaves the gate closed.
2. Freeze the reviewed candidate and current main SHAs, exact file manifest, migration and function hashes, nonsecret route matrix, active Netlify production deploy ID and rollback target. Recheck before release. Stop on drift, unresolved conflicts or concurrent publication. Rebuild on current main and rerun CI, the byte comparison and isolated release rehearsal. Require an explicit, reviewed list of public link changes. Keep unrelated routes and registration files identical.
3. Complete the live Minden check below. Under separate production authorization, install only reviewed production changes with new charges disabled. Verify recovery, shutdown, webhook, receipt and recurring controls and each approved route. Keep legacy GiveHub schedules intact. Require a separate authorization for any controlled live transaction and reconcile every result before public routing changes.
4. Only after David's explicit switch decision for the frozen revision may the release operator publish the approved change. Confirm the actual deploy ID, public links, registration and payment health immediately. Record the UTC window, approvals, redacted evidence and all exceptions.

## Mandatory live Minden registration check

**Pending.** Run immediately before and after any authorized release and again after rollback. In a fresh signed-out browser, follow [SowGo registration](https://sowgo.org/register) and check the [direct household registration URL](https://championlifefwb.com/outreach-register.html?campaign=minden-2026). Verify the final host, one `campaign=minden-2026` parameter, successful page and asset loads, and the matching `outreach_registration_config` result. Check the Living Word Minden host, household and attendee fields, waiver, security widget and **Submit Household Registration** control on desktop and mobile. A static HTTP 200 or the volunteer application alone cannot demonstrate registration health.

Record the UTC timestamp, deploy ID, final URL, visible state and any errors. Keep the check read-only unless a production submission is separately authorized. If closed, broken, redirected elsewhere or unverifiable, stop and confirm the expected event state with the operator. Never reopen intake as part of Giving.

## Rollback

On any routing, registration, receipt, webhook or reconciliation failure, halt the rollout and disable new native charges. Under the authorized rollback plan restore the recorded known-good Netlify deploy and confirm all previous GiveHub links and Minden registration. Preserve webhooks and lookup for pending attempts. Check provider schedules separately because disabling checkout does not pause them. Retain ledger and audit history, reconcile each charge, refund and void by reference, and never retry an ambiguous payment. Escalate database or function repairs for reviewed recovery. Keep the switch on hold until David authorizes another attempt.
