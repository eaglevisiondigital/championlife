# 1370202 TEST handoff diagnostics

Draft for PR #237. This code has no effect on the currently deployed Issuer v2, Checkout v2 or Stop v4. Their shared outer check returns a single false value on every exception. That value cannot identify the cause for any of the three roles, including whether signature verification was reached.

## What a result means

The service path fixes the role. The issuer reports `issuer`, the checkout service reports `runner`, and the stop service reports `stop`. Each reads its own outer packet from the service environment. A donor cannot supply or override this packet in a request.

GET first verifies the project, route, routing map and database role. On that successful path, the existing boolean and a new `stage` identify the outcome of the same outer validator that guards POST. The first failing check stops validation. The reported stage contains only a fixed label. No packet content, key, signature, operator or timestamp is emitted. POST keeps its coarse denial response.

| Stage | Meaning |
|---|---|
| `supervisor_read`, `observer_read` | Reading the specified verifier configuration raised an exception. |
| `verifiers_absent`, `supervisor_absent`, `observer_absent` | Both verifiers, or the named verifier, are missing or empty. |
| `verifiers_identical` | The two encoded verifiers match. |
| `supervisor_format`, `observer_format` | The named verifier failed the 43-character alphabet and length check. |
| `supervisor_encoding`, `observer_encoding` | The named value failed decoding or canonical 32-byte round-trip. |
| `supervisor_import`, `observer_import` | Public verifier construction failed. |
| `handoff_read`, `handoff_absent` | The role-specific packet lookup threw or the packet was empty, respectively. |
| `packet_json`, `packet_object` | Packet parsing failed or the result was not an object. |
| `payload_type`, `payload_size` | The payload must be a string of at most 16,384 characters. |
| `signature_format` | The signature failed the 86-character base64url format check. |
| `signature_verify_error` | The verification operation threw an exception. |
| `signature_invalid` | Verification ran and returned false. |
| `payload_json`, `payload_object`, `payload_noncanonical` | The verified payload failed JSON parsing, object shape or exact serialization. |
| `release_mismatch`, `role_mismatch`, `project_mismatch`, `merchant_mismatch` | The named field differs from the service pin. |
| `until_invalid`, `from_invalid` | The named time is not a safe integer. |
| `window_order`, `window_too_long` | The interval is empty, reversed or longer than 60 seconds. |
| `handoff_expired`, `handoff_not_current` | The end has passed or been reached, or the start is in the future. |

An unexpected marker or an exception before the first marker yields `handoff_unclassified` and a false result. Only a completed outer check yields `handoff_current`. A current packet proves neither operator identity nor inner approval, private ticket validity, stop authority or permission to move money.

## Evidence boundary

The 34 failure markers and their ordering are checked statically. The offline test exercises the isolated status formatter with inert callback results, including unexpected labels and thrown details. It never imports the Edge runtime, reads service bindings, signs, creates or validates a handoff, or contacts any endpoint.

The three per-role causes remain unproven until a qualifying read-back can distinguish them. David’s independent supervision and signed authorization are separate from this diagnostic code. No approval, signature, service deployment or operational authority is conveyed by this draft.
