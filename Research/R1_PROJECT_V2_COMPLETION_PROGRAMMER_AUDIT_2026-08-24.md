# R1 Project-v2 completion programmer audit

Status: architecture audit; production work remains unapproved  
Date: 2026-08-24  
Scope: Manifest v2, stable identity, dependency direction, cross-domain transactions, migration, persistence, Play/Build, and the golden corpus

## Executive decision

R1 has a strong set of individually tested primitives, but the current live Project owner is still a v1 envelope and the current `.axiom2` package is a lossless wrapper around `AXV1MIGRATIONPLAN1`. That is an excellent migration bridge; it is not the final v2 authoring model. Completion requires one canonical `ProjectSnapshotV2` made from four independently revisioned domain roots, a descriptor index and blob authority, with every authoring command committed through a single Project transaction coordinator. Open may read v1 or v2. New, Save, autosave, checkpoint, recovery, Play, and Build must consume or publish v2 only.

Do not replace the working primitives with another store. Reuse them behind adapters and remove the v1 projection only after the complete command and corpus matrix proves parity. The smallest missing seams are:

1. a native v2 document/descriptors authority which is not `ProjectV1MigrationPlan`;
2. domain-owner adapters with `snapshot`, `prepare`, `validate`, `commit`, `rollback`, and `dispose`;
3. one journaled Project transaction coordinator which atomically advances selected domain revisions, the Project revision, reference closure, blob inventory, capability locks/requirements, and build settings;
4. a v2-only persistence/session path for New, Save, autosave, checkpoint, and recovery;
5. compiler inputs that resolve the descriptor authority and typed closure rather than scan legacy payload fields;
6. expanded end-to-end and browser corpus evidence.

No evidence/catalog/publication file was changed in this audit. The required read-only catalog check currently stops on stale `AX-AST-135` evidence, so source annotations below identify existing contracts but do not constitute a fresh approval assertion.

## Evidence inspected

The audit inspected the R1 TODO, Project workflow and ownership documents; Project manifest, package, bundle, migration, dual-read, identity, closure, domain command/adapters, workspace, session, checkpoint, restore, recovery, Play and compiled-IR sources; the corresponding focused tests; the eight-family/five-corruption corpus; and prior persistence, migration, descriptor-authority, asset-bundle, and standalone-publication research.

### What current evidence proves

| Area | Existing evidence | Proven | Not yet proven |
| --- | --- | --- | --- |
| Manifest | `AX-PRJ-127–129`, manifest tests | Exact bounded shape, four typed root lists, sorted blob hashes/total, web build entry, exact capability tuples, migration and closure metadata | Native v2 document descriptors, requirement locks, additional build-target records, complete blob descriptor authority, end-to-end use |
| Stable IDs | `AX-PRJ-136–139`, Scene-v2 contracts | Typed canonical IDs, round trip, kind/value distinction, stable Scene/Entity/component closure | Native v2 adapters for all Game/Asset/Data subresources; collision policy across imported projects; every command/session/compiler path |
| Reference closure | `AX-PRJ-140/141`, repair plan contracts | Typed resource/edge set, direction/missing findings, exact revision fence | Extraction by domain-owned schemas; prepare/commit/Play/Build enforcement; removal of payload heuristics |
| Migration/package | `AX-PRJ-142–162` | Exact v1 reconstruction, source/result hashes, roots, blobs, extensions, v1/v2 normalized parity | Native v2 truth: package still owns migration-plan documents with `sourceSection/sourceIndex` and reconstructs v1 |
| Persistence | `AX-PRJ-163–171`, checkpoint/store tests | Reviewed v2 context, exact prepared checkpoint, two-generation recovery and v2 context restoration | V2 domain snapshots independent of v1; autosave coverage for every command; portable blobful Save integrated with source package |
| Commands | `AX-PRJ-172–189` | Shared immutable commands/receipts, four query adapters, selected real mutation owners, explicit closure/repair evidence | Generic multi-domain transaction; inverse coverage; all legacy workspace mutations; durable unknown-outcome reconciliation |
| Play/Build | normalized Play, runtime trace, compiled IR, standalone tests | v1/v2 normalized equality for the synthetic corpus; Play fork/discard; deterministic IR/HTML | Native v2 compiler input; actual genre outcomes; browser launch; build directory transaction; exact capability requirement/lock behavior |
| Golden corpus | eight valid names plus five corrupt names | Deterministic synthetic bundle/runtime/HTML hashes and several rejection boundaries | Representative authored projects, blob/media stress, hostile schema corpus, command workflows, autosave/recovery, browser and cross-platform evidence |

