# World component schema specifications

Status: APPROVED FOR PRODUCTION INTEGRATION  
Updated: 2026-08-13

Durable authoring entities contain versioned component records; runtime systems
compile known records into dense typed owners. Unknown records remain lossless and
read-only so opening a project without a component implementation never destroys it.

## Approved functions

### AX-WLD-001 `createComponentSchemaRegistry`

- Input: frozen dense array of 1–4,096 exact frozen schemas `{kind,version,
  displayName,fields}`. Kinds are lowercase dotted identifiers; versions [1,65535]
  start at one and are contiguous. Each schema has at most 256 unique fields with
  type `boolean|number|string|entity`, required/default, optional numeric min/max,
  unit, and entity-component constraint.
- Output: frozen registry with schema count, owned byte ledger, and closed state.
- Behavior: validate-before-own, deterministic kind/version order, deep canonical
  ownership, no retained callbacks/accessors.

### AX-WLD-002 `resolveComponentSchema`

- Input: authentic live registry, valid kind and version.
- Output: independent frozen schema snapshot or `null`; O(log n).

### AX-WLD-003 `validateSceneComponentRecord`

- Input: live registry and exact frozen `{kind,version,payload}`. Payload is bounded
  canonical JSON data (depth 32, 65,536 nodes, 1 MiB strings; finite numbers).
- Output: frozen independent `{kind,version,payload,known}`.
- Behavior: known records enforce exact typed fields, required/default/ranges and
  UUID entity references. Unknown records preserve canonical payload losslessly and
  compile to an explicit unavailable placeholder later.

### AX-WLD-004 `destroyComponentSchemaRegistry`

- Input: authentic registry. Output `void`; exact idempotent release.

## Gates

Hostile prototypes/accessors/arrays, duplicates/version gaps, every scalar boundary,
alias isolation, unknown canonical round-trip, 4,096-schema lookup, destruction,
save/reopen preservation, and read-only unknown Inspector presentation.

## AX-WLD-005 `validateWorldSceneDocument`

- Input: live registry and frozen exact scene document `{sceneId,revision,entities}`.
  Entities are a frozen dense array of 0–100,000 exact records with stable UUID,
  Unicode name, nullable parent UUID, sibling order, enabled/visible/locked flags,
  and 1–256 component records.
- Output: independently owned deeply frozen canonical document. Entities are stored
  ID-sorted; sibling order remains explicit and unique within each parent.
- Behavior: validates all components through AX-WLD-003; requires Identity and
  Transform v1 once per entity; rejects duplicate IDs/components, dangling/self
  parents, cycles/depth >4,096 and duplicate sibling order.
- Failure: complete validation occurs before output publication.

## AX-WLD-006 `encodeWorldSceneDocument`

- Input: a document previously returned by AX-WLD-005.
- Output: independently owned canonical UTF-8 bytes, maximum 64 MiB.

## AX-WLD-007 `decodeWorldSceneDocument`

- Input: live registry and canonical UTF-8 bytes [2,64 MiB].
- Output: AX-WLD-005 validated independent document. Unknown components survive
  byte-equivalent canonical round-trip.

## Transactional scene session

- AX-WLD-008 `createWorldSceneSession(registry,document,historyCapacity)` owns a
  validated document and bounded inverse history [1,4096].
- AX-WLD-009 `readWorldSceneSessionDocument(session)` returns the current frozen
  immutable authority without writable aliases.
- AX-WLD-010 `commitWorldComponentField(session,expectedRevision,entityId,kind,
  field,value)` builds and fully validates a candidate, increments revision exactly,
  then publishes and records inverse authority. Stale revision or any validation
  failure retains current document/history.
- AX-WLD-011/012 `undoWorldSceneSession` / `redoWorldSceneSession` publish bounded
  prior/next validated authority with monotonic revision; return false when empty.
- AX-WLD-013 `destroyWorldSceneSession` idempotently releases history and references.

### Structural entity transactions

- AX-WLD-014 `createWorldEntity(session,expectedRevision,entity)` accepts one exact
  frozen entity candidate with stable UUID, foundation components and a vacant
  sibling position. It validates the complete resulting authority before one
  revision publication and history insertion.
