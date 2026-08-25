# PUBINV01 attempt 0002 independent review — 2026-08-25

Status: independent append-only review of immutable isolated attempt 0002 against
`CONTRACT.md`, the programmer design, initial independent review and TODO item 265.
The attempt, production and lifecycle records were not edited. No approval,
publication, adoption or lifecycle transition is claimed.

## Pinned attempt files

- `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0002/src/complete-publication-inventory-owner.ts` —
  `c346b8c0ecf610fde14de19ed74dffe25859d1c7ac182d65db98b73e398f3a97`
- `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0002/tests/complete-publication-inventory-owner.test.ts` —
  `74f5f6029c21d8fb998c9c102905908b8738266a9c28c4e62da9df3b5fe46dd9`
- `IMPLEMENTATION.md` —
  `79dc15ede9d0bc346013a0fb00ecfdcb510e2072b14547bfeeffc0580aba9381`
- `README.md` —
  `d69240956632840d1c2c3c130526cee42ed8c63d80995f5dae8028f00e31f649`

## Reproduced gates

- Focused suite: **4/4 passed**, 0 failed, 135.12 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed.
- `npm run governance`: passed (`1902` contracted exports).

There is no attempt-0002 benchmark or benchmark receipt, and the repository defines
no `format:check` script. Typecheck acceptance is not a formatting gate.

## Corrected behavior from the initial candidate

Attempt 0002 materially improves the experiment:

- each subordinate slot has available/consumed/released state and successful
  composition prevents ordinary replay;
- manifest lease/byte accounting uses checked addition/subtraction;
- inventory abandonment, available-subordinate teardown and paired reader release
  settle the happy-path ledger;
- generation advancement refuses nonzero leases/bytes/inventories/readers;
- contract/release pairs and global file paths are ordered, snapshot members and
  Project pins include release IDs, and same-path duplicates reject;
- consumed inventory metadata now exposes ordered releases, evidence hashes and
  file metadata, defensive bytes are copied, and a separate nominal Project-lock
  reader exists; and
- failed membership validation leaves the four supplied available slots retryable.

These close important initial replay, conflict and reader-surface defects in the
tested synchronous happy paths. The raw issuers remain explicit experimental
stand-ins, not approved dependencies.

## P1 — the documented reservation/acquisition state does not exist

`IMPLEMENTATION.md` and the design claim `issued -> reserved -> consumed`, with an
all-or-nothing reservation restored on failure. `Slot.status` contains only
`available | consumed | released`; `createCompleteInventory` performs all validation,
canonical construction and hashing while every subordinate remains `available`,
then writes `consumed` directly.

Ordinary single-stack calls cannot interleave, but canonicalization uses
`JSON.stringify` over internal ordinary arrays/objects. JavaScript can invoke an
inherited `toJSON` (for example from polluted `Array.prototype`), providing a
reentrancy callback while all four slots remain available. A nested composition can
therefore pass the same availability checks. The outer call does not recheck before
commit, allowing two inventories over the same leases and restoring the initial
double-settlement/underflow class.

The fix is a real private reservation established for all four exact slots before
any callback-capable/fallible proportional work, with one reservation nonce and
explicit rollback/consume settlement. Better, serialize fixed internal schemas
without callback-capable generic JSON and still retain the reservation as authority.

## P1 — commit is not failure atomic

After validation/hash, the implementation irreversibly sets all four slots to
`consumed`, then allocates/freezes the public owner, inserts the inventory WeakMap
entry and increments `s.owners`. Allocation or `WeakMap.set` failure after the first
status flip consumes the inputs without returning an inventory; leases remain live
and cannot be torn down because manifest status is consumed.

All output objects/state and ledger capacity must be preallocated and registered
inactive before the terminal commit. The terminal tail may then contain only proven
no-throw private scalar transitions, or a reservation rollback must be guaranteed
before authority escapes. Current tests have no failpoints or reentrancy case.

`consumeCompleteInventory` has a similar smaller tail: it allocates/inserts readers,
sets inventory consumed, then performs two checked counter increments. It should
preflight/preallocate the complete reader pair and ledger values before the first
irreversible status change.

## P1 — acquisition/cancel and terminal receipts are missing

