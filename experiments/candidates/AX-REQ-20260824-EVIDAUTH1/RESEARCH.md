# Explicit evidence local authorization research

Status: candidate research only

The approved AX-TOOL-CAP-022–025 session boundary already provides a one-use bootstrap, local principal, bounded authenticated session, CSRF proof, UUIDv7 session identity, expiry and honest `local-development` assurance. AX-TOOL-CAP-021 additionally demonstrates evidence-fenced role authorization and independent actor checks. These are dependencies, not contracts that this experiment may modify.

The recovery workflow needs two decisions with different meanings. Assertion review establishes only that mapped tests truthfully support listed gates. Accessibility waiver establishes only that headless functions have no user interface to assess. Combining them would let a reviewer accidentally waive a gate while reviewing unrelated evidence, so the experiment requires separate roles, actors, authenticated sessions and receipt formats.

An unauthenticated recommendation is useful evidence but is not authorization. Loopback and a local session are also non-portable: they do not prove operating-system or human identity. Receipts therefore state `local-development`, authenticated local session, and `portable: false`, and expressly deny audit eligibility, capability approval and publication.

The experiment is cold and non-hot. It performs bounded validation and SHA-256 over small canonical metadata only. It retains neither source bytes nor secrets. The safe fallback is to leave the assertion map review-pending, the accessibility row waiver-required and the recovery audit ineligible.
