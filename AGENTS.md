# Working on games with Axiom

Read this file before changing an Axiom game or engine code. Axiom has two faces: creators use a simple editor; agents use strict, validated command and function boundaries. Never bypass those boundaries by editing runtime state or generated output directly.

## Start here

1. For ordinary game authoring, begin with the high-level `axiomAgent` facade: call `summary()`, search task commands, then invoke the selected command. Use stable typed IDs returned by the summary and resource inspectors.
2. Run `npm run catalog:validated:verify` only when the high-level facade cannot provide the required behavior or you are changing engine capability. If verification fails, stop and follow the governed recovery or publication workflow; do not regenerate the catalog as a setup step.
3. Read `Documentation/CREATING_A_GAME_WITH_AXIOM.md` for the end-to-end game workflow.
4. Read `Documentation/VALIDATED_FUNCTION_WORKFLOW.md` before adding engine behavior.
5. Read `Documentation/DOMAIN_OWNERSHIP_MATRIX.md` before deciding where behavior belongs. Asset work also requires `Documentation/ASSET_WORKSPACE_SPECIFICATION.md`.
6. Read the relevant specification linked by the chosen catalog entry.

The browser workbench exposes `axiomAgent.summary()`, `axiomAgent.nextActions()`, `axiomAgent.find(query, limit)`, `axiomAgent.search(query, limit)` and `axiomAgent.invoke(commandId)`. These are the ordinary authoring entry points. The full validated-function catalog is the engine-contributor backend, not the first interface for creating a game.
6. Run the smallest focused tests while working, then `npm run check:core` before declaring engine work complete.

If discovery and approved composition cannot satisfy the requested game outcome, follow `Documentation/CAPABILITY_REQUEST_SPECIFICATION.md`. Create a durable request, keep candidate code isolated, and use an honest fallback until independent approval and adoption. Never copy the candidate into the game to bypass review.

## The four authoring domains

Every authored change has one primary home. Use the creator's workflow, not the engine's implementation folders:

- **Game:** player experience, rules, input, objectives, events, AI, physics policy, HUD, audio, scene flow, Play, and Build.
- **Scene:** scene list, entities, components, transforms, cameras, lighting, environment, terrain, navigation, and placed prefabs.
- **Asset:** source files, import recipes, models, materials, textures, audio, rigs, animation, derived products, and dependencies.
- **Data:** schemas, tables, items, stats, localization, campaign flags, save profiles, and durable references.

Project is the container around these domains. Kernel, renderer, platform, and diagnostics are internal capabilities, not additional authoring domains.

## Hard rules

- Reuse a validated function or validated command before proposing a new one.
- Production may import only functions marked `APPROVED` in `Documentation/APPROVED_FUNCTIONS.md`.
- Do not deep-link mutable state across domains. Cross-domain links use stable typed IDs and queries.
- UI actions and agent actions must call the same validated command boundary and produce the same receipt.
- Authoring documents are durable truth. Runtime projections, thumbnails, caches, and exports are reproducible derivatives.
- Play runs in an isolated fork. Runtime changes return to authoring only through an explicit reviewed apply operation.
- Never silently mutate imported source bytes, break references, update a performance baseline, or publish a partial transaction.
- Generated standalone games must run without the Axiom editor. Do not make exported games read editor-only state.
- Names are presentation; stable typed IDs are identity. Asset IDs and Data IDs must remain visible and copyable in their editors, and reimport or rename must not change them.
- `.axiom2` is the only writable portable Project authority. Legacy `.axiom` is migration input only; never save, autosave, recover, or export a v2-backed Project as `.axiom`.
- Approval and Project adoption never authorize an automatic retry. Re-preview the originating command against current revisions and require the creator's explicit reviewed resume.

## Adding engine capability

Use this sequence: **discover → research → contract → experiment → verify → validate → adopt**.

Stop if the catalog already provides the behavior. A new candidate needs a contract, failure policy, ownership and allocation rules, compatibility/fallback plan, representative tests, and a performance budget before it enters production. Hot-path candidates also need an A/B benchmark against the current baseline. Failed candidates stay in `experiments/`; they are evidence, not production dependencies.

Treat a game's missing behavior, the shared engine request, a published release, and a Project adoption as four separate records. Before creating a request, search approved capabilities and compatible open, rejected, replaced, or retired requests. Link the Project requirement to a compatible request when possible; if likely semantics overlap, record why the work must merge or remain distinct. Never overwrite a failed gate or benchmark attempt, relabel a candidate as approved, or infer approval from a filename, status card, or receipt text.

After publication, preview exact adoption into each Project independently. Adoption pins the release contract, version, artifacts, evidence and dependency closure; it does not run the blocked game command. Return to the originating Project requirement, refresh every revision and stable target, create a new preview, and require explicit reviewed retry. Upgrades, downgrades, replacements, unadoption, deprecation, suspension, revocation and retirement use the same preview/receipt/recovery discipline and never silently rewrite Project locks.

## Blender

Prefer the governed Blender bridge for mesh creation, scene assembly, rigging, skinning, and authored animation. Preserve stable Axiom IDs and import recipes during round trips. If Blender is unavailable, use direct GLB/glTF import, primitives/blockout tools, material overrides, collider generation, rig mapping, and clip metadata editors. Do not claim that fallback tools provide sculpting, weight painting, or full keyframe authoring.

For game-content work, use `Skills/axiom-blender-authoring/SKILL.md`. For engine work on discovery, transport, task/result schemas, the extension, recovery, or publication adapters, use `Skills/axiom-blender-bridge-development/SKILL.md`. Do not use the bridge-development skill for ordinary asset authoring.

## Definition of done

A change is complete only when its authored document round-trips, Play isolation remains intact, validation explains failures in plain language, relevant performance budgets pass, and standalone output still builds reproducibly. UI changes must remain keyboard operable and expose errors through the Problems surface.
