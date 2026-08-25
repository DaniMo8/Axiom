# BlobSetOwner broker reservation assessment

Status: research-only interface assessment; no composition, lifecycle, approval, or production authority.

A broker-only reservation/commit interface can enable a joint no-throw transfer, but the current public Blob binding and Domain
reservation APIs cannot prove it. Calling their public consume operations sequentially is permanently unsafe: whichever owner type is
consumed first can be stranded if the second consume rejects or allocates.

The smallest viable design is one broker module that shares private authority with both subordinate modules through non-exported
capability closures established at module initialization:

1. `reserveForComposition(fence)` validates and reserves without copying or consuming; the opaque reservation exposes no public commit.
2. The broker reserves exactly four distinct Domain owners plus one Blob owner, then checks one Project ID, all four unique domains,
   exact revisions/generations/index digests, exact Blob generation/set digest/reachability, and the typed-closure fences.
3. Each subordinate prepares a private transfer cell containing only already-owned state and a synchronous `commitInto(target)` closure.
   Preparation performs every validation and allocation that could throw. A failure releases every reservation in reverse order.
4. After the generation target is fully allocated, one synchronous broker commit invokes only reviewed no-throw state moves, marks all
   reservations consumed, and seals the generation owner. There is no await, hash, copy, callback, user code, getter, or allocation in
   this commit section.
5. The public modules expose inspect/reserve/release only. Public premature consume is removed; consumed Domain DTOs and Blob scalars are
   never accepted as authority. The broker receives private state, not recreatable records.

TypeScript module privacy alone cannot share WeakMap state safely across two independently imported modules. Passing exported “secret”
symbols, commit tokens, or registration callbacks would create a forgery/registration escape. The experiment therefore needs either a
single composition-owned module containing both subordinate state machines, or factory-created subordinate modules whose private broker
closures are captured once and never returned publicly. This must be implemented and tested as a separate cross-type broker attempt;
the current BlobSetOwner remains intentionally non-composable and research-only.