## Principal architectural defect to remove

`ProjectPackageV2` contains `migrationPlan: ProjectV1MigrationPlan`. Its documents retain `sourceSection` and `sourceIndex`; persistence rebuilds that plan from `ProjectEnvelopeV1`; `ProjectSession` owns `project: ProjectEnvelopeV1`; and `ProjectWorkspace` continues to edit `worlds`, `assets`, `scenes`, `gameplay`, and `data`. `readProjectDocumentDual` then normalizes both formats into migration documents. Consequently, current `.axiom2` bytes are a safe v1-preserving carrier, not four native domain authorities.

This distinction matters because a v2 edit still depends on v1 section placement, shares one global revision, and can refresh closure only when a caller supplies an externally reviewed resource/edge set. It also makes the compiler vulnerable to legacy field interpretation: `project-runtime-input-trace.ts` finds `startSceneId` inside a generic Game payload, while many workspace commands locate entries by legacy section and `kind` string.

The bridge must stay readable forever (subject to supported-format policy), but it must cease being writable authority.

## Final Project-v2 authority

### Native package graph

Define a canonical, immutable `AXPROJECTSNAPSHOT2` with these authorities:

- `project`: typed Project ID, Project revision, schema version, creation/migration provenance, and parent checkpoint/transaction digest;
- `domains`: four root descriptors, each with domain revision, canonical index digest, ordered root IDs, and ordered document descriptors;
- `documents`: descriptor metadata only: stable typed ID, document schema ID/version, owning domain, revision, payload SHA-256, canonical byte length, optional blob/reference-index digests;
- `blobs`: complete sorted records `{sha256, byteLength, mime, role}` plus total bytes; the binary bundle contains each referenced blob exactly once;
- `references`: exact typed closure digest and the four revisions it was computed from;
- `capabilities`: exact adopted release lock and Project capability-requirement ledger digests/revision;
- `build`: entry Game/start Scene and versioned target profiles; target-specific settings belong in typed records rather than an expanding flat object;
- `migration`: immutable provenance only. Native v2 has `sourceSchemaVersion: 2` and no v1 reconstruction plan. A migrated snapshot additionally binds the v1 source hash and migration receipt, but subsequent snapshots do not carry legacy section indexes as authority;
- `extensions`: bounded namespaced Project extensions, separated from domain payloads and included in canonical hashing.

Canonical package encoding should store the manifest/index and canonical document bytes separately, using content hashes to avoid reparsing all payloads for a descriptor-only Open or Build inventory. The existing bundle alignment, digest verification, copying, limits, cancellation and blob-store ownership are reusable. The current 1 GiB bundle ceiling and 64 MiB package ceiling must be policy fields with stable failures and measured product requirements; do not silently raise them.

### Descriptor owner

Adopt the validate-once nominal-owner design proved by the descriptor experiment: one complete cold validation creates an unforgeable, frozen owner backed by private state. Consumers receive query methods or immutable snapshots, never a caller-constructed trust marker. The owner must:

- resolve every Manifest root exactly once;
- reject extra/missing/wrong-domain descriptors and raw-value collisions across all typed IDs;
- prove payload hash/length and blob set/total equality;
- provide O(1) typed-key lookup and canonical per-domain enumeration;
- bind the Project and four domain revisions;
- be destroyed/replaced when any owning revision advances;
- reject replay, foreign owner, accessor-bearing input, or stale revision.

