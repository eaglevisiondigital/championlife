# R18-2 · Cloud Environment network diagnosis

PR #181 is the completion vehicle. GitHub reports `state=open`, `draft=true`, `mergeable=true`, `merged=false`, base `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, and head `codex/sowgo-dashboard-verification-20261129` at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Netlify reports deploy `6b0d6b934ca9d250a75ceb0c`, `state=ready`, `context=deploy-preview`, `review_id=181`, `published_at=null`, exact `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, and immutable permalink `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. The preview belongs to Champion Life Netlify site `2b2af9ba-7001-4e96-9aef-44f012cc4397`. [PR #181][pr] · [Netlify deploy][deploy]

## Current policy and boundary

The supported read-only `cloud_environment.environment_status({})` returned the following fields on the current instance. `source_config_version_id` equals `latest_published_config_version_id`. The resolved effective list contains 144 package-manager and repository destinations. Membership queries for the five application hosts below returned no matches.

```json
{
  "spec_revision": "1",
  "observed_spec_revision": "1",
  "observations_current": true,
  "network_diagnostics": null,
  "network_policy": {
    "mode": "restricted",
    "state": "enforced",
    "allowed_hosts": [],
    "presets": ["package_managers"]
  }
}
```

As a separate diagnostic from the preceding rounds' confirmation workflow, I inspected the runner's read-only `/etc/codex/network-policy.json` startup snapshot and searched its expanded rules, then used an explicitly allowed GitHub endpoint as a positive control through the same inherited proxy. The snapshot supplied 144 rules. Each application host had zero matching startup rules. The control had four matching rules.

| Host | Startup rule matches | Origin HTTP / proxy CONNECT |
| --- | ---: | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | 0 | `000 / 403` |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | 0 | `000 / 403` |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` | 0 | `000 / 403` |
| `sowgo.org` | 0 | `000 / 403` |
| `championlifefwb.com` | 0 | `000 / 403` |
| `github.com` | 4 | `200 / 200` |

Verbose `curl` to the root of the immutable PR #181 preview through the inherited proxy produced these lines, also reproduced for each of the four other application hosts. No policy name or reason string appeared in the selected result.

```text
* CONNECT tunnel: HTTP/1.1 negotiated
< HTTP/1.1 403 Forbidden
< server: envoy
* CONNECT tunnel failed, response 403
curl: (56) CONNECT tunnel failed, response 403
http_code=000 connect_code=403
```

R17-2 independently recorded `INVALID_ARGUMENT` and “The confirmation did not complete. No settings changed.” after its single-host request, with a post-request enforced read at revision `1` and `allowed_hosts=[]`. R16-2 recorded the same message for its combined request. The bundle carries the in-task clearance reports for Rounds 15, 16 and 17. The current provider status and runner startup snapshot expose no approval event history or failure audit. The current enacted policy excludes every application host previously named. The reason those earlier task confirmations failed to become applied policy, including the scope of any confirmation grant, remains outside the exposed audit boundary. [R17-2 exact route record][r17] · [R16-2 route record][r16]

**DIAGNOSED-AND-OWNED.** The Cloud Environment's restricted policy is enforced with no application hosts, and Envoy rejects the destination at CONNECT before the origin responds. The Cloud Environment configuration owner owns the policy change and enforcement readback. The Cloud Environment platform operator owns the past confirmation-to-enforcement audit, which requires provider-side records for the earlier tasks.

1. The Cloud Environment configuration owner adds `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` as an exact custom host in the published Champion Life runner configuration, retaining restricted mode and `package_managers`, and starts a runner from that configuration. Use an independently provisioned repository CI runner for the app acceptance if it can carry the complete scoped browser job.
2. The Cloud Environment network-policy operator checks the new runner's source revision against the published version and records `observations_current=true`, `state=enforced`, and the exact host in `effective_allowed_hosts`. A policy readback at revision `1` with `allowed_hosts=[]` remains outside the hosted acceptance gate.
3. The hosted acceptance engineer tests `/staff-outreach-registration.html` through the runner's configured transport and executes the scoped Chromium pack only when the origin responds. Proxy CONNECT `403` with HTTP `000` remains with the Cloud Environment network-policy operator. An origin HTTP access error after a successful connection belongs to the Netlify preview-access owner.
4. For a historical causal audit, the Cloud Environment platform operator correlates the Round 15–17 task approval events with the corresponding policy revision and reconciliation events. The current task cannot supply those previous-task audit records.

[pr]: https://github.com/eaglevisiondigital/championlife/pull/181
[deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[r17]: https://github.com/eaglevisiondigital/championlife/blob/6137317ccdbcfdaa778725726ac8b58431a4896d/docs/acceptance/round-17/r17-2-pr179-completion.md
[r16]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md
