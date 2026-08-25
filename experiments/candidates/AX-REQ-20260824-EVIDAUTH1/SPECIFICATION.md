# Explicit evidence local authorization ceremony contract

Status: CONTRACT CANDIDATE — NOT APPROVED

`createExplicitEvidenceAuthorizationCeremony(root, trustedHost)` creates an opaque local authority backed by create-new nonce journals. `authorizeExplicitEvidenceRecovery(ceremony, context, attempt)` discovers authenticated authority through the trusted host and returns either `AXCAPASSERTREVIEW1` or `AXCAPA11YWAIVER1`. `recoverExplicitEvidenceAuthorization` can finish only exact pending receipt bytes under unchanged authority.

The context binds sorted affected capability IDs and exact path/SHA-256 references for the descriptor template, generator, assertion map, unauthenticated recommendation, recovery audit, search manifest and search receipt. It also names formatter, preparer, gate and publisher actors that cannot review. The attempt selects exactly one decision kind, presents CSRF and supplies substantive rationale.

Assertion review requires `evidence-map-reviewer`. Accessibility N/A requires `accessibility-waiver-reviewer`. Both require a live UUIDv7 AXCAPSESSION1, matching CSRF, a reauthentication no older than five minutes and a `local:` actor. The two decisions require different actors and sessions. A session ID and canonical subject digest can each be consumed once during the ceremony lifetime.

Receipt assurance is honestly local-development and non-portable. Assertion review grants no accessibility waiver. Accessibility waiver states only `not-applicable-headless-no-user-interface` and grants no assertion review. Neither grants audit eligibility, capability approval or publication.

This candidate intentionally does not write receipt files, alter the audit, integrate release tooling or change approved session/authorization modules. Durable cross-process consumption and downstream receipt verification require separate reviewed adoption work before publication.
