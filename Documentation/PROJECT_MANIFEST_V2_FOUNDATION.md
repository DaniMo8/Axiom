# Project manifest v2 foundation

Status: APPROVED FOUNDATION

AX-PRJ-127–129 define a canonical, independently validated project index over the creator-facing Game, Scene, Asset, and Data domains. Each domain contains typed stable root IDs governed by AX-PRJ-136; names remain presentation and cannot replace identity. A root's kind must agree with its owning domain, raw values and typed keys are globally unique across the Project and all roots, the project revision is fenced, unknown fields reject, and encoding owns canonical bytes.

The manifest also owns three non-workspace authorities. `blobAuthority` is a sorted, unique SHA-256 inventory plus its aggregate byte count. `buildSettings` names the web target, a Game-root entry ID, quality profile, and offline policy. `migration` records the source schema, exact v1 source hash when migrated, and the project revision at migration. Native v2 manifests use a null source hash; migrated v1 manifests must retain one. These fields are authored project metadata, not editor or runtime state.

`referenceClosure` binds the exact AXREFCLOSURE1 SHA-256 evidence and the Game, Scene, Asset, and Data revisions used to derive it. No domain revision may exceed the project revision. Prepare, commit, Play, and Build must independently assert the referenced closure before v2 becomes a live persistence authority.

This is a compatibility foundation, not an in-place replacement for `ProjectEnvelopeV1`. Existing `.axiom` files continue to use the v1 envelope until a separately reviewed migration binds every existing section entry and blob to the v2 index. No v1 field is silently renamed or discarded.

AX-APP-493–495 define the reimport publication boundary. Catalog and project candidates must both be fully prepared before transaction creation. Catalog commits first; if project publication fails, the catalog token is rolled back before the error is returned. Both participant commits must be failure-atomic internally. A rollback failure is surfaced with the original publication error as an `AggregateError`; it is never hidden.

The current AX-APP-071 adapter is retained for compatibility. It must not be described as all-or-none across both owners until its concrete asset-manager and workspace adapters implement the AX-APP-493 participant contract.
