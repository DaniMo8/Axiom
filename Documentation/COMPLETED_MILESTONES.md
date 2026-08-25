# Completed milestones

Status: CANONICAL SUMMARY  
Updated: 2026-08-13

This file summarizes completed production milestones. Exact historical
specifications, rejected alternatives, measurements, and verification reports
remain under `archive/`; they are evidence, not current status authorities.
The callable truth remains `APPROVED_FUNCTIONS.md`.

## Foundation through Phase 2

- Strict finite scalar, vector, matrix, camera, ray, collision, handle, timing,
  frame-history, WebGL platform, shader, mesh, texture, frustum, and early
  integration contracts were specified and tested.
- The original cube/basic/textured engine generations and embedded-gltf loaders
  were later retired and removed from live source.
- Immutable sRGB texture ownership, failure cleanup, and idempotent destruction
  remain active foundations.

Evidence: `archive/completed/MILESTONE1_*`,
`archive/completed/PHASE2_*`.

## Phase 3 — GLB scene pipeline

- Validated bounded GLB parsing, multiple nodes/meshes/primitives, selected scene
  roots, hierarchy validation, materials, embedded images, Uint16/Uint32 indices,
  immutable texture upload, fixed scene graph, and measured visibility queues.
- Scene creation, drawing, destruction, rollback, and context reconstruction were
  integrated. Off-scene mesh nodes are retained as metadata but not rendered.

Evidence: `archive/completed/PHASE3_FUNCTION_SPECIFICATIONS.md` and
`archive/completed/PHASE3_VERIFICATION.md`.

## Phase 4 — measured static LOD

- The first clustering simplifier was rejected for visible damage.
- Deterministic topology-local edge collapse with seam, normal, UV, error, and
  adoption limits was approved for static primitives and scene integration.

Evidence: `archive/completed/PHASE4_*`.

## Phase 5/5B — PBR, timing, and adaptive resolution

- Initial derivative-frame PBR integration was rejected after exceeding the CPU
  frame budget; the rejection remains historical evidence.
- Independent GPU A/B measurement subsequently approved Tier 2 PBR, immutable
  sRGB/linear texture owners, asynchronous timer queries, and hysteretic adaptive
  resolution.

Evidence: `archive/historical/PHASE5_*` and
`archive/completed/PHASE5B_*`.

## Phase 6 — rigging, animation, and GPU skinning

- Quaternion interpolation, TRS composition, affine inversion, animation
  intervals, glTF skins/animations, normalized four-influence attributes,
  fixed animation players, joint palettes, and GPU-skinned mesh ownership passed.
- The self-written deterministic humanoid rigging tool produces the checked-in
  `human-rigged.glb` byte-for-byte.
- Real browser animation, GPU ownership, context recovery, and performance gates
  passed. Static and skinned VAOs share a compatible floating joint-input shader
  contract with exact conversion for joint indices `[0,31]`.

Evidence: `archive/completed/PHASE6_*`; the rejected unrigged default decision is
in `archive/historical/PHASE6_HUMAN_ASSET_AMENDMENT.md`.

## Phase 7 — production controls

- Left-drag orbit, middle-drag pan, wheel zoom, play/pause, normalized seeking,
  playback speed, responsive controls, labelled native UI, and context testing
  passed production browser verification.

Evidence: `archive/completed/PHASE7_*`.

## Milestones 8–9 completed portions — governance and cleanup

- All authored TypeScript targets are strictly checked.
- Production reachability, tooling classification, AX annotations, registry
  version, private helper inventory, and approved imports are machine enforced.
- Superseded engine/loader/shader generations and stale generated outputs were
  removed. One production engine and one canonical accessor validator remain.
- Readability-oriented module splitting and deterministic formatting remain open
  and are therefore recorded in `PENDING_FUNCTIONS.md`/root `../TODO.md`.

Evidence: `archive/completed/MILESTONE8_11_CLEANUP_VERIFICATION.md`.

## Milestone 12 — automated production browser QA

- Fake-WebGL composition tests cover creation, draw submission, rollback,
  exact-once destruction, context loss, restoration, and blend preservation.
- Transactional native local `.glb` import owns validation, decode rollback,
  image closure, replacement, and old-engine preservation on failure.
- A dependency-free self-written CDP harness launches an isolated Chrome/Edge
  profile, assigns `test.glb` and `human-rigged.glb`, verifies visible pixels,
  real shaders, WebGL errors, browser logs, orbit, middle-pan, zoom, playback,
  seek, stop/start, and context recovery.
