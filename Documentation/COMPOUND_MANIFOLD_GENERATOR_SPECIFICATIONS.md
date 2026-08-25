# Compound manifold generator

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

## AX-PHY-080 `generateCompoundChildContact`

Tests one validated sphere or body-oriented box child pair. Output is a caller
owned `Float64Array(8)`: normal A→B `[0..2]`, nonnegative penetration `[3]`,
deterministic support-midpoint contact `[4..6]`, and stable feature ID `[7]`.
Returns one for touching/overlap and zero for separation. Sphere contacts are
analytic; box/box uses all 15 OBB SAT axes, skipping only degenerate cross axes.
Ties select the lowest feature ID. No impulse or allocation-free claim is made.

