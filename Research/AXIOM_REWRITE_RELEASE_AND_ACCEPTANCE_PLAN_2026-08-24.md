# Axiom rewrite release and creator-acceptance plan

Date: 2026-08-24  
Status: proposed execution plan; no release or approval claim  
Authority: `TODO.md` remains the completion ledger. This plan orders that work into usable, evidence-bearing increments.

## Executive decision

Axiom should ship the rewrite as a sequence of vertical creator journeys, not as twelve internally numbered subsystems and not as a late switch from one monolith to another. Each increment must use the intended Project authority, stable IDs, shared UI/agent command boundary, Problems surface, isolated Play boundary where applicable, and exact capability locks. An increment is usable when its named journeys work end to end; it is not evidence that the rewrite is complete.

The current repository is design-rich but implementation-incomplete. The master ledger contains 162 checkbox items, of which 29 are closed and 133 remain open. Existing focused tests establish useful foundations, but do not prove the broad completion definition. In particular, deterministic carriers and readiness pages are not playable games, a safe `.axiom2` migration carrier is not the final native Project-v2 authority, editor mockups are not production workspaces, and a candidate or published capability is not adopted capability authority for a Project.

The recommended release train is:

1. Restore trustworthy governed evidence and establish the release ledger.
2. Make native Project-v2 the one authoring authority.
3. Land the shared creator shell and one complete Asset-to-Scene vertical slice.
4. Complete the four authoring workspaces through a small playable game.
5. Complete the agent capability feedback loop in the same product surfaces.
6. Replace carrier output with an independent playable runtime and transactional builds.
7. Complete Blender round trips and honest fallback authoring.
8. Calibrate performance, accessibility, diagnostics, recovery, and scale.
9. Migrate creators, retire legacy routes and adapters, and archive superseded material.
10. Prove the release candidate across the full corpus and publish final evidence.

These are dependency milestones, not calendar promises. A milestone cannot borrow evidence from a later milestone or turn a known failure into a provisional pass.

## Release rules

### Evidence has three levels

- **Component evidence** proves one contract in isolation: round-trip tests, failure cases, benchmarks, accessibility checks, and ownership checks.
- **Journey evidence** proves a creator or agent outcome across real production boundaries in the editor or standalone runtime.
- **Release evidence** proves the supported matrix, clean installation/opening, migrations, failure recovery, compatibility, performance, accessibility, privacy, and documentation together.

No lower level substitutes for a higher one. Matching hashes do not prove playability; a focused test does not prove a creator journey; a journey on one fixture does not prove the release matrix.

### Capability state is never inferred

A capability progresses through request, isolated candidate, append-only attempts, independent review, atomic publication, exact Project adoption, and a fresh reviewed retry. The states are separate authorities. Failed and superseded attempts remain evidence. Approval, publication, and adoption never replay the originating game command.

### Every milestone has an exit receipt set

The release ledger should bind:

- milestone ID and acceptance version;
- exact repository revision and clean/dirty-state disposition;
- exact Project fixtures and their hashes;
- exact capability releases, artifacts, evidence and dependency closure;
- component, journey and release-test receipts;
- browser, OS, device and assistive-technology context where relevant;
- unresolved limitations and explicit fallback behavior;
- rollback or recovery instructions;
- independent reviewer for consequential gates.

A milestone may be labelled internal preview when limitations remain, but its passing claims must still be true.

## Dependency spine

The critical path is:

`governed evidence recovery`
→ `native AXPROJECTSNAPSHOT2 and stable typed references`
→ `shared shell and domain sessions`
→ `typed lowerers and AXGAMEIR2`
→ `independent runtime and transactional publication`
→ `browser/playable acceptance`
→ `legacy retirement`
→ `release candidate`.

Parallel but converging paths are:

- Asset editors → Scene placement → runtime materializers → packaged resources.
- Game/Data editors → typed references → runtime lowerers → save/localization acceptance.
- capability requirements → requests → independently approved releases → Project locks → reviewed retry.
- Blender protocol → stable subresource mapping → semantic diff/apply → packaged products.
- performance/accessibility/diagnostics instrumentation → calibrated evidence → release matrix.

Legacy removal is deliberately last. It depends on replacement journey parity, not on rename progress.

## Milestone M0 — trustworthy recovery and executable release ledger

### Creator value

No new visible feature is promised. This milestone restores confidence that approved Axiom code, Project locks, generated catalogs and standalone artifacts describe the same bytes.

### Required work

