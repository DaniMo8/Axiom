# Compound rigid simulation coordinator

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-PHY-096 `createCompoundRigidSimulation` owns 1–128 durable-ID COM body
bindings and immutable sphere/box compound child descriptors, while borrowing a
physics event stream. AX-PHY-097 `stepCompoundRigidSimulation` derives current
transforms, tests all body/child pairs with AX-PHY-080, selects the deepest
stable contact per body pair, solves it through AX-PHY-084, advances every COM
body at 60 Hz, and publishes contact plus settle observations. AX-PHY-098
destroys its cache and optionally transferred COM bodies. No genre rules exist.

AX-PHY-100 publishes low, medium, or high runtime budgets and an ordered set of
distance constraints. AX-PHY-101 applies torque to a durable body identity through
that body's anisotropic inertia authority. AX-PHY-102 performs one, two, or four
deterministic substeps respectively; the additional passes are the bounded CCD
quality policy. Each pass solves ordered constraints, compound contacts, accumulated
friction/restitution, rotational response, sleeping, and contact/settle events.
The frozen receipt reports the effective tier, substeps, constraint count, and a
deterministic transform hash suitable for agents, replay checks, and budget overlays.

Use the Physics debug inspector to read body shape counts, linear speed, angular
speed, sleep state, contacts, manifolds, and events. Tools and agents configure the
tier once, route impulses or torque by durable body ID, call the budgeted step, and
retain its receipt. Budget changes never select demo-specific behavior.