- Chrome 150/Windows/1280x720 evidence: 120 samples per scene, approximately
  7.00–7.10 ms P95 and 0.12–0.16 ms GPU at 200% scale. `npm run check` includes
  this gate.
- The completed matrix additionally verifies real keyboard activation and focus
  order, accessibility-tree names/status, exact 320x568 CSS rendering, 2x DPR,
  configured maximum clamping, bounded pixel readback, explicit performance
  thresholds, and zero typed-array construction across 120 hot frames.

Evidence: `archive/completed/MILESTONE12_*`.

## Milestone 11 — loader security and conformance

- Published Axiom's bounded GLB-only supported profile and converted silently
  ignored geometry/material features into actionable rejection errors.
- Hardened safe-integer bounds, vertex/matrix alignment, usage-specific stride
  and target rules, accessor/bufferView role ownership, POSITION extrema,
  unit normals, and matrix/TRS exclusivity.
- Fixed-seed `0xA711F00D` corruption tests cover 23 labeled mutations while all
  shipped assets, deterministic rigging, and Chrome production gates pass.

Evidence: `archive/completed/MILESTONE11_GLTF_CONFORMANCE_*`.

## Milestone 10 — animation correctness hardening

- Replaced the temporary always-visible skinned radius with conservative
  joint-local influence spheres updated in O(used joints) per instance.
- The `human-rigged.glb` reference lab brute-force skinned 177,143 vertices at
  all 481 sampled poses: zero containment failures and zero false separating-
  plane rejections.
- Persistent bound storage is 323 bytes for 19 joints; measured hot cost is
  0.0157 ms versus 17.589 ms for brute-force skinning, a 1,119× speedup.
- Negative/non-uniform scale, large times, multiple skins/nodes, off-origin
  nodes, context recovery, and real Chrome rendering passed.

Evidence: `archive/completed/MILESTONE10_ANIMATED_BOUNDS_*`.

## Milestone 13 — clips, blending, additive layers, and root motion

- Asset-driven clip metadata, immediate restart/selection, fixed-storage
  two-clip cross-fading, masks, shortest-path quaternion interpolation,
  interruption continuity, negative scale, context recovery, and allocation
  tripwires passed.
- Reference-relative additive TRS uses normalized local quaternion deltas,
  bounded masks, and deterministic zero/negative-scale offsets.
- Root displacement unwraps exact clip endpoints across loops, resets safely on
  backward seeks, supports axis filtering and in-place preview, and crosses into
  gameplay through exact-once accumulated-delta consumption.

Evidence: `archive/completed/MILESTONE13_*`.

## Milestone 14 — measured skin-LOD non-adoption

- Added corrected bidirectional animated surface validation with an unchanged-
  source control and deterministic BVH queries.
- Implemented and measured endpoint, crease-lock, attribute-QEM, pose-crease,
  feature-line, and source-provenance candidates against `human-rigged.glb`.
- No candidate met quality, reduction, preprocessing, and GPU-benefit gates
  together. Production therefore intentionally retains the full-resolution
  skinned mesh; AX-GEO-006 remains isolated and IMPLEMENTED, not APPROVED.

Evidence: `archive/completed/MILESTONE14_*` specifications and
`../Research/archive/completed/MILESTONE14_*` research/results.

## Current verified baseline

- 115 governed exported functions.
- 159 automated tests.
- Five verified asset hashes.
- 18,587,688-byte deterministic rig regeneration.
- Strict production, test, tool, and experiment compilation.
- Real Chrome production gate included in `npm run check`.

## Milestone 15 complete — core materials and transparent passes

- Preserved every glTF core sampler mode through separate immutable sampler
  owners without duplicating texture storage.
- Added MASK cutoff, sorted BLEND, normal scale, occlusion strength, and
  emissive factor/texture to parsing, PBR shading, lifecycle, and recovery.
- Final core verification passed 159 tests. Chrome passed at 7.0–7.1 ms P95 and
  0.11–0.18 ms GPU with no WebGL/log errors or warm typed-array allocations.

Evidence: `archive/completed/MILESTONE15_MATERIAL_PIPELINE_*`.

Predecode image security, cumulative budgets, exact cleanup, sampler deduplication,
and deterministic Chrome/Edge material reference classification all pass.

## Milestone 16 complete — fixed clock and input foundation