- Resolve the active stale-evidence incident through the authenticated, independently reviewed recovery/publication path.
- Preserve immutable failed evidence and avoid catalog regeneration as a setup shortcut.
- Revalidate the identified formatting-only artifacts without changing capability semantics.
- Re-establish clean catalog verification, governed facade/import-map/allowlist agreement, Project-lock agreement and standalone evidence eligibility.
- Generate a release acceptance ledger that links each TODO item to the component, journey and release evidence needed to close it.
- Define supported preview platforms and the later release-candidate matrix; untested platforms remain explicitly unsupported or unverified.

### Exit evidence

- `catalog:validated:verify`, governance, archive, experiment and full type gates pass from a clean checkout.
- All governed evidence hashes and pinned Project locks reconcile to exact files.
- Interrupted recovery replays or reconciles to one exact prior/next state.
- No candidate, stale artifact or receipt label can enter production discovery or adoption.
- A full test run is recorded after evidence is clean; any failure is retained, classified and linked rather than overwritten.

### Blockers and cautions

The current AX-AST-135 stale-evidence stop blocks publication and release claims. It does not block research, contracts, isolated experiments, UI design, ordinary non-governed tests, or implementation that does not mutate approval-bound artifacts. Native Windows publication primitives remain experimental and must not be used to claim durable atomic publication until their authority, identity, performance and power-loss boundaries are approved.

## Milestone M1 — native Project foundation preview

### Creator journeys

1. Create a new Project and see Game, Scene, Asset and Data as its four authoring sections.
2. Save, close and reopen without losing names, stable IDs, selections or references.
3. Save Copy without changing Project ID; Duplicate Project with a new Project ID and reviewed consequences.
4. Recover an interrupted save/autosave to an exact known generation.
5. Open a legacy Project read-only, review migration, preserve original bytes and create a new `.axiom2` Project.
6. See clear Problems for missing/corrupt blobs, wrong-kind IDs, illegal dependency direction and conflicting revisions.

### Required work

- Make `AXPROJECTSNAPSHOT2` the native authority instead of a v1-shaped migration envelope.
- Complete typed roots, generations, blob inventory, settings, requirement ledger, capability locks, migration history and schema-owned reference enumeration.
- Route every single- and cross-domain mutation through immutable staged generations and one Project-head commit point.
- Complete v2-only New, Save, Save Copy, Duplicate, autosave, checkpoint, recovery, Play-input and Build-input boundaries.
- Preserve typed IDs through rename, reorder, reimport and migration; reject wrong-kind substitutions.
- Add native-born and migrated golden Project fixtures before retiring any reader.

### Exit evidence

- Round-trip and canonical-byte evidence for empty plus representative multi-domain Projects.
- Exhaustive coordinator failpoints before, during and after Project-head publication.
- Two-window conflict, read-only destination, missing/corrupt/extra blob, cancellation and unknown-outcome reconciliation.
- Schema-owned closure agrees across Save, delete/repair, readiness, Play and Build.
- 30-sample calibrated performance evidence for required Project sizes; provisional targets remain `unknown`, not passing.
- Keyboard and screen-reader creator acceptance for Project Home, migration, Save, Duplicate, recovery and Problems.

### Dependency

M1 depends on M0 for governed publication, but most native Project implementation and non-governed tests can proceed while recovery is pending. Every later milestone depends on M1 authority; adapters may temporarily bridge workspaces, but cannot become the final store.

## Milestone M2 — creator shell plus Asset-to-Scene vertical slice

### Creator journeys

1. Open Project Home and move among Game, Scene, Asset and Data without losing dirty state, selection, layout or focus.
2. Import a GLB/glTF or supported image, see a thumbnail and readable metadata, and copy its visible Asset ID.
3. Open the Asset in a dedicated editor, make a safe material or import-setting change, preview impact, apply it and undo it.
4. Drag or invoke Place in Scene, choose an exact Scene, position the instance and receive the same command receipt an agent receives.
5. Rename or reimport the source while Asset and Scene instance IDs remain stable.
6. Locate Problems and navigate to the exact Asset, subresource or placed instance.

### Required work

- Extract the shared shell around the Asset slice: canonical routing, resource header, tabs, drawers, selection, Problems, Tasks, receipts and responsive layouts.
- Implement production Asset library, visible/copyable Asset IDs, search/filter/sort, dependencies/Used By, previews and import/task status.
- Choose a deliberately bounded first editor surface (model inspection plus PBR material/texture editing) using native typed documents and revision-fenced sessions.
- Implement typed Scene placement, exact instance identity, canonical receipt/undo, drag/drop and command-palette/agent parity.
- Keep source bytes, recipes, overrides, derived products, Scene overrides and runtime effective values visibly distinct.

