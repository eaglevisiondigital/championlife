# Round 15 named Outreach access

Baseline `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. Production project `exdocjbmylgxssanymjk` reported `ACTIVE_HEALTHY`. Scoped production SQL readback completed. All four recipient session proofs remain open. The private access record holds the canonical login identifiers and any recipient receipts. No Auth account, access grant, assignment, invitation, or notice was created or changed.

## Prior account record

The committed R14-5 and R13-9 records are retrievable at the pinned heads below. The original Round 14 owner-task transcript is a separate record gap maintained by R15-1. The R14-5 table below is quoted verbatim. The account descriptions correspond in order to the confirmed Outreach staff member, Huntsville lead, existing Outreach manager, and requested Outreach manager. [R14-5 record][r14-5] · [R15-1 establishment][r15-1]

| Account | Production readback | Real-session outcome and closing owner |
| --- | --- | --- |
| Confirmed Outreach staff member | Authorization was confirmed in the round brief. Scoped production searches of exact display name, provider metadata, reviewed Person link and exact normalized login alias returned `candidates=0, matched_name_evidence=0, candidate_sources=[]`. The canonical login and effective campaign assignments remain a private access-record gap. | **NOT ESTABLISHED.** After the preview returned CONNECT 403, the internal Outreach access administrator must recover the canonical verified subject and approved scopes from the access record. In the recipient's authorized session, verify the picker, registration and separate check-in totals for each approved campaign and denial for unassigned campaigns. |
| Huntsville lead | Exact supplied sign-in matched `auth_matches=1, confirmed=true, prior_sign_in=true, directory=[], permissions=[], campaign_admins=[], campaign_assignments=[]`. The signed-off Huntsville responsibility is recorded; the corresponding technical assignment is absent. | **NOT ESTABLISHED.** R14-5 attempted this check once for the round. The preview returned CONNECT 403. The authorized SowGo operator must bind the existing subject to the reviewed Huntsville-only city-lead shape, record the audited assignment, and verify in the recipient's own reachable session that Huntsville opens with registration and check-in totals and direct Minden navigation discloses neither. |
| Existing Outreach manager | Exact supplied sign-in matched `auth_matches=1, confirmed=true, prior_sign_in=true`, two effective account-only directory rows at revision 1, and two effective campaign administrator `manage` rows. `active_reviewed_links=0, matching_staff_access_audit_count=0, matching_grant_payload_audits=0, matching_campaign_access_audit_count=0`. Both directory and both manager rows have reasons. | **NOT ESTABLISHED** for the real session and exact scope/audit approval. The preview returned CONNECT 403. The access administrator must reconcile the two-organization scope with the earlier SowGo-only proposal and match it to the prior approval and expected audited record. In a reachable recipient session verify the reviewed organization picker and Outreach management surfaces. |
| Requested Outreach manager | Exact supplied sign-in matched `auth_matches=0`; there are zero directory, staff permission, campaign administrator or campaign assignment rows attributable to that login. The Auth health and dashboard read paths returned CONNECT 403. | **NOT ESTABLISHED.** A production Auth Admin must use server-side no-email creation if the exact login is still absent, complete account verification privately and hand the verified subject to the authorized `staff.manage` operator for the reviewed link, audited SowGo Outreach grant and campaign `manage` readback. The recipient's own reachable session must verify the resulting surfaces. |

R13-9 recorded these two account outcomes verbatim. [R13-9 record][r13-9] · [R12-9 grant receipt][r12-9]

> The original Round 12 task was unavailable (`403 Forbidden`, `Domain forbidden`). The Round 12 branch contains both the initial proposed scope and a subsequent execution record. A fresh read-only production check corroborated the subsequent existing-grant record. The effective grant exceeds the initial SowGo-only proposal, and the expected staff-access audit remains unverified. Review the authorization and audit in the approved access administration channel. [Round 12 branch](https://github.com/eaglevisiondigital/championlife/tree/r12-9-named-access)
>
> The second supplied identity lookup returned zero matches. Both the production Auth health request and the Auth dashboard request returned `curl: (56) CONNECT tunnel failed, response 403` and `HTTP=000 CONNECT=403`. The current connector exposes SQL. The remaining capability is an approved server-side production Auth Admin context with no-email creation, followed by verified identity, a reviewed account link and an audited grant in the authorized access operator's session. Read back the active SowGo directory entry, the reviewed `outreach.view` and `outreach.manage` keys, and the separate campaign-management capability as approved. The audited editor requires an active reviewed account link and `staff.manage` for the acting account. [Auth Admin API](https://supabase.com/docs/reference/javascript/auth-admin-createuser) · [Audited staff editor](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20260928172557_people_staff_v1.sql#L319)

## Production account checks and recipient-session remainders

The pinned preview and production staff-registration route both returned the following output from a read-only GET. The production Auth health route returned the same output. The first normal GET is the session boundary. The SQL connector returned `sql_role=postgres`, `authenticated_actor=false`, and `staff_workspace_context={"grants":[],"organizations":[]}`. That connector supports the readback below. The named-grant editor requires an authorized operator, and the Auth Admin no-email create-user operation is unavailable in this connector. [Pinned staff preview][preview] · [Production staff route][staff] · [Auth Admin documentation][auth-admin] · [Audited grant editor][staff-editor]

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP=000 CONNECT=403
curl_exit=56
```

