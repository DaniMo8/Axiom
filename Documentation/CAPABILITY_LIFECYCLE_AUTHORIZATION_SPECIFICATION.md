# Capability lifecycle authorization

Status: approved contract. Function: AX-TOOL-CAP-021.

AX-TOOL-CAP-021 is the policy boundary between an authenticated host session and the existing request, approval, publication, recovery, and Project-adoption commands. It does not authenticate a user and does not mutate lifecycle state. A host must create the immutable session from its trusted identity adapter; browser fields never select actor identity or roles.

The decision binds the action to the exact request ID, transition sequence, evidence hash, Project ID, server time, and CSRF proof. Approve and Decline require an independent engine reviewer. Publish and Recover require publisher authority. Adopt requires a published update, a selected writable Project, and Project owner/editor authority. High and critical risk actions require authentication no older than five minutes. Expired sessions, stale evidence or sequence, wrong state, self-approval, missing publication, non-writable projects, and invalid CSRF fail before mutation.

The local development host must label its assurance honestly; loopback access is not proof of operating-system or human identity. Production adapters should use SSO/OIDC while preserving this decision contract. POST handlers must reauthorize immediately before calling governed mutation functions, journal idempotency durably, and return canonical backend receipts without optimistic client state.

`tests/capability-lifecycle-authorization.test.mjs` covers independent approval, self-approval, role denial, stale fences, invalid CSRF, expiry, publication and writable-project requirements, and risk-based reauthentication.

AX-TOOL-CAP-026–028 provide a write-once operation intent and separate terminal result beneath the request, plus one exclusive request-local lock. The intent stores the exact safe authorization, evidence precursor, decision fields, and UUIDv4 operation identity before mutation; no cookie, CSRF token, bootstrap token, or session secret is journaled. New AXCAPTRANS1 receipts bind that operation ID while legacy receipts remain byte-compatible without the optional field. The host re-reads state and evidence after acquiring the lock and records a stable failure if either fence moved.

Exact completed or failed retries return the recorded outcome. Changed operation-ID reuse is rejected. If interruption occurs after the transition but before the result, reconciliation requires the exact next transition's operation ID, state edge, actor, timestamp, rationale, artifact, evidence list, and policy before reconstructing the result from the immutable intent. If no transition occurred, the same operation may resume while holding the same lock. A foreign transition becomes superseded and is never retried. The authenticated lookup exposes missing, resume, busy, superseded, failed, or complete state without submitting a new decision.
