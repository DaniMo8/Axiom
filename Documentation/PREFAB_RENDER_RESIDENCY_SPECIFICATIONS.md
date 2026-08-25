# prefab render-residency specifications

Status: APPROVED TESTED FOUNDATION — PRODUCTION HANDOFF PENDING  
Version: 1.1.0  
Updated: 2026-08-07

Research: `../Research/PREFAB_RENDER_RESIDENCY_RESEARCH.md`.

## Types

`IndoorPrefabDecodedSource` is an exact frozen record `{ sourceKey: string,
scene: DecodedGltfScene, renderables: readonly { key: string, mesh: number }[] }`.
Rows are strictly source-key ordered and unique; count is
`1..4096`. In this slice every source scene is live, static, image-free, skin-free,
animation-free, and contains `1..4096` nodes and `1..4096` meshes. Source scenes and
all their typed arrays remain caller-owned. Renderable rows are strictly key ordered,
complete for the compiled source occurrences, and map each durable local key to mesh
`-1..4095`; `-1` is an intentionally non-rendering entity. This explicit map is the
only authority—glTF node names or order are never treated as durable prefab identity.

`IndoorPrefabDecodedScene` is a frozen owner facade `{ scene: DecodedGltfScene | null,
sourceCount: number, occurrenceCount: number, byteLength: number, closed: boolean }`.
Its decoded scene is consumed by at most one scene engine. Destruction before engine
handoff releases only owned metadata; after handoff the scene engine remains the
scene/image lifecycle authority.

## AX-GEN-022 — `createIndoorPrefabDecodedScene`

Signature: `(compiled: IndoorPrefabSceneInstantiation, sources: readonly
IndoorPrefabDecodedSource[]) => IndoorPrefabDecodedScene`.

Requires an authentic live compiled owner. Every compiled source key resolves once;
unused source rows reject. Each occurrence key resolves exactly once through its
source renderable map and all occurrence rows are consumed exactly once.
Source mesh/material/sampler objects and primitive typed arrays are shared by
reference once per distinct source. New occurrence nodes receive durable compiled
local translation and remapped mesh indices; roots are deterministic descriptor
order. Materials are remapped without changing their scalar or image-free state.
New hierarchy parents come from compiled descriptor IDs, never the source glTF node
graph. Each emitted node uses the compiled translation, identity rotation/scale, and
the mapped mesh; source glTF node transforms are deliberately outside this slice.

The output is static with empty skins/animations/images/decodedImages. It contains
`1..100000` nodes, `1..100000` roots, at most `4096` distinct source meshes, and at
most `67108864` owned metadata bytes. Source mutation detected before publication
rejects. Complexity is cold `O(sources + source graph + occurrences)`; no vertices or
indices are copied.

## AX-GEN-023 — `destroyIndoorPrefabDecodedScene`

Signature: `(owner: IndoorPrefabDecodedScene) => void`.

Idempotently clears owned scene/node/root/reference metadata and zeros public counts.
It never closes or mutates source scenes. Foreign owners reject. If the owner has
been handed to a scene engine, caller must destroy the engine first and must not call
this function until the renderer handoff contract is approved.

## Acceptance

- zero missing, duplicate, unused, reordered, stale, closed, or mutated sources;
- exact mesh/material/node remap oracle for one/many sources and nested occurrences;
- renderable key/mesh range, skin/animation/image, and non-finite compiled TRS;
- primitive/material/typed-array identity and mutation tripwires;
- deterministic output under equivalent input; exact occurrence consumption;
- 1, 4,096, 10,000 and 100,000 occurrence boundaries, 64 MiB rejection;
- Chromium pixels, mirrored winding, context recovery, teardown and instancing;
- full suite and governance before production integration.

## Verification evidence

- Focused tests prove exact hierarchy/mesh mapping, source geometry identity,
  missing/wrong mappings, foreign/idempotent lifecycle, and caller-source survival.
- All TypeScript targets and 691/691 automated tests pass.
- Chromium composes 10,002 nodes in 16.4 ms with 2,050,328 owned bytes; one
  768-byte vertex buffer remains shared by identity across all occurrences.

AX-GEN-022 and AX-GEN-023 are approved as static image-free foundations. Production
handoff remains gated on renderer pixels, context recovery, and editor asset binding.
Animated or image-bearing prefab sources remain explicitly unsupported.
