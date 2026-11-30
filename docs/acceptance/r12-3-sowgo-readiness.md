# R12-3 SowGo dashboard verification

## Round 11 record

The branch `r11-2-sowgo-readiness` resolves to `1349171af7593e781c00103c93e356b3014b5b1a`. The Round 11 advancement section on PR #179 records open, ready and mergeable at that head against `codex/sowgo-dashboard-verification-20261129` at `01c65cd9007eb8671c41e633e7d25dbd1f9f2e0b`. It cites passing [job 141585373387](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141585373387) for the hosted anonymous gate, synthetic city pickers, synthetic totals and reciprocal out-of-scope handling. It records an interactive HTTP `000` with `CONNECT tunnel failed, response 403` and leaves the authorized staff sessions and Minden reconciliation open. The full Round 11 task transcript was unavailable here. Its account-specific notes and current invitation status remain unverified.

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

The Round 12 amendment authorized the merge once fresh CI passed and GitHub showed ready and mergeable. Immediately before merging, GitHub confirmed those states at the same head and base. GitHub returned `Pull Request successfully merged` for the squash with an expected-head lease and `[skip netlify]` at 21:25 CST on November 29. PR #179 reads back as merged. The integration ref resolved to `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`.

## Interactive boundary and one-pass acceptance

The Round 11 preview approval landed at 20:21 CST on November 29. The prompt read:

> Allow this running task to verify the two exact Netlify deploy previews referenced by PRs #179 and #180 and the public SowGo Minden routes. All three destinations currently return proxy CONNECT 403. Existing package-manager grants stay in place. Public internet access. Restricted to 6b0c8eaae33973bf3155440--championlifechurch.netlify.app, 6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app, sowgo.org, package manager domains.

The Round 11 finish record says, "Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403)." The Round 12 retest used the inherited proxy and normal TLS validation. Environment status showed restricted, enforced networking with the package-manager preset and no custom hosts.

| Normal GET | Interactive client result |
| --- | --- |
| `6b0c8eaae33973bf3155440--championlifechurch.netlify.app/staff-outreach-registration.html` | `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000` |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/staff-outreach-registration.html` | `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000` |
| `sowgo.org/register`, `sowgo.org/go`, `sowgo.org/minden/` | `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000` each |

The dry-run stopped at the first GET before a page was returned. The clearing capability for a Cloud retest is an enforced allowlist entry for the approved preview host and SowGo, with the authorized authentication path available. The authenticated acceptance can run in authorized staff browser sessions already able to reach the preview. Use the [PR #179 approved preview dashboard](https://6b0c8eaae33973bf3155440--championlifechurch.netlify.app/staff-outreach-registration.html) and the [CI-pinned dashboard](https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/staff-outreach-registration.html) to identify the deploy served. Compare the picker to existing approved assignments. Use the campaign links from an authorized picker for the intended city, and retain only page headers, scoped aggregate results and access decisions as evidence.

1. In the authorized Huntsville staff session, confirm sign-in and Huntsville campaign visibility, campaign totals and separate check-in totals. Open the Minden campaign link and confirm it reveals no registration records or totals to that Huntsville-only session.
2. In the authorized cross-city verification session, confirm picker entries match the approved assignments exactly and record the dashboard headings and totals for each permitted city. Confirm that direct links outside the grant disclose no records or totals. Record cross-city rendering only when that session holds both approved city assignments.
3. After R12-5 establishes accepted Minden attendee and volunteer submissions, in an authorized Minden-only staff session, reconcile the Minden dashboard with those records and confirm that opening the Huntsville campaign link reveals no records or totals.

This round's Chromium output establishes the public routes and synthetic preview behaviors. Real Huntsville, cross-city and Minden sessions remain open. R12-5 verified the hosted public routes and confirmed from a production campaign readback that Minden registration was open, with attendee and volunteer intake enabled. Its visitor attendee and volunteer submissions both remained unestablished at the hosted boundary. Minden dashboard reconciliation remains pending those accepted records and an authorized Minden staff session.
