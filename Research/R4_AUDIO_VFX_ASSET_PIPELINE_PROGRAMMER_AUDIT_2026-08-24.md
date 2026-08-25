# R4 Audio and VFX Asset pipeline programmer audit

Status: recovery-safe design; not approval or publication evidence  
Date: 2026-08-24  
Scope: Audio and VFX Asset documents, editing sessions, Scene placement, Game triggers, Play materialization, and standalone packaging

## Evidence boundary

The required read-only catalog verification stops on stale `AX-AST-135` evidence in
`src/assets/asset-package-rights-evidence.ts`. This audit therefore does not regenerate the
catalog, edit production, run a lifecycle transition, or infer approval from staged candidate
files. The checked-in approved-function registry, source, specifications, tests, and isolated
candidate are used only to map current capability shape. Production status must be re-established
by the governed recovery workflow.

`AX-REQ-20260824-MEDPROJ01` is still experimental. Its focused contract, determinism,
failure-rollback, Play-isolation, security, compatibility, governance, and production-layout gate
receipts report pass, but its standalone gate reports failure. It has no independent review or
authorization receipt, and its staged `publication/manifest.json` is prospective output rather
than approval authority. `AX-WLD-069` must not be imported or described as approved.

## Finding

Axiom already has useful islands, but not an end-to-end Audio or VFX Asset pipeline. The existing
`AXMEDIA1` authority is a generic JSON envelope. It proves bounded canonical persistence, not the
typed identities, source provenance, derived-product binding, editor transactions, multi-emitter
runtime materialization, or standalone closure required by the rewrite.

The correct implementation is not one combined mutable “media object.” Audio and VFX need separate
typed Asset documents and sessions. They may share transaction protocol, identity rules, Problems,
source/product provenance, resource packaging, and Scene placement. Runtime owners stay distinct:
Web Audio owns Audio resources and voices; the cosmetic particle/renderer stack owns VFX instances.

## Ownership

| Concern | Game | Scene | Asset | Data | Runtime only |
|---|---|---|---|---|---|
| Audio | buses, trigger rules, dialogue/music policy, accessibility policy, concurrency/priority ceilings | source/listener/zone instances, transforms, enablement, instance gain/pitch/range overrides | clips, streams, loop/trim defaults, loudness analysis, captions link, encoded sources and derived products | localized caption messages and optional mix/tuning tables | decoded buffers, media elements, graph nodes, voices, clock-map observations |
| VFX | authoritative-to-cosmetic trigger mapping, reduced-motion/photosensitivity and quality ceilings | emitter instances, transforms, bounds, enablement and instance overrides | effects, emitters, curves, materials, textures/flipbooks, meshes and compiled shader products | optional effect tuning curves/tables | particles, GPU buffers/programs, dense handles, presentation metrics |

Game authority may produce an immutable presentation command. Audio/VFX output may never produce a
gameplay, physics, objective, damage, save, or navigation receipt. Runtime diagnostics are not an
authoring back-channel.

## Stable identity model

Names, folders, source filenames, list order, and runtime handles are presentation. The following
IDs are durable, typed, visible in their owning editor, searchable, copyable, and preserved by rename,
move, reimport, source replacement, trim edits, and derived rebuilds:

### Audio

- `AudioAssetId`: the Asset library identity and cross-domain reference.
- `AudioSourceId`: one immutable imported byte source or external streaming source declaration.
- `AudioRegionId`: an authored playable region; supports multiple clips from one source.
- `AudioLoopId`: an optional loop-region identity, separate from the region identity.
- `AudioCaptionTrackId` and `AudioCaptionCueId`: timing authority linked to Data message keys.
- `AudioMarkerId`: named cue/beat/phoneme marker used by Game presentation timing.
- `AudioProductId`: immutable derived product identity bound to recipe and source hashes.

### VFX

- `VfxAssetId`: the Asset library identity and cross-domain reference.
- `VfxEmitterId`: stable emitter identity inside an effect.
- `VfxModuleId`: stable spawn/initialize/update/render module identity.
- `VfxParameterId`: exposed typed parameter identity; display-name changes preserve references.
- `VfxCurveId` and `VfxCurveKeyId`: reusable curve and key identities.
- `VfxRendererId`: stable sprite/mesh/ribbon renderer identity.
- `VfxQualityVariantId`: explicit quality/reduced-motion variant identity.
- `VfxProductId`: immutable compiled effect/shader/atlas product identity.

