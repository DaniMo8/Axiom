# Material editing boundary specification

Status: isolated, unregistered post-recovery candidate; no request, approval, publication, or adoption authority  
Provisional contract: `asset.material-edit-plan@1`

## Audited gap

Axiom already parses glTF PBR materials, renders all five core texture channels, previews factor overrides, canonically encodes factor-only override artifacts, and routes Material Assets to Preview, Surface, Textures, Inheritance/Cost, Metadata, and typed assignment. Those pieces do not provide a durable shared creator/agent edit boundary. The existing override artifact is keyed by source name and material index, omits texture Asset IDs, revision fencing, dependencies/Used By, validation, undo, reimport policy, and Blender/fallback disclosure. The Asset Viewer directly mutates preview state and its import/export artifact is not Project authoring authority.

## Contract

`planMaterialAssetEdit(input)` is a pure Asset-domain boundary. It validates and owns one complete edit request and returns an immutable `AXMATEDITPLAN1` review plan. The plan binds the stable Material Asset ID, expected Asset and dependency revisions, target slot, complete PBR factors, typed texture Asset IDs, validation findings, exact dependency additions/removals, Used By impact, preview request, inverse values for one undoable commit, reimport preservation policy, and Blender/fallback availability.

The same plan is consumed by creator UI and agents. It is not commit authority. A future validated commit must recheck the expected revisions, publish the Material document and dependency index atomically, return a durable receipt and inverse token, and make the edit one undo step. Preview must operate on an isolated fork and cannot mutate authored or runtime truth.

## Input and invariants

- canonical lowercase UUID Asset IDs; the complete Material Asset ID remains visible and copyable;
- a bounded slot key, not an array position or display name;
- base color RGBA, metallic, roughness, normal scale, occlusion strength, emissive RGB, alpha mode/cutoff, and double-sided policy;
- optional typed texture Asset IDs for base color, metallic-roughness, normal, occlusion, and emissive;
- sorted unique current dependency and Used By IDs;
- frozen current values, proposed values, and input collections; caller-owned objects are never retained;
- expected revisions are safe non-negative integers;
- alpha cutoff is active only for MASK; non-MASK values canonicalize to 0.5;
- a texture cannot fill semantically incompatible channels within the same material; base-color/emissive are sRGB while metallic-roughness/normal/occlusion are linear;
- no self-dependency.

Validation findings use stable codes and plain-language messages. Invalid inputs throw before output; valid but risky content returns warnings. Missing textures are blockers. High emissive values, BLEND/double-sided cost, and extreme normal scale are warnings. The plan reports dependency deltas without guessing transitive impact.

## Reimport, Blender, and fallback

Reimport preserves the Material Asset ID and slot-keyed authored override only when the slot still exists and its semantic texture channels remain compatible. Otherwise it retains the prior published generation and requires reviewed remapping; it never silently moves an override by material index. Blender availability enables `open-source` and `pull-through-staged-reimport`. Without Blender, factor and texture-reference editing, isolated preview, direct GLB/glTF replacement, ORM packing, and handoff export remain available. Sculpting, UV editing, baking, node-graph authoring, and source keyframing are not claimed.

## Accessibility and performance targets

The projection supplies a deterministic keyboard order: Copy Asset ID, slot, factor fields, texture fields, Preview, Review Changes. Every control has a contextual accessible name containing the material name and slot. Problems are ordered blocker before warning and expose the affected field. The initial 35 ms target was disproven by the complete hostile validator. Amended experimental target: 4,096 plans below 150 ms P95 on the local Node corpus; this is planning cost, not GPU preview cost. An independent reviewer must accept or replace that budget before lifecycle entry.

## Required post-recovery lifecycle

Repeat approved discovery, publish a durable capability request if no equivalent exists, independently review the contract, implement a transactional durable adapter, run hostile/browser/keyboard/Play/Save-Open/reimport/standalone/performance gates, obtain independent approval, publish atomically, adopt into the Project capability lock, re-preview the originating action, and require explicit reviewed resume. This candidate grants none of those permissions.
