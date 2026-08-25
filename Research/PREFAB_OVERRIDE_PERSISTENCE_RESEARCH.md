# sparse prefab override and persistence research

Status: COMPLETE FOR FUNCTION SPECIFICATION  
Updated: 2026-08-07

## Primary-source findings

- The [glTF 2.0 node hierarchy](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#nodes-and-hierarchy)
  is a set of disjoint strict trees. Axiom must compile overrides without changing
  parent closure or permitting a second parent.
- [Godot PackedScene](https://docs.godotengine.org/en/stable/classes/class_packedscene.html)
  saves a node and the nodes it owns, while instantiation produces a separate scene
  hierarchy. This supports Axiom's source/instance ownership split.
- [Godot editor ownership](https://docs.godotengine.org/en/stable/tutorials/plugins/running_code_in_the_editor.html#instancing-scenes)
  explicitly controls which instantiated nodes are visible and persisted.
- Unity's current [Prefab instance Inspector](https://docs.unity3d.com/Manual/prefab-instance-inspector-reference.html)
  distinguishes instance overrides from changes applied back to the source and
  supports explicit revert/apply actions.

## Axiom decision

The first production override layer remains deliberately narrow: component mask and
local translation axes already accepted by AX-ENT-010. Overrides are addressed by
`(room provenance, occurrence key, field)`, not child array index or current UUID.
The durable UUID remains the reference identity; provenance is the rebase identity.

One new compiled owner must consume mappings and sorted sparse overrides together,
retain an independent consumed-override ledger, and publish only after the same
100,000-entity/64 MiB validation as AX-GEN-012. A separate transaction owner then
persists room anchors, explicit child mappings, sparse overrides, prefab source keys,
and exact forward/inverse hashes in one workspace command.

Applying an override to the shared prefab asset is out of scope for this slice. It
would affect all instances and requires asset-version/dependency invalidation. The
editor operation here changes one generated scene instance and supports explicit
revert by deleting its sparse row.

## Failure and rebase policy

- Unknown provenance/key/field, duplicate `(provenance,key,field)`, unsorted input,
  non-finite/out-of-range values, or a binding/mapping mismatch rejects atomically.
- Source reimport does not silently retarget. A missing occurrence key makes the
  scene stale and blocks compilation until the user reverts or explicitly rebases.
- Room movement remains an anchor edit and is not duplicated into child overrides.
- The project command writes the scene, every room/child UUID, and references every
  prefab asset. Undo removes the complete generated scene record exactly.

## Novel extension path

Future rebase can three-way compare old occurrence snapshot, new snapshot, and sparse
instance rows. Exact surviving keys retain UUIDs/overrides; removed or ambiguous keys
become explicit conflicts. No such repair is implicit in the first implementation.
