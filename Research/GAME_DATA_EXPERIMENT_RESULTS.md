# game-data experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Layout corpus

Command: `npm run experiment:game-data`  
Owners: 100,000  
Value kind: f64; sparse row: i32; 20 read rounds

| Occupancy | Dense bytes | Sparse bytes | Dense read ms | Sparse read ms |
| ---: | ---: | ---: | ---: | ---: |
| 1% | 800,000 | 12,000 | 1.619 | 1.587 |
| 10% | 800,000 | 120,000 | 0.864 | 0.948 |
| 25% | 800,000 | 300,000 | 1.069 | 1.073 |
| 50% | 800,000 | 600,000 | 2.332 | 2.099 |
| 100% | 800,000 | 1,200,000 | 4.051 | 4.747 |

Checksums were exact at every occupancy. Timings are single-process exploratory
measurements and must not be generalized to browser hardware yet.

## H24-A decision

The proposed fixed 25% dense crossover is **REJECTED**. At 25%, sparse used 62.5%
fewer bytes with equal observed read time. At 50%, sparse still used 25% fewer bytes
and was not slower in this run. For f64 values plus i32 rows, exact storage break-even
is `12n = 8N`, or occupancy 2/3. The next candidate therefore selects sparse below
2/3 and dense at/above it, subject to browser P95 churn/read/write tests and other
numeric kinds. This is a measured revision, not an approved runtime design.

## H24-B transitive-DAG evidence

The generation-stamped root queue visited exactly 1,000 roots for a 1%-dirty
100,000-node control versus 100,000 evaluations for full work. A second binary
derived DAG propagated those roots through 6,538 transitive dependants and produced
the exact full-recompute checksum `601867.4442138672`, versus 100,000 full
evaluations. At 100% dirty it visited exactly 100,000 nodes and matched the full
checksum `799856.9183197021`. This is 15.3x fewer derived evaluations in the sparse
case and no evaluation overhead at full dirtiness.

The operation-count gate passes provisionally, including deterministic topological
min-heap ordering. A follow-up 2,048-node/2,728-edge randomized corpus plus a
1,024-node deep chain, diamond, and 4,095-way fan-out is edge-order invariant and
matches full evaluation. Cycles report the exact deterministic path `1>2>1`; a
hostile 10,000-node cycle is found iteratively without call-stack recursion.
The corrected Chrome 151 corpus excludes oracle checksums from both timed spans.
It remains exact, but reaches only `0.4000x` P50 and `0.6667x` P95 speedup. H24-B
is therefore **REJECTED** against its required `3x` gate; retain the simpler control.

## Verification

Four isolated tests pass: exact value equivalence/crossover, exact root-frontier
counts, transitive DAG equality/full fallback, and malformed/excessive limits.
Experiment and test TypeScript configurations pass.

No function may be added to the approved registry from this partial result.

## H24-C grouped-control modifier cache

The corrected control scans only each target's eight already-grouped canonical
modifiers. Over 1,000 targets and ten rounds it produced checksum
`5218629.110149998` in 2.5214 ms. The two-f64 reduction cache produced the exact
same checksum in 1.1996 ms, a 2.10x exploratory speedup, at exactly 16 bytes per
modified target. This passes the stated 1.5x and 16-byte gates in Node.

The earlier all-modifier filter control was discarded as invalid evidence. A
100-sample removal/expiry follow-up remains exact and measures rebuild P99 at
`0.0693 ms` versus `0.0932 ms` for grouped ordered scan (`0.7436x`), so the stated
removal rejection condition did not trigger in Node. Chrome 151 repeats 1,000
removal/expiry samples exactly; scan and rebuild both report `0.1000 ms` P99
(`1.0x`). GC distributions, other phases, overflow, and zero-allocation
instrumentation remain; H24-C is provisional.

## H24-D committed change coalescing

A 100-write contiguous chain to one owner/key publishes one record containing the
first old value and final new value. Two unique keys with capacity one publish only
an explicit `{kind: "resync", requiredRecords: 2}` marker, never a partial batch.
Malformed discontinuous chains fail before publication. The semantic gate passes;
the prototype's string/Map index is intentionally not production-suitable and must
be replaced by dense generation stamps during specification.

Three additional isolated tests cover cache equivalence/bytes, coalescing/overflow,
and hostile modifier/change-chain validation.

Three follow-up tests cover removal/expiry P99, randomized/adverse DAGs, malformed
and duplicate edges, exact short cycles, and a 10,000-node hostile cycle.

## Numeric and scoped-save oracle

Nine boundary cases cover i32/u32 saturation, all four integer rounding policies,
f32 narrowing, f64 maximum, and canonical positive zero. Campaign/profile values
sort and round-trip byte-identically while entity, scene, and transient values are
excluded. Duplicate identities, invalid ranges, non-finite values, malformed UTF-8/
JSON, and noncanonical ordering are rejected. A follow-up adds 100,000 deterministic
mixed i32/u32/f32 saturation cases; every result stays in range, canonicalizes
negative zero, and is idempotent under a second canonicalization.

## Inventory and blackboard oracle

