# Standalone directory build compiler candidate

Status: contracted experiment only; production imports are forbidden.

`compileStandaloneDirectoryBuild` compiles verified `AXGAMEIR1` bytes, one pinned runtime module,
and the complete reachable resource closure into an owned deterministic directory plan.

## Authority and separation

Inputs are frozen plain records/arrays. Every byte product carries its expected lowercase SHA-256
and is rehashed. Resource paths are lowercase ASCII canonical relative POSIX paths under `assets/`;
Windows device segments, reserved output names, traversal, backslashes, percent encoding, Unicode
confusables, case-fold collisions, and duplicates reject. The compiler never accepts a source path
or reads or writes a filesystem. Source package identity is recorded only as a hash; absolute paths,
times, hosts, users, and random values never enter output. `outputRoot` is a bounded portable target
label, not filesystem authority, and does not enter output bytes.

Every resource must be explicitly marked reachable and have a bounded, structurally valid
SPDX-shaped license expression. This experiment validates expression shape, not identifier existence
or license compatibility; an independent license-policy resolver remains required.
The exact capability pins already carried by IR are projected into the build manifest. Candidate or
unapproved code is outside the input contract.

## Output

The plan contains sorted caller-owned file copies: `index.html`, `runtime.mjs`, `game.ir`, reachable
resources,
`manifest.json`, `licenses.json`, and `build-report.json`. Payload records bind path, role, byte count,
SHA-256, and SRI text. Metadata is insertion-defined canonical JSON with a final LF. The manifest
describes payload files and intentionally cannot hash itself; the outer receipt ledger binds every
payload and metadata file, avoiding recursive self-hashing. The receipt binds the IR, runtime,
source-package hash, every output hash, total bytes, and a digest over the complete file ledger.

The HTML uses a restrictive CSP (`default-src 'none'`, `connect-src 'self'`) and an exact
SHA-256-SRI-pinned module with anonymous CORS mode. Runtime behavior and browser boot remain
downstream responsibilities.

## Failure, bounds, and budget

Malformed/mutable/accessor/prototyped/sparse input, invalid hashes, hash mismatch, incomplete
license/reachability closure, invalid paths, collisions, more than 65,536 resources, any product over
64 MiB, or total output above the explicit 1 KiB–512 MiB budget rejects without output. The adapter
must return canonical SHA-256. Complexity is O(N log N + B). The experimental performance budget is
50 ms P95 for 2,000 one-byte resources with a deterministic test adapter, two warmups, and at least
20 measured samples reporting minimum, median, P95, and maximum. After replacing avoidable
BigInt-based SRI encoding, 30 process-isolated samples measured 29.639 ms P95 with the deterministic
adapter and 33.534 ms P95 with real Node SHA-256. Separately timing 2,006 real SHA-256 calls measured
5.598 ms P95, showing cryptographic call throughput is a minority of this byte-light corpus. See the
independent performance amendment; broader hardware calibration remains required before validation.

Cancellation, staging, durable replacement, rollback, cache/quota policy, browser smoke, and source
reopen are explicitly not claimed by this pure candidate.