| Account | Fresh production readback | Real session remainder and closing owner |
| --- | --- | --- |
| Confirmed Outreach staff member | `auth_matches=0`, `candidate_sources=[]`. Exact normalized staff-directory name, Auth profile name, and active reviewed Person link produced zero candidates. This search does not establish that a differently labeled identity is absent. | **NOT PROVEN.** The Outreach access administrator owns the canonical verified identity and approved campaign assignment record. Recover them from the private access record, match that exact identity, then use the recipient's own session on the reachable staff route to verify the picker, each approved registration/check-in workspace and denial for an unassigned campaign. |
| Huntsville lead | `auth_matches=1`, `confirmed=true`, `prior_sign_in=true`, `directory=[]`, `permissions=[]`, `campaign_admins=[]`, `campaign_assignments=[]`. Two other verified production subjects have active Huntsville `outreach_coordinator` assignments with `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage`. | **NOT PROVEN.** R15-5 owns the single recipient-path attempt for the round, coordinated with R15-2. The authorized SowGo access operator applies the reviewed five-capability grant on Huntsville `338d0b6c-596e-43ea-9878-5b9baeb8aa24` for the approved effective period and verifies the audit. In the account holder's reachable session verify Huntsville registration and separate check-in totals plus denial and absence of totals on direct Minden navigation. |
| Existing Outreach manager | `auth_matches=1`, `confirmed=true`, `prior_sign_in=true`. Both `champion-life` and `sowgo` have an effective revision 1 account-only directory row, seven organization-wide permissions and a campaign `manage` row. One Huntsville `internal_team` assignment has the five city operations capabilities above. `active_reviewed_links=0`, `matching_staff_access_audits=0`, `matching_campaign_access_audits=0`. | **NOT PROVEN** for exact scope approval, grant audit and recipient session. The Outreach access administrator owns the comparison of the two installed scopes with the earlier SowGo-only proposal and recovery of the attributable audit or reviewed reconciliation. The recipient's own reachable session then verifies the approved organization picker and Outreach management surfaces. |
| Requested Outreach manager | `auth_matches=0` for the exact supplied login and no attributable directory, staff permissions, or campaign rows. | **NOT PROVEN.** The authorized production Auth administrator owns the server-side no-email account creation and private identity verification. After an active reviewed account link, the `staff.manage` operator applies the reviewed SowGo Outreach grant and records the separate campaign `manage` approval and readback. The account holder completes the reachable recipient session. |

