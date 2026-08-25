# diagnostics, export, and transport experiment results

Status: ADOPTED, TESTED, AND PRODUCTION-INTEGRATED  
Updated: 2026-08-11

## H36-A generational telemetry — adopted

AX-DIA-003–009 pass privacy omission, sixteen histogram buckets, generation wrap,
trace loss/order, failure atomicity, lifecycle, 10,000-metric sparse/full activity,
and zero warm typed-array construction. In current in-app Chromium, 160 sparse
frames touching 100 of 10,000 metrics measure `0.10 ms` P95 against the `0.25 ms`
gate; the observed maximum was `1.80 ms`. AX-APP-137 exposes only aggregate counts
and bytes at the selected `public|local|project` ceiling.

## H36-B hierarchical state localization — adopted

AX-DIA-010–015 pass equal/no-op/reorder/multiple-difference, exact byte verification,
rollback, budget, lifecycle, and 65,536-page controls. Localization exceeds the
required tenfold digest-comparison improvement. In current in-app Chromium, 160
updates across 1,024 owned 4 KiB pages measure `0.10 ms` P95 against the `0.5 ms`
gate; the observed maximum was `0.50 ms`.

## H36-C reproducible transactional export — adopted without cache

AX-TOOL-BLD-001 now performs two independent manifest/source reads and complete
compositions, compares input and artifact bytes, stages, re-reads, structurally
smoke-checks and hashes the artifact, cleans staging, and publishes the authoritative
HTML last. Path escape/collision, mutable options, pre-abort preservation, exact
digest, two-successive-build equality, direct-file import-map structure, and canonical
witness tests pass. The cache remains rejected: identical clean composition is the
proof, while cache reuse would add stale-key authority without improving runtime.

The production artifact is `45,010,464` bytes across 162 modules, SHA-256
`03f67c46dcc505d2d0e107698bbc6440b481bb528e5f64a3e7036af841b0407a`.
Its path/clock-free `axiom.reproducibility.v1` witness records two independent builds,
aggregate input SHA-256
`43aac77008ad87d9e8da851995e66d72d3d41e7154ae12c1d84f4290e2d5e860`,
and every sorted input byte count/digest.

## H36-D transport-independent commands — adopted as offline readiness

AX-NET-001–009 pass empty/maximum/corrupt frames, alias/failure atomicity, a
one-million-frame allocation control, every replay word/window boundary, duplicate
authority after take, queue/byte ceilings, maximum 4,096-message ownership, and
loss/duplicate/reversal convergence. AX-APP-137 round-trips a canonical command
through production staging and explicitly opens no socket. Authentication, live
WebSocket/WebTransport adapters, servers, and deployment remain future application
work, not silently implied engine authority.

## Browser and security evidence

Hosted production Chromium reports successful canonical-command, state-divergence,
and local privacy-snapshot status. The standalone contains no external runtime URL,
uses the documented inline/direct-file profile, and has an exact SHA-256 witness.
The strict hosted policy and `worker-src 'none'` fallback remain verified. Browser
automation is policy-blocked from navigating `file:`. The exact rebuilt standalone
was user-confirmed by direct-file launch on 2026-08-13: deterministic zero-worker
fallback and the typed extension VM both report verified.
