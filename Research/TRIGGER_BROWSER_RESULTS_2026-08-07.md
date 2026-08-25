# browser experiment evidence

Status: MEASURED CHROMIUM EVIDENCE — PARTIAL  
Date: 2026-08-07

Environment: in-app Chromium 151 on Windows (`Win64; x64`), served locally.

- Ten million-rule sparse-wakeup samples, each timed over 100 in-place rounds,
  measure `1337.0002x` P50 and `2029.5019x` P95 versus polling.
- Checksums are exact and reverse storage is `4.400004` bytes/read edge.
- Full-change indexed fallback is exact and takes `0.7063x` polling time, below
  the `1.5x` maximum.
- Twenty 10,000-effect page-fork commits measure `0.2000 ms` P50 and `0.3000 ms`
  P95; copied bytes equal changed-source bytes.
- Typed causal bookkeeping remains exactly 12 bytes/record with explicit truncation.
- A separate Node corpus proves exact deduplication at 1/4/16/32 reads per rule;
  four-edge storage is `6.10001` bytes/read edge.

These results satisfy H25-A's numeric gates on this Chromium target and H25-B's
browser timing gate. M24 production ownership, allocation instrumentation, Edge/
Firefox/Safari/mobile, hostile graph/payload corpora, trace side-arena/wrap, and
integrated cascade rollback remain before production approval.

## Authoritative-candidate follow-up

The specified AX-TRG-001–008 candidates were compiled and exercised in in-app
Chromium after M24 production adoption. A canonical 100,000-trigger instantaneous
chain with 100,000 read edges compiled in `342.6000 ms` and accounted 14,539,939
bytes. Thirty sparse collections, each changing 100 of 10,000 keys and returning
exactly 1,000 unique canonical ranks, measured `0.1000/0.6000/1.3000 ms`
P50/P95/P99. A four-record, 64-byte-payload causal owner accounted 160 bytes and
whole-tree eviction retained sequences `[20,21,30,31]` with exactly one lost tree.

The 100,000-node nonrecursive test, 2,000 randomized independent-set oracles,
cycle/delayed-cycle metamorphics, hostile descriptors, NFC/UTF-8 bounds, complete
tree eviction, truncation, and lifecycle tests pass. AX-TRG-001–008 remain
verified isolated until the condition/effect/objective cascade tranche proves M24
atomicity and production adoption.

The AX-TRG-009–015 cascade follow-up executes real M24 typed-store transactions.
Across 100 Chromium samples, a 999-trigger/999-effect resync cascade (two waves,
1,998 condition evaluations, reset outside the timed region) measured
`0.7000/2.1000/5.5000 ms` P50/P95/P99 and owned 138,870 runtime bytes. The hostile
10,000-trigger/10,000-effect ceiling measured `7.2000/9.1000/10.3000 ms`, produced
checksum 10,000, and owned 1,390,009 runtime bytes. The earlier H25-B page-fork
commit remains `0.3000 ms` P95; the larger numbers honestly include condition
evaluation, sparse wakeup, exact M24 canonicalization, second-wave stabilization,
and commit. The 10k ceiling is an offline/adverse bound, not a frame budget.

Focused tests additionally prove instant versus next-tick delayed dependencies,
first-use cooldown, once rearm, exact M24 saturation visible inside the overlay,
terminal objectives, intent/effect/wave ceilings, stale-owner rejection, trace
publication, and byte-identical authoritative rollback.
