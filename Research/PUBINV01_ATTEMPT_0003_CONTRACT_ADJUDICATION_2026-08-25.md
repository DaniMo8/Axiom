# PUBINV01 attempt 0003 contract adjudication — 2026-08-25

Status: programmer design adjudication for an isolated experiment. No lifecycle
advancement or production authority.

## Duplicate policy

The binding `CONTRACT.md` says duplicate inputs reject. Attempt 0003 therefore
rejects every repeated global output path, including an identical path/hash/length
tuple shared across releases. Per-release paths and the flattened global path set
must be strictly ordinal-sorted and unique. Same-path/different-content remains a
conflict, while same-path/same-content remains a duplicate. Supporting shared-output
deduplication later requires an append-only contract amendment and a separate
re-contract lifecycle decision; an experiment may not silently select the later,
more permissive programmer-design suggestion.

## Failure-atomic commit

Preparation performs every fallible action: hostile validation, limits, copying,
hashing, canonical encoding, token/receipt allocation and private WeakMap
registration of a `PREPARED` owner. The exact four subordinate records are then
reserved with one nominal acquisition.

The terminal commit contains only transitions over owned scalar records:

1. reserved inputs become consumed;
2. the pre-registered owner becomes active;
3. ledger counts transfer from acquisition to owner; and
4. the acquisition becomes committed last.

It performs no allocation, hashing, reflection, callback, collection insertion or
freezing. Injected integer failpoints are caught by the wrapper; rollback restores
the captured ledger, returns reserved inputs to available, marks the prepared owner
aborted and settles the acquisition using prebuilt immutable receipts. Consumers
accept only active owners.

Receipts bind acquisition/factory/generation identity, terminal state/reason,
leases/bytes, ledger before/after and subordinate-set digest. This experiment can
prove synchronous exception and injected-failure settlement only. It must not claim
in-memory settlement after process termination; durable interruption recovery needs
a separately governed persistent journal authority.
