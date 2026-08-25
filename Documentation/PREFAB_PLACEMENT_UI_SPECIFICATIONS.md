# Prefab placement UI specifications

AX-APP-412 `requestPrefabPlacement` is the shared visible/agent command boundary.
It accepts a live placement UI and frozen draft containing asset identity, name,
bounded count, origin and step vector. It derives sibling order from the current
World authority, allocates stable IDs, composes ordinary prefab entities, and commits
one World transaction. Success returns a frozen receipt with every entity ID, first
identity, count and resulting revision. Invalid candidates publish nothing. The
visible Place control calls this function; automation requires no DOM scraping.

AX-APP-331/332 apply and revert persisted position overrides through the same
boundaries used by the visible controls. Both return frozen receipts identifying
the operation, entity, axis, effective authored value and resulting World revision.
