# Prefab placement authoring specifications

Status: APPROVED — component assembly and UI ownership verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-WLD-031 — `composeWorldPrefabPlacement`

Inputs are a valid UUID entity identity, durable 32-hex import key or UUID asset identity, optional valid parent UUID,
Unicode name `[1,256]`, non-negative safe sibling order, and finite XYZ each
`[-100000,100000]`. Output is a deeply frozen `NewWorldSceneEntity` containing the
required `world.identity`, `world.transform`, and durable `world.prefab-instance`
asset reference components. Rotation is zero, scale one, and placement is enabled,
visible and unlocked. Invalid input rejects before output publication.

## AX-APP-234/235 — prefab placement UI lifecycle

Initialization accepts native asset/name/XYZ controls, Place button, live status,
a live World session and frozen ID factory. Each click composes a candidate with the
next root sibling order, then commits through revision-fenced AX-WLD-014. Success and
failure are plain text. Destruction removes the exact listener idempotently. The UI
stores only the durable asset ID; renderer residency remains asset-authority work.

## AX-WLD-035/036 — atomic batch creation and prefab arrays

AX-WLD-035 appends one frozen batch of `[1,4096]` candidate entities through one
revision fence and one World publication, so undo removes the whole placement.
AX-WLD-036 accepts `[1,4096]` unique ordered IDs, asset/name, first sibling rank,
origin XYZ and step XYZ each bounded to `±100000`; it validates the complete array
before returning frozen sequential placements. The UI exposes Count and XYZ Step and
uses these contracts, preventing partial rows on duplicate IDs or invalid transforms.

Tests verify component assembly, frozen ownership, identity/name/transform rejection.

## AX-APP-238/239 — Asset-to-World selection bridge

AX-APP-238 installs or clears one borrowed asset-selection publisher on a live Asset
Library. User selection publishes only stable asset ID and display name—never bytes,
thumbnail or residency ownership. AX-APP-239 validates and copies those two strings
into a live prefab-placement draft. Main composition binds them directly, so selecting
an imported model prepares ordinary placement without loading or duplicating it.
