# Prefab project persistence specifications

Status: APPROVED production integration.

`encodePrefabTemplate` (AX-ENT-023) accepts one open, frozen `PrefabTemplate`
owner and returns independently owned UTF-8 `AXPFB1` bytes. The canonical object
contains sorted keys `descriptors`, `format`, and `prefabId`; descriptors retain
stable local hierarchy, masks, and finite local translation. The document is
bounded to 10,000 descriptors and 16 MiB. Closed, foreign, excessive, or invalid
templates fail without changing the owner.

`decodePrefabTemplate` (AX-ENT-024) accepts 1..16 MiB of fatal UTF-8, requires an
exact byte-for-byte canonical JSON representation and exact fields, independently
owns and freezes every descriptor, then delegates topology/range/cycle validation
to AX-ENT-005. Malformed UTF-8/JSON, aliases, extra fields, sparse arrays, invalid
topology, excessive entities and noncanonical text fail before returning an owner.

`commitWorkspacePrefabTemplate` (AX-PRJ-091) takes an exact Project workspace,
open prefab owner, UUIDv7 asset/command identities, and a trimmed 1..256 character
name. It creates or replaces the matching `axiom.prefab` asset candidate, validates
the full envelope, computes journal hashes, and checkpoint-commits before publishing
the workspace. Any validation, digest, journal, storage, cancellation, or stale
workspace failure preserves the current project and releases the busy fence.

`copyWorkspacePrefabTemplate` (AX-PRJ-092) resolves one exact UUIDv7 `axiom.prefab`
asset and returns its identity, name, and a newly decoded template owner. Callers
must destroy that owner. Missing/wrong-kind identity or corrupt payload fails
without changing the workspace.

`setWorldScenePrefabPublisher` (AX-APP-367) installs or clears the asynchronous
registration boundary. The Create prefab command retains its candidate only after
successful project publication; failure or UI teardown destroys it. Replacement
destroys the previous editor candidate, so repeated authoring does not accumulate
typed prefab storage.