Subresource IDs are scoped by their owning Asset ID but still copied as fully typed references.
Deletion is always dependency-reviewed. Duplicate as New creates a new Asset ID and new descendant
IDs; duplicating a region/emitter within one Asset creates only new descendant IDs.

## Audio Asset authoring document

Use a canonical `AXAUDIOASSET1` document rather than an untyped `payload` record:

```text
AudioAssetDocument
  format, assetId, revision, displayName
  sources[]
    sourceId, sourceKind(file|stream), contentHash, mime, byteLength
    provenanceRevision, importRecipeId, sourceLocatorHint?
  regions[]
    regionId, sourceId, startFrame, endFrame, fades, loopId?
    defaultBus, gainDb, pitch, streamingPolicy, spatialDefaults
    priority, protected, concurrencyGroupId?, captionTrackId?
  loops[]: loopId, startFrame, endFrame, crossfadeFrames
  markers[]: markerId, regionId, frame, semanticName
  captionTracks[]: captionTrackId, regionId, cues[]
  derivedProducts[]
    productId, sourceHash, recipeHash, targetProfile
    encodedHash, encodedBytes, decodedPcmEstimate, durationFrames
    sampleRate, channelLayout, loudness, truePeak, seekable
  validationEvidenceRefs[], revisionDigest
```

Frame indices are authoritative for trim, loop, markers, and captions; floating seconds are display
projections. A stream source must declare duration/seek uncertainty honestly. Captions reference Data
localization messages by stable key and remain usable when Audio is muted, unavailable, or denied by
autoplay policy. Waveforms, spectrograms, peaks, thumbnails, decoded PCM, and native buffers are
derived/cache/runtime data, never authored truth.

The source layer is immutable. Editing trim, loop, gain, fades, spatial defaults, caption timing, or
streaming policy creates an authored revision and a new product key where required; it never rewrites
imported bytes. Reimport preserves `AudioAssetId` and attempts identity-preserving region remapping by
explicit embedded/source identity, not by display-name guess. Deleted or truncated regions become
review blockers with affected Scene and Game references.

## VFX Asset authoring document

Use a canonical `AXVFXASSET1` graph document:

```text
VfxAssetDocument
  format, assetId, revision, displayName
  exposedParameters[]: parameterId, type, default, bounds, semantic
  emitters[]
    emitterId, name, enabled, simulationSpace, deterministicSeedPolicy
    spawnModules[], initializeModules[], updateModules[], renderers[]
    bounds, maximumCapacity, warmupTicks, durationTicks, looping
  modules[]: moduleId, moduleKind, version, inputs(parameter/curve/constant refs)
  curves[]: curveId, interpolation, keys[{keyId,time,value,tangents}]
  renderers[]
    rendererId, kind(sprite|mesh|ribbon), materialAssetId
    textureAssetId?, meshAssetId?, flipbook, sorting, blend/depth policy
  qualityVariants[]
    variantId, tier, capacityScale, spawnScale, updateRate, renderer policy
    reducedMotionReplacement?, photosensitivityReplacement?
  derivedProducts[]
    productId, graphHash, dependencyClosureHash, compilerVersion, targetProfile
    shaderHashes, atlas/mesh hashes, capacity and memory estimates
  validationEvidenceRefs[], revisionDigest
```

The current approved cosmetic field supports one bounded stateless field with nine fixed effect kinds;
it is a runtime primitive, not a general VFX graph. The first editor implementation can deliberately
offer a “Stateless Field” template that compiles exactly to that primitive, while unsupported modules
remain visible capability requirements with an honest static/disabled fallback. Do not silently flatten
a multi-emitter effect into one field.

VFX source dependencies are ordinary typed Asset references. Curves and parameters are durable authored
truth; expanded particles, random samples, sorted instances, shader programs, buffers, atlases, and
runtime bounds observations are derived or runtime only. Reimport of texture, mesh, or material Assets
preserves their IDs and invalidates the exact dependent product key without rewriting the VFX graph.

## Shared DOM-free authoring session

Each document type should expose one generated Asset-domain facade over a common session protocol:

```text
openAudioAssetSession(snapshot, adapters) -> AudioAssetSession
openVfxAssetSession(snapshot, adapters)   -> VfxAssetSession

session.query(query) -> frozen projection
session.preview(command, expectedRevision) -> authentic preview
session.apply(preview) -> atomic receipt
session.reconcile(intentDigest) -> outcome | no-outcome | unknown
session.close()
```

