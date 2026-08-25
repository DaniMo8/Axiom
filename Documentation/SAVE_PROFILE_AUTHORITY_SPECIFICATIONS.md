# Save/profile authority specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-SAV-001 creates a storage-neutral authority for 1–32 named save/profile slots,
one target schema version, a validator, and SHA-256 adapter. AX-SAV-002 validates
and canonically encodes a candidate before calculating integrity and atomically
publishing the slot. Existing valid content survives every failure.

AX-SAV-003 verifies integrity before decode, applies an exact contiguous migration
path, validates the target version, and returns an independently owned value.
Downgrades and partial migration paths reject. AX-SAV-004 returns immutable slot
metadata without payload aliases. AX-SAV-005 removes one slot explicitly.
AX-SAV-006 destroys all retained bytes and callbacks idempotently.

AX-SAV-007 copies every slot as stable-ID-sorted, frozen metadata plus independently
owned canonical bytes for a filesystem, browser, cloud-neutral, or test adapter.
AX-SAV-008 validates capacity, identities, revisions, target versions, byte lengths,
SHA-256 integrity and decoded payloads before atomically replacing all slots. Failure
retains the prior authority. Validator-approved forward fields remain byte-for-byte
owned by the adapter record and survive restore; caller byte mutation cannot alias
the authority. Complexity and retained storage are linear in total slot bytes.

AX-SLS-001/002 provide the concrete browser-local adapter. The adapter accepts only
an `axiom.save.*` key, uses a five-million-character publication budget, base64 owns
binary records, and restores exclusively through AX-SAV-008. Missing storage is an
explicit `false`; malformed, oversized or corrupt storage rejects without replacing
the live slots.

AX-SAV-009–011 own a storage-neutral autosave cadence from 10 seconds through one
hour and one to eight rotating `autosave.N` recovery slots. Service before the due
time returns a frozen no-op receipt. A due service advances its timestamp and ring
only after AX-SAV-002 succeeds, so validation, capacity or integrity failure remains
retryable and cannot skip a recovery generation.

AX-SPU-001 owns a caller root, borrows one Save/Profile authority, and injects
snapshot, migration, load-publication and clock callbacks. It renders named slots
with Save/Load/Delete actions and contained status. AX-SPU-002 explicitly refreshes
metadata. AX-SPU-003 removes exact listeners and borrowed callbacks without
destroying the authority. UI actions serialize locally to prevent double commits.

Slot IDs are lowercase dotted identifiers of 1–64 code units. Canonical payloads
are 1 byte–16 MiB. Revisions are monotonic safe integers and timestamps are caller-
supplied finite nonnegative milliseconds, keeping deterministic tests and replays.
