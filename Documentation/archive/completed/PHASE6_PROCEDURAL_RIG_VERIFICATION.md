# Phase 6 procedural rig tooling verification

Status: APPROVED — ENGINE PLAYBACK VERIFIED SEPARATELY  
Date: 2026-08-02

## Result

The self-written pipeline generated `human-rigged.glb` from `human.glb` without
mutating the source. SHA-256 of the source remained
`C1D1E01398E7E36045AC3B1E301B66E7BA16088063B0D474AB2B2E1A4C8D976B`.

| Property | Result |
|---|---:|
| Output bytes | 18,587,688 |
| Weighted vertices | 177,143 |
| Skeleton joints | 19 |
| Idle duration | 4 seconds |
| Animation tracks | 5 |
| Embedded images retained | 3 |
| Materials retained | 1 |

The candidate round-trips through the engine's strict GLB container parser.
Tests cover parent-first hierarchy, symmetry, inverse-bind translations,
deterministic four-lane weights, normalized sums, left/right isolation, finite
input rejection, closed animation endpoints, normalized quaternions, source
immutability, aligned chunks, and retained material/image structure.

The complete project check passes with 80 production-governed exports and 97
tests. Tooling exports are not production imports and do not change the approved
function registry.

## Approval boundary

The generated file subsequently passed visual deformation, engine sampling,
joint-palette ownership, GPU skinning, context recovery, and performance gates.
See `PHASE6_ANIMATION_INTEGRATION_VERIFICATION.md`.
