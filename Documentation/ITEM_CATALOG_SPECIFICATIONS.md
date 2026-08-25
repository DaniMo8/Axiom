# Item Catalog Specifications

AX-ITM-001 compiles zero to 65,536 immutable generic item definitions. Durable
item and optional asset identities are lowercase 128-bit hex values. Each item
also has a unique canonical authoring key, localization message keys, category,
at most 128 unique tags, stack limit in `[1, 2,147,483,647]`, and at most 256
finite scalar metadata fields. No gameplay meaning is assigned to metadata.

AX-ITM-002 queries by durable identity or authoring key and returns an independently
owned definition or null. AX-ITM-003 returns a stable key-ordered owned snapshot.

AX-ITM-004/005 canonically encode and defensively decode under a 32 MiB byte,
one-million-node, depth-eight budget. AX-ITM-006 releases both identity indexes
and is idempotent for an authentic owner.

The catalog is deliberately separate from inventory quantities and equipment
assignments: one definition can be shared across many scoped stores and loadouts.
