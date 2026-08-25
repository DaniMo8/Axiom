# Physics authoring-to-runtime composition gap audit

Status: POST-RECOVERY CONTRACT; NOT A CAPABILITY REQUEST OR APPROVAL EVIDENCE  
Date: 2026-08-24  
Scope: Axiom rewrite R8 physics ownership separation

## Governance stop

`npm run catalog:validated:verify` currently stops at stale AX-AST-135 evidence.
Consequently this audit does not claim that a capability is absent from the
authoritative catalog, does not allocate an `AX-REQ` or function ID, and does not
create candidate, lifecycle, registry, evidence, catalog, allowlist, import-map,
production, or Project state. Discovery must be repeated after governed catalog
recovery before this contract can become a request.

## Finding

Axiom has approved low-level physics ownership, AXPHYS1 reusable Assets,
Scene-to-runtime transform binding, event and debug projections, and standalone
game IR. The smallest unproven cross-domain seam is a **pure physics runtime-plan
compiler** between immutable authoring snapshots and runtime materialization.

The compiler must resolve stable Asset, Scene component/entity, Game policy, and
optional Data record IDs into one canonical allocation plan. It must not create a
physics world, allocate bodies, advance a tick, persist a runtime handle, repair an
authoring document, or publish any domain. Play and standalone materializers can
then consume the same verified plan with approved runtime functions.

This seam is deliberately smaller than a new physics engine, Scene editor, Game
policy editor, Data table, Project transaction system, or build format.

## Exact ownership matrix

| Concern | Durable owner | Stable identity / authority | Runtime projection only |
|---|---|---|---|
| Reusable compound shape, primitive/hull data, centre of mass, inertia, physical-material defaults, constraints and ragdoll map | Asset | typed Asset ID plus exact canonical AXPHYS1 artifact hash | immutable decoded shapes and derived/cooked buffers |
| Collision mesh/hull or cooked product provenance | Asset | typed Asset ID, source hash, recipe/artifact key and validated generation | shape-catalog entries and acceleration structures |
| Placed body/collider/trigger/joint instance, transform, enablement, body mode and per-instance permitted overrides | Scene | Scene ID, Entity ID and World Scene v2 component ID | body handles, pair slots, broad-phase proxies and contact caches |
| Fixed-step, gravity, solver limits, collision layer/mask matrix, sleep/CCD/controller rules, authoritative-event policy and quality fallback | Game | Game ID and exact Game policy revision/hash | world configuration and simulation schedule |
| Surface-response, damage, category and other structured tuning rows | Data | Data table/record IDs, schema revision and value hash | dense lookup indices or copied scalar tables |
| Cross-domain snapshot coordination and reviewed destructive repair | Project | Project ID, four domain revisions, closure digest and command/preview ID | none |
| Integration, broad/narrow phase, impulses, contacts, sleep, runtime events and debug snapshot | internal runtime | no portable identity; derived from the verified plan | all solver state, generation handles and caches |

Names are presentation. Every cross-domain edge uses its stable typed ID. Runtime
handles, array offsets, map insertion order, cached manifolds, sleep counters,
contact impulses, debug selections, timestamps and host paths are never authored or
saved.

## Proposed post-recovery contract

Working name: `compilePhysicsRuntimePlan`. No function or request ID is reserved.

### Inputs

One deeply immutable exact record:

```text
{
  projectId,
  revisions: { game, scene, asset, data },
  game: {
    gameId, policyId, policyRevision, fixedStep, gravity,
    solver, sleep, ccd, controller, collisionLayers,
    authoritativeEventKinds
  },
  scene: {
    sceneId, sceneRevision, sceneHash,
    instances: [{
      componentId, entityId, physicsAssetId, enabled, bodyMode,
      transform, layerId, maskIds, sensor,
      allowedMaterialOverrideId?, jointEndpointComponentIds?
    }]
  },
  assets: [{
    assetId, artifactHash, artifactBytes,
    validationGeneration, dependencyAssetIds
  }],
  data: {
    schemaRevision, valueHash,
    records: [{ recordId, schemaId, canonicalValue }]
  },
  referenceClosureDigest,
  approvedCapabilityEvidenceDigest
}
```

