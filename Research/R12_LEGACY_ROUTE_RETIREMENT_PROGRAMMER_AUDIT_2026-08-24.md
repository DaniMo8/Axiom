# R12 legacy route and retirement programmer audit

Status: recovery-safe architecture audit; no production or archive bytes moved  
Date: 2026-08-24  
Scope: current editor entry route, legacy `World` names and authorities, selectors and styles, Project migration readers, approved capabilities, examples/evidence, and the recoverable archive tool

## Decision

There is no high-confidence source, UI, migration, demo, documentation, or research file that can be archived immediately from the inspected scope. The conspicuous legacy-looking groups are live dependencies, approval-bound evidence, migration inputs, or release witnesses. Filenames and display terminology are not sufficient retirement evidence.

R12 therefore needs a machine-readable **route-or-retire ledger**, generated reachability checks, and reversible archive batches. The safe order is:

1. inventory every control, selector, module, approved contract, migration input, and evidence reference;
2. route each creator outcome to a replacement command/receipt or record an explicit retirement reason;
3. prove parity against the current behavior and saved projects;
4. remove imports and selectors, then prove zero reachability;
5. archive the exact prior bytes with a restore map;
6. rerun the full product, migration, Play, source-reopen, browser, and standalone corpus.

The current evidence incident is an additional hard stop. `npm run catalog:validated:verify` fails on stale AX-AST-135 evidence for `src/assets/asset-package-rights-evidence.ts`. This audit does not interpret that mismatch as authority to regenerate the catalog, rename approved exports, move evidence, or retire a production module.

## Observed product shape

The live browser path is `index.html` -> inline dynamic import of `./dist/src/app/main.js`. The entry artifacts are still monolithic:

| Artifact | Observed size | Retirement implication |
|---|---:|---|
| `index.html` | 797 lines / 95,132 bytes | One document contains hub, four-domain shell, Scene/World panels, inspectors, Problems, and dialogs. A panel cannot be removed merely because a replacement route exists elsewhere. |
| `src/app/main.ts` | 3,019 lines / 214,412 bytes | It imports and owns lifecycle for both current and legacy-named UI modules. Route decomposition must preserve initialization, project replacement, Play, rollback, and teardown order. |
| `styles.css` | 184 lines / 42,278 bytes | Styles are compressed into broad rules; selector retirement needs DOM/query reachability rather than line-oriented deletion. |

The router exposes four user-facing buttons, but its internal enum remains `"world" | "assets" | "game" | "data"`. `"world"` is presented as **Scene workspace**. The HTML contains four `data-domain-copy` regions, four `data-workbench-domain` controls, 17 `data-world-panel` occurrences, and 62 distinct observed World-bearing selector tokens across HTML, CSS, application code, and tests. This is a terminology adapter over a live Scene implementation, not a retired route.

The hub and Summit Rush are also active. `frontend-hub.ts` is initialized through the application-session factory and used by `main.ts`; its route is covered by `tests/frontend-hub.test.ts` and standalone assembly tests. Summit Rush has a visible hub button, live `main.ts` initialization, gameplay and UI sources, focused tests, and renderer acceptance evidence. It must be routed as a sample game or replaced by an equivalent project-specific standalone acceptance game before retirement.

## Route-or-retire inventory