- AX-WLD-015 `renameWorldEntity(session,expectedRevision,entityId,name)` accepts a
  valid Unicode name of 1–256 UTF-16 code units and publishes it candidate-first.
- AX-WLD-016 `reparentWorldEntity(session,expectedRevision,entityId,parentId,
  siblingOrder)` moves one entity without moving its descendants. It rejects
  self/descendant parents, missing or locked targets and positions outside the
  destination sibling range. Source and destination sibling orders are normalized
  to dense zero-based order in their prior visual order.
- AX-WLD-017 `previewDeleteWorldEntity(session,entityId)` returns a frozen deletion
  impact containing the target subtree IDs and every external component entity
  reference that would dangle. It never mutates authority or history.
- AX-WLD-018 `deleteWorldEntity(session,expectedRevision,preview)` accepts only an
  authentic preview for the exact current scene/revision. Deletion is rejected
  while external references remain; otherwise it removes the subtree, normalizes
  surviving sibling order and publishes through the normal transaction boundary.

All structural failures retain authority and both history stacks. Locked entities
cannot be renamed, reparented or deleted. UI selection/focus remains editor view
state and is not part of these transactions.

## Windowed authoring queries

- AX-WLD-019 `queryWorldHierarchyWindow(document,request)` accepts a validated
  authority and exact frozen request `{filter,expandedEntityIds,start,count}`.
  Filter is Unicode text of 0–256 code units, expansion IDs are unique valid UUIDs,
  start is [0,100,000], and count is [1,512]. Output is frozen `{total,rowStart,
  rows}` where each row contains stable ID, name, depth, child/expanded state and
  authored enabled/visible/locked flags. Traversal is sibling-order deterministic;
  a filter returns matches and their ancestor paths without changing authority.
- AX-WLD-020 `summarizeWorldSelection(registry,document,entityIds)` accepts 1–512
  unique existing stable IDs. Output contains common component kinds and each
  schema field's type, unit, editable state, mixed state and common value. Unknown
  components appear read-only and remain preserved. No mutable document, schema or
  payload aliases are returned.

## Component assembly transactions

- AX-WLD-021 `addWorldEntityComponent(session,expectedRevision,entityId,record)`
  adds one known or preserved unknown component after full schema and scene
  validation. Foundation components cannot be duplicated.
- AX-WLD-022 `removeWorldEntityComponent(session,expectedRevision,entityId,kind)`
  removes one component. Identity and Transform are structural and cannot be
  removed. Removal is rejected when another entity's schema-constrained reference
  requires the component.
- AX-WLD-023 `resetWorldEntityComponent(session,expectedRevision,entityId,kind)`
  resets a known component to its schema defaults. Required fields without valid
  defaults make reset unavailable. Unknown components remain read-only.
- AX-WLD-024 `commitWorldEntityState(session,expectedRevision,entityId,state)`
  atomically updates exact authored enabled, visible and locked flags. A currently
  locked entity permits only unlocking; other changes are rejected until unlocked.

All operations publish one revision and one undo entry after complete candidate
validation. Rejection leaves document and both history stacks unchanged.

## Runtime projection

- AX-WLD-025 `compileWorldRuntimeProjection(document)` accepts validated immutable
  scene authority. It deterministically assigns up to 24 known component kinds to
  runtime mask bits, compiles enabled entities in UUID order into dense EntityWorld
  storage, and records frozen Problems for unknown components. Transform position
  is read from `world.transform`; authoring authority is never retained mutably.
  An empty or fully disabled document produces a valid projection with `world=null`.
- AX-WLD-026 `destroyWorldRuntimeProjection(projection)` destroys the dense world
  exactly once and releases mapping/problem ownership. It never destroys the source
  document or component registry.

Compilation is candidate-only: invalid transforms, more than 24 known kinds, or
EntityWorld allocation/validation failure publishes no projection and changes no
existing runtime owner. Runtime swap remains a separate composition-root operation.

