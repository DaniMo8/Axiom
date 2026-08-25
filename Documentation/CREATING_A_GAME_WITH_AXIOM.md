# Creating a game with Axiom

Creator-facing wording follows [CREATOR_LANGUAGE_GLOSSARY.md](CREATOR_LANGUAGE_GLOSSARY.md). Phase 4 acceptance evidence is recorded in [PHASE4_CREATOR_EXPERIENCE_ACCEPTANCE.md](PHASE4_CREATOR_EXPERIENCE_ACCEPTANCE.md).

Status: Rewrite workflow contract  
Version: 1.0.0

This guide is the agent runbook for creating a game that is editable in Axiom and exportable as a standalone project. The editor and agents operate on the same four authored domains and the same validated commands.

## 1. Prepare the engine

### Use the compact authoring facade first

When Axiom is running, agents begin with `axiomAgent.summary()` and
`axiomAgent.nextActions()`. Search the task layer with
`axiomAgent.search("place asset")`, find stable resources with
`axiomAgent.find("start scene")`, then invoke the chosen command with
`axiomAgent.invoke("asset.place")`. The facade returns high-level command
receipts from the same boundary used by Creator Mode.

Ordinary game work should use Project, Game, Scene, Asset and Data task commands.
Do not search thousands of low-level engine functions merely to create, inspect,
edit, Play or Build a game. Descend into the validated catalog only when the
high-level search cannot express the required outcome and capability development
is genuinely needed.

From the Axiom workspace:

```text
npm run catalog:validated:verify
npm run build
npm test
```

Use `Documentation/VALIDATED_FUNCTION_CATALOG.json` to find capabilities by `game`, `scene`, `asset`, or `data`. The catalog is generated; never hand-edit it. Consult the approved registry for the full contract and test evidence.

The verification command is deliberately read-only. A mismatch is a governance or recovery problem, not permission to run the generating command. Only an independently authorized, journaled capability publication may replace approval-bound catalog bytes.

### When the approved capability does not exist

Do not paste an improvised implementation into the game or deep-import an experiment. Search again by creator intent, inputs, outputs and likely domain, then try composing approved commands without crossing their ownership rules. If the outcome is still unavailable:

1. Return a plain-language `capability-unavailable` result without changing authored state.
2. Use an approved fallback and state its limitations, or leave the original action recoverably pending.
3. Create a durable `AXCAPREQ1` request linked to the project, game evidence, catalog searches, exact rejected composition attempts and proposed contract. The request command resolves every cited contract from those near matches and records an immutable `AXCAPCOMP1` evidence hash.
4. Develop the candidate under `experiments/`, following `Documentation/CAPABILITY_REQUEST_SPECIFICATION.md` and `Documentation/VALIDATED_FUNCTION_WORKFLOW.md`.
5. Supply contract, failure, Play-isolation, standalone, compatibility and performance evidence. The proposing agent cannot approve its own work.
6. After independent approval publishes the exact version and production evidence, adopt it into the current Project-ID-bound capability lock using its expected revision. Re-preview the originating action against current Project and target revisions, then let the creator explicitly resume or cancel it through the generated domain facade and the same command used by the UI. Never auto-retry after approval or adoption. One approved capability may be adopted independently by many games.

Approval improves Axiom for later games; it does not grant a project permission to consume unapproved code. Until adoption succeeds, Play and Build must continue using the declared fallback or report the unresolved requirement.

The Project keeps the missing behavior as a durable capability requirement, not as hidden agent context. That record binds the originating command and stable target IDs, requested contract constraints, request ID, fallback and limitations, current lifecycle status, capability-lock expectation, and reviewed retry policy. Save/Open preserves it; Problems, readiness, Play, and Build show the same unresolved state. Candidate paths and candidate bytes are never serialized into the Project or standalone closure. Approval alone does not clear the requirement: only exact Project-lock adoption followed by a reviewed retry may resolve it. If another game needs the same behavior, link it to the compatible open or approved request instead of cloning the candidate; create a new request only with a recorded merge-or-distinguish rationale.

Pending reviewed-retry requirement: the engine-wide Capability Requests card must not become retry authority. The proposed Project-bound workflow returns to the originating requirement and verifies its Project ID, requirement ID, originating command ID, stable typed targets, expected Project revision, exact capability-lock tuple, fallback, and limitations. It previews the original command again, reviews changed effects, and commits through the same validated command used by the editor. This behavior is not production-ready until the Project requirement ledger and shared retry command are independently approved and adopted; agents must not infer retry authority from the current request-card presentation, guess targets from display text, or silently repeat an old command.

## 2. Create the project container

Create a project through **New Project**, selecting a template, game title, stable slug, target quality, and input profile. The portable writable authority is a `.axiom2` package whose manifest owns four independent domain roots. A source checkout may materialize those roots for development as:

```text
games/<slug>/
  project.axiom2.manifest.json
  game/
  scenes/
  assets/
  data/
  source/
  tests/
```

This directory is a workspace projection, not a second portable format. Save, autosave, checkpoint, and recovery publish `.axiom2` only. Legacy `.axiom` packages may be opened only through the explicit migration path and must never be emitted again. Do not invent a private project format. Generated caches and build output are never authored truth.

## 3. Work in creator order

### Minimal native project checklist

A Phase 1 game is one `.axiom2` authority with a stable Project ID and at least one root in each authored domain. Retain a Game ID, Scene ID, Asset ID and Data ID from the first save. Scene entities and components also keep stable typed IDs. Names are editable labels, never identity; rename and reimport preserve IDs.

Copy IDs from resource headers and pass those exact IDs to agent commands. The UI and an agent invoke the same domain command and receive the same stable receipt. Never reproduce a UI edit by changing JSON, runtime state, generated HTML or a cache.

The checked-in Summit Rush reference at `games/summit-rush/` demonstrates the four-domain package and embeds its reachable GLB. Build its real offline graphical standalone after `npm run build` with:

```text
npm run standalone:summit
```

The result is `games/summit-rush/build/summit-rush.html`. It is distinct from `axiom-standalone.html`, which packages the editor workbench.

### Game

Set the start scene, player/controller, semantic input actions, game flow, objectives, events, HUD, audio policy, and build targets. Keep gameplay rules independent of editor DOM and presentation frame rate.

### Scene

Create the start scene, add entities or prefabs, and configure transforms, cameras, lighting, environment, terrain, navigation, and collision. Scene changes go through undoable authoring commands. Use stable entity and asset references rather than array positions or display names.

### Asset

Import source bytes into a staging transaction. Record the source identity, recipe, license/provenance, dependencies, and derived outputs separately. Validate before publication. Reimport preserves the durable asset ID and reports affected scenes and overrides.

For Blender work, follow `Documentation/AXIOM_BLENDER_BRIDGE_SPECIFICATION.md`. Validate the Blender scene, rig, clips, units, axes, and exported GLB before atomic reimport. Without Blender, use GLB/glTF import and Axiom's blockout, material, collider, rig-profile, and animation-override tools.

### Data

Define schemas before filling large tables. Use typed references, reference pickers, stable keys, and explicit migrations. Separate authored defaults from Runtime Watch values. Validate save/load and localization behavior before gameplay depends on it.

## 4. Play and review

Play creates an isolated runtime projection. Test from the current scene and from the game's start route. Pause, step, and inspect diagnostics without mutating authored truth. If runtime changes should be retained, review the authored value and runtime value side by side and apply only the selected changes as one undoable transaction.

## 5. Validate readiness

Resolve every build blocker and review warnings for:

- missing or cyclic references;
- unreachable start scene or objective;
- invalid input, save, or localization schemas;
- asset license/provenance and import failures;
- device capability fallbacks and memory/frame budgets;
- deterministic save/load and Play behavior;
- keyboard access, captions, scalable UI, and reduced motion;
- standalone reachability and reproducibility.

Engine changes must pass `npm run check:core`. Run browser verification when a change touches the editor, WebGL, input, media, or generated standalone behavior.

## 6. Build standalone output

The target rewrite exporter compiles authored documents into a versioned runtime representation, walks reachability from the start scene and game routes, and includes only needed assets and validated capabilities. Output must be transactional, content-hashed, and runnable without Axiom. A failed build leaves the last valid output intact.

The current `axiom-standalone.html` packages the Axiom workbench; it is not evidence by itself that a user game has been exported independently. Do not describe project-specific standalone export as complete until the exporter has a project corpus, integrity manifest, offline launch test, and reopenable source package.

Use `npm run standalone:summit` for the native reference game's project-specific graphical build. Another project needs its own reachable runtime closure, offline launch test and reopenable `.axiom2` source before its standalone is complete.

## 7. Improve Axiom while building a game

Agents search the catalog in creator order—Game, Scene, Asset, Data—and compose approved functions first. When the exact outcome is absent, record one Project requirement and request a shared capability instead of hiding game-specific code.

The lifecycle is **discover → research → contract → experiment → verify → validate → adopt**. Focused behavior, isolation, failure and representative performance tests are Phase 1 approval evidence. Exhaustive cryptographic evidence hardening is Phase 3 debt unless its absence creates immediate data loss, security exposure, broken standalone output or an unrecoverable project format.

An approved release improves Axiom for later games, but must be explicitly adopted into each Project capability lock. Return to the originating requirement, refresh revisions and target IDs, preview again, and require the creator's reviewed resume. Approval and adoption never automatically retry an edit.

## 8. Recover safely

On failure, keep the last published project generation, surface a plain-language Problem with the affected domain and document, and retain the staged diagnostic. Never repair a game by directly editing a compiled cache or standalone file. Fix authored source through a validated command and rebuild.