The UI and agents call the same typed commands. A preview binds Project ID, Asset ID, document revision,
dependency generations, validation generation, capability-lock generation, exact command parameters,
affected subresource IDs, expected derived invalidations, and an intent digest. Apply accepts only that
preview, rechecks every fence, and publishes all authored changes or none. The receipt contains before/
after revision and digest, changed IDs, created/deleted IDs, invalidated product IDs, Problems, and undo
token. Repeated apply is non-replayable; uncertainty requires reconciliation rather than an automatic
retry. Undo/redo are new revision-fenced transactions, not state-pointer rewinds.

Required Audio commands include source import/reimport, region create/trim/delete, loop/fade/defaults,
caption/marker edit, derived-product request, validate, and source replacement. Required VFX commands
include emitter/module/renderer/parameter/curve editing, dependency replacement, bounds and quality
variants, derived-product request, validate, and Place in Scene. Raw JSON can be an Advanced read-only
diagnostic until a separately governed exact patch command exists; the current textarea must not remain
the primary editor.

## Approved composition available after authority is healthy

The checked-in registry identifies these reusable pieces; each must still be discovered through a
successfully verified catalog before production composition:

- `AX-AST-105–108`: bounded canonical `AXMEDIA1` compile/preview/encode/decode. Reuse as migration input
  and compatibility envelope, not as the final typed Audio/VFX document.
- `AX-APP-434–437`: current visible JSON validation/publication shell. Reuse only for legacy migration
  and fallback diagnostics; it lacks command parity, revision fencing, stable subresource identity,
  preview receipts, waveform/graph editing, and transactional reconciliation.
- `AX-AST-143` plus `AX-WLD-068`: review-first typed placement and atomic Scene authoring for Audio/VFX.
  The placed components already keep reusable Asset truth out of Scene.
- `AX-AUD-001–018`: bounded graph, decode/stream resources, voices, listener, buses, diagnostics, clock
  mapping, and teardown.
- `AX-CAP-001–007`: caption compilation/resolution, canonical persistence, and typed localization edges.
- `AX-PAR-001–006`, `AX-GPU-031–033`, `AX-APP-123/124/149`: one stateless cosmetic field, renderer,
  SceneEngine transfer/snapshot, and translation.
- Existing Play-fork, runtime-launch, project IR, Asset package-rights, source ownership, Problems, and
  standalone foundations can carry typed products once exact adapters/extensions are governed.

This composition is sufficient for editor previews of a single decoded Audio region and a single
stateless VFX field, provided preview owners are isolated and destroyed. It is not sufficient to enable
general Place, Play, or Build.

## Scene instances and placement

Keep the existing placement boundary but evolve the persisted component names from `world.*` to Scene
terminology through the governed World-to-Scene migration. A placed Audio entity owns only:

```text
AudioSourceComponentId, AudioAssetId, optional AudioRegionId,
enabled, autoplay, loop override, bus override, gain, pitch,
spatial mode, reference/max distance, cone/occlusion policy,
transform and optional zone sends
```

A placed VFX entity owns only:

```text
VfxEmitterComponentId, VfxAssetId, enabled, autoplay, loop,
intensity, exposed-parameter overrides by VfxParameterId,
quality-policy selector, local bounds override and transform
```

Scene never owns encoded Audio, decoded buffers, VFX graphs, particle populations, or shaders. Placement
must show and receipt the full Asset ID, target Scene ID/revision, generated Entity/component IDs, default
values, validation state, runtime/build availability, and affected budget. A valid authored placement may
exist while materialization is unavailable, but Play/Build must state the blocker and preserve it.

## Game triggers and accessibility

Game owns declarative trigger bindings from an authoritative event identity to a presentation request:

```text
AuthoritativeEventReceipt
  -> projectAudioTrigger(plan) -> CosmeticAudioCommand
  -> projectVfxTrigger(plan)   -> CosmeticVfxCommand
```

Commands carry stable Asset/subresource IDs, target Scene/Entity ID where spatial, fixed tick, bounded
priority, parameter overrides, and an idempotency/causal digest. They do not carry runtime handles.
Audio scheduling maps fixed-tick/performance time to the Audio clock, but gameplay never reads the Audio
clock as simulation authority. VFX reconstructs presentation from fixed tick and seed; particles never
generate hits.

Accessibility is a Game policy compiled into immutable runtime selection:

