# Axiom 3D Engine

Axiom is a dependency-free, local-first browser 3D engine and authoring workbench
written in TypeScript. It is specification-driven, supports visual and agent-based
authoring through the same validated boundaries, and remains under active product
development according to `TODO.md`.

Production code may call only functions whose contracts and verification evidence
appear in `Documentation/APPROVED_FUNCTIONS.md`. Runtime libraries are forbidden;
resources have explicit owners and destruction paths; unsupported capabilities
degrade deliberately or stop with a useful diagnostic.

## Open Axiom

- Double-click `axiom-standalone.html` for the single-file offline engine. It does
  not require a server.
- Double-click `OPEN_ENGINE.cmd` for development. It builds the TypeScript, starts
  the local server, and opens `http://127.0.0.1:4173/`.
- Do not double-click `index.html`; its external modules and resources require an
  HTTP origin. Use the standalone for direct-file operation.

New and Open use the retained embedded default when no external asset authority is
available. Save uses the native Save As picker where supported and otherwise uses
the browser Downloads fallback. Choose `projects/` in the picker to keep portable
`.axiom` projects beside the engine; browser security prevents silent writes there.

## Current capabilities

The engine includes validated glTF/GLB scenes, materials and animation; scene graph,
visibility, picking, editor transforms and project persistence; asset catalog and
non-destructive animation overrides; stats, triggers, objectives, scene flow,
AI/navigation and deterministic physics; terrain, weather, particles, water, sand,
grass, visual-quality governance, audio, semantic input/accessibility foundations,
bounded workers/extensions, diagnostics, canonical command staging and reproducible
transactional standalone export.

The retired animation and human test GLBs, plus the retained
`assets/checker-plane.gltf`, are governed regression
fixtures rather than mandatory embedded startup content.

Start with `Documentation/PROJECT_SPECIFICATION.md` and
`Documentation/HOW_TO_USE_AXIOM.md`. Agents creating games must read `AGENTS.md`
and `Documentation/CREATING_A_GAME_WITH_AXIOM.md`; engine contributors must also
follow `Documentation/VALIDATED_FUNCTION_WORKFLOW.md` and
`Documentation/DOMAIN_OWNERSHIP_MATRIX.md`. The editor rewrite is defined by
`Documentation/AXIOM_WORKSPACES_DESIGN.md`, with the detailed library/editor contract
in `Documentation/ASSET_WORKSPACE_SPECIFICATION.md`. Refresh the workflow-sorted
function catalog with `npm run catalog:validated`. `TODO.md` is the authoritative
active product roadmap.