- Adopted a bounded production 60 Hz clock and semantic fixed-storage input
  snapshots suitable for keyboard, gamepad, replay, and AI control.
- Fixed animation/root-motion ticks are independent of render cadence.
- 159 tests and the complete Chrome matrix pass with zero warm typed-array
  allocations and P95 within 16.67 ms.

Evidence: `archive/completed/MILESTONE16_*`.

Paused seeking publishes immediately. Editor/gameplay adapters and trace replay
depend on the future runtime and are R20/R24 scope, not milestone debt.

## Milestone 17 decision gate — spatial, picking, and batching

- Confirmed shared mesh ownership, approved picking primitives, stable visible
  queues, and sorted transparent work.
- Measured the linear 100k worst case and locked a 4,096-instance threshold;
  M23 must add a dynamic AABB tree before larger mutable scenes are accepted.
- Rejected unconditional instancing/multi-draw ownership without repeated-draw
  evidence or extension support.

Evidence: `archive/completed/MILESTONE17_*`.

This closes the specified measured architecture decision. Exact editor picking
and a dynamic tree are future M23 work.

## Milestone 18 complete on available targets — capability tiers and delivery

- Added immutable context capability discovery and deterministic Tier 0/1/2
  selection, including rediscovery after context restoration.
- Optional extensions are recorded without becoming correctness dependencies.
- Locked HTTP delivery and the <=32-joint-per-primitive portable skin profile.
- 159 tests and the full Chrome/Edge matrices pass within the recorded budgets.

Evidence: `archive/completed/MILESTONE18_*`.

Tier 0/1 visuals, offline artifact determinism, CSP guidance, and the compatibility
matrix pass. Direct-file launch is user-confirmed. Firefox/Safari/mobile remain
explicit external coverage because those targets are unavailable on this host.

## Milestone 19 verified checkpoint — GPU ledger and animation fixture

- GPU ownership is cached only when resources are published, lost, or restored.
- The retired animation fixture was hash-locked with 20 exact clips and exhaustive finite
  boundary sampling.
- Chrome imported every clip, selected `Running`, rendered visible output at
  19,754 triangles and 22.2 MiB estimated GPU ownership, and recovered the same
  active clip after context loss.
- The current gate passes 196 tests, six asset hashes, 125 active governed exports, and
  120 warm frames with zero typed-array construction.
- The retired animation fixture was the HTTP and standalone default. Cross-fade completion
  now republishes a player whose output views own the rendered graph, preventing
  the former frozen/hidden-graph animation glitch.
- AX-APP-020 pose/camera generations skip unchanged transforms, palettes, bounds,
  visibility, and pass sorting; Chrome measured a 5.91× unchanged-work speedup.
- AX-CUL-005 consumes authoritative world spheres and is 4.21× faster at 4,096
  instances; AX-APP-022 separately accounts 7,061 default-scene CPU preparation bytes.
- Rejected M14 LOD implementations are frozen outside `src/`; all reproduction
  tests remain active while five callable IDs are retired from the production registry.

Milestone 19 is complete. Decomposition, style remediation, syntax-aware
governance, experiment archival, deterministic standalone generation, and
in-app runtime recertification passed. The runtime loaded `animation.glb` at
PBR tier 2, rendered 19,754 triangles with 22.2 MiB estimated GPU ownership,
and switched from `Bass_Beats` to advancing `Running` without a stale pose.

## Milestones 20–21 complete — durable projects and spatial editor

- Added canonical versioned project envelopes, UUIDv7 identities, migrations,
  bounded command journals, verified recovery, two-generation checkpoints,
  stale-tab fencing, IndexedDB autosave, and portable `.axiom` New/Open/Save.
- Added the accessible source-order hierarchy, inspector, isolated copy-on-write
  Play/Pause/Stop lifecycle, transactional translation history, snapping, and
  exact renderer publication without mutating imported assets.
- Added deterministic allocation-free viewport picking and a projected
  constant-screen-size X/Y/Z transform gizmo. Real pointer drags coalesce to one
  command; cancellation restores exact state; numeric fields remain the WCAG
  non-drag alternative.
- Added authored camera FOV/clip/orbit controls and normalized world sun direction.
- Final M21 gate: 300 tests, 209 governed exports, six asset hashes, real Chrome
  desktop/320 px/DPR 2/clamp, project reload, animation/import/context recovery,
  zero console errors, and zero warm typed-array allocations.
