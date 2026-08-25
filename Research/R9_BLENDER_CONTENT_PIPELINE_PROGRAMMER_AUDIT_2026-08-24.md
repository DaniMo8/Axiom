# R9 Blender content-pipeline programmer audit

Status: rewrite design; no production or approval authority  
Date: 2026-08-24

## Outcome

Axiom should replace its pool-specific Blender integration with one Asset-domain DCC gateway built around immutable task packages and the ordinary Asset import/reimport transaction. Blender is an untrusted authoring worker: it may create source content and return an authenticated result, but it never owns an Axiom Asset document, assigns an existing Axiom identity, publishes catalog state, edits a Scene instance, or authorizes a retry.

The current repository has valuable approved pieces, especially GLB parsing/import, Asset publication, rig validation, semantic animation mapping, scene-readiness diagnostics, `AX-BLD-005`/`006` revision/digest patching, and package import. It does not yet have a production Blender discovery service, authenticated transport, negotiated protocol, stable sub-resource round trip, durable job queue, staged semantic diff, or restart-safe publication adapter. `BLENDPULL1` is the correct experimental seed for the return boundary, but it is not production code and is too narrow to represent complete model/material/rig/animation/collision work.

Catalog verification was attempted before this audit and stopped honestly because `AX-AST-135` evidence is stale. This audit therefore makes no governed edits and grants no new production import authority.

## Evidence inspected

- `Documentation/AXIOM_BLENDER_BRIDGE_SPECIFICATION.md`
- `Documentation/AXIOM-BLENDER-POOL-WORKBENCH.md`
- `Documentation/BLENDER_CHARACTER_SCENE_AUTHORING_SPECIFICATIONS.md`
- `Documentation/ASSET_WORKSPACE_SPECIFICATION.md`
- `Research/BLENDER_STAGED_PULL_AUTHORITY_RESEARCH_2026-08-24.md`
- `Research/R4_MODEL_ASSET_EDITOR_PROGRAMMER_AUDIT_2026-08-24.md`
- `Research/R4_RIG_ANIMATION_EDITOR_PROGRAMMER_AUDIT_2026-08-24.md`
- `src/integration/blender-pool-workbench.ts`
- `src/app/blender-pool-workbench-ui.ts`
- `tools/blender/axiom_workbench_addon.py`
- `tools/blender/axiom_workbench_extension/blender_manifest.toml`
- `experiments/blender-staged-pull-authority-lab.ts`
- Blender official extension, glTF exporter, compatibility, release-cycle, and LTS documentation.

## Current-state audit

### What is reusable

The following approved behavior should be composed, not rewritten:

- GLB container/parser/accessor/mesh/material/image/node handling and structural validation.
- Asset candidate-first import manager, stable Asset IDs, source hashing, validation evidence, reimport matching, package rights, and transactional Project adoption.
- Rig-profile, rig-validation, animation-override, animation-authority, state-graph, bounds, and runtime compilation foundations.
- `AX-BLD-008` semantic clip-role mapping and `AX-BLD-009` actionable readiness checks.
- `AX-BLD-005`/`006` as a legacy revision/digest preview-and-commit primitive where its narrow contract remains sufficient.
- Asset dependency, Used By, placement, Project transaction, Play isolation, compiled IR, and standalone reachability systems.

These are content consumers and publication boundaries. They are not evidence of a connected Blender task system.

### What is prototype-specific or insufficient

`src/integration/blender-pool-workbench.ts` combines reusable diagnostics with pool-game assumptions: three actors, fixed animation names, swimming navigation, a pool presentation state, fixed camera bounds, and one scene schema. The associated UI fetches one fixed GLB and publishes through callbacks. It has no general Asset selection, Asset ID header, task ledger, Blender discovery, connection state, review diff, or shared UI/agent command receipt.

The add-on:

- derives `axiom.entity_id` from file path plus display name, so rename/move can change an identity before first persistence and duplicated datablocks may inherit an ID;
- records only object IDs, not Asset, node, mesh, primitive, material-slot, rig, bone, clip, morph, LOD, collision, or derived-product IDs;
- writes a mutable adjacent JSON receipt and path rather than an authenticated result package;
- increments Blender revision before Axiom accepts the result;
- exports a selection that may omit dependencies, armatures, materials, images, actions, or parent context;
- does not verify the exported GLB after export;
- creates directories and overwrites the destination directly;
- contains no cancellation, timeout, crash recovery, protocol negotiation, bounded task input, or output containment;
- uses a legacy single-file `bl_info` add-on while also shipping an extension manifest whose declared version differs (`1.0.0` versus `1.1.0`);
- declares no file permission despite reading and writing task/export files;
- assumes Blender 4.3+ and does not test newer API changes such as slotted actions or Blender 5.x ID-property changes.

`AX-BLD-005`/`006` trusts a frozen caller receipt, a path-shaped `glb` string, and a caller-provided digest. It neither owns nor hashes bytes, reports no removals, and has no authenticated task or durable journal. It is not a safe general pull boundary by itself.

`BLENDPULL1` fixes the most serious return-side faults: authenticated one-use tasks/results, owned bytes, exact digest, revision fencing, stable node/bone/clip inventories, deterministic diffs, journal-before-exposure, and exact prior-or-next recovery. Remaining limits are material:

- host authentication and transport are injected test callbacks, not implemented;
- identity records bind only node/bone/clip and carry display names in the authenticated statement;
- no task package contents, recipe, source snapshot, dependency closure, or expected output inventory;
- no GLB parse/validation inside the candidate boundary;
- no source/recipe/add-on/Blender build/exporter version hashes;
- no material, mesh, primitive, skin binding, morph, LOD, collision, socket, or derived-product semantic diff;
- no affected Asset/Scene reference report;
- no durable queue, lease, cancellation, retry policy, worker restart, or result quarantine;
- apply returns an in-memory owner rather than staging into the Asset/Project transaction;
- no real Blender matrix, browser flow, or standalone source-package evidence.

## Primary-source constraints

Blender's extension system requires a manifest and supports explicit `files`, `network`, and other permissions with reasons. Legacy add-ons remain supported but are deprecated. Axiom should ship a self-contained extension and request only file access; the recommended transport does not require general network access.

The official glTF exporter supports selected/collection/scene export, custom properties as `extras`, Y-up conversion, cameras, lights, skins, morphs, and multiple animation modes. It also documents dangerous combinations: applying modifiers can prevent shape-key export; single-armature animation export does not support multiple armatures. Therefore task recipes must name and validate every exporter option rather than depending on Blender preferences or “last used” settings.

Custom properties are carried as glTF `extras`, but extras have no standard namespace. Axiom must own and validate its `axiom.*` namespace and must inspect the actual GLB after export. A property existing in `.blend` is not proof that it survived export.

Blender publishes three stable releases per year and an LTS for two years. LTS patch releases aim not to change the Python API or output, while feature releases can break APIs and output. Current upstream documentation shows active 4.5 LTS and 5.2 LTS lines and warns of significant Python/ID-property changes in 5.x. Axiom must qualify exact major/minor lanes, not accept every version greater than a minimum.

Sources:

- https://docs.blender.org/manual/en/4.3/advanced/extensions/getting_started.html
- https://docs.blender.org/manual/en/4.3/advanced/extensions/addons.html
- https://docs.blender.org/api/main/bpy.ops.export_scene.html
- https://docs.blender.org/manual/en/dev/addons/scene_gltf2.html
- https://developer.blender.org/docs/handbook/release_process/release_cycle/
- https://developer.blender.org/docs/handbook/release_process/lts/
- https://developer.blender.org/docs/release_notes/compatibility/

## Production architecture

### 1. Host-side components