### Exit evidence

- Real-browser tests for import, inspect, edit, apply, undo, reimport, drag/place, Save/Open and Play-isolation behavior.
- Keyboard-only and screen-reader routes; 320 px and 400% reflow; reduced motion and visible focus.
- Asset catalogs at representative and large sizes with calibrated search, selection, preview and Inspector budgets.
- Wrong-type drops, stale revisions, deleted Scenes, import failure, task cancellation and unknown outcomes produce plain-language Problems without partial mutation.
- UI and agent commands have identical normalized previews, receipts and authored results.

### Increment boundary

This can be released as an internal creator preview. It does not claim all Asset editor types, a playable standalone, Blender authoring or legacy parity.

## Milestone M3 — four-workspace playable editor preview

### Creator journeys

1. Create a small game from an empty Project without hidden demo behavior.
2. Define player/input and simple flow, objective and event rules in Game.
3. Build a Scene hierarchy, place Assets, configure a camera and lighting, declare walkable intent and physics instances.
4. Create a typed Data schema and records, bind rules to stable Data IDs, localize visible text and define save data.
5. Press Play in an isolated fork, exercise the objective, stop, compare runtime changes and explicitly apply only eligible authored changes.
6. Fix Problems by locating the owning Game, Scene, Asset or Data resource.

### Required work

- Complete production sessions and shared UI hosts for the selected first-game subset of Game, Scene and Data.
- Preserve dedicated typed documents/compilers rather than introduce a universal gameplay runtime document.
- Complete Scene hierarchy, viewport, Inspector, cameras, lights, environment, prefab overrides and placed physics/audio/VFX affordances required by the first-game journey.
- Complete Data schemas/records, record forms, localization and authored save schema for the first-game journey.
- Implement Game flow, players/input, objectives, events, basic physics policy, HUD/audio mix as needed for the journey.
- Keep navigation ownership clear: Scene owns walkable/nav intent and products; Game owns automated pathing/AI behavior; Asset owns reusable navigation or collision products; Data owns tuning values.

### Exit evidence

- A clean-reader creator completes the first-game journey from the published guide without direct state edits.
- Save/Open and Play preserve exact IDs, references and capability locks.
- Play mutation never leaks into authoring without explicit reviewed apply.
- Each workspace has keyboard, screen-reader, reflow, RTL/localization-expansion and Problems evidence for the supported subset.
- Golden empty/FPS-or-equivalent simple game is native v2 and produces deterministic typed Play input.

### Increment boundary

M3 proves a useful editor and isolated Play experience, not an independent exported game. Unsupported advanced editors remain visible as unavailable with honest next actions, not inert controls.

## Milestone M4 — capability contribution and reuse preview

### Creator and agent journeys

1. An agent discovers approved functions by intent, domain and capability before writing code.
2. A missing game behavior creates a Project Requirement without mutating the blocked command.
3. Search links the requirement to an approved composition or compatible existing request where possible.
4. If new code is required, the agent creates one isolated request/candidate with research, contract, failure policy, compatibility, fallback, tests and budget.
5. Failed tests or benchmarks remain append-only evidence and the Project keeps an honest fallback.
6. Independent review approves only a complete exact attempt; publication is atomic and recoverable.
7. The creator previews and adopts the exact release into one Project.
8. The original requirement is reopened, targets and revisions are refreshed, and explicit Review & Retry creates a new command receipt.
9. A second Project independently adopts the same immutable release.

### Required work

- Finish the revision-fenced Project capability-requirement ledger and compatible-request index.
- Finish generated Request, Requirement, Attempt, Review, Release, Adoption and Lifecycle Notice templates.
- Migrate remaining production capabilities to explicit machine-readable manifests, evidence v2 and generated facades.
- Enforce deep-import, cycle, duplicate-semantics, stale-evidence, unbounded-hot-path and production-layout gates.
- Complete append-only gate retries, authenticated recovery decisions, aggregate release authority and process-interruption coverage.
- Implement upgrade, downgrade, replacement, deprecation, suspension, revocation, unadoption and retirement workflows.

### Exit evidence

