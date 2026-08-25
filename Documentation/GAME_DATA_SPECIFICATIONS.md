# authoritative game-data specifications

Status: APPROVED — AX-DAT-001–022 AND AX-APP-074–081 PRODUCTION  
Version: 1.3.0  
Updated: 2026-08-07

Research: `../Research/GAME_DATA_RESEARCH.md` and
`../Research/GAME_DATA_EXPERIMENT_RESULTS.md`.

## Shared model and limits

All owners are opaque frozen facades backed by private typed storage. Durable IDs
are lowercase 32-hex strings. Definition arrays are dense, frozen, accessor-free,
contain at most 65,535 entries, and compile in ascending durable-ID order. Public
snapshots are deeply frozen data copies and never expose runtime typed arrays.

Numeric kinds are `i32 | u32 | f32 | f64`; integer rounding is `floor | ceil |
nearest-even | truncate`. Scopes are `entity | scene | campaign | profile |
transient`. Every numeric definition supplies an exactly representable inclusive
minimum, maximum, and default. Negative zero canonicalizes to positive zero.

Item quantities are integers `[0, 2^31-1]`. Blackboard kinds are `boolean | i32 |
f64 | entity`; entity values are null or durable IDs. Absolute runtime ceilings are
100,000 owners, 1,000,000 modifiers, 1,000,000 inventory stacks, 65,535 keys per
schema, 1,000,000 staged writes, and 24 MiB at the Safe reference workload.

Boolean/i32/f64 blackboard runtime cells use dense numeric storage. Entity cells
retain exact 128-bit IDs in four Uint32 words plus a Uint8 presence cell, so `null`
is distinct from the valid all-zero ID. They never narrow identity to a Float64
handle and do not require the referenced entity or scene to be resident.
Modifier and source identities are also exact durable 128-bit IDs. A runtime dense
key may replace their adopted direct eight-Uint32 representation only in a later
separately approved optimization. The H24-E all-unique Safe workload made interning
25% larger before lookup overhead, so the authoritative base representation owns
four words per modifier ID and four per source ID; hash equality alone is never
identity.

## AX-DAT-001 — `createGameDataSchema`

Input: frozen numeric, item, and blackboard definition arrays. Numeric definitions
contain exact fields `{id, kind, scope, minimum, maximum, defaultValue,
rounding}`. Item definitions contain `{id, maximumStack, scope}`. Blackboard definitions
contain `{id, kind, defaultValue, scope}`. Output: a unique frozen `GameDataSchema`
owner with dense canonical indices, kind-partitioned defaults, and immutable ID
lookup. Throws before publication on aliases across domains, duplicates, malformed
Unicode/IDs, accessors, unsupported kinds, unrepresentable values, or limits.
Complexity is `O(n log n)` time and `O(n)` owned memory.

## AX-DAT-002 — `readGameDataSchemaSnapshot`

Input: live authentic schema. Output: deeply frozen canonical independent
definitions and exact byte ledger. Throws for foreign/closed owners. `O(n)` time and
copy allocation; editor/cold path only.

## AX-DAT-003 — `canonicalizeGameDataNumber`

Input: numeric kind, finite value, exactly representable inclusive bounds, and
rounding mode. Output: one canonical finite value in range. Integers saturate then
round and saturate again; f32 narrows exactly; f64 retains binary64; negative zero
becomes positive zero. Throws before output on invalid kind/range/value. `O(1)`, no
intentional allocation, compatible with modifiers, restores, and derived results.

## AX-DAT-004 — `destroyGameDataSchema`

Input: authentic schema. Output: void. Idempotently invalidates lookups and releases
all private references; foreign facades reject. `O(1)` facade closure plus GC-owned
typed storage release.

## AX-DAT-005 — `createGameDataStore`

Input: live schema, owner capacity `[1,100000]`, modifier capacity `[0,1000000]`,
stack capacity `[0,1000000]`, staged-write capacity `[1,1000000]`, change capacity
`[0,1000000]`. Output: unique frozen store owner with generation handles, typed
columns, canonical modifier spans, inventory rows, blackboard columns, transaction
scratch, dirty storage, and bounded change ring. It takes one independent immutable
schema snapshot during creation, so the source schema may close without invalidating
the store and no cross-module private lease is exposed. Allocation failure publishes
nothing.