1. **DCC discovery service** — finds explicitly configured Blender executables and standard installations using read-only probes. It never searches arbitrary executables recursively or executes a path discovered inside a Project.
2. **Compatibility resolver** — launches `blender --version` or an Axiom-owned probe, records exact version/build hash/platform/Python version, and selects a signed extension/protocol lane.
3. **Task planner** — converts one validated creator/agent Asset command into an immutable `AXBLENDTASK2` package.
4. **Job store and scheduler** — persists queued/running/returned/cancelled/expired state, leases a worker, bounds concurrency and resources, and recovers after Axiom restart.
5. **Worker launcher** — starts a specific Blender executable with an explicit `.blend` or generated clean scene and a fixed Axiom bootstrap. It uses a per-job private directory and no shell interpolation.
6. **Result verifier** — authenticates `AXBLENDRESULT2`, verifies every declared file and digest, parses the actual GLB, validates stable identities and expected outputs, and quarantines all rejected bytes.
7. **Reimport planner** — composes approved Asset parsers, validators, reimport matching, rig checks, budget analysis, dependencies and Used By into one read-only semantic review.
8. **Asset transaction adapter** — applies only the reviewed candidate through existing Asset/Project publication. It never publishes directly from Blender or from the worker directory.
9. **Recovery reconciler** — uses a durable journal to recognize exact prior, staged, committed, or rolled-back states; ambiguity becomes a Problem requiring investigation.

### 2. Discovery and compatibility

Discovery returns records, not “connected” booleans:

```text
installationId
executableDigest
absoluteExecutablePath (host-only; never Project or receipt)
version: major.minor.patch
buildHash
platform
pythonVersion
protocolRange
extensionVersionRange
capabilities[]
qualification: supported | degraded | untested | blocked
reasonCodes[]
```

The initial production policy should qualify the two maintained LTS lanes that Axiom actually tests, rather than the current open-ended `>=4.3`. For the present date that means 4.5 LTS and 5.2 LTS, with separate adapters where APIs differ. Earlier 4.3/4.4 installs can be detected and offered handoff-only or explicitly degraded support until tested. Development/alpha builds are blocked by default. Patch versions remain accepted only within a tested major/minor lane and still record build hash because exporter output can change.

The handshake is `AXBLENDHELLO1`/`AXBLENDWELCOME1`: protocol min/max, extension semantic version and digest, Blender version/build, exporter version, supported task kinds, maximum package/output sizes, and a fresh host challenge. No task is issued until ranges intersect and the installed extension digest is trusted.

### 3. Authentication and transport

Preferred transport is a private job directory plus a short-lived child process, not a permanent unauthenticated TCP port and not MCP as production authority:

```text
jobs/<random job id>/
  task.cbor-or-json
  task.auth
  inputs/<content-addressed files>
  work/
  result.tmp/
  result.commit
```

The Axiom host creates the directory with user-private permissions, writes immutable content-addressed inputs, then atomically publishes the task marker. The extension verifies an HMAC or signature over canonical task bytes and every input hash. A per-install secret is stored in the operating-system credential store; it is never placed in a Project, `.blend`, GLB, log, support package, command line, environment dump, or standalone build. Every task includes a random nonce, session ID, issued/expiry times, Asset ID, base revisions/digests, expected extension digest, allowed operations, output inventory and byte ceilings. Results are authenticated separately and one-use.

Interactive “Open in Blender” may keep Blender open, but still exchanges discrete signed task/result packages. A loopback transport can later be added only as another adapter with mutual challenge, origin/session binding, bounded framing and the same task package; it must not weaken the file-package contract.

### 4. Task package

`AXBLENDTASK2` owns:

- task/job/session IDs and exact protocol version;
- Project ID for display/audit only, stable Asset ID as the sole Asset target, expected Asset/source/recipe/identity-document revisions;
- operation kind: `open-source`, `create-model`, `edit-model`, `edit-uv`, `edit-rig`, `weight-paint`, `author-animation`, `generate-collision`, `generate-lod`, `bake-material`, `assemble-source-scene`, `validate`, or `export-handoff`;
- immutable input blobs and dependency closure with hashes, media types, stable IDs and explicit roles;
- `AXMODEL2`, rig/animation, material, physics and prefab identity projections relevant to the task;
- canonical units, axes, coordinate conversion, frame rate, colour-management and exporter recipe;
- selected stable sub-resource IDs, never Blender names or indices;
- expected output inventory and semantic invariants;
- permission manifest, path/byte/count/time limits, cancellation token and expiry;
- exact Blender lane, extension and bootstrap digests;
- honest fallback and limitations;
- authentication tag.

