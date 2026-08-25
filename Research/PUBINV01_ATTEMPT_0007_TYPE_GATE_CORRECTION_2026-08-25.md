# PUBINV01 attempt 0007 type-gate correction — 2026-08-25

The independently pinned attempt 0007 runtime and tests remain byte-for-byte
unchanged. Its 20 runtime tests passed, but experiment typechecking exposed that
Axiom's local `node:assert/strict` declaration omitted Node's existing
`strictEqual(actual, expected, message?)` method.

The shared declaration now includes that method. This is a type-surface correction
only; it adds no runtime behavior and makes no PUBINV01 lifecycle, benchmark or
approval claim. Attempt 0007 and its independent review remain the authority for
the experimental runtime semantics.
