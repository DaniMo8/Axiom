# Attempt 0002 state machine

`issued -> reserved -> consumed -> reader -> released`

- A subordinate owner may instead move directly from `issued -> released`.
- Reservation is all-or-nothing across manifest, evidence, snapshot and lock.
- Validation failure restores all four owners to `issued`.
- Successful composition consumes all four owners exactly once.
- Inventory abandonment and reader release settle the same private byte leases.
- Generation advances only when subordinate owners, inventories, readers, leases
  and leased bytes are all zero.

Canonical membership uses contract/release identity order and globally increasing
portable output paths. Duplicate paths, conflicting paths, unsorted paths and
unsafe portable names reject before an inventory is issued.