There is no arbitrary Python source, operator string, URL, shell command, absolute destination path, or unrestricted file glob in a game-authored task. New operation implementations follow the approved-function lifecycle rather than turning the Blender worker into a general remote-code executor.

### 5. Stable identity in Blender

Names remain editable presentation. Axiom writes stable IDs once and Blender must preserve or explicitly report their loss. Use typed custom properties, mirrored where the exporter reliably carries them:

```text
axiom.schema = "axiom.identity/2"
axiom.asset_id
axiom.node_id
axiom.mesh_id
axiom.primitive_id
axiom.material_slot_id
axiom.rig_id
axiom.bone_id
axiom.skin_binding_id
axiom.clip_id
axiom.morph_id
axiom.lod_id
axiom.collision_binding_id
axiom.derived_product_id
axiom.task_id (ephemeral provenance only)
```

Rules:

- The Asset ID is supplied by Axiom and must agree across every exported Axiom identity.
- Existing IDs are immutable. The add-on cannot repair a malformed/duplicate existing ID silently.
- New sub-resources may receive IDs only from an Axiom-authorized allocation block in the task. Unused allocations are returned; the extension never calls `uuid` for Axiom authority.
- Duplicate operations produce either an explicitly new sub-resource using an allocated ID or an unbound Blender draft that cannot export as authoritative content.
- Bones store IDs on the bone datablock and the exported joint node; clips store IDs on actions/NLA-derived export metadata and the resulting glTF animation extras. Because exporter behavior varies by lane, post-export verification is mandatory.
- Materials and material slots are distinct identities. Reordering slots does not change slot identity.
- glTF node/mesh/animation indices are projections only and are rebuilt on every import.
- The result contains a sorted complete identity inventory plus parent/ownership edges. Missing, duplicated, cross-Asset, unallocated-new or kind-changed identities block staging.

### 6. Add-on and worker protocol

Replace the monolithic script with a self-contained extension package:

```text
axiom_workbench/
  blender_manifest.toml
  __init__.py
  protocol.py
  identity.py
  validate.py
  tasks/
  exporters/
  ui/
```

The manifest version and runtime version come from one generated source. It declares only required file access with a reason. Network permission is absent for the private-directory transport. Registration is idempotent and unregister removes handlers, timers, properties, previews, and background workers exactly once.

The extension exposes the same task executor to interactive UI and background mode. UI buttons create/request validated task packages; they do not perform a privileged alternative export. Long operations use explicit progress/cancellation and main-thread-safe Blender access. No persistent handler silently mutates scenes on load/save/frame change.

For each operation the add-on follows:

```text
verify task → inspect compatibility → snapshot/input import → validate IDs
→ perform bounded operation → export to result.tmp → reopen/hash/inspect GLB
→ emit authenticated result → atomic result.commit
```

The result includes version/build/exporter/recipe hashes, exact inputs, produced file hashes, warnings/errors, stable identities, counts, budgets and operation-specific evidence. Error results contain no misleading success bytes. Logs are structured, bounded and redacted.

### 7. Pull, diff, apply and reconcile

Pull is always read-only until explicit Apply:

1. Open and authenticate result package; own all returned bytes.
2. Verify output inventory, hashes, sizes and containment.
3. Parse GLB and independently reconstruct the identity inventory.
4. Compare exact base Asset/source/recipe/identity revisions.
5. Run structural validation, readiness, rig compatibility, animation roles, material/texture, collision, LOD and performance checks.
6. Create semantic diffs for source bytes, hierarchy, transforms, meshes/primitives, material slots, textures, skeleton/rest pose/bones, skin bindings/weights, clips/tracks/ranges, morphs, LODs, collision bindings, metadata, dependencies and derived invalidations.
7. Resolve Used By and report affected Scene entity IDs, prefab IDs, animation graphs, material assignments and overrides. It reports references; it does not edit those owners.
8. Present Ready, Warning, Blocked, Added, Changed, Removed, Ambiguous and Unavailable facts. Unsupported comparisons are labelled unavailable, never inferred.
9. Apply accepts only candidate ID plus expected current revisions. Stage source bytes, identity sidecar, Asset document, dependency changes, validation evidence and derived invalidations as one Project-coordinated transaction.
10. Publish journal first, then Asset/Project owners. A failure retains the prior validated generation. Commit emits a durable receipt binding the task, result, candidate, exact before/after generations and changed stable IDs.
11. After crash/restart, reconcile exact journal states. Never auto-retry, auto-apply, or treat a later capability approval as retry authorization.

Deletion of a Blender sub-resource is never silently accepted where live references exist. The creator chooses retain-old, remap, remove references through a separate cross-domain transaction, or cancel.

### 8. Jobs, crashes and multiple workers

The durable state machine is:

```text
draft → queued → leased → running → result-returned → verified → review-ready
→ applying → committed
                     ↘ rejected | cancelled | expired | crashed | quarantined
```

Each transition is revision-fenced and receipted. A worker heartbeat is diagnostic, not authority. Timeout terminates only the exact child process tree after a grace period and retains task/result/log evidence. A crash releases the lease only after the process is confirmed gone; it does not automatically rerun because Blender operations may have altered a `.blend` source. Retry creates a new task ID from the current Asset revision and requires explicit review.

Default concurrency is one mutating task per source `.blend` and one per Asset; validation-only jobs may run in parallel within memory/CPU ceilings. The scheduler never lets two Blender versions write the same work directory. Interactive sessions hold a renewable lease but cannot prevent Axiom from expiring task authority.

### 9. Security boundary

- Treat `.blend`, GLB, textures, scripts and add-ons as untrusted input.
- Never enable or execute embedded `.blend` scripts as part of an Axiom task.
- Launch with an Axiom-owned startup/bootstrap and explicit arguments; do not inherit arbitrary startup files or user add-ons for headless verification.
- Allow reads only from task inputs and explicitly chosen source files; allow writes only below the private job directory or a separately reviewed creator destination.
- Canonically resolve paths and reject traversal, symlinks/reparse-point escapes, devices, network shares by policy, and case-collision ambiguity.
- Bound total bytes, individual files, counts, decompression, images, polygons, joints, influences, keys, morphs, duration, log size, process time and memory.
- Do not put secrets, host paths or arbitrary source content in Problems, telemetry, Project documents or standalone output.
- Verify the extension package digest before every session and pin expected Blender executable digest/build in the task.
- Quarantine malformed/partial/late/duplicate results. A late result cannot consume a new task or overwrite a newer Asset.
- MCP may help a programmer drive Blender during development, but it is not authentication, publication authority, or a dependency of creator workflows.

### 10. Performance budgets

This pipeline is not frame-hot, but it can block authoring and exhaust memory. Candidate contracts should include:

- discovery cache hit under 20 ms P95; cold supported-install probe under 750 ms P95 per executable;
- handshake under 250 ms P95 after process ready;
- task canonicalization/authentication under 10 ms P95 for 10,000 identities excluding file hashing;
- staged prepare under 250 ms P95 for 16 MiB/10,000 identities (the existing experiment budget);
- peak Axiom-owned bytes no more than input GLB + output GLB + 25% bounded metadata during verification; large outputs should migrate to immutable file owners instead of repeated whole-buffer copies;
- semantic diff under 1 s P95 for the golden character corpus and under 3 s for the pool corpus, excluding Blender export;
- cancellation acknowledgement under 2 s for cooperative tasks, followed by a bounded termination grace;
- no editor main-thread task exceeding 16 ms; parsing, hashing and diffing run off the UI thread with immutable progress snapshots.

Benchmarks must pin Blender lane, exporter version, extension digest, hardware class, corpus hashes and cold/warm state. Baselines are not loosened to make a candidate pass.

## Standalone and source-package contract