- captions remain independently available and localized when Audio is absent or muted;
- dialogue captions and critical non-speech cues have explicit semantic tracks, not filename inference;
- master/category gain, mono compatibility, dynamic-range profile, and optional visual alternatives are
  explicit, creator-reviewable policy;
- reduced-motion can select a named VFX variant, reduce rate, or replace motion with a static cue;
- photosensitivity rules bound flash frequency, luminance change, screen coverage, and repeated bursts;
- accessibility fallback selection is deterministic and becomes a build blocker if a declared required
  alternative is missing;
- captions/UI remain keyboard and screen-reader operable; audio-only and color-only Problems are forbidden.

Accessibility policy may suppress or substitute presentation. It never changes authoritative event
outcomes. An effect marked gameplay-critical must have a non-Audio/non-VFX semantic presentation path.

## Runtime projection and materializers

The pipeline must remain staged and failure-atomic:

```text
four-domain immutable snapshots
  -> canonical media projection and resource ledger
  -> verify products, capability pins, hashes, rights and budgets
  -> prepare Audio owner + prepare VFX owners
  -> publish complete Play generation
  -> materialize trigger commands
  -> teardown displaced generation
```

`MEDPROJ01` is directionally the right pure projection seam: separate lanes, resource deduplication,
Problems, totals, readiness, and digest without DOM/native owners. It requires fresh performance evidence,
a passing standalone gate, independent review/authorization, journaled publication, exact Project-lock
adoption, and reviewed originating-command resume. Even after that, three independently governed gaps
remain:

1. **Audio materializer:** opens exact verified source/product bytes, decides decode versus stream from
   authored policy and platform capability, prepares graph resources before publication, maps listener and
   Scene lanes, preserves captions on failure, returns resource/voice diagnostics, and tears down exactly.
2. **VFX materializer set:** compiles each supported effect product to one or more private field/renderer
   owners, applies Game quality/accessibility selection, handles capacity/context loss, supports multiple
   Scene emitters, and exposes presentation metrics only. Start with the stateless-field subset.
3. **Media resource packager/opener:** walks exact reachable Audio/VFX products and dependencies, verifies
   provenance/redistribution, owns bytes, deduplicates by content hash without losing logical IDs, writes an
   integrity-bound resource table, and reopens only verified bytes for Play/standalone materializers.

The Play coordinator prepares every required owner before changing the active generation. One failed
decode, shader/product validation, resource hash, capability pin, or budget keeps the old Play generation
live and publishes Problems. Stop destroys runtime media and discards runtime state. No particle, voice,
clock observation, bus mutation, stream position, or generated waveform can be applied back to authoring.

## Standalone packaging

The current single-file standalone proves deterministic offline boot of canonical IR but explicitly lacks
game-specific Audio/VFX runtime. Media completion requires a versioned manifest such as:

```text
AXMEDIACLOSURE1
  projectId, projectRevision, capabilityLockDigest, projectionDigest
  logicalResources[]
    Asset/subresource/product IDs, kind, target profile, content hash,
    byte length, mime, rightsEvidenceHash, dependency IDs
  blobs[]: content hash, exact owned bytes or generation-relative path
  budgets, accessibility variant selections, integrity digest
```

Reachability begins at Game routes/triggers and start Scene, includes placed autoplay emitters, caption
tracks/localization, VFX material/texture/mesh dependencies, and declared fallback variants. Dependencies
precede consumers. Source/project/editor bytes not required at runtime are excluded; the editable `.axiom2`
source package remains a separate output. Every byte and manifest entry is hashed and rights-bound.

Build fails before commit for a missing product, stale validation, rights failure, unsupported codec/module,
missing fallback, budget overflow, hash mismatch, or absent adopted materializer. It never silently omits an
emitter or substitutes an undeclared codec/effect. The transactional generation writer publishes only after
offline launch verifies runtime loading, autoplay-gated Audio activation, captions with Audio disabled,
WebGL/context-loss recovery, reduced-motion selection, save/reload, and no editor/network dependency.

Fallbacks are declared and honest:

- Audio: alternative encoded product, stream-to-decode or decode-to-stream only when authored and supported,
  captions/visual cue, or explicit silence with a noncritical warning. Critical Audio without an accessible
  alternative blocks Build.
- VFX: lower quality variant, reduced-motion/static replacement, supported stateless-field template, or
  explicit omission only when Game policy marks it cosmetic/noncritical and the creator reviews it.