All IDs use the existing typed ID contracts; Scene component IDs follow World
Scene v2. Arrays are dense, bounded, owned by the caller snapshot, and accepted in
any order but canonicalized by typed ID. Records are closed plain data: no sparse
arrays, accessors, callbacks, mutable views, NaN, Infinity, negative-zero identity
values, DOM/host objects, runtime owners, or handles.

The eventual contract must choose explicit ceilings after corpus measurement.
Provisional hostile-test ceilings are 65,536 instances, 16,384 referenced Assets,
256 collision layers, 262,144 Data records, 16 MiB per AXPHYS1 artifact, and a
256 MiB aggregate cold-compile ownership budget. These are hypotheses, not adopted
budgets.

### Validation and deterministic resolution

1. Snapshot or reject every caller-controlled byte/value before the first awaited
   operation.
2. Validate exact record shapes, typed IDs, domain revisions and the complete
   reference-closure digest.
3. Decode AXPHYS1 canonically with the approved decoder; require each referenced
   Asset exactly once and bind it to its exact artifact and validation hashes.
4. Require every Scene physics component to reference one enabled, type-compatible
   physics Asset. A Scene body mode may narrow Asset defaults but may not rewrite
   reusable Asset content.
5. Resolve collision layers/masks only from Game policy. Reject unknown layers,
   asymmetric policy where symmetry is required, and sensor/event combinations
   that falsely imply impulses.
6. Resolve optional tuning only by stable Data IDs and exact schema/value authority.
   Missing optional tuning uses an explicit Game/Asset default recorded in the
   plan; missing required tuning rejects.
7. Validate joint endpoint IDs against the same Scene snapshot, reject self-links,
   duplicate ownership and cross-Scene endpoints, and topologically order required
   Asset dependencies before consumers.
8. Sort plan records by durable typed identity and assign dense runtime ranks only
   as derived output. Equivalent inputs under reordered arrays produce identical
   bytes and digest.

### Output

One deeply frozen, independently owned, canonical `AXPHYSPLAN1` value containing:

- Project and four-domain revision fence;
- Game, Scene and policy IDs;
- exact closure, source-artifact, Data and capability-evidence digests;
- dependency-first immutable shape/physical-material recipes;
- component-ID-sorted body, trigger and joint allocation recipes;
- explicit Game solver/world configuration;
- canonical Data lookup values copied into the plan;
- per-instance stable IDs and derived dense ranks;
- aggregate counts, maximum capacities and an exact byte estimate;
- deterministic plan digest and no runtime state.

Encoding and independent verification are separate later boundaries. A materializer
must independently verify canonical bytes/digest before allocating anything. On
partial allocation failure it destroys acquired owners in reverse dependency order
and publishes no playable runtime.

### Failure and transaction policy

Compilation is pure and failure-atomic: invalid input returns no plan and changes
nothing. The output never authorizes an authoring mutation.

Authoring commands that add, replace, remove or retarget physics references use the
ordinary Project coordinator: prepare owning-domain candidates, validate the exact
four-revision closure, preview all consequences, then publish all or none. Creation
orders Asset/Data before Scene before Game. Deletion and incompatible replacement
check dependants in reverse.

Destructive repair is always explicit. A review must list every affected stable ID
and select one of: cancel; replace with a compatible Asset/Data ID; remove a named
Scene component; disable a named Scene instance while retaining it; or perform a
separately validated domain-specific conversion. There is no silent cascade,
placeholder substitution, best-effort partial repair, ID reuse, orphan deletion,
or mutation of imported source bytes. Preview IDs fence exact revisions, closure,
selection and replacement digest; drift or replay rejects unchanged.