| Class | Current evidence | Classification | Required destination |
|---|---|---|---|
| Four domain rail controls | `index.html`, `workbench-router.ts`, router/layout/conformance tests | Route and rename | Preserve Game, Scene, Asset, Data creator labels. Replace internal `world` and plural `assets` route keys only through a versioned layout migration with keyboard/focus parity. |
| Scene navigator and 17 World-panel markers | Live DOM, `world-workspace.ts`, `world-scene-authority-ui.ts`, `world-partition-ui.ts`, `world-authoring-ui.ts`, `main.ts` | Route | Split into Scene list/hierarchy, viewport, Inspector, lighting/environment, terrain/navigation, and generator routes. Each existing action needs a new location or a retirement record. |
| `src/world/**` Scene-authoring family | Imported by Project adapters, UI, gameplay, Play/runtime coordinators, and tests | Migrate implementation name; retain behavior | Move only after Scene-named authorities consume the same document/command contracts and old modules become forwarding shims with a declared sunset. |
| World-named approved functions | Catalog contains 85 entries from 19 `src/world`, `src/app/world-*`, and `src/gameplay/world-*` modules | Approval-bound migration | Publish independently approved Scene-named replacements or retain semantically correct uses of “world” (world-space math, physics world, terrain world). Never bulk rename by text. |
| World-space/runtime terms | Examples include world transforms, world-space points, physics/navigation/terrain worlds | Retain | These are technical concepts, not authoring-domain leakage. The ledger must mark them `semantic-world`, preventing false-positive retirement. |
| Imported-node legacy panels | `legacy-scene-hierarchy` and `legacy-node-inspector` are present in `index.html` | Route or retire after parity | Asset Viewer/Scene Inspector must expose imported node identity, selection, material/texture inspection, and placement context before removal. |
| `frontend-hub.ts` | Live session factory, main route commits, tests, standalone import map | Route | Project Browser/Home route. Retirement requires a replacement entry owner and direct-open/deep-link recovery. |
| Summit Rush sample | Visible hub control, live UI/game imports, focused and renderer tests | Convert then archive old shell | Materialize as a normal `.axiom2` example plus independently runnable output; remove bespoke UI/game source only after behavioral acceptance. |
| Project dual-read and v1 migration | `project-dual-read.ts`, `project-v1-migration-plan.ts`, store/session/workspace/persistence callers, extensive golden tests | Compatibility adapter; retain | One explicit Open Legacy Project path that produces reviewed `.axiom2`; never a writable `.axiom` path. |
| Generic migration framework | `project-migration.ts` and tests | Retain unless replaced | It may remain useful for versioned v2 schema evolution; “migration” is not synonymous with legacy. |
| Asset metadata legacy decoder | `asset-editor-metadata.ts` accepts AXASSETMETA1 | Compatibility adapter | Retire only when all supported `.axiom2` generations have a deterministic forward migration and golden corpus. |
| Root GLBs and workbench assets | Governed fixture, Blender, browser, and standalone references documented by archive inventory | Retain | Replace only with content-equivalent governed fixtures and rebound approval evidence. |
| `dist`, `dist-experiments`, `node_modules`, `.uv-tools` | Current build, entry route, experiment, and Blender workflows | Operational/generated; retain for now | They may become cleanable caches, but not archive candidates until consumers build/install deterministically without them. |
| `experiments/**` | Classified by the verified experiment inventory | Evidence, not dead demos | Retire only through experiment classification and evidence-reference updates; failed candidates remain evidence. |
| Documentation and Research | Specifications, approval records, archived history, recovery search inventories, and TODO links | Evidence-sensitive | Archive only after a reference graph proves no live registry/spec/TODO/test/receipt binds the original path, or after every binding is intentionally and verifiably rebound. |
| Current standalone HTML/manifest/SHA | Release witnesses | Retain | Supersede only with a project-specific standalone generation and preserved historical integrity record. |

## Approved capability migration rule

An approved export cannot be archived because its name contains `World`. For each such export the ledger must classify one of three meanings:

- `scene-authoring-legacy-name`: creator-facing Scene behavior whose replacement needs a new approved contract;
- `semantic-world`: correct technical use such as world-space transforms or a simulation world; retain it;
- `compatibility-only`: decoder or adapter kept outside new authoring paths until its declared support window ends.

For `scene-authoring-legacy-name`, the replacement must complete the normal capability lifecycle: discover, research, contract, isolated experiment, focused and adversarial verification, benchmark where applicable, independent approval, atomic publication, and explicit Project-lock adoption. UI and agent routes must call the same replacement command and produce the same receipt. Approval does not automatically retry an originating action. The old contract receives a published deprecation/replacement record; it is archived only when catalog, generated facades, production allowlist, all supported Project locks, and standalone closures no longer resolve it.

## Exact retirement gates

### 1. Controls and panels

Every current interactive element receives a stable `ControlID` and one ledger row containing current selector, current route, creator intent, owning domain, command/receipt contract IDs, replacement route/control, keyboard gesture, focus result, Problems behavior, persistence effect, Play behavior, standalone relevance, and disposition.

