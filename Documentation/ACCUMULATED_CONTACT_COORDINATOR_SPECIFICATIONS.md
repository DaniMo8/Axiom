# Accumulated contact coordinator

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-PHY-084 `createAccumulatedContactCoordinator`,
`solveAccumulatedContact`, and `destroyAccumulatedContactCoordinator` own 1–4096
feature-keyed normal/tangent lambdas. Each solve warm-applies cached impulse,
computes incremental angular effective mass, clamps accumulated normal to zero
and tangent to Coulomb bounds, applies delta-only point impulses, and persists
the result. Keys absent for more than one tick are evicted. Ticks are monotonic.