A 20,000-stack immutable item-definition corpus and 1,000-owner typed blackboard
workload pass canonical order, exact values, and injected invalid-final-write
rollback. Inventory quantities enforce per-item maxima and remove zero stacks;
blackboards cover boolean, i32, f64, and nullable durable-entity references. The
canonical combined evidence remains below 2 MiB. Unknown items, overflow, wrong
value types, duplicate definitions, malformed IDs, and workload ceilings reject
before publication. Integration with the M20 envelope and browser timings remain.

## Isolated compiled-schema candidate

The first contract-shaped candidate implements AX-DAT-001–004 outside production.
It owns and canonically sorts numeric, item, and blackboard definitions, rejects
accessor-bearing records and cross-domain aliases, enforces exact f32/integer
representability, canonicalizes ties-to-even/saturation/negative zero, exposes only
deeply frozen snapshots, and closes idempotently. A maximum 65,535-definition
domain compiles and snapshots iteratively. Four focused candidate tests pass;
store leases, transactions, modifiers, persistent bytes, and browser measurements
remain before any API can be approved.

The second candidate tranche implements AX-DAT-005–009, AX-DAT-012–016, and
AX-DAT-019 semantics outside production. Schema leases prevent premature closure;
entity owners use generation-encoded handles and reject stale reuse. A single-store
transaction fence coalesces staged numeric, inventory, and blackboard writes,
publishes canonical change order or an explicit resync marker, and commits all
domains together. Stack-capacity failure after mixed staged writes leaves every
authoritative value unchanged and closes the transaction; abort is idempotent.
Five focused ownership/rollback tests pass. Modifier integration, every-write
failure injection, maximum workloads, persistent bytes, and browser evidence remain.

The third candidate tranche closes those semantic gaps. Canonical override/add/
multiply modifiers retain separate base/current values, expire on authoritative
ticks, remove idempotently, and are permutation-invariant. Modifier- and stack-
capacity failures preserve every mixed-domain authoritative value. Sixty-three
separate staged-capacity failure points preserve defaults exactly. Campaign/profile
numeric, scoped inventory, and blackboard values encode to canonical AXDAT1 UTF-8,
round-trip byte-identically, reject noncanonical/hostile quantities, and restore
atomically. Item scope was made explicit after the original draft's persistence
ambiguity was found. Eleven focused store tests pass.

In real Chromium, the 10,000-owner Safe control allocates owners and commits 15,901
mixed changes successfully. Thirty cold page runs measured total allocation plus
transaction P50 `56.3 ms`, P95 `68.2 ms`, and P99 `70.7 ms`; the first observed run
was `83.8 ms` (`18.4 ms` allocation, `65.4 ms` transaction). This is cold bulk-load
evidence, not a per-tick budget. The Map-based candidate is a semantic control and
must be replaced by bounded typed ownership before production approval.

## Typed numeric ownership decision

The production candidate will use one bounded row-major Float64 base array and one
current array plus Uint32 generations and Uint8 liveness. At the Safe 10,000-owner,
32-definition workload this owns exactly `5,170,000` bytes versus a conservative
`30,800,000`-byte two-Map model, an `83.2143%` reduction. Node performs 100,000
deterministic mixed writes/reads in `10.0499/8.4925 ms` in the recorded run.
Thirty real-Chromium runs measured write P50/P95/P99 `5.4/6.9/7.5 ms` and read
P50/P95/P99 `6.9/9.1/9.3 ms`, with identical checksums and every adoption gate
passing. Products above 16,777,216 numeric cells reject before allocation. This
layout is adopted for the AX-DAT-005 typed candidate; sparse inventory/modifier and
mixed blackboard pools retain their separate measured designs.

## Fixed-table typed transaction candidate

The isolated typed store uses row-major base/current Float64 ownership, Uint32
generations, Uint8 liveness, and a preallocated open-addressed staged-write table.
Ten thousand randomized writes exactly match a Map oracle; repeated owner/key
writes coalesce, abort preserves authority, capacity failure publishes nothing,
and reused generation handles reject stale access. Three focused tests pass.

The first durable-ID browser run exposed lookup overhead: 100,000 staged writes,
85,838 committed changes, and 320,000 reads measured `53.5/61.7/120.6 ms`.
This falsified durable strings as gameplay hot keys. AX-DAT-020–022 were therefore
specified before implementation: one cold ID→dense-key resolution followed by
fixed-key reads/writes. The same workload then measured `15.5/55.0/16.4 ms` with
the exact checksum and 7,658,576 typed bytes. Across 30 runs, stage P50/P95/P99 was
`14.5/21.2/21.8 ms`; the deliberately extreme 85,838-record commit was
`55.4/70.4/77.8 ms`. A representative 1,000-write tick (999 unique changes) measured
stage `0.8/1.2/1.5 ms` and commit `0.7/1.0/1.0 ms` P50/P95/P99. Dense keys are
adopted for gameplay; durable-ID adapters remain cold authoring/save paths.

## Sparse pool and dense blackboard decision