A panel may be removed only when:

- all descendant controls have `routed` or independently reviewed `retired` dispositions;
- the replacement uses the same validated command/receipt, or a newly approved and adopted replacement;
- input validation, undo/redo, cancellation, dirty state, save/open, Problems, and Copy ID behavior match;
- keyboard order, visible focus, screen-reader name/state, 320 px and 400% reflow, reduced motion, touch, RTL, and localization expansion pass;
- browser tests exercise the old creator journey and replacement journey against the same authored output;
- no `querySelector`, event binding, layout-persistence key, test fixture, screenshot oracle, or help link references the removed selectors.

### 2. `main.ts` and route owners

Extract one route at a time behind an application-session owner. The new owner must prove exactly-once initialize, project replacement, suspend/resume, Play fork, cancellation, context loss/recovery, teardown, and foreign/destroyed-owner rejection. A generated import graph must show the old owner has zero runtime predecessors after replacement. Focus and selection must survive route changes by stable typed ID, never DOM identity.

Removing the monolithic host is the last step, not the first. Final evidence must show `index.html` contains only the shell/mount surfaces and `main.ts` is composition/bootstrap rather than domain state authority.

### 3. World-to-Scene implementation migration

Create an explicit mapping for every one of the 19 catalogued legacy-source modules and all 85 catalog entries. Scene replacements must round-trip byte-equivalent authored meaning, preserve typed Scene/Entity/component IDs, maintain deterministic ordering and error codes, and pass the existing World corpus plus new Scene-named facade tests. Compatibility shims must be one-way (`legacy -> current`) and forbidden from new production imports by governance.

The gate is not “no word World”. It is:

- no creator route, domain discriminator, Problems scope, durable document kind, command, or new public facade uses World as an alias for Scene;
- every remaining World token is allowlisted with category and rationale (`world-space`, simulation world, historical evidence, or compatibility input);
- no replacement introduces a fifth authoring domain or changes stable IDs;
- old source paths have zero live production/catalog/Project-lock reachability before archival.

### 4. Styles and selectors

Build the selector ledger from parsed HTML/CSS and application query calls rather than regular-expression counts. Fail on duplicate IDs, selectors with no DOM producer, DOM tokens with no style/behavior disposition, legacy tokens created dynamically without registration, and tests that reach retired selectors. Remove a style rule only after all selectors in that rule are retired or split. Run computed-style screenshots for focus, selected, disabled, error, dragging, Play, narrow, zoomed, dark/high-contrast, RTL, and reduced-motion states.

### 5. Project migration adapters

Adapters may be removed only after the support policy identifies the last accepted legacy format and the golden corpus proves, for every supported legacy generation:

- deterministic read and migration to four-domain v2;
- explicit creator preview/consent and immutable migration provenance;
- stable ID/reference preservation or deterministic reviewed enrichment;
- `.axiom2` save, close, reopen, checkpoint, recovery, Play, source export, and standalone build;
- no code path writes, autosaves, recovers, or exports `.axiom`;
- corrupt, ambiguous, unsupported-newer, missing-blob, duplicate-ID, and partial-migration cases fail without publication;
- migrated output matches a canonical expected digest on each supported platform.

After the declared support window, replace the in-process adapter with an isolated archival migrator if long-term recovery is required. Its binaries/source, fixture corpus, toolchain lock, instructions, and hashes must remain recoverable. Do not remove generic v2-to-v2 schema migration merely to satisfy a filename scan.

### 6. Samples, demos, experiments, docs, and research

The archive candidate scanner must resolve package scripts, static and dynamic imports, HTML/import maps, tests, browser fixtures, production allowlists, approved manifests/catalog/registry, specifications, TODO links, standalone manifests, capability request/review/publication receipts, experiment inventories, and recovery records. A zero code-import count is insufficient.

- Convert a bespoke demo to an ordinary editable `.axiom2` Project and standalone acceptance game before archiving its special shell.
- Retire an experiment only through the verified experiment inventory; preserve rejected results as evidence.
- Archive a document only with a stable replacement or historical classification and a complete inbound-reference rewrite whose target hashes are verified.
- Never move evidence-bound bytes during the current formatter recovery incident unless the governed recovery/publication process explicitly includes that move.

