# R7 Data subeditors programmer audit

Status: RECOVERY-SAFE RESEARCH AND CONTRACT DESIGN ONLY  
Date: 2026-08-24  
Scope: record forms, schema/migration, narrative, derived values, localization,
Save Data/Profile, Runtime Watch, and destructive impact. This audit changes no
production source, approved catalog, evidence, request, publication, or Project lock.

## Outcome

R7 does not need seven new stores. It needs one native Data document authority and
one shared revision-fenced authoring-session protocol projected through several
editors. Record forms are a projection over the existing table/record authority;
graph canvases and accessible lists edit the same stable nodes and edges; the
localization matrix edits one catalog document; Save Data edits a portable schema
and migration document while runtime save slots remain external player data; and
Runtime Watch is an observation session over an isolated Play fork, never an
authoring document.

Current approved primitives are valuable compilers and compatibility authorities,
but their JSON-text UIs and several legacy formats cannot be promoted to native-v2
truth unchanged. In particular, executable schema migration callbacks are not
portable, Narrative currently contains an illegal Data-to-Game Event reference,
Derived Values use untyped string references, Localization lacks the promised
plural/select and locale-direction metadata, and Save Profile authority models
runtime slots rather than the authored Save Data contract.

## Existing authorities to retain and compose

| Area | Approved foundation | Retain | Native-editor limitation |
| --- | --- | --- | --- |
| Records/tables | AX-TBL-001–010, AX-TBE-001–006, AX-PRJ-181/184 | bounded rows/windows, canonical JSON, atomic bulk publication, shared Data query/mutation | basic UI is JSON cells/pager; no complete document session or form projection |
| Schema | AX-GSC-001–007, AX-GSP-001/002, AX-GSE-001–004, AX-PRJ-073/074 | descriptor validation, value validation, canonical encoding | migration functions are executable callbacks; fields have presentation IDs rather than typed durable identity; JSON textarea publishes directly |
| Narrative | AX-NAR-001–006, AX-APP-168–170/408/409, AX-PRJ-101/102 | bounded DAG validation, stable legacy node identity, detail validation and projection | portable graph mixes content with Event/Data owner bindings; DOM UI is its authority path; no revision-fenced preview/apply or list/canvas parity contract |
| Derived values | AX-DER-001–009, AX-DEX-001–004, AX-PRJ-069/070 | deterministic DAG compile/evaluation, profiling, explanation, incremental recomputation | source/derived references are untyped strings; JSON editor publishes directly; no durable node/port/edge identity or source-schema fence |
| Localization | AX-LCT-001–008, AX-LCE-001–004 | bounded catalog, exact placeholders, fallback, canonical bytes, explicit reference edges | message key is not a typed Data identity; one template grammar only; no locale metadata, plural/select, review state, package revision, pseudo/RTL/expansion compiler |
| Runtime saves | AX-SAV-001–011, AX-SLS-001/002, AX-SPU-001–003 | storage-neutral integrity-checked slots, contiguous migration application, autosave | this is player/runtime storage, not authored Save Data authority; validator/migrations are callbacks; current UI loads/deletes without a non-mutating restore/delete impact preview |
| Runtime Watch | AX-WCH-001–008, AX-DUI-001–003 | bounded causal ring, queries, breakpoints and Play override primitive | UI exposes override beside observation by default, uses wall-clock tick input, and lacks Play/session/revision provenance and explicit debug-mode fence |
| References/impact | AX-REF-001–005, AX-PRJ-186/187 | explicit typed edges and cross-domain repair-plan assertion | no Data-specific aggregate joining records, schemas, saves, localization and compiled consumers in one reviewed destructive token |

These capabilities must be rediscovered through the verified catalog after the
stale-evidence recovery. This audit is not authority to import by remembered ID.

## Native Data document family

`AXDATAROOT2` is the Data root referenced by `AXPROJECTSNAPSHOT2`. It contains a
sorted directory of immutable document descriptors, never editor preferences,
runtime values, callbacks, indexes, caches, DOM state or generated products.

