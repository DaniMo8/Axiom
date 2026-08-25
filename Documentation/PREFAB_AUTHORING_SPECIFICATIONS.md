# Prefab Authoring Session Specifications

Status: approved implementation contract.

The authoring session is a generic editor owner over one validated `PrefabTemplate`.
It retains an independent sorted identity mapping and sparse override list, but
borrows the template. The template must remain live for every operation.

- AX-ENT-017 `createPrefabAuthoringSession(template,mappings,parentId)` validates
  the complete candidate by instantiating it with no overrides. Mapping length is
  1..10,000 and `parentId` is null or a canonical scene UUID.
- AX-ENT-018 `commitPrefabAuthoringOverride(owner,localId,field,value)` validates a
  candidate sparse override through ordinary prefab instantiation before adoption.
  Replacing an existing localId/field is atomic. Translation values are finite and
  -100,000..100,000; component masks are integers 0..0xffffff.
- AX-ENT-019 `revertPrefabAuthoringOverride(owner,localId,field)` removes exactly
  one override after validating the resulting candidate. Missing overrides reject.
- AX-ENT-020 `instantiateAuthoredPrefab(owner)` returns the ordinary immutable
  prefab instantiation and never exposes retained arrays.
- AX-ENT-021 `copyPrefabAuthoringSnapshot(owner)` returns an independently frozen
  mapping/parent/override snapshot suitable for editor persistence and inspection.
- AX-ENT-022 `destroyPrefabAuthoringSession(owner)` releases retained mapping and
  override records exactly once without destroying the borrowed template.

All functions reject foreign or closed owners. Override ordering is canonical by
`localId:field`, making Save/Open and deterministic comparison stable. Candidate
failure leaves the prior session byte-for-byte observable state unchanged.

AX-WLD-040 atomically applies or reverts one X/Y/Z prefab instance position
override across the persistent `world.prefab-instance` flag and `world.transform`
value in one World history entry. Null reverts to the persisted base position.
AX-APP-331/332 expose the same apply/revert operation through the visible prefab
placement UI for its most recently placed instance. Applied base/flag/transform
state is part of the ordinary World scene Save/Open authority.
Component kind validation accepts lowercase dotted segments containing internal
hyphens, matching the established `world.prefab-instance` production schema.
