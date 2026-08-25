# indoor prefab integration research

Status: RESEARCH COMPLETE — IMPLEMENTATION NOT STARTED  
Updated: 2026-08-07

## Problem boundary

AX-GEN-008 persists verified room anchors, portals, navigation, and prefab source
references, but it intentionally does not expand prefab-local hierarchies. Production
adoption requires one failure-atomic compiler from those room anchors and authentic
AX-ENT-009 nested-prefab plans into a complete authoring entity set.

## Primary and comparative evidence

- Khronos glTF 2.0 requires node hierarchies to be disjoint strict trees and permits
  one mesh to be instantiated by multiple transformed nodes. Axiom retains this split:
  immutable asset/template data is shared; transforms and durable instance identity are
  per scene instance.
- Godot `PackedScene` separates loading from hierarchy instantiation and saves only
  nodes owned by the packed scene. Axiom adopts the ownership boundary but requires an
  explicit immutable result instead of callbacks that mutate a live tree.
- Unity nested prefabs retain links to their own assets and record per-instance
  overrides. Axiom's existing AX-ENT-009–012 plan already preserves prefab/local
  provenance and consumes explicit ordered overrides.

Sources: Khronos glTF 2.0 Scenes/Nodes and Instantiation; Godot 4.5 PackedScene and
scene-instance documentation; Unity current Prefab introduction.

## Competing designs

1. Expand and persist every prefab child as an independent scene entity. This makes
   arbitrary authoring simple but duplicates hierarchy, transform, and component data.
2. Persist only a room anchor plus prefab source and regenerate child IDs from a hash.
   This minimizes bytes, but source-key changes, local-key deletion, collision policy,
   and reference repair become implicit migrations. Rejected until a versioned rebase
   protocol exists.
3. Persist the room anchor, prefab source, explicit ordered local-key→UUID mappings,
   and sparse overrides; compile a full immutable descriptor set only when opening or
   entering Play mode. Selected. It preserves durable references while sharing source
   data and makes stale mappings explicit.

## Novel implementation decisions

- **Two-level identity:** room UUIDs are durable authoring anchors and portal-room
  identities; child UUIDs belong to prefab occurrence keys. Moving a room never
  rewrites its prefab-local mappings.
- **All-or-nothing publication:** descriptors are built in private columns and checked
  for global UUID uniqueness, parent closure, finite coordinates, count, and byte
  limits before an opaque owner is published.
- **Transform factoring:** room translation exists only on the anchor. Child template
  translations remain local, preventing duplicated world transforms and allowing one
  room move to remain O(1) authoring data.
- **Cold compile/hot reuse:** expansion never runs in the frame loop. The result is
  retained for editor hierarchy/runtime compilation and released explicitly.
- **Mismatch ledger:** every unused, missing, duplicate, or stale mapping is a hard
  failure. Silent best-effort repair is forbidden because it can retarget gameplay
  references.

## Bounds and rejection gates

- 1..128 room anchors; 1..256 distinct prefab plans; at most 100,000 total
  room-anchor plus expanded-child descriptors; maximum dependency depth remains
  AX-ENT-009's 64.
- Maximum owned descriptor/mapping text and numeric storage: 64 MiB.
- Adopt only if exact hierarchy/provenance controls pass, failures publish nothing,
  maximum compile is measured in Node and Chromium, and no production frame imports
  the compiler.
- Reject/adapt if explicit mappings exceed twice the equivalent canonical source-key
  and override bytes on representative scenes; that result would trigger a separately
  specified namespace-ID/rebase experiment, not an unreviewed shortcut.