Every descriptor binds `projectId`, `dataDocumentId`, `kind`, `format`, `revision`,
`contentHash`, optional blob hashes, and explicit typed outgoing references. Unknown
kind/format blocks Save, Play and Build. Suggested formats are:

- `AXDATATABLE2`: schema ID plus records keyed by typed stable Record IDs.
- `AXDATASCHEMA2`: stable schema and field descriptors plus declarative migrations.
- `AXNARRATIVECONTENT2`: content nodes/edges only; no Game Event or Scene reference.
- `AXDERIVEDVALUES2`: typed nodes, ports, edges, output definitions and source fields.
- `AXLOCALIZATION2`: locale metadata, message identities, variants and review state.
- `AXSAVEDATA2`: save scopes, saved-field bindings, versions and declarative migrations.

Canonical identities are kind-tagged UUIDv7-compatible IDs, not display keys,
array indexes, schema paths, message text, locale position or graph coordinates:

| Resource | Stable identity |
| --- | --- |
| Data document | `data-document:<id>` |
| Schema / field | `data-schema:<id>`, `data-field:<id>` |
| Table / record | `data-table:<id>`, `data-record:<id>` |
| Narrative content node / edge | `data-narrative-node:<id>`, `data-narrative-edge:<id>` |
| Derived node / port / edge / output | `data-derived-node:<id>`, `data-derived-port:<id>`, `data-derived-edge:<id>`, `data-derived-output:<id>` |
| Localization message / locale / variant | `data-message:<id>`, `data-locale:<id>`, `data-message-variant:<id>` |
| Save schema / scope / field binding / migration step | `data-save-schema:<id>`, `data-save-scope:<id>`, `data-save-binding:<id>`, `data-save-migration:<id>` |

Creator keys such as `item.sword`, `en-AU`, and `player.health` are unique indexed
aliases within their document. Rename, reorder, graph layout, translation changes,
migration and Project Save Copy preserve IDs. Duplicate creates explicit new IDs.

## One shared authoring-session protocol

All authoring subeditors specialize one DOM-free private session rather than owning
their own store:

1. `openDataDocumentSession` borrows an immutable native document generation and
   Project/Data/reference/capability revisions. It owns drafts and indexes only.
2. `queryDataDocument` returns a bounded immutable projection for form, list, grid,
   graph, matrix, impact or Problems views. Every result carries query and authority
   revisions and stable selection IDs.
3. `previewDataDocumentCommand` applies a typed command to an isolated candidate,
   validates it, compiles it, enumerates references and returns changed/unchanged
   IDs, Problems, destructive/save/standalone impact and a content-addressed token.
4. `applyDataDocumentCommand` accepts only that exact unexpired token, rechecks all
   fences, and publishes once through the Project transaction coordinator. It
   returns the same immutable receipt to UI and agent callers or publishes nothing.
5. `reconcileDataDocumentCommand` resolves an unknown outcome from Project receipts;
   it never guesses from current display values.
6. `closeDataDocumentSession` releases candidate documents, indexes, compiler owners
   and borrowed references exactly.

The session does not replace AX-TBL, AX-GSC, AX-DER, AX-LCT, AX-SAV or Project. Its
adapters translate native formats into approved compiler inputs and translate
compiler Problems back to stable document/subresource IDs. A stale result retains
the creator draft for re-preview but cannot be applied. Undo/redo publishes new
document generations through receipts; it does not mutate an old generation.

## Record form editor

A record form is a schema-driven query and command projection over `AXDATATABLE2`.
It never copies a row into a second form store. Sections, labels, help, field order
and conditional visibility are schema presentation metadata; user pane layout is an
editor preference. Draft fields remain local until Review/Apply.