- End-to-end missing → request → failed attempt/fallback → approved publication → exact adoption → reviewed retry → closed requirement.
- Approval without adoption grants no use; adoption without reviewed retry runs no blocked command.
- Candidate code cannot enter Project, Play or standalone dependency closure.
- Two Projects adopt independently and preserve exact locks through Save/Open, Duplicate, Play and Build inputs.
- Interrupted publication/adoption/retry reconciles to one exact state; stale or revoked releases block use with stable Problems.
- Agent guide and creator UI are checked against the same machine states and commands.

### Dependency

M4 requires M0 and the M1 requirement/lock authority. It should be exercised by real M2/M3 missing capabilities so Axiom improves from actual game work rather than invented framework abstractions.

## Milestone M5 — independent playable standalone alpha

### Creator journeys

1. Open Build and see exact readiness grouped by Game, Scene, Asset, Data, capability, license, resource and destination concerns.
2. Build a project-specific directory game, launch it without Axiom and play the same small game created in M3.
3. Use remapped input, audio/captions, save/load and localization while offline.
4. Rebuild unchanged content byte-identically; change one authored document and see only expected products change.
5. Cancel or recover an interrupted build without damaging the last verified build.
6. Optionally save a separate reopenable `.axiom2` source copy; runnable output remains disposable and non-editable.

### Required work

- Replace opaque-payload `AXGAMEIR1` carrier behavior with approved versioned lowering adapters and typed `AXGAMEIR2` fragments.
- Implement schema-owned reachable closure including subresources, derived generations, Data/localization/save resources and bounded dynamic branches.
- Package exact approved capability releases, runtime ABI and resources; reject candidate/latest/revoked/stale dependencies.
- Build a runtime with no editor, Project-store, Blender, candidate, capability-management or implicit-network dependency.
- Complete transactional directory publication with immutable generations, verified files, journal, one `current.json` commit point and restart reconciliation.
- Separate Build Integrity, Runtime Readiness and Playable Acceptance receipts.

### Exit evidence

- A real browser reaches Loading, First frame and Running and exercises defining gameplay—not merely a ready marker.
- Offline/network-denial, resource corruption, partial initialization, reverse-order teardown, WebGL loss/restore, pause/resume and safe failure pass.
- Save migration preserves corrupt original saves; audio unlock/denial/device loss and captions/silent alternatives pass.
- Static/transitive dependency inspection proves no Axiom/editor authority in output.
- Two clean builds are byte-identical; mutation-locality and source/output/cache separation pass.
- Exhaustive writer failpoints prove prior-build preservation and exact roll-forward after commit.

### Increment boundary

Alpha may support a bounded Project/game feature profile. Build must reject unsupported authored documents before publication; silent omission is forbidden.

## Milestone M6 — complete Asset and Blender production workflow

### Creator journeys

1. Manage and edit models, materials, textures, rigs, animation, audio, VFX, physics shapes and prefabs with visible stable IDs.
2. Place every supported reusable Asset type in a Scene and inspect source, override, derived and effective layers.
3. Discover compatible Blender, send an authenticated bounded task, preserve IDs, review semantic diff and atomically apply results.
4. Recover from Blender cancellation, timeout, crash or restart.
5. Complete a useful fallback workflow when Blender is unavailable, with limitations stated before work begins.
6. Build a standalone containing the reachable products and licenses only.

### Required work

- Implement the eight detailed Asset editor designs and their approved document/session/compiler/materializer/packager capabilities.
- Complete audio materialization, normalized multi-emitter VFX materialization and media-resource packaging before claiming Audio/VFX placement.
- Complete authenticated Blender discovery/protocol/jobs/identity/tasks/diff/apply/handoff capability families.
- Preserve model node, mesh, primitive, material slot, rig, bone, skin, clip, morph, LOD, collision and derived-product identity through round trips.
- Add import recipes, provenance, license and product dependency authority.

### Exit evidence

- Asset import/edit/reimport/place/Save/Open/Play/Build journeys for every supported editor type.
- Blender compatibility lanes are exact and tested; unsupported versions fail before mutation.
- Semantic diff detects deletion, remap, ambiguity and affected references; apply is atomic and recoverable.
- Fallback proves import/inspection/material assignment/LOD/collision/rig mapping/clip metadata as supported, while sculpting, weight painting and full keyframe authoring remain explicitly unavailable.
- Blender-authored and fallback-authored golden Projects play and export without Blender or Axiom installed.

## Milestone M7 — production hardening beta

### Creator journeys

