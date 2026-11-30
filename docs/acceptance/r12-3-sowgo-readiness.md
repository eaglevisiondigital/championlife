# R12-3 SowGo dashboard verification

## Round 11 record

The branch `r11-2-sowgo-readiness` resolves to `1349171af7593e781c00103c93e356b3014b5b1a`. The Round 11 advancement section on PR #179 records open, ready and mergeable at that head against `codex/sowgo-dashboard-verification-20261129` at `01c65cd9007eb8671c41e633e7d25dbd1f9f2e0b`. It cites passing [job 141585373387](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141585373387) for the hosted anonymous gate, synthetic city pickers, synthetic totals and reciprocal out-of-scope handling. It records an interactive HTTP `000` with `CONNECT tunnel failed, response 403` and leaves the authorized staff sessions and Minden reconciliation open. The Round 11 Codex task `6b0cd995` returned HTTP `403 Domain forbidden`. The standalone handoff and any account-specific wording present only there could not be recovered. The Round 11 PR record says: “The authorized Huntsville and cross-city sessions remain outstanding. Confirm the intended Huntsville campaign grant and each account's approved scope before following the authenticated-session checklist above. The Minden handoff confirmed live routes and left attendee and volunteer submission acceptance open. Minden dashboard reconciliation requires those accepted records plus an authorized Minden-only session.” The PR's earlier authenticated-session checklist identifies Robert Conover, Kelsea Johnson and an authorized Minden staff session.

## Round 12 CI and merge

After the PR #178 hold was confirmed, the comparison to `main` at `c50b2eafa66a0de36b643efdb0c263828c6d60e1` was four commits ahead and zero behind. GitHub accepted a fresh CI rerun. [Job 141611227629](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629) succeeded on PR test merge ref `1ee441b1c0ccef55b535f34b5794398d21c150e6`. The checkout log identifies the head and integration base above. Both hosted Chromium scripts succeeded. The browser ran the registration dashboard on deploy `6b0c22ecd8ca064a7ef8eff5`.

```text
PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals
PASS hosted fixture campaign picker Huntsville-only staff ["Huntsville Outreach / City Hangout"]
PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
PASS hosted fixture direct link denied Huntsville-only staff Minden, Louisiana — December 19, 2026 42501
PASS hosted fixture campaign picker Minden-only staff ["Minden, Louisiana — December 19, 2026"]
PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
PASS hosted fixture direct link denied Minden-only staff Huntsville Outreach / City Hangout 42501
PASS hosted fixture campaign picker cross-city staff ["Huntsville Outreach / City Hangout","Minden, Louisiana — December 19, 2026"]
PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
```

The same job's public GETs returned the `/register` 302 to the Minden registration form and final 200 with `Event Registration`, the `/go` 302 to `/minden/` and final 200 with `Family Fun Day`, the direct `/minden/` 200 with `Family Fun Day` and `/minden-serve` 200 with `Minden Volunteer Application`. Dashboard Auth and RPC responses were browser-local fixtures. The route checks exercised reading and rendering.

The Round 12 amendment authorized the merge once fresh CI passed and GitHub showed ready and mergeable. Immediately before merging, GitHub confirmed those states at the same head and base. GitHub returned `Pull Request successfully merged` for the squash with an expected-head lease and `[skip netlify]` at 21:25 CST on November 29. PR #179 reads back as merged. The integration ref resolved to `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Its single parent is the checked base `01c65cd9007eb8671c41e633e7d25dbd1f9f2e0b`. The squash and PR head both have tree `709799b9b88ae55fe4c83df88e43f42751344101` and `git diff --exit-code` between them exited 0. The last browser test output was at 21:25:16 CST on November 29, 41 seconds before the recorded merge. Immediately after #179's integration merge, `main` remained `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. `git merge-base --is-ancestor` for the squash against `main` exited 1. After PR #180's separate code squash, GitHub read `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, and the ancestry check for #179's integration squash still exited 1.