Commands address `{tableId, recordId, fieldId}`. Nested records and arrays address
stable field identity plus bounded element identity, not a numeric JSON path that
changes after reorder. The preview validates the complete record, defaults and
typed references, then reports save and usage effects. Multi-record forms use the
same bulk command as the table editor. Conflict reconciliation is field-ID-based and
never silently chooses authored or draft values.

No new record-form runtime/compiler is required. Missing seams are the shared
session adapter, stable array-element identity where reordering is authorable, and a
schema-to-form presentation compiler with bounded accessibility output.

## Schema designer and migration preview

`AXDATASCHEMA2` separates durable field identity from labels and nesting. Each field
declares type, cardinality, required/default semantics, bounds/unit, reference target
kind/schema, documentation and presentation hints. Portable authority cannot retain
JavaScript migration callbacks. Replace them with a closed declarative operation
set such as add-with-default, rename-alias, copy, delete, cast with explicit failure,
enum-map, reference-remap, wrap/unwrap record, array-map, and approved pure transform
contract plus pinned version. Every step binds from/to schema hashes and exact IDs.

Migration preview must execute against owned candidate bytes and produce:

- affected/unchanged/invalid record IDs and representative before/after values;
- incoming and outgoing typed reference changes;
- all affected Save Data versions and sampled runtime-save compatibility;
- unresolved values with no implicit coercion or invented default;
- target schema/document hashes, compiler versions and deterministic result hash;
- cancellation/progress and zero publication before Project commit.

Apply publishes the new schema, migrated records, explicit reference repairs and
Save Data migration metadata as one Project transaction. A million-record operation
may produce immutable staged blobs, but the Project head remains the only commit
point. Delete/narrow/type/reference changes never cascade or overwrite original save
bytes. Compatible add/label/order changes still use preview, though their impact can
be summarized as non-destructive.

## Narrative graph ownership and parity

The existing Narrative format's `eventNodeId` creates Data → Game dependency and
cannot be native Data authority. Split it as follows:

- Data owns `AXNARRATIVECONTENT2`: localized content nodes, choices, tags, conditions
  over Data fields, and content-to-content edges. It may reference Localization and
  other Data identities only.
- Game owns the narrative flow/binding document that attaches Game Events,
  objectives, effects, entry policy and Scene presentation to Data content IDs.
- The Game compiler joins immutable Data content with Game bindings and rejects
  missing, multiply-bound or incompatible nodes. Data never imports the Game store.

Canvas and accessible outline/table are two queries over identical node/edge IDs.
Coordinates are presentation metadata on the Data graph; list reorder cannot alter
flow. Create/delete/connect/disconnect/change-kind/change-content commands share one
preview token. Compilation validates bounded degree, reachability, cycles according
to the selected content-graph contract, choice exhaustiveness, localization and
typed Data conditions. Runtime progression is Game state and never writes the graph.

## Derived Values graph

`AXDERIVEDVALUES2` replaces expression-tree position identity with stable nodes,
ports and edges while compiling to the existing AX-DER evaluation semantics where
possible. Source ports carry an exact `data-field` or approved runtime-input contract
and scalar/unit type; derived ports carry numeric type/unit. A closed operator set
declares arity and divide-by-zero/non-finite behavior. Units and bounds are checked
at compile time rather than hidden in creator labels.

Canvas/list parity is mandatory: the list exposes the same node, input, output,
edge, validation and selection IDs. Auto-layout changes coordinates only. The
compiler emits deterministic topological order, source dependencies, operation
budget and output mapping. Play evaluates a compiled immutable graph in the fork;
Runtime Watch may explain values by output ID and causal tick but cannot edit them.
Standalone contains compiled instructions and required source bindings, not the
editor session or cached evaluation profile.

## Localization matrix

`AXLOCALIZATION2` uses stable Message IDs; human-readable message keys are aliases.
Locale records declare canonical BCP 47 tag, direction, fallback parent, plural-rule
profile, enabled/build status and provenance. Each message declares typed argument
names and kinds; each locale variant has stable identity, template, review state and
source revision. Fallback must be acyclic and end at the document default locale.