1. Use representative large Projects without losing responsiveness or understanding.
2. Open Performance, inspect honest calibrated status, locate the responsible stable resource and copy its ID.
3. Complete all supported workflows with keyboard, screen reader, touch, scaling/reflow, reduced motion and localized/RTL content.
4. Preview a privacy-bounded diagnostic package and explicitly copy/save it without leaking source, paths, Data values or secrets.
5. Survive long sessions, renderer/audio loss, storage pressure, interrupted tasks and restart recovery.

### Required work

- Calibrate editor and runtime budgets on representative supported hardware with at least 30 valid samples per claim.
- Add allocation/latency gates to command and hot-runtime paths.
- Exercise 100k entities, large Asset catalogs, 100k Data rows, large graphs and deep dependencies.
- Adopt and populate the shared accessibility corpus with real browser, assistive-technology and physical-device evidence.
- Implement sanitized Performance projection and privacy-bounded diagnostics through approved capabilities.
- Complete browser/device/input, long-session, loss/recovery, constrained-storage and clipboard matrices.

### Exit evidence

- Status is `within` only for calibrated results at or below the defined threshold; missing/incompatible/insufficient evidence is `unknown`.
- Exact P50/P95/P99, sample/loss/confidence, device and budget-profile context is retained.
- All ten accessibility dimensions are dispositioned per supported workflow with direct evidence or justified not-applicable status.
- Adversarial secret/path/Unicode/accessor corpus proves excluded data is omitted before allocation and cannot appear even as a private-value hash.
- No performance or diagnostic action mutates authored state, baselines, quality or telemetry policy.

## Milestone M8 — migration and legacy retirement release candidate

### Creator journeys

1. Open every supported legacy corpus Project, review migration and continue in the new four-workspace shell.
2. Resume saved layout, selection, dirty tabs, focus, deep links, Problems and receipt history where promised by policy.
3. Complete the sixteen legacy-parity journeys in new routes.
4. Restore an archived bounded batch using its recovery manifest during a rehearsal.

### Required work

- Generate an executable `AXROUTERETIRE1` route-or-retire record for every legacy control, selector, style and approved capability.
- Prove command/receipt, state/layout/focus and stable-ID parity before removing each bounded owner or panel.
- Complete native-born and migrated golden corpus across Empty, FPS, Strategy, RPG, Bowling, Terrain, Animation, Blender and corrupt cases.
- Declare last-readable versions, support/telemetry policy, rollback window and retirement receipts for migration adapters.
- Archive superseded UI, docs, research, demos and rejected experiments only after zero live references and replacement acceptance.

### Exit evidence

- Zero unclassified production modules and complete generated import/facade classification.
- Selector-to-markup/style closure and route/control inventory equality.
- No live legacy imports, routes, selectors or disallowed terminology outside an explicit migration/history allowlist.
- Save/Open/checkpoint/recovery/Play/Build/source-reopen evidence for every corpus family.
- Archive manifest verifies exact original/archive paths, byte counts, hashes, reference rewrites and restoration.
- Legacy adapters and panels can be removed and restored in bounded rehearsed changes without harming active Projects.

### Dependency

M8 cannot begin destructive retirement based on design completion. It depends on M1–M7 replacement acceptance and the complete golden/browser evidence. Text search alone is not retirement proof.

## Milestone M9 — Axiom rewrite 1.0 acceptance

### Required creator acceptance journeys

The release candidate must be tested by clean readers who did not implement the feature:

1. First Project and first playable game from empty.
2. Open, Save, Save Copy, Duplicate, autosave and recovery.
3. Legacy migration with original-source preservation.
4. Asset import, visible/copyable Asset ID, edit, reimport and dependency review.
5. Asset placement and Scene hierarchy/Inspector work.
6. Camera, lighting, environment, physics instance and walkable-area setup.
7. Game flow, input, objective, event, AI/combat/physics-policy subset promised by the release.
8. Data schema/records, localization/RTL and authored save migration.
9. Play isolation, Stop, compare and explicit reviewed apply.
10. Missing capability discovery/request/fallback/approval/adoption/reviewed retry.
11. Blender round trip and honest no-Blender fallback.
12. Directory build, offline play, save/load, input, audio/captions and WebGL recovery.
13. Separate source copy reopen and output/cache deletion independence.
14. Problems, Tasks, Performance and privacy-bounded Copy Diagnostic.
15. Keyboard, screen-reader, touch, reduced-motion and 320 px/400% reflow completion.

### Release gates