## Interactive boundary and one-pass acceptance

The Round 11 preview approval landed at 20:21 CST on November 29. The prompt read:

> Allow this running task to verify the two exact Netlify deploy previews referenced by PRs #179 and #180 and the public SowGo Minden routes. All three destinations currently return proxy CONNECT 403. Existing package-manager grants stay in place. Public internet access. Restricted to 6b0c8eaae33973bf3155440--championlifechurch.netlify.app, 6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app, sowgo.org, package manager domains.

The Round 11 finish record says, "Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403)." The Round 12 retest used the inherited proxy and normal TLS validation. Environment status showed restricted, enforced networking with the package-manager preset and no custom hosts.

| Normal GET | Interactive client result |
| --- | --- |
| `6b0c8eaae33973bf3155440--championlifechurch.netlify.app/staff-outreach-registration.html` | `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000` |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/staff-outreach-registration.html` | `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000` |
| `sowgo.org/register`, `sowgo.org/go`, `sowgo.org/minden/` | `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000` each |

The dry-run stopped at the first GET before a page was returned. An enforced allowlist for PR #179's preview and its legitimate authentication path, or David's authenticated browser session with those paths available, clears the interactive boundary. The registration dashboard is pinned to [deploy `6b0c22ecd8ca064a7ef8eff5`](https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/staff-outreach-registration.html). Netlify records the CI-pinned deploy as a PR #178 preview from commit `aa33729`. The other hostname quoted in the approval, `6b0c8eaae33973bf3155440--championlifechurch.netlify.app`, is the hostname this round probed. Netlify records PR #180's immutable checkout preview at `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`. That hostname differs from the approval and was outside this handoff's interactive probes. Read-only campaign lookup on the project referenced by the repository configuration resolved Huntsville `huntsville-2026` as `338d0b6c-596e-43ea-9878-5b9baeb8aa24` and Minden `minden-2026` as `d26b8337-d215-42d3-ac3b-c771f7f07db7`. Use `?campaign=<id>` for the direct-link checks once the preview is confirmed to serve that campaign catalog. Keep evidence to page headings, aggregate values, and access decisions.

1. **Robert Conover:** Confirm the approved Huntsville grant is present through authorized access administration. In his authorized staff session on the pinned `/staff-outreach-registration.html`, record successful sign-in, the Huntsville picker entry, the campaign and separate check-in totals, and the direct Minden link's access-unavailable result with zero records and totals.
2. **Kelsea Johnson:** In her authorized staff session on the same dashboard, compare the picker with her approved assignments, record the headings and totals for every permitted city, and capture the denial and absence of records and totals for direct links outside her scope. Record cross-city rendering only if both cities are approved.
3. **Authorized Minden-only staff session:** After R12-5 establishes accepted attendee and volunteer records, open the same dashboard, reconcile Minden's registration totals and the relevant volunteer workspace against their respective acceptance records, and capture denial and zero records or totals on the direct Huntsville link.

Robert's read-only production Auth readback returned `invited_at=null`, `email_confirmed=true`, and `prior_sign_in=true`. The historical PR record says the invitation had been sent. The current Auth row leaves that send unverified and establishes a prior sign-in on the configured project. The current campaign-assignment query returned `[]`, and the organization-wide registration-view and outreach-admin queries each returned zero eligible rows. The named Huntsville access therefore needs authorized grant readback before the preview check. No grant was changed in this handoff.

This round's Chromium output establishes the public routes and synthetic preview behaviors. Real Huntsville, cross-city and Minden sessions remain open. R12-5 verified the hosted public routes and confirmed from a production campaign readback that Minden registration was open, with attendee and volunteer intake enabled. Its visitor attendee and volunteer submissions both remained unestablished at the hosted boundary. Minden dashboard reconciliation remains pending those accepted records and an authorized Minden staff session.