The current plain substitution compiler remains a compatible subset. Plural/select
or rich text must use a separately approved bounded grammar and safe renderer; do
not pretend it exists. Matrix preview compiles placeholders/branches, fallback,
pseudo-locales, RTL and expansion without publication. Import/export packages bind
document/locale revisions and Message IDs, treat all content as data, retain unknown
or stale rows as conflicts, and never rebind by display text. Data enumerates message
targets; Game/Scene/Asset enumerate explicit uses through Project reference closure.

Standalone lowering includes only reachable messages, required fallback closure and
locale metadata while preserving exact Message IDs for diagnostics. Missing default
variants block Build; policy may classify optional-locale gaps as warnings but may
not show unchecked as complete.

## Save Data/Profile editor

Separate authored save design from player save instances:

- `AXSAVEDATA2` is Project-authored Data truth: stable saved-field bindings, lifetime
  scopes, schema versions, defaults, size/privacy policy and declarative migrations.
- AX-SAV remains the runtime/test-slot authority over opaque integrity-checked bytes.
  Slot IDs and revisions are runtime identities, not portable Data resource IDs.
- The standalone storage adapter is target-specific and consumes compiled Save Data;
  it cannot read the editor Project or migration callbacks.

Editor restore is always `inspect bytes → verify integrity → identify version → run
migration in an isolated candidate → validate/reference-check → compare → explicit
restore into the Play/test fork`. Original bytes remain preserved on every failure.
Delete, replace or migrate a real slot requires its own current preview and explicit
confirmation; listing metadata is not deletion authority. Project Save stores test
fixtures only when explicitly marked authored conformance data, never a creator's
local player profiles.

Project-v2 migration must translate legacy serializable save schema metadata into
`AXSAVEDATA2`; executable callback identity is not migratable. It requires an
approved declarative replacement or remains a migration blocker with the original
Project preserved. Save versions pin Data schema/migration hashes and capability
releases so standalone restore is reproducible.

## Runtime Watch

Runtime Watch is not one of the Data root documents. `openRuntimeWatchSession`
requires an active isolated Play ID and borrows its causal ring. Queries include
Play ID, runtime tick, source/value stable ID, compiled-source revision, causal
receipt and display-pause state. Pause Display only freezes a view cursor; Break on
Change pauses the Play controller after retaining the causal observation.

Controls exposed by default are filter, bounded history, pause/resume display, Copy
ID/value and Locate Authored Source. Temporary override is absent until the creator
explicitly enters Debug Overrides for that Play session and reviews supported value,
target and effect. The override receipt is runtime-only and Stop invalidates it.
Applying a supported runtime observation to authoring is a separate Data/Game
command preview against current authored revisions; runtime dense handles and ticks
can never become portable identity. Runtime Watch bytes, breakpoints and overrides
are excluded from Save and standalone source authority.

## Destructive impact and cross-domain references

One `AXDATAIMPACT1` candidate report should join, without mutating:

- exact Data schema/document/record/field/message/save IDs and revisions;
- explicit Project reference closure across Game, Scene, Asset and Data;
- affected authored records and compiled Game/Scene/Asset consumers;
- localization fallback/usage, derived/narrative edges and save versions;
- existing runtime save samples as optional evidence, never proof of all player data;
- repair/migration operations, unresolved blockers, standalone reachability and size;
- deterministic digest, expiry and Project-head fence.

It composes AX-REF and AX-PRJ-186/187; it is not another reference database. Impact
is recomputed for Apply. Delete/trash may proceed only with an explicit complete
repair or a proven zero-reference report. Runtime Watch observations never count as
portable references. Unknown document versions or unenumerated reference schemas
block a clean report.

## Project-v2, Play and standalone lowering

Native Project Save stores every Data document generation under `AXDATAROOT2` and
schema-owned reference edges. Legacy singleton Project entries are migration inputs,
not continuing writers. Migration preserves source bytes, assigns stable typed IDs
deterministically with a recorded collision policy, and produces a reviewed mapping;
ambiguous identity or executable-only migration behavior blocks publication.