This owner replaces repeated manifest validation in warm query/preview/compiler preparation. It does not skip validation on Open or publication.

## Stable identity completion

Keep `ProjectStableId` and `projectStableIdKey`; they are the shared identity grammar. Complete adapters rather than inventing a parallel identity system.

Required rules:

1. Project and newly authored top-level documents use monotonic-safe UUIDv7 generation. Imported UUIDs that satisfy the established kind contract remain unchanged.
2. Scene, Entity, and component instance IDs preserve Scene-v2 rules. Asset IDs preserve the established 32-hex/UUIDv7 compatibility contract. Data schemas and records preserve their stable semantic/UUID forms.
3. Every domain document schema declares which nested objects are addressable and their typed ID kinds. Arrays/indexes, names, source paths, glTF indexes, and table row position are never durable identity.
4. A Project-wide collision table rejects duplicate raw values as well as duplicate typed keys where cross-kind ambiguity could enter creator/agent communication. Migration never silently regenerates a collision; it emits an explicit repair plan.
5. Receipt and command identity must be distinct concepts in v2 even if both currently use `receipt` kind. Add a `command` ID kind only through the capability lifecycle if fresh discovery shows composition cannot preserve compatibility; otherwise retain `receipt` with explicit format fields and uniqueness checks.
6. Copy-ID UI and agent results always show the type and value. Rename/reorder/reimport/move never changes identity.
7. Runtime dense handles are derived from canonical sorted stable keys and generation-fenced; they are never serialized back into authoring documents.

Adapter completion order is Asset root/subresources, Data schema/record, Game document/subdocuments, then legacy Scene/world mappings because Scene-v2 already provides the richest stable closure. Each adapter must round-trip its entire authored schema, including unknown governed extensions, before its legacy path is retired.

## Dependency direction and reference extraction

Retain `AXREFCLOSURE1` direction semantics:

- Asset → Asset only;
- Data → Data only;
- Scene → Scene, Asset, Data;
- Game → Game, Scene, Asset, Data.

The Project coordinator owns validation, not references. Every domain schema provides a pure `enumerateResources(snapshot)` and `enumerateReferences(snapshot)` adapter. Each emitted edge binds source typed ID, target typed ID, canonical schema field path, reference semantic, required/optional policy, and source document revision. No JSON-string search, key-name heuristic, display-name resolution, or mutable-store traversal is allowed.

Prepare combines the four adapter outputs, rejects missing sources, collisions, illegal direction, missing required targets, and stale domain revisions, and creates the exact closure used by commit. Optional unresolved references must be explicitly modeled as optional diagnostics; they cannot disappear from accounting.

Creation publication order is Asset/Data → Scene → Game. This is validation order, not permission for partial visibility. Deletion validation runs dependants in reverse and requires the existing explicit repair plan. Replacement applies every enumerated field rewrite in the owning domain and proves the post-change closure before commit.

Play and Build accept only an owned descriptor authority plus a clean closure whose four revisions exactly match it. They must not accept a caller-provided clean-looking digest. Replace the `startSceneId` payload lookup and all other legacy scanners with typed domain projections. A compiler maps typed IDs to dense runtime handles after closure validation.

## Cross-domain transaction coordinator

### Contract

Create one Project command boundary, tentatively `AXPROJECTTX2`, around the existing domain command envelopes and receipts. It consumes:

- live Project session owner and writer epoch;
- command ID and expected Project revision;
- exact expected revisions/digests for every participating domain, blob inventory, capability authority and build settings;
- one or more domain mutation commands with stable affected IDs;
- declared reference effects and blob additions/removals;
- undo/recovery policy and optional reviewed repair plan;
- cancellation authority.

The same boundary serves UI and agents and returns the same preview, Problems, progress and receipt.

