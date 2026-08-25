# Axiom architecture

Status: Current rewrite architecture  
Version: 4.0.0-draft  
Updated: 2026-08-24

## Product boundary

Axiom has one durable Project container and exactly four creator-facing authoring
workspaces: **Game**, **Scene**, **Asset**, and **Data**. Kernel, renderer,
platform, diagnostics, import pipelines, caches, and compilers are internal
capabilities; they are never presented as extra authoring domains.

Creators and agents share one command system. A UI gesture and its agent command
must invoke the same validated boundary, validate the same expected revisions,
and return the same immutable receipt. Neither surface edits runtime state,
generated output, or another domain's document directly.

## Authoring dependency direction

Project is the transactional container around the four domains. Durable typed
references follow this direction:

1. Asset and Data documents are roots.
2. Scene documents may reference Asset and Data IDs.
3. Game documents may reference Scene, Asset, and Data IDs.
4. Cross-domain mutation is coordinated by Project prepare, validate, commit,
   and rollback commands; documents never retain another owner's mutable state.

Every durable resource has a stable typed external ID. Dense indices and
generation handles are runtime-private. Authoring documents are canonical truth;
thumbnails, imported projections, navigation products, bakes, caches, compiled
game IR, and standalone builds are reproducible derivatives.

## Capability dependency direction

Internal implementation layers may depend only downward:

1. `core`: validation, results, ownership, handles, memory accounting
2. `math`: caller-owned scalar/vector/matrix operations
3. `platform`: time, files, canvas, input, lifecycle, capability discovery
4. `data` and `assets`: canonical authoring roots and derived-product contracts
5. `world`/Scene services: entities, transforms, cameras, lighting, terrain,
   navigation, physics instances, and placed Asset references
6. `game`: input, rules, AI, objectives, events, HUD, audio policy, and flow
7. `gpu`, `audio`, `physics`, and other runtime materializers
8. `render` and presentation projections
9. `app`: creator UI composition through approved domain facades

Circular imports, deep production imports, and mutable cross-domain links are
prohibited. Rendering and cosmetic VFX may consume immutable snapshots and
bounded events but may not mutate or feed authoritative gameplay.

## Validated capability lifecycle

Production imports only `APPROVED` capabilities exposed by generated public
facades. When a game-building agent cannot compose an approved capability it
records a revision-fenced Project requirement and follows:

**discover → research → contract → experiment → verify → independently approve
→ publish → exact Project adopt → reviewed retry**

Candidates remain isolated from games, Play, builds, and production imports.
Verification binds representative tests, failure/rollback behavior,
compatibility/fallback behavior, evidence hashes, and the declared performance
budget. Hot-path candidates require an A/B benchmark. Failed candidates remain
experimental evidence. Approval without publication or Project adoption grants
no execution authority, and adoption never silently replays a consequential
command.

## Project, Play, and standalone authority

Portable Save/checkpoint authority is Project manifest v2 in `.axiom2` source
packages. It owns the four domain roots, sorted blob inventory, build settings,
migration provenance, exact capability locks, journal, and recovery metadata.
Legacy `.axiom` input is migration-only and must never be emitted by a v2-backed
workspace.

Play compiles a reachable, data-only runtime input into an isolated fork. Stop
discards runtime mutations. A runtime observation can return to authoring only
through an explicit reviewed apply command.

Build compiles only reachable Game, Scene, Asset, and Data documents plus their
exact approved capability locks into editor-independent game IR. Standalone
projects run without Axiom, editor DOM, authoring sessions, project-storage
owners, or implicit network access. Reopenable source is packaged separately
from disposable output.

## Runtime ownership and frame model

Runtime systems own compiled dense stores, physics state, GPU/audio resources,
and transient caches. Every resource has one owner and an exact idempotent close
path. Pools grow only at documented safe points; hot paths obey their allocation
and latency contracts.

Authoritative simulation advances on bounded fixed ticks. Rendering consumes
matching immutable/interpolated generations, rebuilds only invalid projections,
and never invents simulation time. Context loss may rebuild renderer resources
or lower quality without changing authored or authoritative simulation state.

## Asset and Blender boundary

Asset documents own stable Asset IDs, source provenance, import recipes,
materials, models, audio, rigs, clips, physics products, VFX definitions,
prefabs, dependencies, and validated generations. Imported source bytes are
never silently mutated.

The governed Blender bridge is preferred for mesh editing, scene assembly,
rigging, skinning, and authored animation. Round trips preserve Axiom IDs and
recipes. When Blender is unavailable, Axiom supports direct GLB/glTF import,
primitives/blockout, material overrides, collider generation, rig mapping, and
clip metadata; it does not claim sculpting, weight painting, or full keyframe
authoring.

## Completion evidence

A change is complete only when canonical documents round-trip, the UI and agent
paths share one receipt boundary, validation failures are actionable, relevant
budgets and accessibility checks pass, Play isolation is preserved, and the
standalone output remains reproducible. `../TODO.md` is the authoritative list
of unfinished rewrite acceptance gates.
