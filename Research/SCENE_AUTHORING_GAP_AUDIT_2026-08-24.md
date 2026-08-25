# Scene authoring gap audit

Status: current-state audit and sequencing recommendation; not approval evidence

## Domain placement

| Concern | Scene owns | Other owner | Current finding |
|---|---|---|---|
| Asset placement | Placed Entity, transform, component instance and overrides | Asset owns reusable definition/source/products | Model/prefab vertical slice is approved; Audio/VFX authoring is approved but runtime projection/materializers remain incomplete. Drag/drop, broader typed adapters, Undo/receipt UX and browser evidence remain. |
| Cameras | Camera Entity, transform, projection, clipping and default placement | Game owns activation, follow/FPS/orbit behavior, blends and cinematics; Asset may own rig presets/LUTs | Camera records and shot/rig/runtime utilities exist. The missing rewrite workflow is a unified Scene camera editor and compiled Game-behavior + stable Scene-camera-ID activation proof. |
| Lighting | Light Entities, environment, probes, fog and authored shadow settings | Game owns time/weather/quality policy; Asset owns HDRI/cookies/bakes | Scene light authority and workspace commits exist. The missing workflow is a creator editor plus proof that quality degradation never rewrites authored values and bake products remain derived Assets. |
| Physics | Body/collider/joint/trigger placement and instance overrides | Game owns solver/gravity/collision policy; Asset owns hulls/collision mesh/physical material; Data may tune responses | Broad runtime physics and Scene binding exist. The rewrite still lacks complete creator component editors and a four-owner round-trip/Play/standalone proof. |
| Particles/VFX | Placed emitter, transform, bounds and overrides | Asset owns effect/emitter/material/texture; Game owns triggers, authoritative/cosmetic and accessibility/quality policy | Cosmetic particle runtime and typed VFX placement authoring exist. Media projection is experimental; multi-emitter materialization and packaging remain. Cosmetic output must remain unable to emit authoritative gameplay/physics receipts. |
| Navigation/walkable areas | Bounds, included/excluded surfaces, modifiers, obstacles, links and tile provenance | Game owns profiles, requests, following, avoidance and goals; Data owns area costs; Asset owns immutable derived nav bytes | Approved grid compilers and runtime mesh/query owners exist, but the durable intent-to-product boundary was missing. NAVINT01 now supplies an isolated experimental bake-plan candidate. |
| Automated pathing | Only the placed traversal intent and stable references used by a request | Game/AI owns path request, route selection, following, replanning and avoidance | Do not put automated path behavior in the Scene workspace. Scene provides a valid derived product; Game behavior chooses and consumes it. |

## Selected gap and evidence

`AX-REQ-20260824-NAVINT01` was created after searching the approved catalog and all existing
capability requests. It progressed through researched, contracted and experimental states only.
The candidate canonicalizes the complete Scene/geometry/physics/Game-profile/Data-cost input into
an immutable plan and derived product key. Four focused tests pass, experiment typechecking passes,
experiment classification passes, and governance passes. No benchmark, full candidate gates,
independent verification, approval, publication or adoption exists.

Exact current artifact hashes:

- implementation: `3bb2f681fdf627685bb1e7fa3dbf60fac1f993c82aaeb5e8ea1af33d0936f3e0`
- focused test: `4b052ba714ad44f02a890c3690c84afdf9520d0a28af53d39a0c54b9bfbd53a5`
- specification: `42744df1ae6bf899678d69fdffafb684b69e4e8c14a2e964143ba07f09088eed`
- candidate manifest: `65cb71b15745bb2cc9cd670a71568734544f46327f80208b8eea65c2380d2dba`
- primary-source research: `dd0f225d8ac0cb5719fd88ea37be158b1ca3949aa3c5cac577d9a0928be6bde5`

## Required next evidence

Before NAVINT01 can become verified, create a governed candidate gate plan and add:

1. A 10,000-intent benchmark against the 250 ms cold budget and an adversarial 100,000-intent
   capacity run. This is verification evidence, not a hot-path A/B requirement.
2. Round-trip fixtures proving all five intent kinds and stable IDs survive Scene v2 Save/Open.
3. A stale-product matrix changing each Scene revision, geometry hash, physics hash, Game profile
   hash and Data table fence independently.
4. Play/standalone tests proving a missing or mismatched product blocks pathing explicitly and never
   falls back to another Scene/profile product.
5. A separately requested baker/publisher after this plan contract stabilizes. It must publish
   immutable derived bytes through Asset authority and record toolchain/output hashes.
6. Accessible Scene UI evidence for Add Bounds, Paint/Volume intent, Modifier, Obstacle, Link,
   Bake/Rebake, stale status, Problems, keyboard placement/editing, Copy IDs and Undo receipts.

Independent review must decide whether disabled intent fields belong in the product key (the
candidate currently includes them to make every authored value authoritative) and whether Data
area-cost values should key the bake itself or only the later path query. Do not publish until that
choice is tested against the chosen baker.

