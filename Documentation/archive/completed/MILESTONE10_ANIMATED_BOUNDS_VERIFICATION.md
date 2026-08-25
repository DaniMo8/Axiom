# Milestone 10 animated bounds verification

Status: APPROVED FOR PRODUCTION INTEGRATION  
Date: 2026-08-04

## Approved functions

| ID | Function | Result |
|---|---|---|
| AX-ANI-014 | `createJointInfluenceBounds` | APPROVED |
| AX-ANI-015 | `updateJointInfluenceBound` | APPROVED |

## Isolated verification

- Canonical multi-influence, translation, negative/non-uniform scale, malformed
  influence/matrix, alias rejection, and failure-atomic output tests pass.
- Strict production, test, tool, and experiment TypeScript checks pass.
- The deterministic real-asset lab sampled all 481 poses at 120 Hz over the
  four-second `human-rigged.glb` clip, including the loop endpoint represented
  by a large finite time.
- All 177,143 vertices were brute-force CPU skinned at every pose: zero
  containment failures and zero false rejections across 15,392 deterministic
  randomized separating-plane comparisons.

## Measurements

Machine/Node measurement from
`../../../Research/MILESTONE10_ANIMATED_BOUNDS_RESULTS.json`:

- Preprocessing: 77.28 ms cold load.
- Persistent storage: 323 bytes for 19 joints.
- Hot bound update: 0.0157 ms per pose.
- Brute-force CPU skin reference: 17.5890 ms per pose.
- Measured speedup: 1,119×.
- Conservative/exact AABB-sphere volume ratio: median 1.635, P95 1.637,
  maximum 1.637.
- Maximum containment overflow: zero at reported precision.

## Compatibility and ownership decision

The method uses the existing mesh-local joint palette, normalized non-negative
four-weight profile, 32-joint ceiling, affine transforms, and no morph targets.
It supports multiple skinned nodes and skins because ownership is per primitive
instance/palette; off-origin mesh nodes remain correct because both bounds and
palette are mesh-local before the existing node-world visibility transform.

The functions are approved for integration. Production must retain the
conservative always-visible fallback until bound construction succeeds, update
bounds only after palette updates, and pass browser lifecycle/performance gates
before Milestone 10 closes.

## Production integration result

Production updates one preallocated center view per skinned primitive instance
after its palette update and before visibility-queue construction. The `1e12`
radius policy is removed. Fake-WebGL tests cover two independent skins on two
off-origin nodes. Chrome 150 passed visible-pixel, animation, import, input,
stop/start, context-recovery, clean-log, and zero-WebGL-error gates at 7.10 ms
P95 and approximately 0.10–0.11 ms GPU time. Milestone 10 is complete.