### Prepare

1. Own/canonicalize inputs before awaits; reject accessors, sparse arrays, foreign owners, duplicate participants, invalid IDs, excess sizes, abort and stale writer epoch.
2. Acquire an in-process single-use transaction owner bound to Project ID/revision and participant revisions.
3. Ask each participating domain adapter to prepare an immutable candidate without publishing. Nonparticipants supply immutable snapshots.
4. Stage new blobs by hash into transaction-owned storage; verify bytes, MIME, license/provenance policy and budget. Never delete current blobs during prepare.
5. Re-enumerate all resources/references from candidates plus unchanged snapshots. Compute closure, capability requirement/readiness, Play and Build projections.
6. Validate all domain schemas, root/index agreement, entry Game/start Scene, capability locks/dependencies, blob reachability/authority, limits and performance budgets.
7. Return a preview with changed/unchanged IDs, exact findings, predicted revisions/hashes, disk/memory estimates, fallback changes and irreversible effects. Prepare has no visible authored mutation.

### Validate and commit

At commit, recheck Project/writer/participant/blob/capability revisions and the preview digest. Write a durable intent journal before effects. The commit order for staged private candidates may be Asset, Data, Scene, Game, followed by descriptor/closure/Manifest, but no reader may observe those intermediate states. Publication is one Project head-pointer compare-and-swap to a complete immutable generation. That pointer change is the commit point.

This makes `rollback` precise:

- before pointer commit, abort/dispose staged candidates; current generation remains authority;
- after pointer commit, do not destructively roll back the committed generation. Complete the deterministic receipt/recovery record. Creator Undo is a new inverse transaction producing a later Project revision;
- if an adapter currently mutates a live owner before the Project pointer changes, it is not yet a valid v2 participant. Wrap it in clone/candidate ownership or add an exact restoration adapter before adoption.

The transaction receipt binds command, preview, Project/domain before-and-after revisions, changed IDs, document/blob/closure/capability/build digests, participant receipts, publication generation/head, durability, diagnostics and receipt digest. Unknown outcome is reconciled by command ID plus journal/head/receipt inspection; never replay blindly.

### Why the existing two-owner coordinator is insufficient

The Asset package coordinator correctly prepares participants and demonstrates reverse rollback, while `commitWorkspaceProjectCommandV2` correctly refreshes explicit authority for one normalized mutation. However, the live workspace is still the visibility boundary and several mutations construct a v1 envelope directly. A general v2 coordinator needs immutable generation publication, all four domain adapters, reference extraction, blob/capability/build authority and crash reconciliation. Do not multiply pair-specific coordinators.

## New, Open, Save, autosave, checkpoint, recovery

### New

New Project creates an empty native v2 snapshot: four domain roots, Project settings, empty blob/capability requirement authorities, and either no Game/Scene entry (honestly nonlaunchable) or a template-created Game and Scene through the same transaction coordinator. Template content is ordinary authored documents and receives normal stable IDs. The first durable checkpoint is `.axiom2`/v2 generation zero; no v1 envelope is created behind the UI.

### Open

Open is dual-read:

- v2: bounded header → manifest/index validation → descriptor owner → required document/blob hash validation → four domain adapters → closure/capability/build checks → publish live session;
- v1: bounded v1 validation → immutable migration plan → explicit ambiguities/repair review → construct native v2 candidate → parity checks → publish v2 live session. Source bytes remain available for migration evidence, not writable authority.

Never publish a partially loaded Project. Large Open runs in a worker with progress by bounded phase and cancellation before session publication. Lazy document/blob payload loading is allowed only after descriptor hash/length authority exists; required entry/closure validation cannot be deferred past Play/Build readiness.

### Save and Save As

Save snapshots one exact Project generation and writes one `.axiom2` bundle. It never reconstructs `ProjectEnvelopeV1`, writes `.axiom`, or reads live mutable stores after snapshot capture. Blob writes are content-addressed and verified; package and blobs publish transactionally. Save As changes destination authority, not Project identity. Readback verification returns exact Project revision, byte count and SHA-256. File-picker/download limitations receive honest outcomes.