### 7. Archive transaction

The existing `tools/workspace-archive.mjs` is useful and appropriately strict for an already-declared single path: canonical `AXWORKSPACEARCHIVE1`, safe relative paths, no symlinks, exact file count/byte length/aggregate SHA-256, dry-run by default, explicit `--apply`, conflict detection, and reversible rename. `npm run archive:verify` currently validates the manifest.

Before broad R12 retirement, extend or wrap it with a reviewed retirement plan that binds:

- one immutable candidate inventory and inbound-reference report;
- exact original and dated archived path for every item;
- per-file hashes as well as the aggregate;
- reason, replacement, owner, support sunset, and restore test;
- pre-removal gates and retained output hashes;
- a journal for multi-entry batches so interruption cannot leave an unclassified half-move;
- post-move import/selector/document/evidence scans and full acceptance results.

Do not hand-move files and then add a manifest afterward. Dry-run the exact entry, apply one journaled batch, verify archive state, rerun gates, and retain the restore drill result.

## High-confidence archive-now assessment

**None found.** Specifically:

- all 19 inspected World-source modules are present in `production-modules.json` and/or the current validated catalog, with active imports and focused tests;
- the World UI selectors are produced by the live HTML and consumed by the live Scene implementation;
- Project legacy readers still have store, session, workspace, snapshot, compiled-IR, Play, and test callers;
- frontend hub and Summit Rush remain visible/live and participate in tests or standalone evidence;
- experiments, fixtures, GLBs, generated outputs, installed tools, Research, and Documentation have explicit retained/evidence roles in the current archive inventory;
- current standalone artifacts are release witnesses.

This result does not assert that the workspace has no unused file. It asserts that no inspected candidate satisfies the evidence threshold for a safe archive operation today. The next lawful archive batch should come from the generated route/reference ledger after route parity, not from a filename heuristic.

## R12 executable acceptance set

R12 is complete only when all of the following are retained as immutable evidence for the same release candidate:

1. route-or-retire ledger completeness: every current control, selector, public capability, production module, compatibility input, sample, experiment class, and live document classified exactly once;
2. generated import and dynamic-load closure with no unclassified or legacy-Scene production path;
3. parsed selector/style closure with no orphan, duplicate, or unclassified token;
4. approved-capability replacement/deprecation and Project-lock reachability proof;
5. current and golden migrated Projects produce canonical `.axiom2`, reopen, Play, and build;
6. first-game creator acceptance plus Asset import/edit/place, Data rule, navigation, Blender and fallback journeys;
7. project-specific standalone offline, input, audio, save/load, WebGL recovery, accessibility, license, integrity, and reproducibility acceptance;
8. calibrated editor/runtime performance and long-session/loss recovery suites;
9. full core/browser/governance/catalog/archive checks from a clean checkout;
10. archive verify plus an exact restore-and-rearchive drill for every retirement batch;
11. final architecture, agent guide, ownership matrix, migration report, and release notes agree on Game/Scene/Asset/Data and `.axiom2` authority;
12. no waived or stale evidence is presented as passing.

## Immediate implementation sequence after evidence recovery

1. Add the machine-readable `AXROUTERETIRE1` schema and read-only inventory generator.
2. Parse HTML, CSS, TypeScript imports/query selectors, package scripts, manifests, approval records, and documentation links into one reference graph.
3. Populate the initial control ledger from the current 797-line HTML and require explicit dispositions.
4. Introduce canonical `scene` route/layout keys with a versioned `world -> scene` read migration; continue writing only the new key.
5. Extract Scene subroutes behind session owners while preserving existing validated commands.
6. Create governed requests only for genuine missing Scene-named public boundaries; do not duplicate approved behavior.
7. Convert Summit Rush into a normal editable Project and project-specific standalone acceptance fixture.
8. Run the golden v1-to-v2 corpus and declare the compatibility support/sunset policy.
9. Prepare the first exact, journaled archive batch from entries proven unreachable by the graph.
10. Execute the complete R12 acceptance set and publish the final retirement report.

