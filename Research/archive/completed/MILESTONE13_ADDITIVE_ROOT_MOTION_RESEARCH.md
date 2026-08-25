# Milestone 13 additive animation and root-motion research

Status: REVIEWED FOR SPECIFICATION  
Date: 2026-08-06

## Evidence and constraints

- glTF 2.0 defines animation channels, STEP/LINEAR/CUBICSPLINE sampling, and
  quaternion interpolation, but deliberately does not define runtime layering,
  additive composition, transition order, or root-motion policy.
- Mature engines define additive animation relative to an explicit reference
  pose. Treating an ordinary absolute clip as an additive delta causes bind-pose
  drift and rotation artifacts.
- Root motion must distinguish the animated skeleton root from the owning scene
  object. A looping clip also needs the exact end-to-start displacement; merely
  subtracting consecutive wrapped samples produces a large reverse jump.
- Axiom permits negative and zero scale. Ratio-based additive scale would divide
  by zero and flip unpredictably, so additive scale uses a bounded linear offset
  from the reference pose.

## Chosen composition model

For each affected node, after the base clip is sampled:

- translation: `base + weight * (additive - reference)`;
- scale: `base + weight * (additive - reference)`;
- rotation delta: `inverse(reference) * additive`, shortest-path interpolated
  from identity, then post-multiplied onto the base local rotation;
- effective weight: layer weight multiplied by the node-mask value.

Every result quaternion is normalized. Missing additive tracks are identity
deltas because both additive and reference storage begin from the same bind
pose. This is deterministic, supports partial masks, and needs only fixed
workspace storage.

## Root-motion model

The selected node must have a translation channel. At workspace creation the
exact first and final translation keys are captured. At time `t`, the sampled
wrapped position is converted to an unwrapped position by adding
`floor(t / duration) * (end - start)`. Delta is the difference from the prior
unwrapped position. Seeking backwards or changing timelines resets the delta to
zero rather than injecting an artificial movement.

In-place preview subtracts the selected-axis displacement from the sampled root
pose while preserving unselected axes. Extraction and removal are separate:
gameplay can consume the returned delta later without coupling animation code to
an entity or physics owner.

## Rejected alternatives

- Quaternion component addition: not rotation-safe and not normalized.
- Scale ratios: undefined for zero reference scale and unstable near zero.
- Root delta from wrapped samples: generates a reverse jump at loop boundaries.
- Allocating temporary players per frame: violates Axiom's hot-path ownership
  rule.

## Validation plan

Tests cover identity deltas, masks, 180-degree shortest-path rotations,
zero/negative scale, missing tracks, repeated deterministic samples, loop
boundaries, multi-loop gaps, backward seeks, axis filtering, in-place removal,
invalid storage, and allocation-free steady-state sampling.