### Autosave and checkpoint

Autosave publishes immutable v2 generations to the fenced browser/local store using the existing two-generation head pattern. It debounces but has a maximum delay and command-count ceiling. A command is marked durably saved only when its Project transaction receipt is included in a verified checkpoint head. Large canonicalization/hashing runs in a worker and supports cancellation only before publication. The UI distinguishes memory, autosave, persistent-origin, and portable-file safety.

Blobs must be staged and verified before a head may reference them. Garbage collection computes reachability from current, previous, active journal, Play forks and Build snapshots; deletion is separate and journal-recognized. Quota failure keeps authored memory state and last durable generation intact.

### Recovery

Extend the existing verified-current/previous selection and command quarantine to native v2 generations:

1. validate writer fence, head, current/previous descriptors and hashes;
2. select the newest head-listed completely verified generation, never by timestamp/enumeration;
3. reconcile incomplete Project transaction journal: roll back pre-pointer staging or roll forward missing deterministic receipt after pointer commit;
4. replay only contiguous v2 command receipts whose base/result generation hashes match;
5. quarantine the first divergent suffix with stable IDs/codes and preserve raw bytes;
6. rebuild descriptor owner and reference closure, then expose recovered readiness;
7. never emit v1 during recovery.

Mixed v1/v2 durable generations are supported only during migration: prefer head authority, verify exact type, migrate a selected v1 fallback into a new v2 generation before writable publication, and record the source hash. Once a v2 head is committed, legacy checkpoint APIs must reject downgrade, as the current fence already begins to enforce.

## Capability locks and requirements

Manifest v2 currently binds `{contractId, version, evidenceHash}`. Final Project authority must also bind release/artifact/dependency closure as specified by the capability lifecycle, either directly or through a content-addressed lock document. The Project capability-requirement ledger is separate authored truth with its own stable Requirement IDs and revision.

Every Project transaction revalidates:

- production use imports only exact adopted releases;
- dependency closure is complete and compatible;
- unresolved requirements retain their approved fallback and limitations;
- candidate paths/bytes never enter document/blob/standalone closure;
- adoption changes the Project lock but never executes or retries the blocked command;
- Play/Build readiness presents the same unresolved/suspended/revoked state;
- reviewed retry is a new command preview against current stable targets and revisions.

Save/Open, checkpoint/recovery, Play fork and Build source receipt must preserve the exact lock and requirement digests.

## Play and Build snapshots

Play captures a read-only `ProjectRuntimeInputV2` from one native generation, exact closure and capability lock. It does not share domain owners or blob handles with authoring. Runtime changes are recorded separately and can return only through an explicit reviewed Project transaction. Discard destroys dense handles/resources exactly once and leaves authoring hashes unchanged.

Build first checkpoints the exact source generation, then compiles from the same runtime-input contract. Reachability starts at typed entry Game/start Scene and walks typed closure; only reachable documents, blobs and approved capability releases enter IR. Build output contains no editor/session/migration-plan/candidate authority. The R10 immutable-generation directory writer remains the selected publication model; failed Build preserves the last valid output and the source `.axiom2` remains separate/reopenable.

## Hostile-input and resource policy

Required stable rejection families include:

- invalid magic/version/header/length/flags/trailing or nonzero padding;
- depth/node/string/document/blob/edge/byte limits and integer overflow;
- noncanonical JSON, duplicate keys where the decoder can detect them, sparse/accessor/prototyped in-memory values, malformed Unicode and normalization/case collisions;
- wrong typed ID kind, duplicate typed key, duplicate raw value, legacy ambiguity, cross-Project collision without explicit remap;
- payload/blob hash or length mismatch, duplicate/missing/extra blob, MIME/provenance conflict, decompression/archive bomb and excessive ratio;
- missing source/target, illegal direction, stale closure/domain/Project/writer/capability revision;
- forged/replayed/foreign nominal owner, command, preview, receipt or rollback token;
- truncated/corrupt/torn head, generation, journal, descriptor index, document, blob or receipt;
- quota/device-full/permission revoked/abort/worker crash/concurrent writer/stale tab;
- candidate capability bytes, absolute paths, secrets, editor state or runtime dense handles in portable/standalone closure.

