# Round 16 named Outreach access

Champion Life baseline `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. Production SQL ran read-only. Account-level evidence is kept in the task record for the owner. The four recipient-session proofs remain open.

## Round 15 and Round 14 record

GitHub returned `7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc` on `codex/r15-5-named-access`. The stated finish prefix `ecfc48d` returned HTTP 422 and `No commit found for SHA: ecfc48d`. The branch report at the retrievable head, and its pinned Round 14 source `3bc0c741226a53e1efd1142c8fe29932c8673840`, mark all recipient sessions open and retain the evidence for the individual grant and identity gaps. The original owner-task transcript remains a separate source gap tracked by R16-1. [Round 15 account record](https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-named-access.md) · [Round 14 account record](https://github.com/eaglevisiondigital/championlife/blob/3bc0c741226a53e1efd1142c8fe29932c8673840/docs/acceptance/round-14/r14-5-named-access.md)

## Recipient sign-in

The production SQL connector returned `sql_role=postgres, authenticated_actor=false`. The fresh scoped readback corroborated the four account states in the earlier report. Two Auth identities matched, each with prior sign-in and confirmed email. One lookup requires the canonical identity from the private access record, one verified identity requires an audited campaign grant, one installed grant requires reconciliation with its approval and attributable audit, and one exact login matched no Auth identity and requires authorized Auth provisioning and a reviewed grant.

The first anonymous GET of each of the pinned staff preview, the production staff registration page, the production login page and the production Auth health route returned the same proxy output in this execution environment.

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP=000 CONNECT=403
curl_exit=56
```

The normal sign-in calls `signInWithOtp` with `shouldCreateUser: true`. It sends a sign-in email and can create an Auth account. The SQL connector provides readback without an authenticated access operator or recipient session. R16-5 owns the Huntsville lead's single login-path attempt for this round, coordinated with R16-2. The environment operator owns normal routing to the staff origin and Auth. Access and session proof close through these separate steps. [Live staff route](https://championlifefwb.com/staff-outreach-registration.html) · [Pinned preview](https://6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app/staff-outreach-registration.html) · [Login code](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/outreach-login.html#L169)

1. The Outreach access administrator resolves the confirmed staff member's verified subject and approved campaign scope from the private record, and compares the existing manager's installed permissions and two organization scopes with the documented approval and grant audit.
2. The authorized SowGo access operator applies and reads back the approved Huntsville campaign grant for the Huntsville lead. The production Auth administrator owns no-email provisioning and private identity verification for the pending manager. The `staff.manage` operator records the reviewed person link and scoped Outreach grant, including separate campaign management approval, in the supported audited flow. [Staff editor source](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20260928172557_people_staff_v1.sql#L319) · [Auth provisioning reference](https://supabase.com/docs/reference/javascript/auth-admin-createuser)
3. Each account holder uses the established login privately on a reachable staff origin. Capture the deploy identity, successful sign-in return, approved picker/workspace and allowed controls. For the Huntsville lead, verify Huntsville registration and check-in totals, then check direct Minden navigation denies disclosure of records and totals. For the confirmed staff member, verify each approved campaign and denial of an unassigned campaign. For the two managers, verify the approved organization picker and Outreach management surfaces. Record only status and scope outcomes in the access evidence.

## Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

Live readback showed `canonical_bessemer_campaign=0` and `legacy_source_bridge_exists=false`. Outreach engineering owns review and release of the canonical Bessemer mapping for the legacy `bessemer_al_2026` source. The existing Huntsville coordinator contract supplies the proposed Bessemer-only `outreach_coordinator` shape, with `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. Two current verified Huntsville assignments corroborated that capability pattern without identifying their holders. Once the mapping and login are available, the authorized operator verifies the subject and target campaign, attaches one effective assignment, reads back its audit and verifies Bessemer workspace controls plus denial of Huntsville and Minden records in the recipient's own session. [Campaign assignment contract](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32)

## Minden host grant

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

Both options attach to the Minden campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` in SowGo, omit `registration.export` and expire at the campaign's recorded end, December 19 at 2 p.m. CST. R16-4 and R16-5 independently queried the live campaign. R16-5 read back `registration_open`, `assignments=0`, `active_effective=0`, `active_shapes=[]`. The labels and capability keys come from the pinned campaign assignment contract and its registration test. [Campaign assignment contract](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32) · [Registration fixture](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/outreach-registration.test.mjs)

1. Record the supplied email and scope choice privately. Confirm tenant `sowgo`, campaign `minden_la_2026`, public slug `minden-2026`, the host Living Word Church of Minden and the exact event end. Resolve one verified Auth subject using the normal access administration process.
2. Identify the independent approver in their authorized session. Verify effective campaign `manage` and organization-wide `staff.manage`, then retain the reviewed approval privately. The readback confirmed the required approval capability is available.
3. In the authorized operator workspace, copy the pinned SowGo manifest, set `approvedActorId` from the reviewed approval and add one assignment with the privately verified `userId`, chosen `role`, exact `capabilities`, event-end `expiresAt` and approval `reason`. Review the Round 15 replay fix and use `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>` from the corrected operator copy. Review the resulting transaction against the approved campaign and permissions before executing through the authorized production operator. The patch passed `git apply --check --verbose` at SowGo `e778cf0a999be530a1648a45c8cb8217e719fdb7`. At that pin, the uncorrected database transaction has the Round 15 `42702 column reference "capabilities" is ambiguous` replay defect. Outreach engineering owns adoption of the reviewed patch in the operator copy. [Pinned manifest](https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json) · [Replay fix](https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch)
4. Read back the single intended effective assignment, its exact keys and expiry, and the attributable `registration.access_changed` audit. Confirm the transaction added no broader tenant or unrelated campaign grant. In the verified holder's session, capture the approved Minden controls and denial of records and totals on direct Huntsville navigation.

## Local campaign authorization regression

The existing `tools/backend-tests/outreach-registration.test.mjs` suite passed on the pinned main in its disposable database.

```text
PASS campaign A cannot access B 2
PASS view does not imply export
PASS same-session revocation immediate
PASS expired campaign registration assignment denied
95 Phase C database/security checks passed
```

## Repository visibility

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [Repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)
