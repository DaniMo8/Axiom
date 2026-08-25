# Standalone directory build research

Status: research input for `AX-REQ-20260824-DIRBUILD01`; it grants no production authority.

## Existing Axiom boundary

AX-PRJ-158–160 produce and reopen canonical `AXGAMEIR1` bytes, and AX-PRJ-161 produces a
deterministic single-file informational shell. There is no isolated boundary that turns verified IR,
runtime bytes, and reachable resource products into a directory-shaped output plan with hashes,
license closure, budgets, and source/output separation. Filesystem transaction ownership and a real
browser runtime are deliberately separate concerns.

## External findings

- Reproducible Builds recommends excluding timestamps, randomness, host details, and build paths
  from products, and byte-for-byte comparison is the meaningful reproducibility test.
- W3C Subresource Integrity defines algorithm-prefixed digest metadata for fetched resources.
- CSP `connect-src` controls script-initiated fetches. A directory runtime that loads local products
  therefore needs an explicit same-origin policy rather than an accidental network allowance.

Sources:

- https://reproducible-builds.org/docs/timestamps/
- https://reproducible-builds.org/docs/deterministic-build-systems/
- https://www.w3.org/TR/SRI/
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src

## Decision

Experiment with a pure compiler. It consumes already-verified frozen authority, verifies every input
product again through an injected SHA-256 adapter, rejects unreachable or unlicensed products, and
returns owned bytes plus a content-addressed manifest/report. It does not write, replace, delete,
publish, reopen source, compile runtime systems, or claim browser smoke coverage. A later governed
transaction writer can consume this plan without weakening the compiler contract.