- Deterministic standalone: 8,733,125 bytes, 67 modules, SHA-256
  `ed5a21618c50bb1ce7b98a3c0847f7c49915e651a83273d922e3f5d3a727a605`.

The rebuilt standalone now embeds both startup and New/Open default-scene loads.
Hosted standalone New and Open pass with the animated scene and clean logs. Native
Save As targets a user-approved location, with Downloads only as compatibility
fallback. Exact direct-file destination/reopen remains the recorded manual M20 gate.

## Milestone 24 complete — authoritative game data and Player Stats

- Approved AX-DAT-001–022: immutable schemas, bounded typed stores, exact durable
  identities, generation-safe owners, atomic mixed transactions, modifiers,
  inventory, blackboards, indexed expiry, change batches, and canonical persistence.
- The Safe 10,000-owner workload owns 15,133,024 typed bytes. Randomized semantic,
  failure-injection, hostile persistence, and 100,000-ID codec corpora pass.
- AX-PRJ-049/050 persist one content-addressed AXDAT1 sidecar through IndexedDB and
  portable project bundles with exact replacement and rollback.
- AX-APP-074–084 own the default Health/Mana/Ammo/Armor schema, New/Open replacement,
  pre-Save commit, independent Play/Pause state, Stop discard, accessible editable
  Stats controls, and complete teardown.
- The full core gate passes 751 tests and 442 governed exports. Chromium production
  and the regenerated 9,456,141-byte standalone load `animation.glb`, render PBR
  Tier 2, and expose the Stats panel. The standalone SHA-256 is
  `77328f31cab6c26f3afc574626f6ca3b15a58cbdfed3bb4d1602a04c3dd2526c`.

## Milestone 25 complete — event-indexed triggers, objectives, and causal debugger

- Approved AX-TRG-001–018: canonical event indexes, allocation-free sparse wakeups,
  delayed dependency edges, bounded condition DAGs/effects, atomic M24 cascades,
  terminal objectives, bounded intents, whole-tree causal traces, isolated Play
  forks, and canonical AXTRG1 persistence.
- AX-PRJ-051/052 store one stable inline trigger-state gameplay entry through the
  hashed journal/checkpoint path. New/Open restore candidate-first; malformed or
  identity-incompatible saves preserve all prior authority.
- AX-APP-085–098 provide the accessible objective/intent/causal panel and connect
  Edit-only pre-Save persistence. Play and Paused authority cannot enter a save.
- The full core gate passes 776 tests, six asset hashes, and 477 governed exports.
  Production and standalone Chromium load `animation.glb`, show active objectives,
  and render without startup failure.
- Deterministic standalone: 9,561,316 bytes, 113 modules, SHA-256
  `b25535d38203335b2bfddde680eb52dd9a8c9ef0fa19e9f7ea68bb38ce98008f`.

## Milestone 26 complete — AI, perception, patrol navigation, and budgeted wakeups

- AX-AI-001–009 approve canonical event-indexed hierarchical states, generation-safe
  agents, collision-safe coalesced queues, allocation-free radix service, bounded
  work deferral, and exact lifecycle ownership.
- AX-PER-001–008 approve critical-first fair perception scheduling and finite 3D
  range/cone eligibility. M27 physics owns occlusion rather than duplicating it.
- AX-NAV-001–013 approve durable tiled CSR graphs, deterministic bounded A*, exact
  generation scans, allocation-free funnel paths, and clone-first immutable world
  publication whose prior queries remain valid.
- AX-APP-099–106 production-integrate an accessible Guard exercising Patrol, Chase,
  Dead, critical perception, four-waypoint routes, and candidate-first New/Open reset.
- Chromium measures sparse AI publication/service P95 `0.1/0.1 ms`, full-wake
  `1.4/1.7 ms`, perception P95 `2.8 ms`, and 8,192-node navigation P95 `2.9 ms`.
- The complete core gate passes with 515 governed exports and six locked asset hashes.
  Deterministic standalone: 9,655,440 bytes, 118 modules, SHA-256
  `e4aa2799e2c6fe2dd6d29c3d1905395051ab0b22c32b0577dce5a1dc49f7ca59`.

## Milestone 27 complete — deterministic physics and scene synchronization

- The fixed-step SI rigid world, analytic contacts, immutable triangle/heightfield
  BVH, persistent manifolds, CCD, sleep/wake, queries, origin shifts, and sandbox
  integration are approved and production-governed.
