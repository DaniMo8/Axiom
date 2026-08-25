# Documentation index

- [Snowboarding demo authoring](SNOWBOARDING_DEMO_AUTHORING.md) — powder trails, timed trick scoring, weather, finish flow and programmer feedback.
- [Typed lane race and swimming conformance](TYPED_LANE_RACE_SPECIFICATIONS.md) — reusable selection, text cadence, race flow, actual model loading, motion roles and aquatic presentation.
- [Swimming programmer feedback](archive/historical/SWIMMING_PROGRAMMER_FEEDBACK_2026-08-20.json) — archived machine-readable requirements discovered while rebuilding the race.
- [Playable demo catalogue](PLAYABLE_DEMO_CATALOGUE_SPECIFICATION.md) — home-screen discovery, shared launch receipts and lifecycle rules.

Historical four-template acceptance evidence: `Documentation/archive/historical/DEMO_REBUILD_FINAL_ACCEPTANCE_2026-08-14.json`.

Status: CANONICAL ROUTING INDEX  
Updated: 2026-08-20

## Read these first

- `PROJECT_SPECIFICATION.md` — authoritative product, architecture, usability,
  ownership, compatibility, and completion requirements.
- `GAMEPLAY_DATA_DOMAIN_SPECIFICATIONS.md` — generic stats, inventory, equipment,
  progression and flag mappings for human and automation workflows.
- `HOW_TO_USE_AXIOM.md` — practical human workflow for Hub, projects, and the four
  authoring domains.
- `AGENT_AUTHORING_GUIDE.md` — specification-first repository and in-engine
  automation workflow.
- `CREATING_A_GAME_WITH_AXIOM.md` — four-domain game creation, validation,
  Play-review, Blender fallback and standalone workflow for agents.
- `AXIOM_WORKSPACES_DESIGN.md` — shared shell and detailed Game, Scene, Asset and
  Data editor information architecture.
- `ASSET_WORKSPACE_SPECIFICATION.md` — Asset library, visible stable Asset IDs,
  import/reimport, specialized editors, dependencies, placement and Blender flow.
- `DOMAIN_OWNERSHIP_MATRIX.md` — authoritative placement of particles, physics,
  cameras, lighting, navigation and cross-domain transactions.
- `VALIDATED_FUNCTION_WORKFLOW.md` — function discovery and promotion gates.
- `CURRENT_UI_GUIDE.md` — exact current controls, command search, persistence,
  safe-editing cues, and responsive behavior.
- `PLAYABLE_DEMO_CATALOGUE_SPECIFICATION.md` — generic home-screen demo discovery,
  launcher, accessibility, and receipt contract.
- `HOW_TO_ADD_AND_RUN_DEMOS.md` — shortest human and agent workflows for playable demos.
- `DEMO_CONFORMANCE_GUIDE.md` — required build/save/reopen/play/debug acceptance
  workflow for the FPS, RTS, RPG, and ten-pin projects.
- `PROJECT_READINESS_AUTHORITY_MAP.md` — exact validator/source routing for every
  Project Readiness finding family.
- `ACCESSIBILITY_CERTIFICATION.json` — machine-readable local, browser-blocked and
  external physical-device evidence; pending targets are never reported as passes.
- `ACCESSIBILITY_AUDIT_API.md` — callable structured browser audit for keyboard,
  labels, statuses, touch sizing/action, gamepad API and reduced-motion evidence.
- `ENGINE_CHARTER.md` — governance and approval lifecycle.
- `ARCHITECTURE.md` — current production architecture and frame model.
- `MIGRATION_NOTES.md` — rewrite terminology, Project, capability, standalone and recovery compatibility policy.
- `RELEASE_CLEANUP_AUDIT.md` — exact completed cleanup foundations and remaining release blockers.
- `RELEASE_ACCEPTANCE_REPORT.md` — canonical full-release gate and honest current acceptance status.
- `PERFORMANCE_BUDGETS.md` — active CPU/GPU/memory budgets.
- `COMPATIBILITY_MATRIX.md` — browser/device, standalone, and security-header evidence.
- `APPROVED_FUNCTIONS.md` — only callable approved export registry.
- `INTERNAL_FUNCTION_CONTRACTS.md` — private helper/callback contracts.
- `TESTING_AND_APPROVAL.md` — required verification policy.
- `COMPLETED_MILESTONES.md` — consolidated completed-work summary.
- `PENDING_FUNCTIONS.md` — intentionally excluded functions and external-only state.
- Root `../Archive/2026-08-23/README.md` — executed recoverable archive inventory
  and retained-operational rationale.
- Root `../TODO.md` — ordered execution roadmap.
- `GAME_DATA_SPECIFICATIONS.md` — approved AX-DAT-001–022 and
  AX-APP-074–084 authoritative stats, modifiers, inventory, blackboard,
  transaction, project persistence, isolated Play, and Stats UI contracts.
