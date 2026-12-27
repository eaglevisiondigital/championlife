# Private TEST acceptance for 1370202

Draft PR #237 only. There is no listener, scheduled worker, public link, installed database change or default gateway transport. The public checkout and payment flags stay closed. This service does not import or invoke a Query reader.

## What the operator needs

The independent observer must confirm merchant 1370202 in Test Mode, the acceptance project, the reviewed release, the supervised session, fresh processor and Query evidence, and the private authorization for this run. The four application payment flags must be disabled. Merchant processor status and the application payment flags are separate.

DT's Dec 27 partner read showed Customer Vault Pending and Customer Token Vault Offered. The four EPX processors support USD only. This runner refuses CAD. It also refuses Pending, even for one line. The existing first sale requests Vault creation and checks for a returned Vault ID. Every subsequent leg needs verified reuse from the first processor. A subscription record alone cannot prove a signed delivery. Never substitute the test fixtures for independent observations.

## Private contract

1. The host pins the reviewed routing map, full commit ID, supervisor's Ed25519 public verifier, the acceptance database and the role-specific connection. It supplies a trusted `attest()` function that checks current supervision against independent controls. The exact return fields are in `authority.mjs`. No state may be derived from donor headers or JSON. Keep the issuer and runner on separate identities. Neither can publish positive controls.
2. A separate supervisor signs the exact compact UTF-8 approval payload. The envelope contains `payload` and a base64url `signature`. It binds the scope, checkout, evidence, unique handoff, approval ID, binding fingerprints, ordered lines and time limits. The host holds that envelope outside donor requests. A one-time USD gift can include one to eight distinct funds. Use integer minor units as strings.
3. `createIssuer({routing,release,verifier,attest,query}).issue(envelope)` checks the approval and existing controls. The only permitted database action is `gp_split_private.issue`. One committed ticket yields an HTTP-only, Secure, SameSite Strict cookie. The database stores its digest. An ambiguous reply leaves the request held. Never issue a replacement or repeat a payment to find out what happened.
4. `createRunner({routing,release,verifier,attest,query,readSecret,fetcher}).handle(envelope,request)` accepts the existing private checkout request. It checks the same signature and handoff, reuses the original reservation, consent and dispatch contract and can execute only `gp_split_private.step`. Use autocommit for each operation and return rows only after commit. The transport and binding reader must be explicitly supplied by the isolated host. Log no payloads, headers, cookies, credentials or provider replies.
5. A dispatch approval lasts at most 60 seconds. Its evidence must also be less than 60 seconds old. Changing the controls invalidates the ticket. Only an independent stop role may use `gp_split_private.revoke_ticket`. An approval may separately permit observation for at most 48 hours. The existing recovery identity still needs fresh independent authority. It cannot resume sales. A decline, lost reply, unexpected result or authority change stops the sequence.

## Review and local proof

`gate.sql.review` is outside migrations. It requires an empty reviewed ABC installation. It creates one private schema, an immutable binding table with row security and three owner-backed functions. It grants nothing. The issuer, runner and stop roles each need schema usage and only their own function. They must have no direct table rights or underlying checkout function access. Keep this schema out of public APIs. The actual observer, approval signer, host and role grants remain separate installation decisions.

Run `node private.test.mjs "$PRIVATE_MAP"` from this directory with the repository's backend test dependencies and `TEST_POSTGRES_BIN` set to local PostgreSQL 17. The fixture uses a disposable Unix socket, throwaway in-memory signatures and an in-process transport. No provider calls or real payment details are needed. Tests cover incomplete or used installations, cross-role access, expiration, revocation, changed evidence, missing Vault rights, lost acknowledgments and competing claims across four independent connections.

For a stop, withdraw private host access and preserve any ticket or prior use for independent review. For an unused candidate only, first verify no private bindings and no dependent grants or callers. Remove the three private functions, the binding trigger, the empty binding table and the private schema with RESTRICT. Leave the original checkout, receiver and controls intact. No rollback is required on acceptance because this draft has never been installed.