The contract requires exact release on rejection, interruption or teardown, and the
design calls for explicit cancel plus immutable settlement receipts. Attempt 0002
has synchronous raw `issueExperimentalManifest` rather than a prepare/acquisition
owner or cancelable phase. It copies/hashes each file immediately. If a later file,
row limit, byte limit or hash fails, earlier private copies become garbage but no
acquisition ledger/terminal receipt proves their settlement.

`teardownExperimentalAuthority`, `abandonCompleteInventory` and
`releaseConsumedInventory` all return `void`; repeated calls merely throw. There is
no immutable receipt binding operation/generation, prior/terminal state, exact
leases/bytes released, inventory/membership identity or resulting ledger. There is
also no explicit cancellation distinction, interruption failpoint, timeout or
reconciliation API. Garbage collection is not the contract's exact settlement
authority.

Introduce nominal `prepareAcquisition -> commit | cancel` and terminal settlement
receipts, or explicitly narrow the contract to synchronous issuance only after
independent review. Current code does neither.

## P1 — ledger omits live subordinate authority

The state tracks leases/bytes (which indirectly keep a manifest visible), inventory
owners and reader pairs. It does not count available evidence, snapshot or Project-
lock owners. A factory with only those three stand-ins has an all-zero ledger and
may advance generation, permanently stranding still-issued tokens. Even after a
manifest is torn down, remaining non-manifest subordinates do not fence advancement.

This contradicts the design statement that generation advances only when
“subordinate owners” are zero. Add per-kind available/reserved/consumed counters or
one complete subordinate-set ledger; every issue, reserve, rollback, teardown and
consume transition must update it exactly and appear in settlement receipts.

## P1 — raw manifest allocation precedes complete preflight

`issueExperimentalManifest` validates, copies and hashes each file inside the same
loop. A hostile last file/row can reject after proportional copying/hashing of all
earlier files. The contract requires complete descriptor/count/length arithmetic
before proportional allocation. This regresses the initial candidate's two-phase
preflight.

Perform an exact hostile-boundary metadata pass first, including all row/file/byte
ceilings, storage properties, paths and ordering, then copy/hash. Raw inputs are not
frozen/exact and accessors/Proxies can run throughout; the README discloses Proxy
unsafety, but authentic adapters must replace this boundary before lifecycle use.

Storage coverage is also incomplete: no explicit resizable-ArrayBuffer rejection,
detachment/race handling, SharedArrayBuffer boundary tests, nonzero-offset tests or
copy/hash allocation failpoints exist.

## P1 — path and contract grammar remain incompatible/incomplete

Ordering/duplicates are significantly better, but `portablePath` still omits parts
of the governed AGGEVID policy: U+061C, U+200E/U+200F, BOM U+FEFF, U+FDD0–FDEF and
malformed/lone surrogate rejection. The tests cover only six representative bad
paths. Full exact grammar parity is required because PUBINV metadata is intended to
replace AGGEVID's raw validation.

`CONTRACT = /^AX-[A-Z0-9]+-\d{3}$/` rejects real multi-segment capability IDs such
as `AX-TOOL-CAP-015`, even though the contract explicitly composes approved tooling
dependencies. Tests use only `AX-AST-...`, hiding this compatibility blocker. The
contract ID grammar must come from the governed registry owner, not an incomplete
local regex.

The 1–256 release and aggregate 4,096-file ceilings, 64 MiB per-file and 1 GiB
checked total exist, but exact boundary/overflow tests are absent. Snapshot issuance
does not checked-sum aggregate declared lengths; composition eventually sums
manifest lengths, but malformed snapshot totals are not rejected at its own
authority boundary.

There is also a design-policy mismatch for shared outputs. `priorPath` is global
across every manifest file, so a second occurrence of an identical
path/hash/length tuple rejects before composition. The programmer design explicitly
permits the global projection to deduplicate that identical tuple while rejecting
same-path differing hash/length. Current code implements neither that deduplication
nor a canonical use-site-to-unique-output index, and therefore cannot represent
legitimate cross-release sharing expected by AGGEVID. The older contract's broad
“duplicate inputs reject” wording conflicts with the later explicit design and must
be resolved in one governed contract; implementation/tests cannot choose silently.

## Reader completeness and lifetime