- Full OBB SAT, capsule/AABB, support-mapped convex distance, bounded XPBD distance
  joints, swept upright-capsule movement, and canonical checksummed replay are
  approved foundations with hostile, reordered, lifecycle, allocation, and browser
  evidence.
- AX-PHY-061–068 bind durable scene IDs to validated generation-safe body handles,
  stage kinematics before ticks, and publish dynamics afterward. Indexed lookup
  reduced the rejected 1,024-body P99 from 27 ms to 3.2 ms; production uses it.
- The current gate governs 591 exports. The 125-module standalone is 9,806,427
  bytes with SHA-256
  `92681a0c164f34b1059c79bc484e08424adaaac35a77a42a1059282b5888a78a`.

## Milestone 28 complete — generated scenes, transactional flow, and endings

- The semantic indoor generator produces verified rooms, portals, navigation
  intents, nested prefab/blockout scene products, journal-ready edits, durable child
  identities, saved project authority, context recovery, and atomic editor handoff.
- Portal-frustum traversal, authored instance-room mappings, immutable rollback
  tokens, generation-fenced first-frame SceneEngine replacement, and global flag
  publication preserve exact source authority on every rejected transition.
- AX-FLW-007–018 and AX-APP-115–117 add bounded trigger-intent ownership, immutable
  authored routes, native accessible ending presentation, independent decision
  receipts, and same-scene persistent boolean decisions. Unknown scene routes remain
  blocked with a useful diagnostic instead of loading an arbitrary asset.
- Chromium opens endings in the top layer with focus on Continue and inert background
  content. A maximum 4,096-intent queue consumes at 4.5 ms P99; a cold 4,096-route
  catalog builds and resolves at 19.0 ms P99.

## Milestone 29 complete — outdoor terrain, surfaces, LOD, collision, and editing

- AX-TER-001–011 own canonical global millimetre heights, sparse persistent edits,
  generation-safe resident chunks, exact shared borders/corners/normals, independent
  Uint16/32 renderer products, and alternating-diagonal static collision BVHs.
- Live visual QA rejected independent ±200 metre vertex noise. The adopted
  64/16/4-sample value-noise base is smooth, deterministic, explicitly rounded,
  reconstructible, and preserves every existing seam/edit/collision invariant.
- AX-TER-017–020 generate private, edit-sensitive, adjacent-border-identical RGBA8
  surface maps. Production PBR uploads them through immutable `SRGB8_ALPHA8` storage
  and rebuilds after context loss.
- AX-TER-012–016 own bounded error-projection selection with hysteresis and zero
  warm typed construction. Chromium selects 632/4,096 blocks in 167,936 bytes at
  0/0.4/0.9 ms P50/P95/P99; production preview reports its LOD publication.
- AX-APP-118–122 provide accessible Preview/Raise/Lower/Reset, exact collision
  rebuilds, atomic SceneEngine handoff, status, New/Open reset, and full teardown.
  Chromium renders 2,048 triangles at PBR Tier 2, republishes edits, and recovers
  context without losing procedural surface ownership.
- The current deterministic standalone is 9,891,647 bytes across 133 modules with
  SHA-256 `3990cd6adfd5be86aac286cc596b45e249b4ec96dd71f54572d30054ac4e477a`.

## Milestone 30 complete — bounded particles and weather

- AX-PAR-001–006 reconstruct rain, snow, dust, embers, fire, smoke, splashes,
  and local fog from seed/cell/slot/fixed tick with no per-particle persistent state,
  presentation-cadence dependency, gameplay authority, or warm typed construction.
- AX-GPU-031–033 own one fixed point-sprite program, preallocated instance buffer,
  active-prefix upload, circular/rain-streak coverage, depth testing, alpha blending,
  partial-failure cleanup, and idempotent teardown.
- AX-APP-123/124 transfer the bounded field into SceneEngine, reconstruct after
  context loss, expose exact private CPU/GPU ledgers, and destroy replacement/engine
  ownership exactly once. Native controls switch every kind or disable the effect;
  reduced-motion preference starts disabled.
- The 4,096-particle Safe default owns 65,696 CPU plus 65,536 GPU bytes and measures
  0.2/0.4/2.3 ms Chromium reconstruction P50/P95/P99. Live rain is visibly streaked,
  kind/off/on transitions pass, and the full scene reports about 0.16 ms GPU in the
  available trace. A 65,536 CPU control is deliberately not the budget default.