- A missing native codec/WebGL feature is a capability Problem; no runtime guesses from file extension or
  effect name.

## Performance contracts to validate

Budgets are proposed contract targets, not approved baselines:

| Boundary | Representative corpus | Required measurement |
|---|---|---|
| Audio/VFX document query | 4,096 Assets; 65,536 Audio regions/cues or 4,096 emitters/65,536 modules | warm P50/P95/P99, allocation, accessor-hostility rejection |
| Preview/apply | one edit and 4,096-item bulk edit | cold/warm latency, all-or-none rollback, receipt size |
| Media projection | 10k/10k target; 100k Scene + 100k Assets maximum | fresh-process P50/P95/P99; digest bytes; order determinism |
| Audio preparation | 1/32/256 decoded voices, 64 MiB budget; four streams | decode/activation latency, peak retained bytes, close race, device change |
| VFX preparation/render | 1/32/2,048 emitters; up to 200k active particles per governed field/aggregate policy | CPU update, GPU submit, memory, context recovery, reduced-motion variant |
| Packaging | many-small and large encoded media; repeated content hashes | hashing/copy P95/P99, peak memory, dedup correctness, interruption recovery |
| Standalone | constrained desktop/mobile profiles and offline reload | first usable frame, Audio activation, dropped commands, frame time, memory |

No aggregate particle or decoded-Audio ceiling may be loosened to make a benchmark pass. Quality policy
selects prevalidated variants within Game ceilings. Resource budgeting counts physical bytes once and
logical references separately; deduplication cannot merge identities, licenses, captions, or recipes.

## Required evidence corpus

- canonical Save/Open and `.axiom2` round-trip of every document/subresource ID;
- rename, folder move, reimport, source replace, duplicate, delete/repair, undo/redo, crash/reconcile;
- hostile objects, accessors, sparse arrays, duplicate IDs, cycles, excessive graphs, unsafe totals;
- exact UI/agent preview and receipt parity;
- dependency invalidation and identity-preserving reimport with ambiguous mappings blocked;
- Audio trim/loop frame boundaries, channel/sample-rate/codec matrix, loudness/peak, captions/localization,
  autoplay denial, device suspension/change, stream seek, decoded-budget races, teardown;
- VFX graph cycles/types, curve boundaries, seed/tick determinism, multi-emitter independence, quality and
  accessibility variants, context loss, no GPU readback/authority edge, teardown;
- Scene placement, delete/repair, disabled emitters, instance overrides, duplicate intent, uncertainty;
- authoritative event to cosmetic command causality and dependency tests proving no reverse import/receipt;
- Play fork isolation, failed-generation rollback, Stop discard, repeated launch/close and long-session leak;
- exact standalone closure, rights, integrity, offline launch, captions without Audio, WebGL fallback, no
  network/editor imports, reproducible output, and failed-build preservation;
- keyboard, screen-reader, zoom, high-contrast, RTL/localization, reduced-motion and photosensitivity checks;
- fresh independent A/B performance evidence across representative reference and constrained devices.

## Smallest capability roadmap

1. Recover catalog/evidence authority; do not develop against an unverifiable catalog.
2. Define and independently review `AXAUDIOASSET1` and `AXVFXASSET1` document contracts plus migration from
   compatible `AXMEDIA1` records. Preserve the old artifact as migration input only.
3. Add the shared revision-fenced document-session protocol and generated Audio/VFX facades; implement the
   two typed command sets separately.
4. Revalidate `MEDPROJ01` against the new product contracts, add fresh scale evidence, and complete its
   lawful lifecycle without bundling materializers into the pure compiler.
5. Request the Audio materializer, the stateless-field VFX materializer set, and the media packager/opener as
   three narrowly owned capabilities. General graph modules remain explicit later requests.
6. Bind prepared media owners into the isolated Play-generation transaction and prove one-way cosmetic flow.
7. Extend compiled game IR and the transactional standalone generation with exact `AXMEDIACLOSURE1` bytes,
   rights, capability pins, accessibility selections, and offline smoke tests.
8. Enable Audio/VFX Place only when the current Project lock contains every exact approved capability and
   current source/products pass readiness. Approval/adoption must never auto-retry an old placement.

This roadmap composes what Axiom already does well while keeping the smallest missing boundaries explicit.
It does not relabel generic JSON authoring, one particle field, or a prospective projection as a complete
Audio/VFX editor or runtime.
