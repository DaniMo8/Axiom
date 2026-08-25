# Axiom final local conformance audit

Status: ACTIVE AND AUTHORITATIVE  
Updated: 2026-08-13

## Result

All locally executable roadmap work through Milestone 36 is complete. The verified
baseline is 990 automated tests, 796 governed exports, six immutable regression assets, and a
deterministic 161-module standalone artifact. Production reachability,
source style, documentation contracts, TypeScript builds, focused browser fixtures,
standalone reproducibility, and hosted/in-app Chromium runtime checks pass.

The current standalone witness is recorded by root
`axiom-standalone.manifest.json` and `axiom-standalone.sha256`; those generated files,
not historical prose, are authoritative for its byte length and SHA-256 digest.

## Governance result

- `APPROVED_FUNCTIONS.md` is the sole public callable-function registry.
- `INTERNAL_FUNCTION_CONTRACTS.md` governs private helpers and callbacks.
- `production-modules.json` separates production modules from tested foundations.
- Production imports, documented identifiers, referenced tests, ownership, teardown,
  and manifest disjointness are mechanically checked.
- Research and archived evidence never approve callable code.

## Delivery and compatibility

The hosted engine and standalone-over-HTTP pass startup, default animation loading,
New/Open, rendering, project synchronization, workers/extensions, diagnostics and
context recovery. The user confirmed direct-file default loading, deterministic
zero-worker fallback, and the typed extension VM. The rebuilt direct-file project
New/Open/Save/reopen workflow remains a manual certification check.

Firefox, Safari, Android, iOS, representative budget GPUs, real audio hardware,
physical touch/gamepads, assistive technology, complex text and long/background
audio remain external certification targets. They are not local implementation debt
and are listed only in root `TODO.md` and `COMPATIBILITY_MATRIX.md`.

## Archive readiness

No source, test, tool, manifest, package lock, regression fixture, project, or release
artifact may be removed as documentation cleanup. Completed milestone and research
records may be moved only under the checksum-first plan in
`PROPOSED_ARCHIVE_INVENTORY.md`, after reference and governance checks pass before
and after the move. Dated measurements remain evidence even when superseded.
