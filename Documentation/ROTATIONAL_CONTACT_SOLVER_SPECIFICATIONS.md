# Rotational contact impulse solver

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-PHY-083 `solveRotationalContactImpulse` consumes two rotational owners,
caller-owned COM positions and linear velocities, inverse masses, an AX-PHY-080
contact record, restitution `[0,1]`, friction `[0,10]`, and bias `[0,1]`.
It applies one deterministic sequential normal and Coulomb friction impulse,
including angular effective mass, and Baumgarte penetration bias at 60 Hz.
All input is validated before mutation. Output reports normal/friction impulses.