Blender, its add-on, task secrets, job journals, host paths and `.blend` files are editor dependencies and are excluded from runtime standalone output unless the creator explicitly includes source under a separate redistribution-rights policy. Game Build consumes only approved, validated, reachable Asset products and compiled runtime data.

A reopenable source package may include an optional `.blend`, exact extension/protocol metadata, import recipe, stable identity document, source rights and handoff instructions. It must not require Axiom to run the standalone game. Reopening without Blender retains the imported GLB, Asset ID, sidecars, validation history and honest fallback actions.

## Honest fallback and handoff

When Blender is missing, unsupported, blocked by policy, crashes, or cannot perform a task, Axiom still supports only capabilities it genuinely owns:

- direct GLB/glTF import and replacement through staged reimport;
- model hierarchy/mesh/material/skeleton/morph/bounds inspection;
- blockout primitives and typed placement;
- PBR factor and texture-reference overrides;
- primitive/hull collider recipes where approved;
- supported LOD/cache generation where approved;
- rig-role mapping, compatibility validation and retarget-profile metadata;
- clip trim, rename, loop/speed, events, masks and root-motion-axis overrides;
- dependency/Used By review and Asset package/handoff export.

Fallback does not claim topology editing, sculpting, UV unwrap/editing, weight painting, bone creation, constraint authoring/baking, shape-key authoring, complete keyframe/curve editing, shader-node baking, fluid/cloth simulation authoring, or feature-equivalent Blender round trips.

`AXBLENDHANDOFF1` should be a deterministic, rights-checked Asset source package containing selected stable IDs, source/derived inputs, identity sidecars, units/axes/export recipe, expected outputs, validation requirements and a human-readable brief. Another DCC may return a GLB, but it still enters the same staged result/reimport path; a handoff package is not task authentication or publication authority.

## Exact missing capability requests

These are distinct capabilities and should not be collapsed into one broad “Blender bridge” approval. Proposed request identifiers are durable planning names only; none is approved or adopted.

1. **`AX-REQ-20260824-BLENDDISC1` — Blender installation discovery and compatibility resolution.** Pure host capability returning qualified exact installations and protocol lanes; no process launch or Project mutation.
2. **`AX-REQ-20260824-BLENDPROTO1` — authenticated Blender handshake and immutable task/result package codec.** Canonical encoding, challenge/auth verification, expiry, one-use ledger, version negotiation, limits and stable error receipts.
3. **`AX-REQ-20260824-BLENDJOB1` — durable Blender job scheduler and worker lifecycle.** Revisioned queue, leases, progress, cancellation, timeout, crash classification, process-tree teardown, restart recovery and concurrency rules.
4. **`AX-REQ-20260824-BLENDIDENT1` — stable Blender identity projection and exported-GLB verification.** Asset plus node/mesh/primitive/material-slot/rig/bone/skin/clip/morph/LOD/collision/derived IDs, allocation blocks and lane-specific custom-property adapters.
5. **`AX-REQ-20260824-BLENDTASK1` — bounded Blender extension task executor.** Exact allowlisted operation contracts, permission enforcement, deterministic exporter recipes, post-export verification and authenticated receipts; no arbitrary Python.
6. **`AX-REQ-20260824-BLENDDIFF1` — Blender result semantic diff and affected-reference planner.** Composes approved parsers/validators and reports all Asset sub-resource changes, dependencies, Used By and unavailable comparisons without mutation.
7. **`AX-REQ-20260824-BLENDAPPLY1` — transactional Blender candidate adoption and recovery.** Stages owned source, identity, Asset document, validation and derived invalidations through current Asset/Project transaction; journaled prior-or-next recovery and durable receipt.
8. **`AX-REQ-20260824-BLENDHANDOFF1` — deterministic external-DCC handoff package.** Rights-checked content, identity/recipe manifest, expected outputs, byte budgets and import verification, usable when Blender is unavailable.

Candidate 2 may evolve `BLENDPULL1`; candidate 7 may compose existing Asset transaction capabilities. Neither should fork or silently replace those approved foundations. Each request needs its own contract, negative corpus, performance budget, independent approval and Project adoption. Approval does not resume a pending game action.

