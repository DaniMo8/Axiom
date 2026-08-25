# Axiom rewrite migration notes

Status: Current compatibility policy  
Updated: 2026-08-26

## Creator terminology

Axiom exposes four authoring domains: **Game**, **Scene**, **Asset**, and **Data**. Older documents and internal TypeScript names may say `World` where they describe the Scene implementation layer. That word is not a fifth workspace and must not appear as a new creator-facing destination. New UI, guides, routes, and commands use Scene terminology.

Workbench layout route v3 serializes `scene`. Layout v1/v2 records containing `world` remain readable and are projected to the same Scene workspace; saving the layout writes v3 and does not emit the legacy route again.

## Project files

- `.axiom2` is the only writable portable Project format.
- Legacy `.axiom` files are migration input only. Opening one creates a reviewed v2 projection; Save never overwrites or emits the legacy format.
- Stable Game, Scene, Asset, and Data IDs survive migration. Names remain editable presentation.
- Generated runtime data, caches, thumbnails, bakes, Play state, and standalone output are rebuilt derivatives, not migration authority.

Migration adapters remain supported while a declared legacy source is accepted. They may be removed only after that source is retired, its final golden corpus passes, and the removal has an impact report. Compatibility aliases must delegate to the current validated boundary and must never become a second writer.

## Games and standalone output

Reopen the migrated Project, review Problems and dependency closure, run Play, then build again. Do not copy an old generated output directory into the Project. Standalone builds include only the reachable runtime closure and remain independent of the editor.

## Capabilities

Old Project capability locks do not silently upgrade. Search the approved catalog, preview exact adoption, review changed effects, adopt the selected release, then explicitly retry the original authoring action. Phase 3 evidence upgrades preserve historical records and never infer unavailable historical equality.

## Recovery

Do not delete superseded source or research to solve a migration failure. Record it in the recoverable archive with its original path, byte count, and digest, then use `npm run archive:verify`. Restore only through the manifest-authorized no-overwrite workflow.