The existing manager's seven effective keys in each organization are `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read`, and `people.update`. The reviewed pattern for the pending manager is an active SowGo directory link, `outreach.view`, `outreach.manage`, and separately approved campaign `manage`. The prior two-organization account-only write receipt and its scope/audit finding stay with the access administrator. [R12-9 grant receipt][r12-9] · [R14-5 account record][r14-5]

### Authorized sign-in verification in one pass

1. In the approved environment, open the pinned staff preview and confirm the anonymous gate and the approved production Auth path. The GET above is the dry-run boundary. The environment operator owns normal routing to the staff origin and production Auth. The access administrator uses their own verified session for any required write.
2. Resolve one verified subject from the private record, compare installed scopes with the approved scope, and confirm the applicable audit before proceeding. For the absent subject, the production Auth administrator privately provisions and verifies via the supported no-email path before the audited grant. Skip duplicate or conflicting writes until the operator reconciles them through the audited editor.
3. Have the authorized recipient use their established sign-in privately when available. The application login uses `signInWithOtp`, so a recipient-session attempt cannot be initiated by sending email from this handoff. Record deploy identity, sign-in return, picker entries, rendered controls and aggregate registration and check-in totals for each allowed campaign. Verify denial without data or totals on direct outside-scope campaign navigation. Store receipts and identity references privately. [Login source][login] · [Staff registration module][registration-ui]

## Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

The live target lookup returned `canonical_bessemer_campaigns=0`, `legacy_source_bridge_exists=false` for `public.outreach_campaign_sources`. The older candidate maps `bessemer_al_2026` but requires its historical 22-entry migration baseline and uses a different campaign capability model. Outreach engineering owns the compatible, reviewed migration and release to map the canonical Bessemer campaign and preserve its legacy source data. The email is the remaining David input. Campaign and source installation are separate engineering prerequisites. [Historical Bessemer candidate][bessemer] · [Installed assignment contract][capabilities]

Once the bridge and email are available, the authorized SowGo operator resolves one verified Auth subject, confirms the Bessemer campaign and its source mapping, checks for conflicting assignments, and records one `outreach_coordinator` assignment with the approved effective period. Use the established Huntsville five-capability shape `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage` on Bessemer only. Use the reviewed audited transaction described below. Read back the exact role, keys, assignment audit and no new broader grant. In the recipient's own session check the Bessemer roster, eligible controls and summaries, and verify direct Huntsville and Minden routes deny data and counts.

## Minden host grant package

R15-4's independent production readback at November 30, 2026, 12:03:44 p.m. CST named tenant `sowgo` (`d8c16880-d116-40d2-b851-522a0e510726`), campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` (`minden_la_2026`, `minden-2026`), and separate host Living Word Church of Minden (`e34d3d76-fdca-48fb-947a-962f133d9567`). Its result was `total_assignments=0 flagged_active=0 active_effective=0 effective_shapes=[]`. R15-5 independently confirmed the `registration_open` campaign, host, end `2026-12-19T20:00:00+00:00`, `existing_effective_host_roles=[]`, both installed role keys, and `eligible_sowgo_approvers=1`. Both assignments would expire at the verified Minden end, December 19 at 2 p.m. CST. [R15-4 readback][r15-4] · [Minden manifest][manifest]

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster visibility, corrections, and event check-in through `view`, `registration.view`, `registration.manage`, and `checkin.manage`.

Both options attach to the one Minden campaign by `campaign_id` and verified `user_id` and omit `registration.export`. Their capability patterns are the existing campaign reader fixture and Huntsville coordinator records. Account creation and assignment await both David inputs, verified account ownership, and the authorized operator. [Campaign assignment contract][capabilities] · [Campaign reader and coordinator tests][registration-test]

