# Unified Asset editor routing research

Status: candidate research only; not approved or production-importable  
Candidate: `AX-REQ-20260824-ASSETEDIT01`

## Discovery

The last valid capability catalog (`554ea2d167affb561bbd460af0661cdbc62000e0e83f43415a4369cf9cf2a254`) was searched for `unified asset type editor model material rig animation physics vfx audio prefab stable Asset ID`. It returned useful low-level Asset capabilities, including rig/animation override, physics compilation, GLB validation, and package-rights functions, but no capability owns typed selection-to-editor routing.

Refreshing the catalog is currently blocked because the recovery incident makes AX-AST-135 evidence stale. Creating or publishing an official request from a falsely refreshed catalog would be unlawful, so this work remains a researched isolated candidate. It must be converted to `AXCAPREQ1` after recovery, with the stored search receipt and a fresh catalog search compared explicitly.

## Existing Axiom evidence

Axiom already has substantial editor islands:

- `asset-viewer-ui.ts` previews models and exposes animation/material tools;
- `asset-override-ui.ts` edits non-destructive Rig and Animation overrides;
- `animation-asset-editor-ui.ts` supplies Animation asset authoring;
- `physics-asset-ui.ts` supplies Physics asset authoring;
- `authored-media-asset-ui.ts` supplies Audio/VFX source authoring;
- `asset-library-ui.ts` exposes persistent Asset identity, selection and library operations.

The missing creator workflow is not another isolated editor. It is a deterministic boundary that answers: “For this selected Asset ID and kind, which editor opens, what sections are available, what is read-only, why is something unavailable, and may it be placed in a Scene?” Without that boundary, UI wiring can drift by type and agents cannot make the same routing decision as creators.

## TODO audit evidence

| Master TODO evidence | Current evidence | Honest state |
|---|---|---|
| R4 persistent Asset name/type/validation/full ID/Copy/source | `asset-library-ui.ts`, `asset-library-ui.test.ts`, `asset-library-agent-receipts.test.ts` | Complete as recorded by the TODO. |
| R4 Model editor | `asset-viewer-ui.ts`, model overlays and diagnostics tests | Capable preview island; not a unified typed editor route. |
| R4 Material editor | material controls inside `asset-viewer-ui.ts`, `material-override-artifact.ts`, material tests | Partial; coupled to GLB viewer and lacks one library-to-editor contract. |
| R4 Rig editor | `asset-override-ui.ts`, rig profile/validation/override modules and tests | Partial non-destructive editor; no selected-Asset route. |
| R4 Animation editor | `animation-asset-editor-ui.ts`, `asset-override-ui.ts`, animation authority/tests | Partial; multiple islands are not presented as one selected-Asset workflow. |
| R4 Physics editor | `physics-asset-ui.ts`, `physics-asset.ts`, focused UI/domain tests | Partial dedicated editor; no selected-Asset route. |
| R4 VFX editor | `authored-media-asset-ui.ts` plus particle experiments | Source-shaped JSON authoring only; detailed visual editor and approved runtime projection remain absent. |
| R4 Audio editor | `authored-media-asset-ui.ts`, `audio-ui.ts`, audio graph/clock/residency tests | Partial; waveform/detail editor and complete runtime/standalone path remain absent. |
| R4 Prefab editor | prefab authoring/persistence/override modules and tests | Domain foundations exist; isolated hierarchy editor/commit remains absent. |
| R4 typed placement | AX-AST-143 and AX-WLD-068 production evidence; MEDPROJ01 candidate | Model/Prefab vertical slice exists; Audio/VFX correctly blocked pending runtime and packaging. |

Therefore the unchecked umbrella item “Implement Model, Material, Rig, Animation, Physics, VFX, Audio, and Prefab editors” must remain unchecked. This candidate advances the shared opening/section/identity workflow only; it does not convert partial editors into completed editors.

## Product precedents and decision

Unity's Inspector selects import/editor surfaces from the selected asset type while keeping the Project asset as the durable selection. Unreal separates Content Browser identity from specialized asset editors. Godot imports source resources into governed derivatives and exposes type-specific inspectors rather than silently changing source bytes. Axiom follows that broad workflow but keeps its stricter rule: names are presentation and stable typed Asset IDs are identity.

Decision: introduce a pure, allocation-bounded projection. It accepts an immutable Asset descriptor and produces one immutable editor route with:

- the complete Asset ID and a `copy-asset-id` action for every kind;
- one of Model, Material, Rig, Animation, Physics, VFX, Audio, Prefab, or generic editor routes;
- ordered sections whose state is `ready`, `read-only`, or `unavailable` with a creator-readable reason;
- explicit placement eligibility by kind and runtime readiness;
- no DOM, catalog, source-byte, Project, Scene, Play, or publication authority.

The projection must not claim full implementation. Model/Material/Rig/Animation/Physics editor sections map to existing islands where appropriate. VFX and Audio remain authorable but placement is unavailable until runtime projection/materialization and standalone packaging are approved. Prefab editing remains read-only until isolated prefab edit/commit is governed. Unknown types use a generic metadata/source/dependency editor.

## Ownership, failure, and performance

Asset owns the route because it describes reusable content. Scene owns placed instances. The candidate cannot place, edit, import, publish, or mutate anything.

Malformed or hostile descriptors reject before output. Unsupported kinds degrade to a generic route, not an exception, provided their normalized kind is valid. Every returned record is deeply frozen. The input is not retained.

This query may run for every visible library selection and keyboard traversal. Budget: 4,096 projections under 25 ms P95 after warm-up on the repository's ordinary Node test environment. No baseline change is permitted.

## Sources

- Axiom: `Documentation/ASSET_WORKSPACE_SPECIFICATION.md`
- Axiom: `Documentation/DOMAIN_OWNERSHIP_MATRIX.md`
- Axiom: `Research/EDITOR_GAME_ENGINE_ARCHITECTURE_RESEARCH.md`
- Unity Manual, Asset workflow and Inspectors: <https://docs.unity3d.com/Manual/AssetWorkflow.html>
- Unreal Engine documentation, Content Browser: <https://dev.epicgames.com/documentation/en-us/unreal-engine/content-browser-in-unreal-engine>
- Godot documentation, Import process: <https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/import_process.html>
