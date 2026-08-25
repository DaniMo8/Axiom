# full-transform prefab handoff specifications

Status: APPROVED TESTED FOUNDATION — PRODUCTION CATALOG/UI INTEGRATION PENDING  
Version: 1.1.0  
Updated: 2026-08-07

Research: `../Research/FULL_TRANSFORM_PREFAB_HANDOFF_RESEARCH.md`.

## AX-GEN-024 — `createIndoorPrefabDecodedSourcePlan`

Signature: `(sourceKey: string, scene: DecodedGltfScene) =>
IndoorPrefabDecodedSourcePlan`.

Accepts a fresh exclusive static decoded scene with `1..10000` nodes, no skins or
animations, a validated forest, and bounded materials/images/samplers. It creates one
prefab template and nested plan. Local IDs are lowercase 32-hex node indices; parent
IDs copy source parents; translation uses the source local matrix translation;
component bit zero marks mesh presence. The exact ordered durable-key → source-node
map is private. The owner retains exclusive scene/image responsibility. Any unsupported
or malformed input rejects without taking ownership.

Output facade: `{ plan: NestedPrefabPlan | null, sourceKey: string, nodeCount: number,
byteLength: number, closed: boolean, transferred: boolean }`. Limits are 64 MiB;
complexity is cold `O(nodes + primitives + materials)`.

## AX-GEN-025 — `createIndoorPrefabResidentScene`

Signature: `(compiled: IndoorPrefabSceneInstantiation, sources: readonly
IndoorPrefabDecodedSourcePlan[]) => IndoorPrefabResidentScene`.

Requires exact live compiled and source owners, strict unique source-key order, exact
source use, and exact occurrence consumption. Each occurrence copies its mapped source
node transform/hierarchy, substitutes compiled local translation, and remaps mesh,
material, sampler and image indices. Geometry typed arrays are shared once per source;
decoded images occur once per source. Source owners transfer atomically only after the
entire result validates. Skins/animations reject. Result limits are 100,000 nodes and
64 MiB owned metadata, excluding caller/source geometry bytes.

Output facade: `{ scene: DecodedGltfScene | null, sourceCount: number, nodeCount:
number, byteLength: number, taken: boolean, closed: boolean }`.

## AX-GEN-026 — `takeIndoorPrefabResidentScene`

Signature: `(owner: IndoorPrefabResidentScene) => DecodedGltfScene`.

One-time atomic ownership transfer. It returns the scene, sets `taken`, clears the
facade scene, and transfers decoded-image closure responsibility to the immediate
renderer consumer. Closed/already-taken/foreign owners reject. No allocation.

## AX-GEN-027 — `destroyIndoorPrefabResidentScene`

Signature: `(owner: IndoorPrefabResidentScene) => void`.

Before take, closes each unique decoded image exactly once and clears all metadata.
After take, clears metadata without touching renderer-owned images. Idempotent; foreign
owners reject.

## AX-GEN-028 — `destroyIndoorPrefabDecodedSourcePlan`

Signature: `(owner: IndoorPrefabDecodedSourcePlan) => void`.

Before transfer, closes each decoded image once and destroys its nested plan/template.
After transfer it releases only remaining plan metadata; resident/renderer authority
owns images. Idempotent; foreign owners reject.

## Acceptance

- direct-scene oracle for matrix/TRS, negative scale, multi-root/mesh/primitive;
- exact material/image/sampler remaps and one decoded image per distinct source;
- geometry identity, independent occurrence transforms, overrides, deterministic IDs;
- hostile forests/references/ranges/owners/order, unsupported skin/animation;
- exact close counts across every create/compose/take/destroy/failure permutation;
- 1/10,000/100,000 nodes and 64 MiB boundaries in Node and Chromium;
- renderer pixels, instancing, context recovery, full suite and governance.

## Verification evidence

- Focused hostile tests cover full matrix/TRS retention, negative/non-uniform scale,
  hierarchy, material/image/sampler remap, geometry identity, repeated take, aliased
  images, injected close failure, pre/post-transfer teardown, and foreign owners.
- All TypeScript targets and 692/692 automated tests pass.
- Chromium composes 10,002 nodes in 15.7 ms using 1,360,344 owned metadata bytes;
  negative scale survives and one 768-byte vertex buffer remains shared.
- The same 10,002-node resident scene renders 209/10,000 mesh instances and 2,508
  visible triangles at Tier 2, produces non-empty framebuffer pixels, and restores
  successfully after an injected WebGL context loss with no GL error.

AX-GEN-024–028 are approved foundations. Production remains gated on catalog/project
asset synchronization and generator UI binding.
Per-occurrence skins and animations remain separately unsupported.
## Revised AX-APP-212 — edited generated prefab rooms

When the retained generated preview is prefab-backed, room translation reacquires
the exact source key through the injected asset provider. The candidate reuses the
retained occurrence-to-entity mappings and sparse override ledger, recompiles them
against AX-GEN-032's authenticated edited plan, and creates a fresh resident scene.
Publication occurs before authority replacement. Source mismatch, decode failure,
publication rejection, or integration closure destroys every candidate owner and
preserves the prior compiled prefab, assigned plan, and editable snapshot.