Inputs are copied before awaits. Expensive parse, canonicalization, hash, migration and closure work runs outside the UI thread. Cancellation is checked at bounded document/blob/chunk boundaries and never within the one head-pointer commit.

## Performance completion plan

Do not approve from the preliminary three-sample matrix. Run 30 fresh measured samples per cell on governed Windows, macOS and Linux lanes, recording runtime/CPU/memory/storage profile and dependency lock.

Corpora:

- 1k/10k/100k documents with 90:10, 50:50 and 10:90 document/blob mixes;
- shallow and maximum-depth payloads; low/high edge density; small-file and large-blob distributions;
- cold Open/migration/Save/checkpoint/Play preparation/Build preparation/recovery;
- warm descriptor lookup and unchanged-document checkpoint reuse;
- cancellation latency and memory high-water mark.

Starting gates should preserve the existing worker ceilings (60/450/4,500 ms for the named size tiers) until independently calibrated. Warm indexed access remains <= 0.05 ms/op. Complexity targets: validation O(nodes + bytes), descriptor construction O(documents + blobs log blobs), closure O(resources + edges log edges), incremental Save O(changed bytes + descriptor/index size), and no full blob copy for unchanged content. UI progress must be monotonic by named phase; cancellation before publication leaves the prior generation exact.

## Golden corpus completion

The current synthetic corpus is useful deterministic evidence but not completion evidence for the named games. Expand it into checked-in, reopenable source projects whose authored behavior is asserted.

### Valid families

1. Empty: native New, Save/Open, autosave/recovery; honestly nonlaunchable.
2. FPS: input/controller, camera, collision/physics policy, objective/HUD, one asset and Data reference.
3. Strategy: multi-Scene, selection/commands, AI/pathing, walkable areas, tables/save state.
4. RPG: inventory/stats/dialog/objective/event/save/localization and scene transition.
5. Bowling: rig/animation, physics materials, scoring/data, camera and deterministic replay.
6. Terrain: terrain chunks/materials, lighting/weather, nav bake provenance and large derived blobs.
7. Animation: model/rig/skin/clips/state graph/morph or explicit unsupported boundary.
8. Blender: governed round-trip provenance and stable ID preservation with direct-GLB fallback evidence.
9. Media-heavy: audio, textures, VFX and near-budget blobs.
10. Capability lifecycle: unresolved requirement/fallback, exact adopted lock, reviewed retry, second-Project reuse, suspension/revocation state.

Each valid case proves native-v2 byte-identical Save, Open, autosave checkpoint, forced previous-generation recovery, stable IDs after rename/reorder/reimport, clean closure, expected Play behavior receipt, isolated discard, IR/reachability, deterministic standalone files, source reopen independent of output, and no candidate/editor bytes.

### Corrupt and interruption families

Retain the five existing cases, then add wrong root/domain, duplicate raw and typed IDs, noncanonical manifest/document, payload mismatch, extra/missing blob, unsafe byte total, source/target absence, illegal dependency, stale closure, stale capability lock, candidate inclusion, corrupt migration receipt, v1 ambiguity, mixed downgrade, torn head, current-corrupt/previous-valid, both invalid, journal fork/replay/gap, pre/post-commit interruption at every transaction transition, quota failure, abort, stale writer and forged owner.

### Browser/platform acceptance

