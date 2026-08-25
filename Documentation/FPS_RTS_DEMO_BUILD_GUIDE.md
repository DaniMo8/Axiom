# FPS and RTS conformance build guide

Status: VERIFIED STRUCTURAL BUILD; PLAY BLOCKED BY CAPABILITY REGISTRATION  
Updated: 2026-08-14

## Ordinary UI workflow

1. Open **New from template** and select First-person action or Real-time strategy.
2. Choose **Create project**. Structural creation is available even while Play
   dependencies are missing.
3. Use Project Readiness/Problems links to resolve missing authority capabilities.
4. Save the project, then Open it to verify the persisted World/Data/Event/Narrative
   materialization.
5. Choose **Start Play** only when every capability resolves.
6. Complete either the success or failure flow route.

## Rebuild measurements

| Project | Entities | Component types | Input actions | Navigation capabilities | Action capabilities | Flow nodes |
|---|---:|---:|---:|---:|---:|---:|
| FPS | 4 | 12 | 4 | 1 | 6 | 4 |
| RTS | 5 | 16 | 4 | 2 | 6 | 4 |

Both templates pass structural readiness and can now be created. Save/Open uses the
ordinary project workspace materialization path. Start Play remains correctly
disabled against the production registry: FPS has 11 unresolved capability claims;
RTS has 14. The exact missing list is machine-readable through AX-DMO-003 and visible
through Problems. Template manifests currently describe required content, but their
metadata components are not live gameplay component implementations. Registering a
claim without a composition-root owner would be false readiness.

## Dependency blocker

Practical completion requires production capability adapters for the manifest
claims, followed by component/runtime materialization beyond `template.metadata`.
Highest shared dependency order: semantic controller/camera authority, navigation
and selection dispatch, combat or production authority, HUD projection, then
success/failure flow binding. No genre branch is required; each adapter must expose
ordinary typed components and be registered only after real Play ownership exists.