- AX-WLD-027 `replaceWorldSceneSessionDocument(session,document)` independently
  revalidates a candidate document, then replaces session authority and clears undo
  and redo history exactly once. Candidate failure retains the prior document and
  histories. It supports candidate-first New/Open publication after all required
  runtime owners have also been created successfully.

## AX-PRJ-053 `commitWorkspaceWorldScene`

- Input: live workspace, current scene entry UUIDv7, canonical durable scene payload,
  distinct command UUIDv7, optional abort signal.
- Output: checkpoint receipt or null.
- Behavior: builds a replacement `axiom.scene-document` entry and complete validated
  project candidate, hashes current/result envelopes, then commits through the one
  workspace journal boundary. Revision, scene identity, cancellation, hash, journal,
  or checkpoint failure retains the previous project.
# Component migration chain

`migrateSceneComponentRecord` (AX-WLD-041) upgrades one known component record
through an explicit frozen contiguous chain. The record kind is a canonical
1..64-character component kind, source and target versions are integers in
`[1,65535]`, and every step advances exactly one version for the same kind.
Each callback receives the prior validated, independently owned frozen payload.
Its candidate output is cloned and validated against the destination registered
schema before the next callback runs. The function returns a deeply owned frozen
known record at the requested target version. Current-version input requires an
empty chain. Downgrades, missing/reordered/extra steps, callback failure, unknown
source/target schemas and invalid candidate fields fail without changing the
source record or registry. Complexity and allocation are linear in chain length
and the canonical payload sizes; the registry's existing 8 MiB component bound
applies to every step.

`repairWorldEntityReferences` (AX-WLD-042) atomically replaces one schema-declared
entity-reference field across 1..512 selected entities. Inputs are a live World
session, exact current revision, frozen unique source entity IDs, known component
kind, field name and existing replacement entity UUID. The replacement must carry
the field's optional `entityComponent` constraint. Every selected source must be
unlocked and carry the same known component/version and entity field. Validation
of all sources and the replacement precedes publication; success creates one
ordinary undo record and returns the new document. Missing/broken replacement,
constraint mismatch, mixed schema, stale revision, locked or missing sources fail
without mutation. Complexity is O(scene entities + selected components), with one
candidate scene allocation and no retained caller aliases.

`replaceWorldRuntimeProjection` (AX-WLD-043) compiles a complete dense runtime
candidate from one frozen validated World document before releasing the authentic
current projection. It returns the new projection with exact scene ID and source
revision. Compilation or capacity failure preserves the prior projection live and
unchanged; success destroys the prior projection exactly once. The candidate owns
its entity-world buffers and warning records. Cost and allocation equal
AX-WLD-025 plus O(1) authority replacement; browsers require typed arrays and no
external library.

AX-WLD-019 hierarchy windows use iterative preorder traversal and allocate only
the requested 1..512 returned rows rather than materializing every visible row.
Filtering retains matching ancestors and still scans O(n) entity metadata, while
result memory is O(entity index + filter ancestors + requested row count). This
keeps 10,000-node scrolling bounded and avoids recursive call-stack dependence.

The production registry includes optional `world.organization` version 1 with
NFC text `layer` and `collection` fields. The schema-derived Inspector edits these
and other string fields through the same revision-checked multi-selection commit
as numeric fields, bounded to 1..256 visible code units. This establishes portable
layer/collection membership without coupling renderer visibility policy to names.
The Outliner provides optional case-insensitive exact layer and collection filters;
matching descendants retain their ancestors and filtering auto-expands only the
query projection. It does not mutate entity visibility or authored membership.

`commitWorldLayerVisibility` (AX-WLD-044) applies one boolean visible state to all
1..100,000 entities whose known `world.organization.layer` string matches a
trimmed NFC layer name exactly. It requires the exact current revision, a 1..256
character layer and an unlocked matching set. Candidate validation of every
entity precedes one history publication; no match, locked match, malformed layer
or stale revision fails without mutation. Complexity/allocation are O(scene
entities); success returns the new frozen World document and is normally undoable.

