# GP / Minden Mac Round 2 — confirmation delivery release

**FAILED AT A NAMED STEP (1): private confirmation-delivery provisioning.**

The reviewed source and original activation instructions were located. Production does not have their required exact configuration bindings, authenticated schedule, or confirmation backend. The available connected Supabase tool has no secret-provisioning operation; neither Supabase nor Resend CLI resolves on this Mac's current PATH. The Resend key-creation tool explicitly requires displaying its returned token, which conflicts with this round's private-provisioning requirement, so it was not invoked. No secret was retrieved, substituted, generated, or exposed. A nonsecret operator-status question is pending. This is a diagnosed-and-owned operational block, not a failed SQL/deploy response or a claim that the source package is missing.

**Owner/capability:** designated Supabase and mail release operators, through their secure provisioning channel. **Closing action:** provision the exact reviewed registration sender credential and dedicated worker secret, bind the same worker secret to the protected scheduler, then complete the scoped backend release/readback and enable delivery in the reviewed order. Return only nonsecret provisioning status/record location. Do not substitute the existing volunteer credential, manually send a test email, or submit another receipt-less household.

## Verified instruction and package identity

- Bundle: `engineer-bundle-gp-minden-round2-20261201.md`, 16,102 bytes, SHA-256 `beeceaeac241139418e09dff15458092f5ea8bffbd9fb3fae6f8b99172eea660`.
- Continuation branch: `codex/r37-4-minden-go-live`, opening head `4d7a4e1adb068fc3c74ff37f53829e29590416b2`.
- Adopted implementation: `6262a93693b54d884185acd179c1a14a5b468d2a`; source comparison for the confirmation SQL/gateway/worker returned no changes.
- Current review/test record: [R36 report at a33d376](https://github.com/eaglevisiondigital/championlife/blob/a33d376229f6c333357190378909613df7c0861d/docs/acceptance/round-36/r36-4-minden-go-live.md).
- Original activation instructions recovered from [R26 follow-up at 8b34ce47](https://github.com/eaglevisiondigital/championlife/blob/8b34ce47e232d00f7dad50bba0de0d6d79a96c79/docs/acceptance/round-26/r26-4-minden-closeout.md#release-and-inbox-proof), rather than inventing an alternative release.
- R31 eleven-file successor `54bb2577b0294479a9411ab57d5529bf4360db07` and [R35 record](https://github.com/eaglevisiondigital/championlife/blob/a2457316ca62f00db91ac862a228c9b970fec82b/docs/acceptance/round-35/r35-4-minden-closeout.md) were reconciled with R36.
- The owner's courier inbox note now supplies a designated mailbox and David/DT receipt-reading method. **Round 1's missing-inbox prerequisite is resolved.** No agent mailbox access is required. The private note retains the address.

| Scoped delivery component | SHA-256 |
| --- | --- |
| `supabase/release/outreach-registration-confirmations-forward.sql` | `353425138020d8b3409aacaa38f15f30cc0d64abd42994a55da5838f4e474f95` |
| `supabase/functions/outreach-registration-submit/confirmation.mjs` | `61c0d4181fc4715b45029c0f15c3b1bd5f35c64ff987969335b7132081ee0396` |
| `supabase/functions/outreach-registration-confirmations/index.ts` | `9ec68d4c259df30ac8b91c45edb45bcc0426832ce00471a654c4b282913d456c` |
| `supabase/functions/outreach-registration-submit/gateway.mjs` | `eca60e2215ff3083b422d096f42d1276bc1dda829b5accb9e5f7250c5f80416f` |
| `supabase/functions/outreach-registration-submit/index.ts` | `1edfafe9f2cb20f2d7fdd770284c0443118fcb9a74cda024cbdb54d09abc744e` |

The reviewed package also includes the CSS/form validation changes and focused tests listed in R36. Round 2 does **not** release those UI changes: its form-behavior restriction governs. The existing four protected-file pin differences are preserved, not silently repinned.

## Step 1 — actual preflight results, December 1, 2026

Canonical project readback: `exdocjbmylgxssanymjk`, **Champion Life Platform**, `ACTIVE_HEALTHY`, PostgreSQL `17.6.1.166`.

At **23:50:29 UTC / 17:50:29 Central**, the scoped production read returned:

```text
queue_present=false
enqueue_function_present=false
enqueue_trigger_present=false
claim_rpc_present=false
result_rpc_present=false
organization_slug=sowgo
code=minden_la_2026
status=registration_open
receipt_event=FAMILY FUN DAY
receipt_city=Minden, LA
receipt_date=2026-12-19
receipt_host=Living Word Church of Minden
configured_receipt_contacts=0
```

Campaign identity: `d26b8337-d215-42d3-ac3b-c771f7f07db7`. Unlike Round 1's presence-only host predicate, this read used the actual receipt SQL's host-name expression.

Fresh provider function inventory: registration submit **ACTIVE v4**, `verify_jwt=false`, artifact SHA `71a318f2f1cea8a083740b5e3e6079b7328edd3a915853f9d3100d9c6157d768`; registration confirmation worker **absent**. The three deployed registration bundle files match production baseline `c50b2eafa66a0de36b643efdb0c263828c6d60e1` byte-for-byte. The candidate gateway diff adds only confirmation initialization/background delivery; its partner fingerprint dependency is unchanged.

The authenticated Chrome **Edge Function Secrets** inventory for this exact project contains `MINDEN_RESEND_API_KEY` and `MINDEN_VOLUNTEER_MODE`, but **does not contain**:

- `MINDEN_REGISTRATION_RESEND_API_KEY`
- `MINDEN_REGISTRATION_CONFIRMATION_WORKER_SECRET`
- `MINDEN_REGISTRATION_CONFIRMATION_MODE`

Only names/digests were visible; no secret value was opened or copied. The existing older key is not proof that the reviewed registration binding has been provisioned.

Read-only Resend key inventory contains a key named **CHAMPION LIFE MINDEN CONFIRMATIONS**. This metadata does not reveal its credential, domain restriction, validity, or deployment binding, and does not establish permission to repurpose another runtime's configuration.

At **23:51:17 UTC**, database metadata returned `cron_jobs_available=true vault_metadata_available=true pg_net_present=false`. At **23:52:22 UTC / 17:52:22 Central**, targeted counts returned:

```text
active_confirmation_schedules=0
exact_worker_secret_metadata_rows=0
```

The latter checks the exact proposed worker-secret name only; it does not claim no differently named secret exists. No cron command or Vault value was retrieved. The recovered review specifies a one-minute authenticated POST but does not identify a currently installed scheduler binding. If choosing Supabase pg_cron/pg_net, pg_net's absence must be accounted for by the release operator; no extension was installed or alternative scheduler invented.

**Release returned:** no release call was made. This stop occurred at secure provisioning readiness, before DDL, secret/config writes, Edge deployment, delivery enablement, or a registration. There is no fabricated success/error response for an unexecuted release.

## Reviewed activation sequence retained

The recovered R26 instructions call for the additive queue/RPC SQL, existing gateway Turnstile/CORS/JWT settings preserved, worker gateway JWT verification disabled in favor of its dedicated secret, a sender credential scoped to the verified sender domain, a dedicated protected worker secret, and a one-minute authenticated worker POST. Enable `MINDEN_REGISTRATION_CONFIRMATION_MODE=live` only after schema, functions and scheduler are ready. Rollback disables delivery mode and stops the scheduler while preserving accepted registrations and queue state.

R37 supplies the four approved receipt-contact values. They belong under `outreach_campaigns.settings.registration_receipt` for the exact Minden campaign: `host_pastor`, `host_pastor_email`, `local_coordinator`, `local_coordinator_email`. Their names are Trey Waller and Sherry Scott; exact approved contact values remain in the courier instructions. No assignment, account, invitation, or outside message is authorized by setting receipt contact text.

## Steps 2–4 — not misrepresented as completed

Step 2's **released-template** acceptance was not reached. Source inspection confirms sender `Champion Life <outreach@auth.championlifefwb.com>`, subject `Outreach registration confirmed · R-…`, primary adult/submitted email/phone, every attendee by name, event/city/date/host, registration reference, and phone/print check-in instructions. The template escapes inserted text and has a single-column, 16px body. Accepted R36 formatter and database/browser evidence is reused; no replacement test run or actual-inbox rendering is claimed.

Step 3 was **not executed**: no new household, waiver, registration reference, queue/dispatch entry or received email. The designated inbox is ready as an owner input; it is not the blocker. The reviewed SQL is **future-only**, with no historical backfill. The owner's earlier row remains unremedied by this unexecuted release; earlier zero-dispatch evidence is preserved rather than rerun.

Step 4 error-highlighting observation: **NOT RUN**, because Step 1 stopped before the registration flow. Neither PASS nor FAIL is invented for an unobserved interaction. The R36 local correction and live observation carry remain unchanged.

## Per-item close and carried work

| Item | Round 2 disposition |
| --- | --- |
| Bundle integrity / reviewed implementation location | PROVEN |
| Designated inbox and David/DT receipt-reading method | PROVEN as owner instruction |
| Exact canonical project and unchanged deployed gateway baseline | PROVEN by fresh readback |
| Queue, enqueue trigger/function, claim/result RPCs | Absent at fresh preflight; not released |
| Worker and authenticated schedule | Absent; Supabase operator owns release/configuration |
| Dedicated runtime secret bindings | Missing exact names; private Supabase/mail operator provisioning required |
| Four receipt contacts | Zero configured; campaign/release operator owns scoped provisioning |
| Released-template and received-email proof | NOT PROVEN; Steps 2–3 not reached |
| Historical Parent registration | Prior proof preserved; not backfilled or re-sent |
| Mac route reachability and live form rendering | Round 1 proof reused; no unnecessary probes repeated |
| Live error highlighting | Carried, NOT RUN this round; R36 fix line retained |
| Assignments | Round 1 zero-row state carried; no grant/write/read acceptance performed |
| Volunteer submission/delivery | Carried; no new volunteer or email |
| Historical intermittent closure | Prior named record gap retained |

PR178 Path B; Bessemer hash; hosted allowlist/acceptance; post-merge179; four named hosted logins; Pastor Chris/Trey Waller grants; repository visibility; Partner PP08–PP18; Roddy reports; Round22 transcript; real-session remainders: carried untouched.

## Changes, verification, security and handoff

Only this finish record and CURRENT_BUILD_STATE are changed. No application implementation, protected manifest, test source or SQL is altered. Completed tests are reused. New work is source/history reconciliation, exact hashes, production read-only metadata/source comparison, and secret-name-only browser inspection.

**No production mutation, deploy, email, registration, payment or outside contact occurred.** GiveHub remains active; payment activation remains disabled.

**DT/operator handoff:** The reviewed delivery package is located and the test inbox is designated. Clear Step 1 by privately provisioning the three exact registration settings and the authenticated one-minute schedule using the recovered R26 release instructions, with the four approved receipt fields and exact scoped source above. Keep credentials out of chat, logs and reports. Supply nonsecret provisioning status. Then release/read back each element, validate the released template, submit one fictional Parent household, and have David/DT read the received same-reference email. Do not repeat host discovery or accepted local tests. No manual send substitutes for the live registration flow.

