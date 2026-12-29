# Merchant Query review for TEST 1376550

**Held for review.** Nothing in the assembler or either Edge function imports this directory. The diff changes only a disposable copy during the test. There is no deployment, credential management, remote verification or checkout action here.

From the repository root, run `node tools/gp-nmi-readiness/query-review/review.test.mjs` with Node 22 or newer and Git. The test needs no network, database or local environment file. It uses an in-memory map and injected responses. It refuses a changed baseline and checks that repeated application or reversal is rejected.

## Proposed change

The two names reserved for the acceptance project `rypmibgtfdynbxcrdtvc` are `GP_GIVING_1376550_QUERY_USERNAME` and `GP_GIVING_1376550_QUERY_PASSWORD`. The candidate allows these names in both TEST runtimes. It reads them only for scoped Query requests, after project, tenant, sandbox and gateway checks. The two Query paths cover readiness, order confirmation, transaction verification, adjustments and batch reporting. A verified server-side batch route retains its existing exception for an omitted merchant reference.

The candidate preserves the separate payment and signature paths. Query requires both dedicated values and refuses the reserved username `api_key`. Missing or malformed inputs stop before transport. An authentication error, including HTTP 200 with “User not found”, ends that lookup. A valid non-final report still permits bounded polling. A failed request or malformed response stops the confirmation loop and leaves the outcome under review. The candidate never authorizes payment or records an empty report on an authentication error.

Existing tests such as `../query-auth.test.mjs` exercise the unchanged legacy baseline. Before any future adoption, update those expectations and any legacy fixtures together with the reviewed change. This package supplies no staff transaction lookup endpoint, credentials or permission to query a merchant.

## Rollback

The rollback is the exact inverse of `merchant-query.patch`. It needs no migration, database write, secret modification or control change.

1. Keep checkout and payment controls closed. Compare both original assembled bundles to the baseline hashes below. Save the original files and entrypoint metadata as one pair before any future authorized change. Stop on drift.
2. In the disposable source copy only, check the candidate against both candidate digests. Run the equivalent of `git apply --reverse --check` followed by `git apply --reverse` on the same patch. The test does this inside its temporary directory. A partial or different candidate requires review.
3. Rebuild both packages with the restored assembler. Compare every source byte, entrypoint and JWT setting to the pinned originals. Run the original request-shape checks. The old convention is expected only after reversal.
4. If a future authorized rollout has occurred, restore only changed packages from those saved originals under the approval for that environment. Keep checkout held until both read-backs match. Platform version numbers can advance on redeploy. Use content and configuration to verify restoration. No such rollout or rollback is authorized by this document.

| Acceptance package | Original assembled digest | Candidate assembled digest |
|---|---|---|
| nmi-giving v37, 15 files | `ca2a6e7bea365d29ea675fe8d4320de3a4095532c646c191fd507d22dce9614b` | `363ba28684132949bb68b051eff62beaba5b680cb20e3b391f2a8a32ef3abe27` |
| nmi-giving-webhook v22, 13 files | `b18680939e4e5a80b24731a7198a9eab0f729fd5c76591ef278802f43c6da928` | `c5132f062d00b9d44b04bf9e1849f879a0de305d4e53c973d911d4f9f8dff3c1` |

Digests use the sorted file names and contents in `../edge-package.mjs`. These are local assembly digests. Hosted acceptance still requires independently verified merchant responses.