1. Record the supplied email and David's role choice in the private approval record. Recheck the exact production tenant, campaign, host and event end. Resolve exactly one verified Auth identity. If absent, the production Auth administrator uses the supported no-email creation path and verifies ownership in the secure route.
2. Confirm the independent approver in their authorized context, with effective SowGo campaign `manage` and organization-wide `staff.manage`. Record the approval and verified approver privately. The aggregate count of eligible approvers does not designate a person.
3. Copy the pinned [SowGo manifest][manifest] into the private operator workspace. Populate `approvedActorId` and exactly one assignment with `userId`, `role`, the selected `capabilities`, `expiresAt` from the verified event end, and `reason`. Use the pinned [assignment generator][generator] after review and application of the [replay correction][replay] to the operator's isolated SowGo checkout. Generate the transaction with `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`. Review the exact scope before running the transaction through the authorized production operator. The corrected transaction keeps identical grants and rejects a differing grant for audited review.
4. Read back one effective Minden campaign assignment, exact keys and expiry, tenant and host, and the `registration.access_changed` audit with the reviewed approver. Confirm zero extra tenant-wide or unrelated campaign grants from the transaction. In the account holder's own reachable session, record the allowed Minden controls and campaign picker plus denial of direct Huntsville navigation without data or totals.

## Local verification and generator finding

The unmodified pinned SowGo SQL generated a successful first grant and exactly one audit record for each synthetic role with Champion Life's existing registration database migrations. Identical transaction replay failed for each role with SQLSTATE `42702 column reference "capabilities" is ambiguous`. The replay comparison used PL/pgSQL locals named `capabilities` and `expires_at` that collide with the target table's columns. The accompanying two-variable rename was applied only in the isolated local SowGo checkout. Outreach engineering owns review and adoption in the pinned operator copy or upstream SowGo source before the one-pass operator run. [Pinned original SQL][assign] · [Review patch][replay]

```text
PASS host_pastor: one scoped assignment and one audit, exact capabilities and expiry
PASS host_pastor: identical replay
PASS host_pastor: differing assignment stops
PASS local_coordinator: one scoped assignment and one audit, exact capabilities and expiry
PASS local_coordinator: identical replay
PASS local_coordinator: differing assignment stops
PASS outreach_coordinator: one scoped assignment and one audit, exact capabilities and expiry
PASS outreach_coordinator: identical replay
PASS outreach_coordinator: differing assignment stops
```

The existing `node tools/backend-tests/outreach-registration.test.mjs` suite passed separately against its disposable database, including campaign isolation, export and immediate revocation checks.

```text
PASS campaign A cannot access B 2
PASS view does not imply export
PASS same-session revocation immediate
PASS expired campaign registration assignment denied
95 Phase C database/security checks passed
```

[r14-5]: https://github.com/eaglevisiondigital/championlife/blob/3bc0c741226a53e1efd1142c8fe29932c8673840/docs/acceptance/round-14/r14-5-named-access.md
[r13-9]: https://github.com/eaglevisiondigital/championlife/blob/0af443f7b382223282f6aabf20c8607cee835642/docs/acceptance/round-13/r13-9-named-access.md
[r12-9]: https://github.com/eaglevisiondigital/championlife/blob/e52e08b606154d2579ce0596ed3b3927e3de3d25/docs/acceptance/round-12/r12-9-named-access.md#production-grants
[r15-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r15-1-round14-establishment
[r15-4]: https://github.com/eaglevisiondigital/championlife/tree/codex/r15-4-minden-closeout
[preview]: https://6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app/staff-outreach-registration.html
[staff]: https://championlifefwb.com/staff-outreach-registration.html
[login]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/outreach-login.html#L169
[registration-ui]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/assets/js/outreach-registration-staff.js
[auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[staff-editor]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[capabilities]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[registration-test]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/outreach-registration.test.mjs#L16
[bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[manifest]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
[generator]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/manage.mjs
[assign]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/assign.sql
[replay]: r15-5-assign-replay.patch
