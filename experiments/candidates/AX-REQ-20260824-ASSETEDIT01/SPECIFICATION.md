# Typed Asset editor routing specification

Status: isolated candidate; no request publication, approval, production publication, or adoption  
Provisional contract: `asset.project-editor-route@1`

## Contract

`projectAssetEditorRoute(descriptor)` validates and snapshots one selected Asset, then returns a deeply immutable `AXASSETEDITORROUTE1` projection. Identity is always the complete stable Asset ID. The projection exposes `copy-asset-id` independently of editor readiness.

Supported routes are Model, Material, Rig, Animation, Physics, VFX, Audio, and Prefab. All other normalized kinds route to Other. Sections are deterministically ordered and individually report `ready`, `read-only`, or `unavailable`; non-ready sections always include a plain-language reason.

Model and Prefab can be placed only when validated. Audio and VFX additionally require an approved runtime projection, materializer, and standalone resource packaging. Material, Rig, Animation, and Physics are assigned to typed targets rather than placed as entities. Other is never placed implicitly.

## Input

- UUID Asset ID in canonical lowercase text;
- bounded display name and normalized kind;
- validation state: `validated`, `warning`, `invalid`, or `not-validated`;
- source availability;
- runtime readiness for Audio/VFX only.

Unknown fields reject. Strings reject controls, leading/trailing whitespace, and excessive length. Candidate output never retains the input object.

## Effects and ownership

Pure Asset-domain query. No mutation, I/O, DOM, source byte ownership, Scene placement, runtime activation, or allocation after output construction. The UI and agents consume the same projection. Actual edits remain delegated to separately validated commands.

## Failure and fallback

Malformed input throws `TypeError` or `RangeError` before output. A valid unknown kind opens the generic Metadata/Source/Dependencies route. Missing source makes source-dependent sections unavailable. Invalid/unvalidated Assets retain editor access but cannot be placed.

## Evidence target

Focused tests cover every route, persistent complete identity, placement policy, source/runtime blockers, generic fallback, hostile input, input isolation, and deep immutability. Benchmark target is 4,096 projections under 25 ms P95.