Expiring modifiers use a preallocated indexed min-heap: one row index and one
row-to-heap-index entry per modifier-capacity slot, with expiry ticks retained in
the authoritative modifier column. No lazy duplicate entries or unbounded stale
records are allowed. Equal expiries are ordered by exact modifier ID.

## AX-DAT-006 — `allocateGameDataOwner`

Input: live store and durable entity ID. Output: nonzero generation handle safe
integer. Initializes numeric and blackboard defaults without observable partial
state. Duplicate live ID or capacity exhaustion rejects. Reused slots increment
generation; exhausted generations retire permanently. `O(definitions)` initialization.

## AX-DAT-007 — `releaseGameDataOwner`

Input: live store and live handle. Output: void. Removes all values, modifiers,
inventory, blackboard references, and staged changes for that generation before the
slot becomes reusable. Stale handles reject; repeated release is not silently
accepted. Work is bounded by that owner's records.

## AX-DAT-008 — `beginGameDataTransaction`

Input: live store and authoritative tick safe integer `[0,2^53-1]`. Output: unique
frozen transaction owner. Only one transaction may exist per store. It snapshots
the store generation and owns bounded staging pages; no authority changes until
commit. `O(1)` warm path.

## AX-DAT-009 — `setGameDataBaseValue`

Input: live transaction, owner handle, numeric definition ID, finite value. Output:
void. Canonicalizes through AX-DAT-003 and stages the final value with first-old
tracking. Repeated writes coalesce. Unknown IDs, stale handles, and capacity reject
without changing authority.

## AX-DAT-010 — `upsertGameDataModifier`

Input: live transaction, owner, target numeric ID, durable modifier/source IDs,
operation `override | add | multiply`, finite value, signed priority `[-2^31,
2^31-1]`, optional expiry tick or null. Output: void. Identity is owner+modifier ID;
upsert replaces that record. Canonical order is phase, priority, source ID, then
modifier ID—never insertion order. The current value is
`clamp((overrideOrBase + additiveSum) * multiplierProduct)` followed by definition
rounding. Invalid or overflowing intermediate results reject the whole commit.

## AX-DAT-011 — `removeGameDataModifier`

Input: live transaction, owner handle, modifier ID. Output: boolean indicating
whether a live record was staged for removal. Repetition returns false. Expiry uses
the same internal removal path at the transaction tick.

## AX-DAT-012 — `mutateGameDataInventory`

Input: live transaction, owner handle, item ID, signed safe-integer delta. Output:
void. Stages an exact quantity in `[0,maximumStack]`; zero removes the stack. Unknown
items, underflow, overflow, or staged-capacity failure reject without publication.

## AX-DAT-013 — `writeGameDataBlackboard`

Input: live transaction, owner handle, blackboard ID and value matching its declared
kind. Output: void. f64 negative zero canonicalizes; entity references are null or
durable IDs. Writes are visible only after commit and coalesce by owner/key.

## AX-DAT-014 — `commitGameDataTransaction`

Input: live authentic transaction. Output: deeply frozen `{generation,tick,changes}`
where changes contain first-old/final-new records, or exactly one explicit resync
marker when unique changes exceed capacity. Validates every staged result, modifier
reduction, owner generation, reference, capacity, and byte ceiling before authority
publication; either all domains publish together or none do. The transaction closes
in success or failure. Canonical work is owner handle then dense key then modifier
order. No observer callback runs inside publication.

## AX-DAT-015 — `abortGameDataTransaction`

Input: authentic transaction. Output: void. Idempotently discards staging and
releases the store transaction fence. Foreign transactions reject. Authority and
change generation remain byte-identical.

## AX-DAT-016 — `readGameDataOwnerSnapshot`

Input: live store and owner handle. Output: deeply frozen canonical independent
base/current numeric values, inventory, and blackboard values. `O(owner records)`;
editor/save/debug path only.

## AX-DAT-017 — `encodePersistentGameData`

Input: live store and ordered owner-selection IDs. Output: canonical UTF-8 bytes
containing only campaign/profile definitions and explicitly persistent inventory/
blackboard definitions, plus schema fingerprint and format version. Entity, scene,
and transient data are excluded. Output is ID-sorted, finite, positive-zero
canonical, bounded to 64 MiB, and compatible with M20 blob/checksum ownership.

