# Rotational rigid-body foundation

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

This isolated generic owner validates bowling's rotational requirements without
changing the established translational physics world.

## AX-PHY-069 `createRotationalBody`

Creates one body from a frozen definition: unit quaternion; angular velocity in
`[-1000,1000] rad/s`; positive principal inertia in `[1e-9,1e9] kg·m²`; damping
in `[0,100] s⁻¹`; sleep threshold in `[0,10] rad/s`; sleep delay 1–65,535 ticks.
It copies scalar authority, normalizes within `1e-12`, and owns constant memory.

## AX-PHY-070 `applyRotationalBodyTorque`

Adds finite local principal-axis torque in `[-1e9,1e9] N·m`. The operation is
atomic and wakes a sleeping body when torque is nonzero.

## AX-PHY-071 `stepRotationalBody`

Advances exactly one `1/60 s` semi-implicit Euler step. Torque updates angular
velocity through diagonal inverse inertia; exponential damping is applied; the
quaternion derivative is integrated and normalized. Returns an immutable receipt
with `settled=true` only on the transition into sleep. No allocation-free claim.

## AX-PHY-072 `readRotationalBodySnapshot`

Returns an independent immutable finite state snapshot with unit quaternion,
angular velocity, sleeping state, tick, generation, and owned-byte estimate.

## AX-PHY-073 `destroyRotationalBody`

Idempotently closes the owner and zeroes retained scalar state. Other calls reject
closed or foreign owners. The module uses no browser API and is deterministic in
all supported ECMAScript 2022 hosts.

## AX-PHY-081 `applyRotationalBodyAngularImpulse`

Applies a finite local principal-axis angular impulse in `[-1e9,1e9] N·m·s`
through the body's owned diagonal inverse inertia. Publication is atomic, wakes
sleeping bodies for nonzero input, and increments generation without advancing
the simulation tick. This is the approved contact-solver mutation boundary.

## AX-PHY-082 `writeRotationalBodyInverseInertiaWorld`

Writes the symmetric world-space inverse-inertia matrix `R diag(I⁻¹) Rᵀ` to a
caller `Float64Array(9)`. It is allocation-free, read-only, and validates output.

Tests cover normalization, axis torque/inertia, damping, sleep/settle one-shot,
wake, malformed/boundary input, determinism, long-run finite unit orientation,
foreign ownership, and idempotent destruction.