Play resolves one immutable Data root generation, compiles schemas, tables, derived
graphs, narrative content, localization and Save Data into an isolated projection,
and destroys it in reverse order. Stop must leave the authored root hash unchanged.
Runtime changes return only through a separate reviewed command.

`AXGAMEIR2` requires a versioned lowering adapter for every Data document format.
Lowering walks schema-owned reachability, includes required Data and localization
fallback closure, pins capability/evidence/runtime ABI, and emits verified resources.
It rejects unknown documents, dangling/wrong-kind IDs, missing migrations, editor or
callback dependencies and unbounded products. Standalone output imports no Data UI,
Project store, authoring session, candidate, Runtime Watch or local profile bytes.

## Exact missing capability seams

After lawful catalog recovery and fresh composition search, request only seams still
absent. The currently evidenced smallest families are:

1. `DATADOC2` — validate/encode/decode native Data root and six document formats,
   stable typed subresource identities and schema-owned reference enumeration.
2. `DATASESSION1` — shared revision-fenced query/preview/apply/reconcile/close owner
   over borrowed approved authorities and Project coordinator.
3. `DATAFORM1` — schema-to-form/query projection, stable nested element addressing
   and bounded accessibility description; no second record store.
4. `DATAMIGRATE1` — portable declarative schema/save migration compiler and isolated
   execution with exact before/after/invalid results.
5. `DATAIMPACT1` — deterministic aggregate destructive-impact report composed over
   existing reference and Project repair authorities.
6. `NARCONTENT1` — native Data narrative-content document plus validator/compiler;
   Game binding/join remains a separate Game capability.
7. `DERDOC1` — stable node/port/edge Derived document and lowering to approved
   evaluation semantics with typed source/unit validation.
8. `LOCDOC1` — stable Message/Locale/Variant document, fallback/pseudo/RTL/expansion
   validation and safe bounded package mapping. A richer message grammar is separate.
9. `SAVEDOC1` — authored Save Data schema/scope/version authority and standalone
   lowering, distinct from AX-SAV runtime slots.
10. `SAVEPREVIEW1` — integrity/migration/restore/delete preview against isolated
    runtime slots while preserving original bytes.
11. `WATCHSESSION1` — Play-ID-fenced observation session, provenance queries and
    explicit debug-override mode over AX-WCH; no authored authority.
12. Data `AXGAMEIR2` lowerings/materializers for every native Data document kind.

Do not create per-button candidates, another table/schema/save store, a universal
graph runtime, or a callback serialization escape hatch.

## Performance and failure budgets to validate

These are proposed post-recovery gates, not current approval evidence. Measure at
least 30 fresh processes on calibrated supported platforms and retain peak memory,
cancellation and hostile-input evidence.

| Operation | Representative maximum | Proposed P95 / rule |
| --- | ---: | --- |
| Record form query/validate | 256 fields, depth 16 | 8 ms query / 16 ms preview |
| Schema compile | 4,096 fields/descriptors | 25 ms |
| Migration preview | 100,000 records / 32 MiB | 1.5 s, progressive and cancellable before publish |
| Impact report | 1,000,000 explicit edges | 750 ms after index, progressive |
| Narrative query/compile | 16,384 nodes, 262,144 edges | 100/500 ms |
| Derived compile | 1,024 outputs, declared node ceiling | 50 ms; evaluation obeys explicit operation budget |
| Localization matrix window | 65,536 messages × 64 locales | 16 ms cached 512-cell window; bounded accessibility tree |
| Localization full validation | maximum catalog | 1.5 s worker, progressive/cancellable |
| Save inspect/migrate | 16 MiB slot, 256 versions maximum | 1 s excluding storage; original bytes unchanged |
| Runtime Watch query | 65,536 retained records, 512 result limit | 16 ms cached, no unbounded DOM |
| Data standalone lowering | 100k records plus max locale/graphs | calibrated budget; byte-identical repeated output |

