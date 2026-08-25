# Connection and round trip

## Preflight

- Inspect the selected Asset in Axiom and copy its stable Asset ID.
- Confirm whether the task is create, edit, reimport, or source handoff.
- Confirm Blender installation, exact version/build, Axiom extension version, protocol compatibility, expected Asset generation, task expiry, allowed operation, and output location.
- Supported production lanes must be explicitly qualified. An installed executable or open port alone is not readiness.

## Connected workflow

1. Open the reviewed source or clean task scene through Axiom.
2. Inspect scene, objects, dependencies, dimensions, transforms, custom properties and current validation before mutation.
3. Perform only the requested content operation.
4. Run the Axiom extension's validation and correct blocking findings.
5. Export with the task recipe. Preserve custom properties as glTF extras and include required dependency closure.
6. In Axiom, review source/result identity, visual preview, semantic changes, affected usages, validation, budgets and fallback behavior.
7. Publish the exact reviewed candidate or reject it. Place an Asset into a Scene with a separate Scene command.

Use `tools/blender/call_blender_mcp.py` only when the configured bridge is available. Start with read-only scene/object inspection. `execute_blender_code` is powerful and must remain task-scoped, bounded, and free of arbitrary filesystem/network access.

## Failure behavior

On disconnect, timeout, crash, partial export, invalid identity, stale generation, or ambiguous result: stop, retain the previous published Asset, quarantine the candidate, and report the next safe action. Never repeat a mutating task unless Axiom issues a new one-use task after reconciling the prior outcome.

## Offline handoff

When no connected bridge is available, export an Axiom handoff package containing the stable IDs, source/dependency bytes, units and axes, license/provenance, required operations, explicit export recipe, expected outputs, Problems, and size limits. The returned package enters the same staged review as a connected result. A filename, timestamp, email attachment, or `.blend` file is not identity or publication authority.
