# game-data research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Scope

Milestone 24 supplies bounded, deterministic storage for player/NPC statistics,
modifiers, derived values, scoped flags, inventory, save slots, and AI
blackboards. It must remain independent of presentation rate and must be safe to
serialize, fork for Play mode, replay, and carry transactionally between scenes.

## Primary-source findings

- Unreal Engine 5.8 Gameplay Attributes separates a persistent base value from a
  computed current value, groups attributes into sets, clamps changes, and emits
  value-change delegates. This is a useful semantic model, but Axiom must not
  inherit Unreal's reflection or float-only representation.
  <https://dev.epicgames.com/documentation/en-us/unreal-engine/gameplay-attributes-and-attribute-sets-for-the-gameplay-ability-system-in-unreal-engine>
- Unreal Gameplay Tags use registered hierarchical names for state and queries.
  Axiom can adopt validated authoring names while compiling them to dense numeric
  IDs; runtime string maps would violate the hot-path allocation and determinism
  goals.
  <https://dev.epicgames.com/documentation/en-us/unreal-engine/using-gameplay-tags-in-unreal-engine>
- Web platform structured cloning supports cyclic graphs and transferable data,
  but engine saves require canonical, schema-validated values rather than browser-
  dependent object graphs. M20 canonical project encoding remains authoritative.
  <https://html.spec.whatwg.org/multipage/structured-data.html#structuredserializeinternal>
- ECMAScript Number is binary64, while typed arrays provide explicit signed,
  unsigned, and floating representations. Runtime storage therefore needs a
  declared numeric kind and range instead of an untyped JavaScript number.
  <https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-number-objects>

## Workload and invariants

Reference Safe workload: 10,000 owners, 32 scalar definitions, eight active
modifiers per awake owner, 50,000 scoped flags, 20,000 inventory stacks, and
1,000 awake AI blackboards. Hard limits must be explicit and configurable below
the absolute maxima.

Required invariants:

1. Definitions are immutable and identified by durable authoring IDs; a compiled
   schema assigns dense indices in canonical ID order.
2. Runtime owners use generation handles. Stale handles never alias replacements.
3. Numeric kinds are `i32`, `u32`, `f32`, or `f64`; every definition declares a
   finite inclusive minimum, maximum, and default representable by its kind.
4. Base values are authoritative. Current values are deterministic projections of
   base values plus an ordered modifier set and derived dependency DAG.
5. Modifier order is total and stable: phase, priority, source durable ID, then
   insertion sequence. Creation order cannot change equal-priority results.
6. Derived definitions form an acyclic graph. Publication rejects cycles and
   provides the exact cycle path.
7. Dirty propagation visits only transitive dependants. Presentation frames do no
   game-data work unless an authoritative tick publishes changes.
8. Changes publish through a bounded coalescing ring after a transaction commits;
   observers never see a partially updated derived graph.
9. Flags have explicit scope: entity, scene, campaign, profile, or transient.
   Scene handoff can commit only the declared campaign/profile subset.
10. Inventory stacks use immutable item definitions and explicit quantity limits;
    no arbitrary object references enter saves.
11. Blackboard keys have declared types and ownership. AI may read a frozen tick
    snapshot and stage writes for the next transaction.
12. NaN, infinities, negative zero where noncanonical, integer overflow, stale
    handles, duplicate IDs, excess capacity, and accessor-bearing inputs fail
    atomically.

## Compared representations

### Object/map per owner

Ergonomic for scripts, but duplicates keys, fragments memory, makes iteration
order subtle, and encourages dynamic types. Reject for authoritative storage.

### Dense rectangular structure of arrays

One typed column per definition gives predictable memory and fast scans. It wastes
space when most owners use small disjoint schemas. Adopt inside compiled attribute
sets, not as one global rectangle.

### Sparse map only

Good occupancy but poor locality and per-entry overhead. Retain only for cold,
rare optional values below a measured density crossover.

### Compiled set pages with sparse owner membership

Owners attach immutable set schemas. Each live page stores typed base/current
columns plus dirty bitsets; entity-to-row lookup uses generation handles. This
combines locality with explicit optionality and aligns with the proven M21 Play
copy-on-write pages. Adopt as the control candidate.

## Modifier algebra

Candidate phases are override-base, additive, multiplicative, and final clamp.
Each modifier stores source, target, operation, value, priority, and optional
expiry tick. Arbitrary callbacks are forbidden: they are unbounded, nonportable,
and impossible to serialize safely.

The initial deterministic formula is:

`current = clamp((selectedOverrideOrBase + sum(additive)) * product(multiplier), min, max)`

Multipliers are stored as direct finite factors. Definitions may opt into integer
rounding (`floor`, `ceil`, `nearest-even`, or `truncate`) after clamping. Saturating
arithmetic is preferred for integers; wraparound is never implicit.

## Derived graph

Definitions may provide a small typed bytecode expression with constants and
attribute reads. Publication validates opcode count, stack depth, dependencies,
division policy, and topological order. Runtime keeps reverse dependency spans in
flat arrays and propagates dirty bits through a preallocated queue.

Rejected alternatives:

- evaluate every derived value every tick: simple but scales with total data;
- recursive lazy getters: repeated work, reentrancy hazards, and unstable errors;
- JavaScript callbacks: unbounded allocations and noncanonical saves.

## Novel hypotheses and rejection gates

### H24-A — density-adaptive set pages

Compile a definition as dense when occupancy is at least 25%; otherwise use sorted
sparse rows. Adopt only if it reduces total bytes by at least 20% versus all-dense
while keeping P95 mixed read/update time within 1.25x. Test 1%, 10%, 25%, 50%, and
100% occupancy with adversarial churn. If it fails, use fixed dense set pages.

### H24-B — transaction-local dirty frontier

Use a generation-stamped dirty array and queue rather than clearing all dirty
bits. Adopt only if a 1%-dirty graph is at least 3x faster than full recomputation,
has zero steady-state typed-array construction, and remains within 1.1x at 100%
dirty. Otherwise retain bitset clearing.

### H24-C — exact modifier reduction cache

Cache phase reductions per target and invalidate by modifier generation. Adopt
only if eight-modifier updates improve by at least 1.5x without increasing owner
storage more than 16 bytes per modified value. Reject if removal/expiry makes the
P99 worse than an ordered scan.

### H24-D — change-ring semantic coalescing

Within one transaction, publish only the first old value and final new value per
owner/key. Adopt if output is exactly equivalent to observing committed state,
reduces a 100-write burst to one event, and overflow produces a deterministic
resync marker rather than silent loss.

### H24-E — direct durable modifier identity

Compare direct exact identity (eight Uint32 words per modifier row) with a bounded
dense-key interner that owns four Uint32 words per distinct modifier/source ID plus
two Uint32 row keys. Test all-unique, shared-source, repeated-ID, adversarial-prefix,
and capacity-failure workloads. Direct identity is the default because it has no
secondary allocation, collision, lifetime, or restore ordering. Adopt interning
only if its complete owned-memory ledger is at least 20% smaller at the all-unique
Safe workload and exact 128-bit round-trip and rollback remain identical. Hash-only
identity and Float64 handles are forbidden.

### H24-F — indexed expiry heap

Compare the correctness-first full modifier scan with a fixed-capacity binary
min-heap owning `(expiryTick, modifierRow)` and a row-to-heap-index column. Upsert,
remove, and expiry must update the heap in `O(log n)` without lazy stale records;
equal ticks order by exact modifier identity. Adopt if a 1%-expiry Safe workload
reduces examined rows by at least 20x, retains identical expired sets across churn,
adds no more than 12 bytes per modifier-capacity row, and never allocates after
store creation. Reject timing wheels because 53-bit sparse ticks make empty-bucket
advancement and horizon rebasing content-dependent.

## Required experiments before specification

1. Typed-kind representability and saturating arithmetic oracle, including all
   numeric boundaries and negative zero.
2. Dense versus sparse versus adaptive layout at the five occupancies, with bytes,
   P50/P95/P99 read/update, churn, and Play-fork copy cost.
3. Random acyclic derived graphs versus a full-recompute oracle; adversarial cycle,
   deep-chain, diamond, and maximum fan-out cases.
4. Modifier permutation/metamorphic corpus proving canonical-order invariance,
   expiry, removal, rounding, clamp, and overflow behavior.
5. Transaction and event-ring crash/overflow injection proving atomic publication.
6. Canonical save/reload and cross-scene scope filtering with byte-identical output.

## Preliminary memory budget

- Compiled definitions and dependency spans: 2 MiB.
- Live scalar base/current values at Safe workload: 8 MiB.
- Modifiers: 4 MiB.
- Flags, inventory, and blackboards: 6 MiB.
- Dirty queues, change ring, handles, and slack: 4 MiB.
- Total M24 CPU ceiling: 24 MiB at the Safe reference workload.

No production API is approved by this research record. The next legal work is to
implement the four experiments under `experiments/`, record measured results, and
only then write M24 function contracts.
