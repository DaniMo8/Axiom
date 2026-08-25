# World Scene authority v2

AX-WLD-062–066 add durable component-instance identity without changing the
established `WorldSceneDocument` byte format. The v2 authority owns the validated
Scene document plus an exact ledger containing one typed component UUID for every
`(entityId, component kind)` locator. Missing, orphaned, repeated, wrong-kind, or
colliding identities reject the whole authority.

Legacy adoption is deterministic. AX-WLD-065 hashes a versioned,
domain-separated key containing Project, Scene, Entity, and component kind, sets
RFC UUIDv8 version and variant bits, validates uniqueness, then stores the IDs in
the authority. The key is only an adoption mechanism: after migration, commands
must preserve stored IDs. Reset and schema-version migration preserve identity;
remove/re-add, duplication, and component retyping allocate new identities.

The migration receipt binds the original legacy Scene bytes and resulting v2
authority bytes. Component order cannot affect the result. Project namespacing
prevents identical imported legacy Scenes in different projects from sharing
component identities. Portable v2 command owners must update document and ledger
atomically; publishing a bare legacy Scene document as v2 authority is forbidden.

The legacy validator/encoder/decoder remain byte compatible. This permits exact
v1 reconstruction while v2 Save, checkpoint, Play, closure, and standalone paths
adopt the richer Scene authority incrementally.

AX-WLD-067 projects the authority into reference-closure evidence. Scene owns
Entity resources and each Entity owns its component resources. Component field
paths use the component ID, never an array offset, so reorder does not change
repair evidence or the closure digest.
