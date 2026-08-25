# Axiom workspace design

Status: Approved rewrite direction  
Version: 1.0.0

## Shared shell

Every workspace uses one persistent frame: project and scene breadcrumb, save state, Undo/Redo, global search, Play and Build on top; Game, Scene, Asset and Data on the activity rail; a contextual browser, focused editor or viewport, and selection Inspector in the centre; Problems, Console, Runtime Watch, Imports and Performance in a bottom drawer.

Every selected resource presents its human name first and its stable ID immediately below, with **Copy ID**, validation state, resource type, Find Usages, and Locate. Names and folders may change without changing IDs. Users choose references with searchable pickers rather than pasting IDs, while IDs remain visible for precise user-agent communication.

## Game workspace

The Game overview answers: can the game be played, what is missing, and can it ship? It contains Play Current Scene, Play From Start, start-scene selection, readiness blockers, recent resources, quality target, last standalone build, and a short setup checklist.

Its browser routes to Game Flow, Player & Controls, Objectives, Events & Triggers, AI Behaviours, Combat, Physics Rules, HUD, Audio, Cinematics, Build & Export, and Project Settings. Global physics and navigation-agent policies live here; concrete bodies and walkable geometry do not.

Game Flow uses an accessible graph/list pairing. Scene nodes show thumbnail, Scene ID, start marker, and validation. Connections expose conditions, transition/loading policy, and rollback. Play simulation may start from a selected node without mutating authored state.

## Scene workspace

The browser combines project scenes and the active scene hierarchy. Search and filter cover name, layer, collection, component, hidden, locked, and warnings. One Add menu creates entities, children, prefabs, cameras, lights, audio sources, VFX, trigger volumes, navigation areas, and generators.

The viewport supplies Select/Move/Rotate/Scale, local/world, pivot, snapping, terrain and navigation paint modes, camera/shading/lighting/debug views, frame selection, and clear overlays for Play, isolate, painting, safe frame, and performance warnings.

Dragging a compatible Asset into the viewport creates a ghost placement with surface snap, rotation, bounds, and cancel. Commit is one undoable validated placement transaction. Keyboard users receive **Place in Active Scene**.

The Inspector shows Entity ID with Copy, scene breadcrumb, prefab/source link, validation, Transform first, then Render, Collider, Rigid Body, gameplay, Audio, VFX, Navigation, and other components. Component cards support reset, copy/paste, removal, documentation, and inline validation.

Specialized Scene documents are Lighting, Cameras, Physics Debug, Navigation, Terrain, Environment, Generators, and Streaming. Navigation provides Generate, Paint Walkable, Paint Cost, Block Area, Add Link, Rebuild Dirty, and Test Path. Authored walkability remains separate from generated nav output.

## Asset workspace

`Documentation/ASSET_WORKSPACE_SPECIFICATION.md` is the detailed authority. The workspace uses a folder/collection pane, searchable grid or list, preview/Inspector, and a dependency/import/problems drawer. It owns reusable source and derived content, not placed instances.

## Data workspace

The browser contains Schemas, Tables, Items, Equipment, Stats, Campaign Flags, Save Profiles, Localization, Narrative, Derived Values, Runtime Watch, and References. Collections use tables, records use forms, relationship-heavy content uses graphs, and localization uses a translation matrix.

Data IDs follow the same visible identity pattern as Asset IDs. Reference fields always use typed pickers. Schema deletion or type changes require an affected-record and save-compatibility report plus a valid migration or explicit safe fallback.

