# Unity and Unreal editor workflow research

Date: 2026-08-23  
Purpose: Axiom rewrite workflow evidence

## Observed common grammar

Unity and Unreal converge on a stable editor grammar: a hierarchy/outliner for objects in the current scene, a central scene/level viewport, a selection-sensitive inspector/details panel, a project/content browser for assets, explicit Play controls, and a console/problems surface. Unreal additionally makes asset search, filters, thumbnails, folders, collections, drag-and-drop, and multiple dockable browsers central to content work.

This grammar is valuable because selection has one meaning across hierarchy, viewport, and inspector. It should be retained in Axiom's Scene workspace. The asset browser should adopt search, filter chips, thumbnails/list views, dependency visibility, drag-to-scene, import/reimport status, favorites, and trash without copying Unreal's menu density.

## Axiom decision

Axiom uses four task workspaces in creator order: **Game, Scene, Asset, Data**. World is renamed Scene because terrain, environment, lighting, navigation, and partitioning are scene concerns. Project is global chrome rather than another workspace.

The persistent shell contains project/scene identity, save state, undo/redo, command search, Play, and Build. Each workspace supplies a context browser, a focused main editor, and a selection-sensitive inspector. Problems, runtime watch, imports, and performance share a bottom drawer. Raw IDs, JSON, authority state, and numerical diagnostics move behind Advanced/Diagnostics disclosure.

Unlike a traditional editor-only API, every visible Axiom action maps to the same validated command available to agents. Unlike implicit Play mutation, Axiom retains isolated Play forks and explicit review/apply. Unlike an editor-bound package, the build target is a reproducible game runtime with reopenable authored source.

## Primary sources consulted

- Epic Games, Unreal Editor Interface: https://dev.epicgames.com/documentation/unreal-engine/unreal-editor-interface
- Epic Games, Content Browser Interface: https://dev.epicgames.com/documentation/unreal-engine/content-browser-interface-in-unreal-engine
- Epic Games, Outliner: https://dev.epicgames.com/documentation/en-us/unreal-engine/outliner-in-unreal-engine
- Epic Games, Unity to Unreal Engine Overview: https://dev.epicgames.com/documentation/en-us/unreal-engine/unity-to-unreal-engine-overview
- Epic Games, FBX Content Pipeline: https://dev.epicgames.com/documentation/unreal-engine/fbx-content-pipeline