## AX-DAT-018 — `restorePersistentGameData`

Input: live empty store, canonical bytes, owner-ID resolver, and migration adapter
or null. Output: frozen restore report with restored/skipped counts. Decodes strict
UTF-8, rejects noncanonical bytes, schema mismatch without migration, duplicates,
unknown required IDs, limits, accessors, and adapter aliases. Builds a candidate and
publishes once; failure leaves the store byte-identical.

## AX-DAT-019 — `destroyGameDataStore`

Input: authentic store. Output: void. Idempotently aborts staging, invalidates every
handle/snapshot lease, releases the owned schema snapshot, and drops all typed ownership. Foreign
facades reject.

## AX-DAT-020 — `resolveGameDataNumericKey`

Input: live store and durable numeric definition ID. Output: dense integer key
`[0,numericCount-1]` bound to that store's immutable schema snapshot. Unknown IDs
reject. This is a cold compile step for triggers, AI, and gameplay systems; `O(1)`
expected lookup with no retained caller alias.

## AX-DAT-021 — `readGameDataNumericByKey`

Input: live store, live owner handle, and dense numeric key from AX-DAT-020. Output:
the current canonical finite value. Validates store/handle/key before access. `O(1)`
and allocation-free on the warm path; this is the authoritative gameplay read.

## AX-DAT-022 — `setGameDataBaseValueByKey`

Input: live transaction, live owner handle, dense numeric key, and finite value.
Output: void. Equivalent to AX-DAT-009 after ID resolution, but uses the preallocated
fixed hash table directly. Repeated owner/key writes coalesce; warm success performs
no string construction, Map mutation, object allocation, or typed-array allocation.

## AX-DAT-023 — `canonicalizeGameDataValueByKey`

Input: live store, dense numeric key from AX-DAT-020, and finite value. Output: the
exact canonical value AX-DAT-022 would stage after kind-specific saturation,
rounding, f32 narrowing, and negative-zero normalization. Validates store/key/value
without mutation or allocation. Trigger overlays use this before subsequent
conditions observe an effect, guaranteeing staged-cascade/commit equivalence.

## Required approval evidence

- Independent numeric oracle: boundaries plus at least 100,000 randomized cases.
- Modifier permutation, expiry/removal, saturation, rounding, failure injection,
  cache/no-cache equivalence, and zero-allocation warm-read instrumentation.
- Derived values are deferred to a separately specified bytecode tranche; no hidden
  JavaScript callbacks are permitted in this surface.
- Inventory/blackboard 20,000/1,000 Safe workload, wrong-type/reference/overflow,
  transaction rollback at every staged write, and canonical reorder metamorphics.
- Save bytes round-trip exactly through the M20 project sidecar and failed restore
  preserves authority.
- Real Chromium P50/P95/P99 and memory ledger; 30/60/144 Hz authoritative hashes;
  project New/Open/Save, Play fork, scene handoff, direct-file standalone, and
  context recovery (no GPU dependence) integration.

## M20 project-sidecar adapters

### AX-PRJ-049 — `commitWorkspaceGameData`

Input: live writable or storage-unavailable project workspace, canonical AXDAT1
bytes from AX-DAT-017 in `[1,64 MiB]`, UUIDv7 project-data entry ID, distinct
UUIDv7 command ID, and optional abort signal. Output: checkpoint receipt or null.
Validates strict UTF-8, exact canonical JSON, `format === "AXDAT1"`, and bounded
top-level fields before mutation. Publishes the bytes under SHA-256 with MIME
`application/vnd.axiom.game-data+json`, creates or replaces the unique
`axiom.game-data` project `data` entry, updates the envelope blob manifest, stages
the sidecar, validates one revision/hash-bound command, and publishes project plus
blob store once. Failure leaves workspace project and blob ownership unchanged.

### AX-PRJ-050 — `copyWorkspaceGameData`

Input: live project workspace. Output: null when no game-data entry exists, otherwise
a frozen `{entryId, bytes}` whose bytes are an independent copy. Requires exactly
one `axiom.game-data` entry, exact payload fields/format/MIME/digest, a matching
manifest descriptor, and matching blob-store length. Ambiguity or corruption rejects
without mutation. Cold Open/Save path, bounded by the 64 MiB game-data ceiling.