## Required verification matrix

### Protocol and security

- valid, malformed, unknown-major, no-overlap and downgraded handshakes;
- wrong extension digest, Blender build, exporter version, session, Asset, revision, nonce and expiry;
- replayed, reordered, duplicated, late and partially written tasks/results;
- invalid authentication, canonicalization ambiguity and caller-buffer mutation;
- path traversal, symlink/reparse escape, oversized/decompression-bomb input, hostile names/extras and log redaction;
- embedded `.blend` script remains unexecuted.

### Blender lanes

- clean installations for every qualified patch of 4.5 LTS and 5.2 LTS on supported OS/architecture classes;
- 4.3/4.4 degraded or blocked behavior as declared;
- unsupported older, future major, alpha/daily and modified builds;
- extension install, enable, disable, upgrade, rollback and exact teardown;
- legacy versus slotted actions, multiple armatures, morphs, materials, cameras/lights and exporter option changes.

### Content round trips

- rename/reorder/reparent without identity change;
- duplicate with allocated-new ID and duplicate-with-copied-ID rejection;
- model nodes/meshes/primitives/material slots/morphs;
- rig rest pose, bones, skins, weights/influences and incompatible skeleton;
- multiple animation clips, NLA/actions, ranges, sampling, root motion and semantic roles;
- collision, LOD, material bake and derived invalidation;
- deletions with and without live Scene/Asset references;
- exact GLB/custom-property survival and no index/name identity fallback.

### Failure and recovery

- Blender unavailable, wrong version, startup failure, add-on failure, export error, crash before/after output, hang, timeout and cancellation;
- disk full, permission loss, journal failure, Axiom crash at every publication boundary and restart;
- corrupt/partial GLB, digest mismatch, missing output, unexpected output and output over budget;
- retry creates a new task and never auto-applies;
- exact previous generation remains usable at every failed boundary.

### Product evidence

- keyboard-operable Asset Source/Blender UI and agent-command parity with identical receipts;
- Problems show actionable stable Asset/sub-resource IDs without secrets or host paths;
- fallback browser journey completes import/edit/place/Play/Build without Blender and states limitations;
- Blender golden Project Save/Open, staged pull, Play isolation, deterministic standalone Build, offline launch and reopenable source package;
- standalone contains no Blender executable, extension, secret, job state, host path, candidate bytes or editor-only imports.

## Implementation sequence

1. Freeze the pool workbench as integration evidence; stop extending it into a generic shell.
2. Recover governed evidence before any capability publication work.
3. Create the eight durable capability requests from actual Asset-workflow requirements, linking compatible game requests rather than cloning candidates.
4. Prototype discovery/version lanes and the authenticated package codec first.
5. Convert the extension packaging to one version source and lane adapters; implement identity round-trip before editing operations.
6. Add the durable scheduler and a validation-only task, then test crash/timeout/restart.
7. Promote `BLENDPULL1` concepts into the result verifier and semantic diff candidate; compose existing Asset validators.
8. Wire reviewed apply through the existing Asset/Project transaction and durable receipt.
9. Add operation families incrementally: model/material, rig/animation, collision/LOD/bake. Each uses the same protocol and adoption boundary.
10. Add handoff/fallback UI and browser acceptance.
11. Prove Blender golden Project, source reopen, Play isolation and standalone independence across every supported lane.
12. Independently approve, publish and adopt exact capabilities. Re-preview any originating game command and require explicit creator resume.

## Definition of R9 completion

R9 is complete only when a creator can select an Asset ID, see a truthful Blender status and supported task list, issue an authenticated revision-fenced task, survive Blender/Axiom crashes, review a complete semantic diff and affected-reference report, explicitly apply through the same validated command available to agents, undo/restore the prior validated generation, Save/Open the result, Play in isolation, and build an editor-independent standalone. The same acceptance must show a useful, clearly limited no-Blender path. Pool-specific tests and the in-memory `BLENDPULL1` experiment alone do not prove this.