Every boundary rejects unfrozen/aliased descriptors where required, accessor/proxy
execution, wrong-kind IDs, duplicate IDs, NaN/infinity, excessive depth/count/bytes,
stale revisions, cancellation and unknown outcome without partial publication.
Long work runs off the UI thread, reports phase/count and discards late results.
Graph/layout and matrix virtualization must bound both visual and accessibility
trees. Performance baseline changes require independent review; they are not edited
to make a regression pass.

## Acceptance evidence

- Native-v2-born and migrated Data roots round-trip byte-identically across
  New/Open/Save/Save Copy/checkpoint/recovery; Duplicate creates new Project identity
  while preserving or explicitly remapping Data identities per reviewed policy.
- UI and agent perform identical record, schema, graph, localization and Save Data
  commands and receive identical receipts and Problems.
- Canvas/list and matrix/form projections preserve stable selection/focus through
  rename, reorder, filter, virtualization, receipt refresh and conflict.
- Migration/destructive failpoints prove no partial Project publication and preserve
  original source/save bytes.
- Play/Stop proves authored Data root hash equality; debug override expires with Play.
- Standalone proves save/load/migration, localization fallback/RTL, narrative and
  derived behavior, reference closure, offline execution, reproducible hashes and no
  editor/Project/candidate/runtime-watch/local-profile imports.
- Keyboard, screen reader, touch, high contrast, reduced motion, 200% reflow and
  localization expansion pass real browser/assistive-technology acceptance.

## Recommended implementation order

1. Recover catalog lawfully, then rediscover and compose exact approved functions.
2. Adopt native `AXDATAROOT2`/document/ID/reference contracts in Project-v2.
3. Implement one shared Data session and Project transaction adapter.
4. Deliver record form and schema designer over existing table/schema compilers.
5. Add declarative migration plus aggregate destructive impact and save compatibility.
6. Split Narrative content from Game flow, then add canvas/list parity.
7. Add stable Derived document and canvas/list parity over AX-DER semantics.
8. Add stable Localization document/matrix and honest subset compiler.
9. Add authored Save Data plus isolated runtime-slot preview; never merge the stores.
10. Replace Runtime Watch UI with Play-fenced read-only observation by default.
11. Implement Data `AXGAMEIR2` lowerings and standalone materializers.
12. Run Project, migration, browser/accessibility, Play, performance and standalone
    corpus; independently approve/publish/adopt each genuine capability release.

## Sources inspected

- `TODO.md`, R1, R2, R3, R7 and R10.
- `Research/DATA_WORKSPACE_PROGRAMMER_AUDIT_2026-08-24.md`.
- `Research/DATA_WORKSPACE_UX_DESIGN_2026-08-24.md`.
- `Documentation/DOMAIN_OWNERSHIP_MATRIX.md`.
- `Documentation/CREATING_A_GAME_WITH_AXIOM.md`.
- `Documentation/VALIDATED_FUNCTION_WORKFLOW.md`.
- `Documentation/GENERIC_SCHEMA_SPECIFICATIONS.md`.
- `Documentation/DERIVED_VALUE_GRAPH_SPECIFICATIONS.md`.
- `Documentation/NARRATIVE_DETAIL_SPECIFICATIONS.md` and
  `Documentation/NARRATIVE_AUTHORING_EXTENSIONS.md`.
- `Documentation/LOCALIZATION_CATALOG_SPECIFICATIONS.md`.
- `Documentation/SAVE_PROFILE_AUTHORITY_SPECIFICATIONS.md`.
- `Documentation/DATA_BINDING_RUNTIME_WATCH_SPECIFICATIONS.md`.
- Relevant production sources under `src/game-data/`, `src/gameplay/`, and `src/app/`.
- Focused tests for generic schema, derived values, Narrative, localization,
  Save/Profile, Runtime Watch, Project persistence and runtime document Play review.
