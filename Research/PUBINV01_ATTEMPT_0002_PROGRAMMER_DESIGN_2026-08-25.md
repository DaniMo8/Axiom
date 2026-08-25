# PUBINV01 attempt 0002 programmer design — 2026-08-25

Status: design input for an isolated experiment; no approval or production use.

## Decision

The initial WeakMap nominal boundary can be retained, but its ownership model
cannot. Attempt 0002 uses an atomic acquisition across manifest, evidence,
publication snapshot and Project-lock stand-ins. The set is reserved once,
validated as a unit, then either consumed by one inventory or settled. No
subordinate token may participate in a second inventory.

The lifecycle is `available -> reserved -> consumed-by-owner -> active-reader ->
settled`, with explicit cancel, inactive-owner destruction and reader release.
Generation advances only when reservations, subordinate owners, inventories,
readers, leases and leased bytes are all zero. Terminal calls return immutable
settlement receipts; repeated terminal calls reject without changing counters.

## Complete read surface

The consumed reader must expose bounded frozen scalar queries for:

- release-set ID, generation, release/file/unique-output counts, leased bytes,
  membership digest and inventory ID;
- ordered contract/release identity, evidence digest and file count;
- ordered path, digest, length and canonical unique-output index;
- defensive file-byte copies; and
- a separate nominal, parent-lifetime-bound experimental Project-lock reader with
  project ID/revision, release-set ID and ordered contract/release/evidence pins.

This is enough for an AGGEVID experiment to compose without parallel raw metadata.
It is not authentic AX-TOOL-CAP-003/015/020 or AX-PRJ-164 authority.

## Canonical membership

Contract/release pairs and per-release paths are strictly ordered and unique. The
global projection may deduplicate an identical path/hash/length tuple; the same path
with a different hash or length rejects. Snapshot members and Project pins bind both
contract and release IDs. Portable paths use the existing governed AGGEVID grammar:
NFC relative slash paths, with controls, bidi marks, BOM, malformed surrogates,
noncharacters, empty/dot segments, Windows device names, trailing dot/space,
backslashes and colon forms rejected.

## Evidence sequence

Correctness comes before another integrated budget claim. Focused tests cover
replay, one-of-four reuse, teardown, failure settlement, generation fencing,
ordering/conflicts/grammar, nominal forgery, reader lifetime and immutable copies.
The next benchmark must report acquisition/preflight, copying/hashing, commit,
metadata traversal, byte access, teardown, high-water memory and both success and
failure ledgers. Only then should the unchanged 30-fresh-process combined
PUBINV01+AGGEVID1 P95 <= 25 ms gate run.
