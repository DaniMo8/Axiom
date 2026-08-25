# Physics debug inspector specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-PHY-099 returns an independently owned, deeply immutable compound-simulation
debug snapshot. It exposes stable body IDs, positions, velocities, orientations,
angular velocities, sleep/static state, child counts, the last contact/event counts,
and cached manifold count. It never exposes mutable bodies, shapes or solver cache.

AX-PDI-001 creates a read-only physics inspector under a caller-owned root and
borrows one live simulation. AX-PDI-002 explicitly refreshes its text-safe summary
and body rows. AX-PDI-003 releases references and rendered rows; it never destroys
the simulation or installs timers/global listeners.

