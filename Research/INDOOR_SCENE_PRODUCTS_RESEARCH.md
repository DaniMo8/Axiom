# generated indoor scene-products research

Status: RESEARCH COMPLETE — SPECIFICATION CANDIDATE  
Updated: 2026-08-07

## Existing Axiom ownership reviewed

- AX-ENT-005–012 own prefab templates, explicit local-to-durable identity mappings,
  nested expansion, overrides, snapshots, and teardown.
- AX-ENT-013–016 compile real scene nodes into generation handles and stable entity
  order from editor/project UUIDs.
- AX-CUL-006–010 own validated 3D portal graphs and complete entity-to-room mapping.
- AX-SPA-001–009 own runtime AABB indexing but do not constitute authored collision.
- M26 navigation and M27 collision remain experiments; generation cannot claim those
  production products until their own functions are approved.

## Identity decision

Generated provenance and durable editor identity are deliberately different:

- provenance is deterministic from recipe ID, mission-node ID, selected archetype,
  attempt, and generator schema;
- entity UUIDs are allocated by the project/editor transaction when a generated plan
  is accepted;
- regeneration matches overrides by provenance/signature, while ordinary references
  continue using durable UUIDs;
- cancellation before acceptance consumes no durable IDs and publishes no entities.

Deriving entity UUIDs directly from the seed was rejected. It creates accidental
identity collisions when two accepted generations share a recipe/seed and makes copied
or duplicated rooms indistinguishable to undo, references, and multi-scene persistence.

## Selected product boundary

AX-GEN-004 will compile a verified layout into an immutable, identity-neutral plan:

- one room placement per mission node with provenance, archetype/prefab source,
  translation in metres, quarter-turn orientation, room index, capabilities, and proof;
- two directed convex portal records per mission edge, with reciprocal room indices,
  exact door/hatch polygons derived from the socket direction, and open state;
- one directed navigation-intent link per mission edge with required-key metadata;
- room AABBs for editor bounds/streaming/placement checks, explicitly not collision;
- copied override-conflict records and a deterministic plan hash.

AX-GEN-005 will accept an exact complete provenance→UUID assignment and produce prefab
placements plus AX-CUL-010 entity-room assignments. It does not allocate UUIDs, modify
the project, instantiate templates, or configure a live engine. Those are separate
editor transaction responsibilities.

## Geometry conventions

Cell centres convert exactly: X/Z × 8 metres, Y × 4 metres. Horizontal sockets create
a 2 m wide × 3 m high portal centered on the shared cell face. Vertical sockets create
a 2 m × 2 m hatch centered on the shared floor/ceiling plane. Reverse directed portals
use reversed winding. Room bounds use half extents 3.95 m, 1.95 m, 3.95 m, leaving a
0.1 m separation between neighboring cells for robust editor/spatial classification.

The portal polygons must pass AX-CUL-006 directly. Using a generic fixed-axis portal
after room rotation was rejected; socket direction is already in world space and is the
only authoritative aperture orientation.

## Novel proof-link

Every product record carries the originating room/edge index. AX-GEN-004 hashes the
verified layout columns and its plan columns together. This makes a generated scene a
proof-linked derived artifact: an editor cannot accidentally combine portals from one
seed with room placements from another, and cached navigation/collision builders can
key off the same plan hash.

## Gates

- exact 128-room/254-directed-portal products and reciprocal winding;
- every portal accepted by AX-CUL-006, including vertical hatches;
- exact metre conversion and non-overlapping room bounds;
- complete/unique UUID assignment, duplicate and stale provenance rejection;
- caller mutation detection, deterministic replay, override conflict preservation;
- zero durable publication on any failure;
- 128-room Node/Chromium P95 below 10 ms, excluding later prefab instantiation;
- no collision/navigation-production claim until M26/M27 promotion.
