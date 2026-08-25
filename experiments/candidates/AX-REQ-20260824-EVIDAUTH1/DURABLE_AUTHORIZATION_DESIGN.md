# Durable local authorization design

Status: candidate design only — no authority issued

## Trust boundary

The current in-memory experiment proves receipt scoping but is not sufficient for adoption. A production candidate must not accept an `AXCAPSESSION1`, actor provenance, operation identity, policy hash, revocation state or CSRF verdict supplied by the reviewer request body. Those values must be discovered inside the trusted local host.

The ceremony factory will accept one frozen host adapter containing:

- `authenticate(cookie, csrf, now)`, backed by AX-TOOL-CAP-024, returning the live session without exposing either secret;
- `resolvePrincipal(sessionId)`, backed by the host principal directory, returning actor ID, display identity, roles and a directory-generation hash;
- `readRevocation(sessionId, actorId)`, returning active/revoked plus a monotonic revocation generation;
- `readPolicy()`, returning `AXCAP-POLICY-2` bytes and SHA-256 from the installed policy authority;
- `beginOperation(operationId)`, backed by the durable one-use store described below;
- `now()`, owned by the host rather than the request.

The request supplies only cookie, CSRF, UUIDv7 operation ID, decision kind, rationale and exact subject references. The receipt records hashes and public identity metadata, never cookie, CSRF, bootstrap token or session secret.

## Exact authorization subject

`AXCAPEVIDAUTHSUBJECT1` is canonical JSON over:

- operation ID and decision kind;
- sorted affected capability IDs;
- exact template, generator, assertion-map, recommendation, recovery-audit, search-manifest and search-receipt path/SHA-256 references;
- authenticated session ID and expiry;
- independently resolved actor ID, sorted roles and principal-directory generation hash;
- installed policy version and policy SHA-256;
- revocation generation and active result;
- CSRF proof result bound to the authenticated session, represented only as `verified`;
- excluded formatter, preparer, gate and publisher actor IDs discovered from their receipts, not copied from the attempt.

The subject SHA-256 is the nonce identity. Assertion review and accessibility waiver use different operation IDs, sessions, roles and actors. The local host assurance remains non-portable.

## Durable one-use consumption

The store owns `capability-requests/<requestId>/local-authorizations/nonces/<subjectSha256>/`. It acquires the existing request-local exclusive lock, then atomically creates the subject directory. Directory creation is the irreversible reservation: a crash can withhold authority but cannot make the nonce reusable.

Inside the reserved directory it writes canonical, create-new files in this order:

1. `intent.json` (`AXCAPEVIDNONCEINTENT1`) binding the complete subject, operation, authenticated discovery results and intended receipt format;
2. `receipt.pending.json`, the complete canonical receipt bytes and SHA-256;
3. `complete.json` (`AXCAPEVIDNONCECOMPLETE1`) binding the intent and receipt hashes.

Every file is opened create-new, flushed, closed and re-read before the next file. The parent directory is synchronized where supported. Files are never replaced or deleted. A subject directory with `complete.json` returns the exact stored receipt only for the same operation ID and subject; it grants no second authority. A different operation, decision, session, actor, policy, revocation generation or artifact hash is replay and fails.

An incomplete directory is fail-closed. Recovery re-reads the current trusted session, principal, policy and revocation authorities. It may finish `receipt.pending.json` or `complete.json` only when every current binding equals `intent.json`; otherwise it writes an immutable `abandoned.json` reason and the nonce remains permanently consumed. Recovery never changes a decision or substitutes a reviewer.

## Revocation and expiry

Authentication, CSRF, role, five-minute reauthentication, expiry and revocation are checked twice: before durable reservation and again while holding the request lock immediately before writing `receipt.pending.json`. Drift abandons the reservation. A completed receipt records the authorization-time expiry and revocation generation; it is durable evidence of the decision at that time, not a reusable session credential.

## Downstream verification

Downstream audit and release tooling must verify the complete receipt schema, subject hash, intent/complete journal, exact map-template hash, separate accessibility waiver, actor independence, local-development/non-portable assurance, policy hash and affected-ID equality. It must reject a bare `{ format, decision }` object. Neither receipt alone marks the recovery audit eligible; eligibility requires both independently issued decisions plus fresh gate and release-set evidence.

## Required candidate tests before verification

- kill after reservation, intent and pending receipt; recovery stays fail-closed or finishes exact bytes;
- concurrent same-subject and different-subject operations under one request lock;
- exact idempotent read versus changed-operation replay rejection;
- session expiry, reauthentication drift, CSRF failure and revocation before and inside the lock;
- forged caller actor/roles ignored in favor of directory discovery;
- formatter, preparer, gate and publisher actor provenance recomputed from bound receipts;
- policy and principal-directory generation drift;
- separate reviewer/session/operation for assertion and accessibility decisions;
- Windows rename/open-handle interruption and immutable journal recovery;
- no secrets in journal, receipt, errors or diagnostic output.
