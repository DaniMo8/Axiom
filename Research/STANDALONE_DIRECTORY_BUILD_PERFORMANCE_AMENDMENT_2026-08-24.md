# DIRBUILD01 independent performance amendment

Status: candidate research evidence only. This does not approve, publish, adopt, or change a contract.

## Question and method

The hardened 2,000-resource compiler intermittently exceeded its original 50 ms P95 target and a
draft raised that target to 100 ms. This review tested whether the overrun represented unavoidable
SHA-256 work or avoidable compiler work. All SRI, byte ownership, exact input validation, canonical
serialization, path and license checks, ledger consistency, and output limits remained enabled.

The benchmark creates the complete frozen corpus outside the timed region. Each of 30 fresh Node
22.21.0 Windows x64 processes performs one warm-up per adapter, then records one compile with the
test adapter, one compile with real `node:crypto` SHA-256, and 2,006 isolated one-byte SHA-256 calls.
The benchmark and raw-sample generator are retained beside the candidate.

## Finding

The dominant avoidable cost was SRI conversion. The hardened implementation constructed eleven
BigInts for every one of more than 2,000 payload digests. Replacing that conversion with exact
three-byte numeric base64 encoding preserved standard SRI text and every self-consistency oracle.

| Process-isolated measurement | Minimum | P50 | P95 | Maximum |
| --- | ---: | ---: | ---: | ---: |
| Compiler, deterministic adapter | 22.279 ms | 24.235 ms | 29.639 ms | 30.945 ms |
| Compiler, real SHA-256 adapter | 27.801 ms | 29.261 ms | 33.534 ms | 46.314 ms |
| 2,006 isolated real SHA-256 calls | 2.701 ms | 4.527 ms | 5.598 ms | 6.220 ms |

Real hashing added about 5 ms at P50 and the entire isolated hash-call loop stayed below 5.6 ms P95.
The compiler therefore has material non-cryptographic validation, copying, sorting, and JSON work,
but it now retains roughly 16.5 ms of P95 headroom against 50 ms on the governed host. The maximum
real-hash sample also remained below 50 ms. This is a count-heavy, byte-light corpus; large media
builds remain O(B), and their progress/cancellation UX belongs to the future worker and writer.

## Budget adjudication

**Retain the original 50 ms P95 contract.** The evidence does not justify a 100 ms amendment. The
50 ms target is aligned with Axiom's cold project-processing policy: work above 1,000 authored
objects must run off the rendering thread, while the existing 10,000-object canonical-encoding
budget is 150 ms. DIRBUILD01 at 2,000 one-byte resources is smaller but performs stronger per-file
closure and integrity projection, so 50 ms is achievable and meaningfully regression-sensitive.

Creator UX remains explicit: directory compilation is worker-owned cold Build work, never a frame
budget or permission to block the editor. Large byte payloads require byte-throughput progress,
cancellation before publication, and a separate transactional writer. No automatic budget increase
is permitted for slower devices; platform calibration may select chunking or incremental reuse.

## Remaining limits

This evidence covers compiler CPU work on one host and exact corpus only. It does not cover disk
I/O, durable replacement, browser boot, cache/quota behavior, source reopen, low-tier hardware, or
multi-gigabyte hashing. Those are separate gates and cannot be inferred from this result.
