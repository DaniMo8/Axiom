# Phase 5 PBR verification

Status: HISTORICAL REJECTION — SUPERSEDED BY PHASE 5B  
Date: 2026-08-02

## Automated evidence

- Strict TypeScript build passed.
- 79 of 79 tests passed.
- AX-GPU-014 passed immutable `RGBA8`, mip-ledger, validation, and cleanup tests.
- AX-GPU-015/016 passed shader-contract, required-uniform, and ownership tests.

## Integrated evidence

The candidate rendered `test.glb` correctly with stable base color,
metallic/roughness response, and normal detail. Its experimental ledger was
72.0 MiB including three full texture mip chains. Stop/start and one standardized
context reconstruction succeeded.

Repeat performance did not pass the 16.67 ms P95 budget:

| Drawing-buffer scale | P95 result | Decision |
|---|---:|---|
| 2.0× | 55–62 ms | reject |
| 1.0× | 20.90 ms | reject |
| 0.75× | unverified after browser stress exhaustion | do not approve |

The earlier 7.00 ms reading came from an inherited session and contradicted clean
reloads, so it was discarded under the anti-benchmark rules. Repeated 72 MiB
texture/context cycles subsequently left the browser unable to finish image
decode even after closing all tabs; this invalidated further measurements in
that process and identifies a future stress-recovery test requirement.

## Decision

AX-GPU-014/015/016 are APPROVED only for their isolated resource contracts in
registry 4.2.0. AX-GPU-015/016 remain absent from the production import surface;
their current PBR composition is REJECTED. The scene loop was restored to the
last fully verified Phase 4 renderer.

## Superseding evidence

Phase 5B added independent GPU timing and alternating high-resolution tier
trials. These showed that the original browser process was contaminated by
resource/context stress. Tier 2 later passed production at 7.00 ms warm frame
P95 and 0.15–0.16 ms GPU time. See
`../completed/PHASE5B_PBR_INTEGRATION_VERIFICATION.md`.
