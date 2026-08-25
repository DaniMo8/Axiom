# Compound contact observation candidate

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

## AX-PHY-079 `publishCompoundContactObservations`

Consumes 1–256 frozen body descriptors, each with a durable ID, world position,
unit quaternion, sleep state, and 1–16 compound children. Children are spheres
or boxes sharing the body's orientation and carrying local offsets; boxes have
positive half extents. It tests every body and child pair, deduplicates body
contacts, and publishes observations to AX-PHY-075 for the supplied next tick.

Sphere/sphere and sphere/oriented-box tests are analytic. Box/box uses the
approved bounded convex-distance workspace over eight transformed vertices.
The function is deterministic under body/child reorder, bounded to 32,640 body
pairs and 256 child tests per pair, and failure-atomic with respect to the event
stream because all validation and collision work precedes publication.

Output is the event count returned by AX-PHY-075. This candidate performs no
impulse, penetration correction, friction, CCD, or motion integration; it is an
exact overlap/event foundation, not a complete compound rigid-body solver.