- The deterministic 135-module standalone is 9,916,142 bytes, SHA-256
  `0aee07782c18650fcb3acb164255f7b852588dabc74ce8a58eb644529289ecc4`.

## Milestone 31 complete — reactive environment authority

- AX-ENV-001–007 own one sparse 16×16 five-channel field tile in production:
  wind X/Z, wetness, heat, and disturbance publish as failure-atomic commands.
- AX-WAT-001–006 and AX-SND-001–006 provide closed-boundary conservative water
  flux and repose-limited sand relaxation. Their 256-cell binary64 ledgers preserve
  mass across long-run, hostile-input, warm-allocation, and lifecycle tests.
- AX-GRS-001–006 reconstruct a 500,000-blade population from 80 owned bytes.
  Stable one-in-four membership retains 125,437 blades with below-one-percent
  coverage error; wind and disturbance never change membership.
- Native accessible Rain/Disturb/Step/Reset controls publish and report the live
  ledgers. Chromium reached field generation 3, water 0.50 m, sand 0.25 m, retained
  all 125,437 grass instances, recovered WebGL context, and logged no warning/error.
- The complete gate passes 886 tests and 667 governed exports. The deterministic
  standalone is 9,952,928 bytes across 139 modules, SHA-256
  `4abad2a3b05a9d2ec5fc17524f0b5796609a875ac768a2176b7cc86c4cec3d76`.

## Milestone 32 locally complete — external budget-device evidence pending

- AX-QLT-001–006 own a 12-sample, hysteretic Safe/Balanced/Showcase governor whose
  presentation decisions cannot mutate authoritative simulation state.
- AX-GPU-034–038 live-probe and own RGBA16F/DEPTH24 HDR rendering, then resolve
  scene-linear color through exposure, Reinhard tone mapping, and one sRGB encode.
  AX-APP-126–128 add bounded exposure, hemispheric ambient, and linear-space fog.
- AX-GPU-039–044 own a failure-atomic DEPTH24 directional shadow target, stable
  texel-snapped light matrix, rigid/skinned caster pass, Tier-0 single comparison,
  and Tier-1/2 3×3 PCF. Safe/Balanced/Showcase request 512/1024/2048 maps.
- In-app Chromium renders the 20-clip animation.glb default without shader errors,
  measures 25.4 MiB in Safe and 41.6 MiB in Showcase, and restores HDR/shadow
  ownership after forced context loss. The shadow-sampler precision declaration is
  source-locked after a real Chromium compiler caught the missing qualifier.
- The local gate passes 847 tests and governs 701 exports. The deterministic
  standalone is 10,003,089 bytes across 143 modules, SHA-256
  `ae3b17b5596b66c040249b0128b2f05a58458d6959d9c576bfeb542a8aab20b6`.
  Representative budget/mobile GPU certification remains explicitly unavailable.

## Milestone 33 locally complete — external audio-device evidence pending

- AX-AUD-001–013 own one native seven-bus graph, exact 64 MiB decoded PCM budget,
  four caller-media streams, 32 fixed voices, generation handles, deterministic
  protected-priority stealing, spatial panners/listener state, fade/ended teardown,
  activation coalescing, and native-failure rollback.
- AX-AUD-014–018 fit a fixed 16-sample performance/audio clock map and reset its
  epoch across backward clocks or 100 ms suspension/device discontinuities.
- AX-APP-129/130 expose accessible Enable/Import/Play/Volume/Captions controls.
  A self-authored 0.2-second WAV verifies decode/play; larger than 8 MiB imports use
  bounded media streaming. Captions work with audio disabled and owned URLs, hidden
  media, graph nodes, context, listeners, and timers tear down exactly.
- In-app Chromium verifies silent preactivation, independent caption publication,
  explicit resume, 32-voice/64-MiB status, and real diagnostic playback with no
  error status. Native file chooser and external device/background matrices remain
  explicitly manual/unavailable evidence.
- The local gate passes 857 tests and governs 721 exports. The deterministic
  standalone is 10,050,644 bytes across 146 modules, SHA-256
  `fa50e86feb3a4712b234f62fc015b286cb7d9c7516f41173dac546fd06170369`.

## Milestone 34 locally complete — external accessibility/device evidence pending

- AX-INP-005–012 own portable semantic actions, same-context alternatives/signed
  composites, context precedence, transactional remaps, capture-only normalized
  physical state, synthetic release, allocation-free tick snapshots, and exact edges.
