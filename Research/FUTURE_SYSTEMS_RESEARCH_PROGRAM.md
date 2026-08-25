# Future systems research programme

Status: BROAD RESEARCH COMPLETE; ISOLATED EXPERIMENTS REQUIRED — NO FUNCTIONS APPROVED  
Version: 2.0.0  
Date: 2026-08-07

## Research conclusion

Axiom should be layered at authoring time but compiled into compact, purpose-built
runtime data. The editor's documents, durable identities, histories, and rich
metadata must not become the hot-loop representation. Immutable shared assets and
typed runtime columns let Play mode, saves, streaming, replay, and thousands of
visual instances share memory without sharing mutable authority.

Milestones 8–21 are complete and M22–M23 are production-integrated with named
external certification and advanced-refinement residue. Detailed primary-source
records now cover M24–M36. Implementation must proceed through their isolated
experiments and specifications in dependency order: runtime data/gameplay, AI,
physics/scene flow, environments/visuals, then audio/input/workers/export. Visual
ambition is governed by one measured controller; gameplay truth never depends on
optional GPU simulation or readback.

## Platform and format facts that constrain design

- glTF separates images, textures, and samplers. Axiom must preserve that
  indirection, follow explicit wrap modes, and treat `OPAQUE`, `MASK`, and `BLEND`
  according to their distinct semantics.
- WebGL 2 exposes implementation-dependent limits and extensions. Compressed
  formats are not uniformly core; software expansion can erase expected memory
  savings. Capability records must describe usable features, not infer quality
  from a few headline limits.
- Browser persistence is asynchronous and failure-prone. Durable saves require a
  canonical payload, validation, a staged journal/checkpoint protocol, and a
  download fallback; no storage API is treated as infallible or permanent.
- Dynamic AABB trees support logarithmic spatial queries with pooled index-based
  nodes and are a strong candidate for mixed dynamic scenes, but must beat a flat
  scan on Axiom's measured crossover corpus.
- XPBD reduces constraint stiffness dependence on timestep/iteration count and is
  promising for secondary deformables. It does not replace a deterministic rigid
  contact solver without comparative evidence.

## Selected architecture hypotheses

### Durable document, compiled runtime

Authoring objects use stable 128-bit identities and explicit schema versions.
Build/play compilation resolves references, validates limits, and maps identities
to generation-checked dense handles and typed columns. Canonical serialization is
ordered, finite-number-only, checksummed, and migration-tested.

Why: stable references survive edits and merges, while dense runtime storage avoids
UUID/map overhead in hot loops. Rejection: if compilation or mapping exceeds the
specified project-open/play-fork latency or materially duplicates memory.

### Layered editor, isolated Play world

The visible layers are project/world, assets, scene authoring, gameplay graph, and
data/stats. They share selection and command services but not mutable model state.
Play mode shares immutable assets and uses page-granular copy-on-write component
storage. Stop/rollback discards the fork unless the user explicitly applies a
supported diff.

### Event-indexed gameplay

Stats, flags, inventory, triggers, objectives, and AI expose declared read/write
sets. A commit produces ordered change records; only dependent rules wake. Every
evaluation enters a bounded causal trace ring. Instantaneous dependency cycles are
rejected; delayed feedback is explicit and bounded.

### Two simulation truths

Rigid gameplay physics, controllers, trigger overlap, and authoritative particles
run at fixed CPU ticks with deterministic ordering and bounded pools. GPU transform
feedback may animate cosmetic fire, rain, fog, spray, dust, and distant vegetation,
but it cannot decide gameplay outcomes and is reconstructed from seeds/events after
context loss.

### Analytic base plus sparse residual fields

Wind, wetness, heat, fog, water disturbance, grass response, and some terrain
effects use cheap analytic/global bases plus sparse local tiles only near meaningful
interactions. Multiple systems consume the same fields, producing coherent effects
without independent full-resolution simulations.

### Provenance-preserving procedural worlds

Generated terrain/rooms/placements record generator version, seed, inputs, and
dependency hashes. User edits are sparse overrides. Regeneration replaces untouched
outputs and reports conflicts where generated ownership intersects authored edits.