`composeWorldSelectionTranslations` (AX-WLD-045) converts a frozen selection of
1..512 entity UUIDs and a finite requested XYZ coordinate into independently
frozen local-position patches. `space` is `local` or `world`; `pivot` is
`individual` or `median`. Local/individual sets the chosen local axis on every
entity. Median modes move the selection by the delta from its arithmetic center.
World modes compose each complete parent translation/quaternion-Euler/scale chain
and inverse-transform target world points through each parent. Locked/missing
entities, malformed or singular transforms, cycles, invalid axes/modes and values
fail before output. Complexity is O(scene ancestors + selection); scratch matrices
are bounded by scene entities and no caller aliases survive.

`commitWorldSelectionTranslation` (AX-WLD-046) revision-fences AX-WLD-045, applies
all distinct local patches to known `world.transform` payloads, validates the full
candidate document and publishes one undo record. Any composition, validation or
revision failure preserves the prior document and history exactly.

`commitWorldSelectionState` (AX-WLD-047) applies a frozen non-empty subset of
`enabled`, `visible`, and `locked` booleans to 1..512 unique selected entity UUIDs
at the exact revision. Every source must exist; changing enabled/visible on a
locked source is rejected unless the same patch unlocks it. Candidate validation
precedes one undo publication. Missing sources, empty/malformed patches, stale
revision and locked edits preserve document/history. Complexity is O(scene +
selection) with one candidate allocation.

`arrangeWorldSelectionTranslations` / `commitWorldSelectionArrangement`
(AX-WLD-048/049) align 2..512 selected entities on X/Y/Z to their minimum,
arithmetic center or maximum coordinate, or evenly distribute 3..512 entities
between stable minimum/maximum endpoints. Space is local or full parent-TRS world.
World results inverse-transform through each entity's parent, preserving other
world coordinates. Equal-coordinate distribution orders ties by stable entity ID.
Locked/missing entities, singular transforms, invalid modes/space/axis, stale
revision or insufficient selection fail before one undoable candidate publication.
Complexity is O(scene ancestors + selection log selection), with owned bounded
matrix scratch and translation patches.

Outliner Isolate passes a frozen selected-ID filter through AX-WLD-019; only
selected rows and their ancestors appear until Clear Isolate. This editor-session
projection does not change authored visibility, revision, history or project bytes.

`createWorldSelectionPrefabTemplate` (AX-WLD-050) converts a frozen 1..10,000
entity selection into an owned AX-ENT-005 prefab template. Inputs are a frozen
validated World document, unique selected UUIDs and a lowercase 32-hex prefab ID.
UUIDs map deterministically to hyphen-free local IDs; selected parents remain
local parents and external parents become prefab roots. Known component kinds map
to a stable sorted 24-bit mask, and finite local translation is copied exactly.
Missing/locked entities, duplicate IDs, more than 24 known kinds, malformed
transforms or invalid prefab identity fail before owner creation. Complexity is
O(scene + selection log selection), and the returned template exclusively owns
its typed descriptor storage.

`summarizeWorldPrefabOverrides` (AX-WLD-051) projects prefab inheritance for a
frozen selection of 0..512 unique entity UUIDs. Each prefab instance produces an
independently frozen entity ID, asset ID and stable X/Y/Z translation-override
field list; ordinary entities are omitted. Missing entities, malformed prefab
payloads, duplicates and excessive selections fail without mutation. Complexity
is O(scene entities + selection), and the result owns all arrays. The Inspector
uses this authority to distinguish fully inherited instances from sparse local
overrides without inspecting private prefab runtime owners.

`saveWorldSceneAuthoritySelection` / `restoreWorldSceneAuthoritySelection`
(AX-APP-360/361) persist only the current scene ID and 0..512 selected entity UUIDs
in versioned editor-local storage. Save snapshots independently; restore parses
defensively, requires exact fields/version/current scene, filters missing entities,
deduplicates and republishes a frozen selection without moving keyboard focus.
Malformed, unavailable or throwing storage returns an empty selection and does not
mutate project content. Storage is editor preference state, never portable project
data. Complexity is O(scene entities + selected IDs), bounded by 512 selections.