- AX-INP-013–018 own up to 36,000 semantic-only int16 records with uint32
  tick/context/remap metadata, exact replay, unused-capacity-independent hash, and an
  eight-MiB hard ceiling; the production three-component trace owns about 0.62 MiB.
- AX-LOC-001–005 own bounded BCP-47 plain text/plural packs, exact frozen variables,
  native/fallback number/plural formatting, and token-preserving pseudo LTR/RTL.
- AX-APP-131–134 expose UI scale, high contrast, reduced motion, pseudo locale/RTL,
  Space/WASD and conservative gamepad adapters, blur/visibility/disconnect release,
  fixed 60 Hz resolution/trace, and conflict-checked Jump remapping.
- In-app Chromium verifies 150% scale, high contrast, ar-XB RTL pseudo status,
  restoration, remap controls, and clean runtime. Physical devices, screen readers,
  shaping/font targets, and manual WCAG matrices remain explicitly unavailable.
- The local gate passes 873 tests and governs 744 exports. The deterministic
  standalone is 10,102,832 bytes across 151 modules, SHA-256
  `07316c1cbb4430d846d1e69bf54a856245a3d25fd109025527a71571634391c2`.

## Milestone 35 locally complete — external device matrix pending

- AX-WRK-001–017 provide pure copy/FNV kernels, fixed-work continuations, a bounded
  deterministic job queue, and a real zero-to-two trusted Blob-worker pool with
  strict sequence settlement, cancellation tombstones, timeout/malformed recovery,
  128-job/64-MiB ceilings, and byte-identical zero-worker fallback.
- AX-EXT-001–005 provide a copied, validated, closed-opcode typed i32 VM with static
  stack/index/instruction/effect quota proofs and atomic capability/value effects;
  no arbitrary JavaScript or DOM/network/storage/clock host surface is exposed.
- AX-APP-135/136 integrate accessible worker and extension self-tests. Hosted
  Chromium verifies two workers, typed VM, and clean status. Four 1 MiB jobs settle
  `[1,2,3,4]` and measure `27.40 ms` versus `1,136.20 ms` fallback (`41.47x`). A
  `worker-src 'none'` fixture recovers through fallback and the `file:` unit gate
  proves worker construction is skipped.
- The deterministic standalone is 10,143,766 bytes across 155 modules, SHA-256
  `90b4f9832d7bb81a27d87dc97f7b41325aa5c27fd7d8fd59bafa16d240df6386`.
  Browser automation cannot navigate `file:` by policy. The user manually confirmed
  the rebuilt artifact on 2026-08-13: deterministic zero-worker fallback and the
  typed extension VM both verify. External browser/device/GC matrices remain explicit.

## Milestone 36 locally complete — external device/service matrix pending

- AX-DIA-003–015 provide privacy-bounded generational telemetry and byte-verified
  dual-lane state-hash localization under exact memory, trace, and teardown ceilings.
- AX-NET-001–009 provide allocation-free canonical command framing plus a bounded
  replay-window staging queue that normalizes tick/owner/sequence without opening or
  trusting a transport. One million frames and 4,096 queued messages pass controls.
- AX-APP-137/138 integrate accessible integrity/privacy controls. Hosted in-app
  Chromium verifies the command, divergence, and local-snapshot paths. Sparse 10,000-
  metric telemetry and 1,024-page state updates each measure `0.10 ms` P95.
- AX-TOOL-BLD-001 independently composes twice, compares exact input/output bytes,
  stages and validates, publishes HTML last, and emits digest plus path/clock-free
  canonical witness. The standalone is 36,868,888 bytes across 169 modules, SHA-256
  `d9792b52d99f8c5eba001c9ce2587ee2a5ceb599048ab243a3ddffce6fcf535e`.
- Automated `file:` navigation remains policy-blocked, but the exact rebuilt artifact
  was manually confirmed by the user on 2026-08-13, including deterministic worker
  fallback and typed extension verification. External browsers, devices, servers,
  and live transports remain honest external targets rather than completion claims.
# Blender character and scene production lessons (2026-08-23)

- Generalized prototype lessons into atomic multi-character semantic animation-role mapping.
- Added skeleton compatibility, missing/ambiguous clip, scene identity, axes, bounds, camera, decoded-image and particle readiness gates.
- Documented the Blender → Axiom production workflow and preserved empty-grid/new-scene defaults.