### Perceptual value scheduler

Optional work receives an estimated screen-space benefit and measured cost. A
bounded scheduler chooses resolution, shadows, probes, effects, grass density,
water/fog updates, and residency with hysteresis, fairness, and hard memory/time
caps. It may alter presentation only, never authoritative state.

## Required experiments before specifications

1. Canonical project round-trip, schema migration, corrupt/truncated payloads, and
   crash injection at every save stage.
2. 100k-entity editor hierarchy plus Play-mode fork/rollback latency and retained
   memory comparison: clone, command replay, and copy-on-write pages.
3. Duplicate-heavy asset imports, hostile image dimensions/cumulative pixels,
   cancellation, failed reimport rollback, and exact resource closing.
4. Spatial crossover corpus from 1 to 100k mixed static/dynamic objects comparing
   flat scan, dynamic tree, static BVH plus dynamic tree, and hashed grid.
5. Deterministic traces across 30/60/144 Hz presentation, reordered creation,
   long frame gaps, save/load, scene transitions, and context restoration.
6. Physics stacks, ramps, friction, tunnelling, joints, sleeping, controller steps,
   and 2k-body stress with state hashes and tolerance ledgers.
7. Terrain seam/precision/edit/regeneration corpus across a 100 km traversal.
8. Fire-in-rain, sheltered rain, water basin/shore, sand hopper, and 500k reactive
   grass, including context loss, overflow, conservation, and temporal flicker.
9. Golden visual scenes on representative low, balanced, and showcase hardware,
   reporting image error, temporal stability, P50/P95/P99 CPU/GPU, ownership bytes,
   thermal behavior, and every governor transition.

## Novel ideas worth falsifying

- Hash-addressed immutable asset payloads with recipe-addressed derived products:
  identical imports converge without losing distinct user-facing asset identities.
- Causal time travel: pair deterministic checkpoints with the trigger trace ring so
  a designer can jump to the state immediately before a condition changed.
- Visibility-credit scheduling: an optional system accumulates credit while
  occluded/off-screen, preventing starvation without fixed update frequencies.
- Conservation ledgers shared by water, sand, wetness, and particle emission to
  expose numerical leaks directly in diagnostics.
- Metamorphic scene tests: reorder declarations, translate the world origin,
  serialize/deserialize, change presentation cadence, and context-restore while
  requiring invariant authoritative results.
- Sensitivity-aware LOD: preserve features whose small geometric changes have high
  animation, collision, silhouette, or gameplay impact rather than using triangle
  count or distance alone.

## Explicit non-decisions

- No ECS, behavior tree, XPBD, GPU particle scheme, terrain LOD, transparency
  algorithm, or single-file packaging mechanism is approved by this document.
- “From scratch” does not justify inventing undocumented file formats or ignoring
  browser standards; every boundary remains validated and versioned.
- A visually impressive result is not an excuse for unbounded allocation,
  nondeterministic gameplay, synchronous GPU readback, or silently unsupported
  devices.

## Primary sources

- Khronos, glTF 2.0 specification: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- Khronos, WebGL 2.0 specification: https://registry.khronos.org/webgl/specs/2.0/
- WHATWG, HTML living standard: https://html.spec.whatwg.org/
- W3C, Indexed Database API 3.0: https://www.w3.org/TR/IndexedDB-3/
- WHATWG, File System standard: https://fs.spec.whatwg.org/
- IETF RFC 8785, JSON Canonicalization Scheme: https://www.rfc-editor.org/rfc/rfc8785
- IETF RFC 9562, UUIDs: https://www.rfc-editor.org/rfc/rfc9562
- Box2D dynamic tree documentation: https://box2d.org/documentation/group__tree.html
- Macklin, Müller, Chentanez, XPBD: https://doi.org/10.1145/2994258.2994272

System-specific source notes, alternatives, and rejection gates remain in
`RESEARCH_EVIDENCE_MATRIX.md` and the two domain reports routed by `INDEX.md`.