AX-DAT-001–004 are approved as tested foundations after the maximum-domain,
hostile-accessor, randomized numeric, lifecycle, governance, and Chromium gates.
AX-DAT-005–022 are governed production functions in `src/game-data/game-data-store.ts`.
Their typed ownership, exact identity, semantic metamorphic, persistence rollback,
15,133,024-byte Safe allocation, indexed expiry, and focused Chromium gates pass.
They are approved after M20 project-sidecar, independent Play/Stop ownership,
New/Open replacement, Save fencing, Chromium startup, mixed semantic, memory, and
core regression gates passed. Remaining editable Stats presentation and direct-file
standalone confirmation are adoption gates, not authority-correctness gates.

## Application ownership bridge (approval candidate)

### AX-APP-074 — `createGameDataCoordinator`

Input: live `ProjectWorkspace`. Output: a frozen coordinator owning one immutable
default player-stat schema, one authoring store, and exactly one durable player
owner. The default public fields are Health `[0,100]`, Mana `[0,100]`, Ammo
`[0,9999]`, and Armor `[0,100]`, all integer campaign values. If the workspace has
an AXDAT1 sidecar it is restored before publication. Capacity is fixed at one owner,
16 modifiers, 16 stacks, 64 staged writes, and 64 changes. Failure destroys all
candidate ownership and publishes nothing. Cold asynchronous application path.

### AX-APP-075 — `replaceGameDataCoordinatorProject`

Input: live coordinator and live workspace after New/Open. Output: Promise<void>.
Builds and validates a complete candidate authoring authority, restoring the unique
sidecar when present, then swaps once and destroys the old authoring/play owners.
New projects receive defaults. Failure preserves the old authority byte-for-byte.

### AX-APP-076 — `setGameDataCoordinatorMode`

Input: live coordinator and `edit | play | paused`. Output: the resulting mode.
Entering Play encodes authoring authority and restores it into an independent store;
Pause retains that store; returning to Edit destroys it so Play writes never leak
into authoring or Save. Repetition is idempotent. At most two bounded stores exist.

### AX-APP-077 — `writeGameDataCoordinatorStat`

Input: live coordinator, one of `health | mana | ammo | armor`, and finite number.
Output: canonical integer value. Performs one atomic transaction against the active
authority (authoring in Edit, isolated store in Play/Pause), with range saturation
and nearest-even rounding. Failure publishes nothing. Editor interaction path.

### AX-APP-078 — `readGameDataCoordinatorSnapshot`

Input: live coordinator. Output: deeply frozen independent `{mode,health,mana,
ammo,armor,generation}` snapshot from the active authority. No private typed array
or mutable alias escapes. Editor/debug path.

### AX-APP-079 — `persistGameDataCoordinator`

Input: live Edit-mode coordinator and live workspace. Output: checkpoint receipt or
null. Canonically encodes the player, reuses the existing data-entry UUID after
Open/Save, otherwise allocates one workspace UUID, allocates a distinct command UUID,
and commits through AX-PRJ-049 before portable export. Play/Pause rejects so transient
state cannot be mistaken for authored state. Failure preserves coordinator authority.

### AX-APP-080 — `destroyGameDataCoordinator`

Input: authentic coordinator. Output: void. Idempotently destroys play, authoring,
and schema ownership and invalidates the facade; foreign owners reject.

### AX-APP-081 — `setProjectUiSavePublisher`

Input: live idle Project UI and asynchronous publisher or null. Output: void.
Installs one pre-export hook. Save disables project controls, awaits the hook, then
exports the resulting exact workspace revision; rejection downloads nothing and
reports failure. New/Open and teardown cannot overlap the hook.

### AX-APP-082 — `initializeGameDataUi`

Input: document containing the four bounded Stats number inputs, status output, and
live coordinator. Output: frozen UI owner. Initializes from the active authority,
installs exact change listeners, writes through AX-APP-077, replaces fields with the
canonical result, and reports errors without stale display. Accessible cold path.

### AX-APP-083 — `refreshGameDataUi`

Input: live UI owner. Output: void. Copies one AX-APP-078 snapshot into the controls,
including Edit/Play/Paused status. Used after mode and project transitions.

### AX-APP-084 — `destroyGameDataUi`

Input: authentic UI owner. Output: void. Idempotently removes every listener and
private coordinator/DOM reference; foreign owners reject.