- Every `TODO.md` checkbox is closed with direct authoritative evidence; no item is removed to reduce scope.
- Full checks pass from a clean checkout on every supported platform.
- The complete native/migrated/corrupt corpus passes component, journey and release matrices.
- Standalone games exercise real genre-defining behavior without Axiom, editor modules or implicit network.
- Determinism, mutation locality, performance, accessibility, privacy, license and recovery claims are independently reviewed.
- All approved production functions have explicit manifests/evidence and generated workflow/domain discovery; no deep production imports or unclassified modules remain.
- Documentation describes current behavior, limitations, supported compatibility lanes and recovery—not planned behavior.
- Architecture, agent setup guide, game-creation guide, ownership matrix, migration report, evidence index and release notes agree with generated authority.

Only after all gates pass may the master TODO and persistent rewrite goal be marked complete.

## Creator-journey coverage matrix

| Journey | First usable | Final proof |
|---|---:|---|
| Project create/save/open/recover | M1 | M9 clean-reader and corpus matrix |
| Asset import/edit/reimport/copy ID | M2 | M6 all supported Asset types |
| Asset place in Scene | M2 | M6 typed products and standalone |
| Four-workspace first game | M3 | M9 clean-reader acceptance |
| Isolated Play/review/apply | M3 | M9 full corpus |
| Capability request-to-reuse | M4 | M9 two-Project lifecycle matrix |
| Independent playable build | M5 | M9 multi-platform/browser corpus |
| Blender round trip/fallback | M6 | M9 compatibility and offline export |
| Scale/performance/accessibility/diagnostics | M7 | M9 supported-device matrix |
| Legacy migration and route parity | M8 | M9 migration/retirement evidence |

## What may run in parallel

- M1 Project implementation, M2 shell extraction and isolated capability experiments may proceed concurrently if adapters are clearly temporary and do not create a second durable authority.
- Asset editor implementations may proceed by type while common Asset document/session/identity contracts are stabilized first.
- Game, Scene and Data editor work may proceed in parallel after stable document/reference contracts, but the first integrated game should stay deliberately small.
- Typed lowerers and runtime consumers should be developed together by vertical feature; producing all editor documents before any runtime proof would defer integration risk.
- Accessibility and performance instrumentation should land with each workflow, while final calibration and matrix execution occur in M7.
- Legacy inventory and route-retirement records may be prepared early; actual removal waits for M8 evidence.

## Blocker policy

A blocker stops only the actions whose authority depends on it:

- Stale governed evidence blocks publication, adoption, catalog mutation and release claims.
- Missing native Project authority blocks final cross-domain persistence claims, but not isolated editor prototypes.
- Missing runtime lowerers/materializers blocks Build for affected content, not authoring with an explicitly unavailable Build state.
- Missing Blender blocks governed Blender tasks, not honest direct-import fallback work.
- Uncalibrated performance blocks passing performance claims, not functional previews labelled uncalibrated.
- Missing legacy parity blocks removal, not replacement implementation.

Every blocked journey should expose the stable requirement/problem ID, current safe fallback, limitation, Locate/Fix/Request action and exact evidence needed to unblock it.

## Release management recommendations

1. Maintain one machine-readable acceptance ledger generated into a readable dashboard; do not hand-copy pass states into release notes.
2. Bind every test run to exact source, fixture, capability lock, platform and toolchain hashes.
3. Use a small native first-game fixture as a continuous vertical canary from M3 onward.
4. Add one feature at a time to both the editor and `AXGAMEIR2`/runtime acceptance; unsupported features must block Build explicitly.
5. Rehearse interruption and recovery before widening creator access, especially for Project commits, capability publication/adoption, Blender apply and directory builds.
6. Keep preview, alpha, beta and release-candidate labels separate from approval status. A preview build can contain only approved code while still lacking product-completion evidence.
7. Report milestone progress as journeys passed, TODO evidence closed and known limitations—not lines changed, focused-test totals or document counts.

## Immediate next sequence

1. Lawfully resolve the stale-evidence incident and establish a clean M0 acceptance ledger.
2. Implement the native `AXPROJECTSNAPSHOT2` authority and capability-requirement ledger together, because Project locks and reviewed retry depend on them.
3. Extract the shared shell around the existing Asset slice and deliver the M2 GLB/material/place journey.
4. Extend that same vertical slice through one Game, Scene and Data first-game path and isolated Play.
5. Use actual missing lowerers/materializers from that game as the M4 request-to-reuse proof.
6. Lower the same game to `AXGAMEIR2` and make it the first independent standalone alpha.

This sequence maximizes usable product evidence while preserving Axiom's central promise: creators get a simple, coherent game-making environment, and agents improve Axiom only through reusable, tested, performance-bounded and independently approved capabilities.
