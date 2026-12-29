# Private TEST acceptance for 1370202

Draft PR #237 only. This source does not expose a listener, public link or default gateway transport. The public checkout and payment flags stay closed. This service does not import or invoke a Query reader.

## What the operator needs

The independent observer must confirm merchant 1370202 in Test Mode, the acceptance project, the reviewed release, the supervised session, fresh processor and Query evidence, and the private authorization for this run. The four application payment flags must be disabled. Merchant processor status and the application payment flags are separate.

## Which payment method is authorized?

Use the purpose on the signed case. Do not infer consent from the number of funds, a Vault error or browser input.

* `gp-acceptance-once-v1` binds one General Offering gift (1211), 500 minor units, and one signed currency (USD or CAD). The independent observer must report `storage: 'single-use-only'` and the signed currency. The Online route must match the approved processor and MID, with current verification for that currency. The private permission returns `saveCard: false`. Consent must be `checkout-once-v1`. Send one payment token without Vault or stored credential instructions. Unexpected storage information in the response puts the order in review. This case does not authorize recurring gifts.
* `gp-acceptance-v1` retains the original USD storage contract. The first sale requires an active Vault and a returned Vault ID. Every subsequent leg needs verified reuse from the first processor. Even a single line under this purpose still requires storage consent and Vault evidence.

Both require signed supervision, verified Test Mode, current Query and webhook evidence, a separate stop identity and a ticket. A subscription record alone cannot prove signed delivery. A held or ambiguous order cannot become a new submission by changing the purpose.

## Private contract

1. The host pins the reviewed routing map, full commit ID, supervisor's Ed25519 public verifier, the acceptance database and the role-specific connection. It supplies a trusted `attest()` function that checks current supervision against independent controls. The exact return fields are in `authority.mjs`. No state may be derived from donor headers or JSON. Keep the issuer and runner on separate identities. Neither can publish positive controls.
2. A separate supervisor signs the exact compact UTF-8 approval payload. The envelope contains `payload` and a base64url `signature`. It binds the scope, checkout, evidence, unique handoff, approval ID, binding fingerprints, ordered lines and time limits. The host holds that envelope outside donor requests. The original USD storage case can include one to eight distinct funds. Use integer minor units as strings.
3. `createIssuer({routing,release,verifier,attest,query}).issue(envelope)` checks the approval and existing controls. The only permitted database action is `gp_split_private.issue`. One committed ticket yields an HTTP-only, Secure, SameSite Strict cookie. The database stores its digest. An ambiguous reply leaves the request held. Never issue a replacement or repeat a payment to find out what happened.
4. `createRunner({routing,release,verifier,attest,query,readSecret,fetcher}).handle(envelope,request)` accepts the existing private checkout request. It checks the same signature and handoff, reuses the original reservation, consent and dispatch contract and can execute only `gp_split_private.step`. Use autocommit for each operation and return rows only after commit. The transport and binding reader must be explicitly supplied by the isolated host. Log no payloads, headers, cookies, credentials or provider replies.
5. A dispatch approval lasts at most 60 seconds. Its evidence must also be less than 60 seconds old. Changing the controls invalidates the ticket. Only an independent stop role may use `gp_split_private.revoke_ticket`. An approval may separately permit observation for at most 48 hours. The existing recovery identity still needs fresh independent authority. It cannot resume sales. A decline, lost reply, unexpected result or authority change stops the sequence.

## Review and local proof

`gate.sql.review` is outside migrations. It requires an empty reviewed ABC installation. It creates one private schema, an immutable binding table with row security and three owner-backed functions. It extends the consent version check and permission projection. It grants no access. The issuer, runner and stop roles each need schema usage and only their own function. They must have no direct table rights or underlying checkout function access. Keep this schema out of public APIs. The actual observer, approval signer, host and role grants remain separate installation decisions.

Run `node private.test.mjs "$PRIVATE_MAP"` from this directory with the repository's backend test dependencies and `TEST_POSTGRES_BIN` set to local PostgreSQL 17. The fixture uses a disposable Unix socket, throwaway in-memory signatures and an in-process transport. No provider calls or real payment details are needed. Tests cover incomplete or used installations, cross-role access, expiration, revocation, changed evidence, missing Vault rights, lost acknowledgments and competing claims across four independent connections.

For a stop, withdraw private host access and preserve any ticket or prior use for independent review. For an unused candidate only, first verify no private bindings and no dependent grants or callers. For a complete removal, restore the original permission function and the original reuse-only consent constraint from authority.sql before removing the three private functions, the binding trigger, the empty binding table and the private schema with RESTRICT. Leave the receiver and controls intact. The fresh-install SQL must never be replayed over an existing installation.