- `TRIGGER_OBJECTIVE_SPECIFICATIONS.md` — approved trigger, objective,
  causal-trace, project-persistence, coordinator and UI contracts.
- `MAINTAINABILITY_SPECIFICATIONS.md` — approved Milestone 19 cleanup
  contracts and closure evidence.
- `PROJECT_PERSISTENCE_SPECIFICATIONS.md` — approved AX-PRJ-001–030
  and AX-APP-023–024 project identity, persistence, portable-file, workspace, and
  editor integration; only rebuilt direct-file chosen-location Save/reopen
  certification remains after hosted New/Open and embedded reload gates passed.
- `EDITOR_SPECIFICATIONS.md` — approved tested hierarchy projection
  and page-granular Play-isolation foundations plus completed production integration.
- `ASSET_PIPELINE_SPECIFICATIONS.md` — approved catalog, import,
  residency, thumbnail, rig/animation override, live evaluation, and export contracts.
- `ENTITY_SPATIAL_SPECIFICATIONS.md` — production entity binding,
  balanced spatial visibility, render ordering, rigid picking, instancing and outline.
- `PORTAL_VISIBILITY_SPECIFICATIONS.md` — approved portal foundations
  and production scene configuration/lifecycle contracts.
- `DEMO_PROJECT_READINESS_SPECIFICATIONS.md` — approved generic structural
  readiness validator plus ordinary authored FPS and RTS acceptance fixtures.
- `AUTHORED_SEMANTIC_INPUT_MAP_SPECIFICATIONS.md` — approved readable saved
  action-map compilation into the generic fixed-tick semantic input resolver.
- `UNIT_COMMAND_FORMATION_SPECIFICATIONS.md` — approved stable-ID multi-selection,
  move-command validation and deterministic line/grid/wedge destination planning.
- `STABLE_SCENE_SELECTION_SPECIFICATIONS.md` — approved transient picking-source
  to stable entity-ID replace/add/toggle selection adapter.
- `COMBAT_HIT_EFFECT_SPECIFICATIONS.md` — approved resolved-hit composition into
  bounded generic damage effects and objective/event signals.
- `COMBAT_EXECUTION_BRIDGE_SPECIFICATIONS.md` — approved candidate-first combat
  health commit, authored event routing and immutable HUD-value handoff.
- `RESOURCE_PRODUCTION_QUEUE_SPECIFICATIONS.md` — approved immutable resource
  reservation, production queue, bounded completion and deferral foundations.
- `FOG_MINIMAP_PROJECTION_SPECIFICATIONS.md` — approved persistent fog-grid and
  fog-governed normalized minimap-contact projection foundations.
- `RUNTIME_COMMAND_CONSUMER_SPECIFICATIONS.md` — approved navigation locomotion,
  production spawn-batch and simulation-to-UI status projection consumers.
- `RUNTIME_GAMEPLAY_COORDINATOR_SPECIFICATIONS.md` — approved generic gameplay
  frame orchestration and atomic production-spawn publication into World authority.
- `PROJECT_TEMPLATE_COMPOSER_SPECIFICATIONS.md` — approved generic structural and
  capability validation for UI-facing ordinary-content project templates.
- `CONTROLLER_INTENT_SPECIFICATIONS.md` — approved authored semantic-input to
  camera-relative movement, look, jump and interaction intent composition.
- `PLAY_CONTROLLER_OWNER_SPECIFICATIONS.md` — approved isolated semantic-input,
  camera-intent and physics-character runtime owner and stepping contract.
- `CONTROLLER_PLAY_AUTHORING_SPECIFICATIONS.md` — approved visible controller
  configuration and truthful isolated-Play lifecycle status projection.

## Current audit

- `AUDIT.md` — current authoritative repository conformance audit.
- `RPG_BOWLING_CONFORMANCE_BUILD_GUIDE.md` — exact ordinary-UI workflow and current
  RPG/bowling Save/Open/Play blockers.

## Archive

All detailed completed milestone specifications and evidence live under
`archive/completed/`. Superseded, rejected, and dated audit snapshots live under
`archive/historical/`. See `archive/README.md` before interpreting either group.

Archived files preserve traceability but never override canonical status.

## Research

Files under root `Research/` are current design inputs only and approve no
functions. Completed experiments and superseded reports are separately archived.
Start with `../Research/INDEX.md` and `../Research/FUTURE_SYSTEMS_RESEARCH_PROGRAM.md`.
# Axiom + Blender

- `AXIOM-BLENDER-POOL-WORKBENCH.md` — detailed pool scene, navigation and first interchange proof.
- `AXIOM_BLENDER_BRIDGE_SPECIFICATION.md` — production workflow, CC0 character, validation, budgets and incremental patch receipts.