### Play and standalone

- Play compiles from an isolated authored fork, materializes the verified plan,
  owns all solver state, and destroys it at Stop. Runtime transforms, sleep/contact
  state and impulses do not return to authoring.
- A creator may explicitly review an eligible authored-field apply operation, but
  never a raw runtime-handle/state dump. Approval/adoption does not auto-retry it.
- Standalone Build embeds canonical verified plan inputs/output in AXGAMEIR1 (or a
  governed successor), never editor stores, source paths, DOM, approval tooling or
  live owners. The generated project runs without Axiom.
- Play and standalone materialize the same plan digest and capability-evidence
  bindings. Given the same inputs and command trace, their fixed-step state hashes
  must agree at declared checkpoints.

### Debug contract

Debug UI borrows a live runtime and reads independent cold snapshots only. It shows
stable Entity ID, Scene component ID and Asset ID beside derived body rank/handle,
plus plan digest, tick, contacts, events and capacity. Copy ID copies the stable ID,
never the runtime handle. Refresh installs no timer and mutates neither authoring nor
simulation. A closed/replaced Play runtime invalidates the borrow and renders a
plain-language unavailable state.

## Required hostile and lifecycle evidence

Before adoption, test at minimum:

- duplicate, malformed, wrong-kind and confusable IDs across all domains;
- missing/stale Asset artifacts, noncanonical AXPHYS1 bytes, hash mismatch, shared
  mutable buffers and mutation during async verification;
- missing/wrong-schema Data rows, stale schema/value hashes and forbidden implicit
  defaults;
- unknown/asymmetric collision layers, invalid masks, sensor/impulse contradiction,
  invalid fixed step/gravity/solver limits and excessive capacity;
- orphan, repeated and cross-Scene component/joint endpoints; dependency cycles;
- array reorder invariance and cross-run/cross-platform canonical digest agreement;
- every validation and allocation failure point preserving source authority and
  tearing down candidate runtime owners completely;
- revision/closure drift between preview, compile, verify and materialize;
- attempted replay, preview substitution and destructive repair without explicit
  reviewed targets;
- Play Stop/New/Open/project switch and context loss with no leaked owner or runtime
  state persistence;
- Save/Open `.axiom2` identity preservation and explicit rejection of runtime
  handles/caches in portable documents;
- standalone build/open without editor authority and Play/standalone trace parity;
- debug read after close/replacement and hostile UI text/ID accessibility.

## Performance evidence required

Research must first measure representative small, medium and maximum authored
corpora. The future request must declare separate cold compile, independent verify,
runtime materialize and steady-state physics budgets; it must not hide materializer
work inside a generous compile budget.

Required measurements include P50/P95/P99 and maximum owned bytes for:

- 128, 4,096 and 65,536 Scene instances with realistic shared Asset reuse;
- worst legal collision-layer matrix and Data lookup set;
- canonical versus adversarial input ordering;
- warm fixed-step runtime at the declared maximum active-body profile;
- incremental rebuild comparison against full compile after one Scene, Asset, Game
  or Data change;
- Play and standalone implementations in Node and supported browser/runtime hosts.

Hot paths must retain existing no-unbounded-allocation and fixed-step determinism
requirements. Any proposed incremental cache is derivative, digest-keyed and fully
discardable; it cannot become authoring truth.

## Recovery-safe next steps

1. Complete governed catalog/evidence recovery.
2. Repeat discovery against the verified catalog, registry, open/retired requests
   and production source; compose approved capabilities if this seam already exists.
3. If still absent, create one durable capability request linked to the R8 game
   evidence and exact catalog generation.
4. Research representative corpora and set measured budgets before implementation.
5. Contract, isolate, test and benchmark a pure compiler candidate. It remains
   unavailable to games and production until independent review, approval,
   publication and explicit Project adoption.
6. After adoption, re-preview every pending originating game command against current
   revisions and require explicit creator resume; never retry automatically.