The Safe control combines 20,000 inventory entries, 80,000 modifiers, and 160,000
compiled blackboard cells. The preliminary layout measured `5,590,720` bytes, but
review rejected it because its Float64 entity handles cannot retain unloaded
cross-scene 128-bit references. Its timings and `73.5288%` reduction are retained
only as falsified historical evidence; that representation is not approved.

The corrected layout uses owner/key/quantity typed inventory columns, typed
modifier columns, dense Float64 boolean/i32/f64 blackboard cells, and four Uint32
words plus one Uint8 presence value for every entity-reference cell. The presence
column is mandatory because `00000000000000000000000000000000` is valid and cannot
serve as the null sentinel. At the measured 40,000 entity cells this correction
adds 40,000 bytes: the complete layout owns `5,950,720` bytes, `71.8242%` below
the conservative `21,120,000`-byte Map/object model. The recorded Node run
writes/reads 100,000 deterministic operations in `17.0842/19.5638 ms`. Thirty
corrected Chromium runs measure write P50/P95/P99 `13.0/16.1/16.5 ms` and read
`12.8/16.8/18.1 ms`; all gates pass. The representation retains exact entity IDs
without hot strings or load-order coupling.

Modifier/source identity remains a separate approval gate. The sparse-pool timing
fixture currently uses synthetic Uint32 identities solely to measure column and
hash access. Production adoption requires either eight direct Uint32 words per
modifier row (four per durable ID), or a separately owned, bounded, collision-free
interner whose persistence round-trip retains the exact two 128-bit IDs. The memory,
failure atomicity, and hostile-collision comparison must complete before modifier
columns are integrated into the authoritative candidate.

### Modifier/source identity result

H24-E rejects interning for the authoritative base layout. At 80,000 modifier rows
with all modifier and source IDs unique, direct words own `80,000 * 32 = 2,560,000`
identity bytes. A lossless interner owns `160,000 * 16 + 80,000 * 8 = 3,200,000`
typed bytes before its lookup table, liveness, string adapters, or allocator state:
25% more than direct storage, not 20% less. Shared sources can make interning smaller,
but that content-dependent win cannot justify a harder worst case or a second
transactional owner. Eight direct Uint32 words are adopted. Cold encode/decode must
be tested with zero, all-ones, adversarial common prefixes, and at least 100,000
random ID pairs; persistence compares the original canonical 32-hex strings exactly.

The direct codec subsequently passed zero, all-ones, common-prefix boundaries and
100,000 randomized exact round-trips. Expanding the typed store to the exact
AX-DAT-005 capacity surface exposed two additional hostile cases before approval:
entity `null` required an explicit presence byte, and inventory delete/reuse could
leave a table containing only tombstones. The inventory probe is now bounded to one
complete table traversal and reuses the first tombstone; a capacity-one delete,
owner release, slot reuse, and reinsertion corpus passes without leakage or hangs.
Numeric, inventory, and blackboard writes share one staged-capacity fence and one
publication boundary. Modifier authority remains the next unapproved gate.

### Indexed modifier-expiry result

H24-F is adopted in the isolated typed candidate. The heap owns one Uint32 row and
one Int32 reverse position per modifier-capacity slot: eight bytes per slot, below
the twelve-byte gate. It contains only expiring live rows, has no lazy duplicates,
and exact remove/reinsert churn passes the modifier lifecycle corpus. When the root
is later than the transaction tick, expiry work is one comparison; when due, only
the expiring index is examined before publication validation.

Real Chromium measured an 8,000-modifier corpus with 80 expiring rows. Build and
first canonical publication took `64.6 ms`; 30 no-expiry commits measured
P50/P95/P99 `0/0/0 ms` at browser timer resolution; the 80-row expiry burst took
`3.1 ms`. The index owned store reported `1,404,092` bytes and examined 1% of rows
for the due burst, a 100x reduction versus the rejected global scan. A larger Safe
memory ledger and mixed-tick browser corpus remain required before production
approval.

The complete Safe allocation gate uses 10,000 owners, 32 numeric definitions, 16
blackboard definitions (12 numeric and four exact entity references), 16 item
definitions, 80,000 modifier rows, 20,000 inventory rows, and 4,096 staged/change
records. The candidate owns `15,133,024` typed bytes, leaving `10,032,800` bytes of
the 24 MiB ceiling for the independently modeled immutable schema and cold adapter
objects. The focused memory test passes.

### M20 sidecar integration result

AX-PRJ-049/050 atomically publish canonical AXDAT1 bytes as content-addressed
`application/vnd.axiom.game-data+json`, bind one unique project `data` entry, reclaim
an unreferenced replaced blob, export/open the portable AXIOMPKG, and return only an
independent copy. Noncanonical/invalid documents leave project and blob authority
unchanged. Exact sidecars restore through the existing IndexedDB checkpoint path.

Real Chromium completed 30 commit → bundle export → Open → copy cycles with exact
bytes at P50/P95/P99 `1.7/5.9/6.4 ms`. These two M20 infrastructure adapters are
approved after core/governance regression; AX-DAT-005–022 remain isolated pending
runtime/UI/Play/scene integration.