`readCompleteInventory` now provides release-set ID, generation, release/file/byte
counts, membership/inventory IDs, ordered release/evidence/file metadata and
defensive copies through `copyLease`. Since global duplicates reject, file count is
also unique-output count, but the explicitly designed `uniqueOutputCount` field is
absent and should not be inferred by downstream code.

`readProjectLock` returns Project ID/revision and ordered contract/release/evidence
pins, but omits the design-required release-set ID. It also exposes no generation,
parent inventory ID/membership digest or separately derived lock digest, leaving the
lock projection insufficiently fenced to the exact inventory/generation from which
it was issued. The token's public fields contain only Project ID/revision. These
surface omissions are P1 for the claimed complete read surface because downstream
AGGEVID/Project composition must not recover fences from parallel raw state.

The two readers are lifetime-coupled only by requiring both exact tokens at release.
If either token is lost or one consumer is interrupted, there is no parent session
owner/cancel/destroy/reconcile operation; leases remain permanently live. A single
nominal reader-session owner should own both child views and settle them, or an
explicit parent teardown must invalidate both and return a receipt. Reads/copies do
not separately check inventory status/generation, relying on generation advancement
being ledger-fenced; that is safe only after the missing subordinate ledger is fixed.

Metadata projections are deeply frozen but reconstructed O(N) per call, with no
allocation ceiling/failpoint. The design called for bounded scalar queries; either
precompute one immutable projection before commit or specify/query bounded indexed
rows without repeated full allocation.

## Nominality, forgery and raw Proxy boundary

WeakMap nominal lookups correctly reject spread/mixed inventory and reader tokens
without inspecting caller objects. The test name mentions traps but does not actually
include a Proxy case in attempt 0002; it proves spread/mixed nominality only.

Raw issuers accept ordinary mutable arrays/records, use direct properties, spreads
and `.map`, and are explicitly Proxy/accessor/reentrancy unsafe. They do not represent
authentic AX-TOOL-CAP-003/015/020 or AX-PRJ-164 owners. No production claim may be
based on these stand-ins, their hashes or their apparent same-factory identity.

## Benchmark readiness

Attempt 0002 contains no benchmark fixture, harness, raw rows or append-only receipt.
That is the correct choice while authority/lifecycle correctness remains open, but it
is **not benchmark-ready** under the design. Before an integrated run it still needs:

- exact acquisition/preflight, copy/hash, reservation/commit, metadata traversal,
  byte access and teardown phase receipts;
- success, validation-failure, cancellation, abandonment and interruption ledger
  zero evidence;
- peak/high-water memory and exact copied/leased/released bytes;
- authentic owner adapters rather than raw stand-in issuance; and
- combined cold PUBINV01 + one AGGEVID operation at 256/4,096 in 30 fresh processes,
  with source/fixture/harness/runtime/environment/raw-row hashes.

The initial 39.6628 ms owner-only failure remains historical evidence; it cannot be
carried forward to 0002 or used as an integrated result.

## Test matrix gaps

The four tests cover ordinary replay, paired settle, abandonment, explicit teardown,
one retryable mismatch, six paths, duplicate/order, mixed tokens, defensive copies
and generation refusal with an active reader. Missing critical rows include:

- reentrancy during canonicalization and post-first-transition failpoints;
- partial acquisition cancellation and immutable receipts;
- generation advance with only evidence/snapshot/lock tokens;
- release/consume interruption and lost-reader reconciliation;
- actual Proxy/getter counts at every raw issuer and nominal API;
- multi-segment real contract IDs and full Unicode path grammar;
- exact 256/257, 4,096/4,097, 64 MiB and 1 GiB boundaries;
- detached/resizable/SAB/subclass/offset byte views;
- release-set ID and unique-output reader assertions; and
- metadata allocation/O(1) query behavior.

## Disposition

Attempt 0002 corrects ordinary subordinate replay, happy-path ledger settlement,
canonical ordering and much of the missing read surface. It does not implement its
documented reservation state, remains reentrant and non-atomic around commit, lacks
explicit acquisition cancellation and settlement receipts, omits non-manifest
subordinates from the generation ledger, copies before complete preflight, and has
contract/path and reader-fence gaps. It is not benchmark-ready or lifecycle-eligible.
The attempt remains immutable **research-only failed/incomplete evidence**. No
approval claim is made.