For every launchable family: Chromium, Firefox and WebKit-supported lanes must Open/Save (picker and download fallback as applicable), recover IndexedDB, Play, build, serve committed output over local HTTP, boot offline, expose the ready marker, remain keyboard operable, and surface plain-language Problems. Direct-file launch is claimed only where actually passing. Cross-platform output ledgers and product bytes must match; environment/durability receipt fields may differ explicitly.

## Smallest implementation sequence

1. **Recover governance first.** Restore/revalidate stale capability evidence through the independent journaled process; rerun catalog discovery. This audit grants no import/publication authority.
2. **Contract native v2 document/index authority.** Reuse canonicalization, typed IDs, SHA-256, manifest validation, blob store and descriptor-owner experiment. Add no editor behavior yet.
3. **Implement native package/bundle dual-read.** V2 decoder accepts bridge packages and native snapshots; writer emits native snapshots only. Pin migration receipts and exact reconstruction tests.
4. **Add domain snapshot/reference adapters.** Scene first as the reference model, then Asset, Data and Game; prove complete round trip and typed edge enumeration. Keep legacy workspace projection behind adapters.
5. **Implement the Project transaction coordinator and in-memory fault adapter.** Cover prepare/validate/commit, every failure cut, unknown outcome, inverse transaction and cancellation.
6. **Move New/Open/session/checkpoint/recovery to native v2.** Retain v1 Open migration only; make all legacy checkpoint writers unavailable once v2 is selected.
7. **Migrate commands in dependency order.** Asset/Data commands, Scene placement/components, Game rules/entry/build settings, capability adoption/requirements, then cross-domain replace/delete/import/reimport. Every migrated command must prove Save/autosave/recovery.
8. **Replace heuristic compiler scans.** Compile Play/Build from descriptor owner and typed closure; prove isolation/reachability/capability exclusion.
9. **Expand corpus and performance evidence.** Run 30-sample, hostile, crash, browser and cross-platform matrices; calibrate budgets through review, never by silent baseline edits.
10. **Retire v1 writable paths.** Governance rejects production calls to v1 Save/checkpoint/session and direct `worlds/gameplay/...` mutations. Keep bounded v1 reader/migrator fixtures and explicit migration UI. Archive legacy code only after import graph and acceptance prove zero active consumers.

## Candidate capability boundaries, only if discovery fails

After lawful catalog recovery, first try composition of the existing Project contracts. If missing, requests should be narrow:

- native Project-v2 descriptor/document owner;
- Project multi-domain immutable-generation transaction coordinator;
- v2 session/checkpoint recovery reconciler;
- typed domain reference enumerator adapters (schema-specific, not a heuristic universal scanner);
- native-v2 runtime-input compiler adapter.

Each request follows discover → research → contract → experiment → verify → independent approval → publication → Project adoption. Candidate code stays in `experiments/`; approval/adoption never auto-runs a pending Project command.

## R1 definition of done

R1 may be checked complete only when authoritative evidence proves all of the following:

- New and every writable path own native v2 with four independent domain roots; `.axiom` is read-only migration input.
- No live Project/session/persistence/compiler authority requires `ProjectEnvelopeV1`, `sourceSection`, or `sourceIndex`.
- Every durable and nested authored reference uses a stable typed ID and survives rename/reorder/reimport/Open/Save/Play/Build.
- All references come from domain schema adapters; clean revision-fenced closure gates commit, Play and Build.
- Every single- and cross-domain command uses the shared atomic coordinator, exact receipts, crash recovery and new-transaction Undo.
- Save/autosave/checkpoint/recovery publish only complete immutable generations and preserve blobs, locks and requirements.
- Play is isolated; Build is reachable, deterministic, standalone and source-reopenable.
- The expanded valid/corrupt/interruption/browser/cross-platform corpus passes with pinned hashes and behavior receipts.
- Thirty-sample performance evidence meets reviewed budgets without main-thread stalls or silent baseline relaxation.
- Production governance rejects v1 writes, mutable cross-domain deep links, heuristic reference scans, candidate imports and editor-dependent standalone output.

