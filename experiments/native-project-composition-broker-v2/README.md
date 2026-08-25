# Co-located native Project composition authority experiment

This append-only, unregistered experiment tests one narrow proposition: four Domain owners, a Blob owner, and the composed owner can be authenticated, reserved, pre-registered, and committed within one module-private authority boundary without exporting unchecked subordinate transitions.

The earlier cross-module broker attempt is rejected evidence. Separate private modules cannot expose a joint state transition without either exporting privileged mutation authority or introducing a fallible second transition. Accordingly, these owners are newly issued experimental owners and are not compatible with, nor replacements for, the earlier DomainSnapshotOwner or BlobSetOwner.

All validation, allocation, WeakMap registration, and local capture occur before commit's first state flip. After that flip, commit contains only seven fixed assignments and a return. This relies on a conforming, single-threaded JavaScript agent and module-private ordinary records whose own fields remain writable. Catastrophic engine/process termination is outside this in-process claim and requires durable recovery. If ordinary data-property assignment itself is treated as an admissible in-process throw, this experiment is rejected; JavaScript cannot provide the requested absolute guarantee.

The injected post-registration failure cleans every reservation and keeps the inactive composition unusable. Cleanup diagnostics are aggregated even though the injected diagnostic points do not prevent actual cleanup.

This does not establish schema enumeration, typed Project closure, digest recomputation, provenance authority, worker/cancellation behavior, lifecycle eligibility, catalog approval, publication, or production adoption.
