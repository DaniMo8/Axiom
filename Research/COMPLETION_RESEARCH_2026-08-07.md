# completion research — 2026-08-07

Status: REVIEWED DESIGN INPUT — NO FUNCTION APPROVAL

## Primary evidence refreshed

- Gilbert, Johnson, and Keerthi define convex-set Euclidean distance through a
  support mapping in their 1988 IEEE paper:
  <https://doi.org/10.1109/56.2083>. Axiom will therefore require support-point
  witnesses and a separated distance, not accept the existing experiment's
  intersection-only result as production narrow phase.
- Mirtich's rigid-body thesis and source archive emphasize impulse contact as a
  practical real-time model: <https://people.eecs.berkeley.edu/~jfc/mirtich/impulse.html>.
  Axiom retains sequential impulses for contacts because its representative
  material corpus found no XPBD contact benefit.
- Macklin, Müller, and Chentanez make compliance independent of iteration count
  and time step by retaining a total Lagrange multiplier:
  <https://doi.org/10.1145/2994258.2994272>. Axiom adopts XPBD only for authored
  compliant joints, where the measured chain drift benefit justifies its extra
  lambda storage; contacts remain sequential impulse constraints.
- Catto's controller presentation describes swept collision plus iterative
  constraint solving: <https://www.gamedeveloper.com/programming/video-the-physics-behind-blizzard-s-character-controller>.
  Axiom's controller must consequently use bounded sweep/depenetration and
  explicit slope/step/ground policy rather than teleporting a capsule endpoint.

## Decisions and outside-the-box hypotheses

1. Analytic-first dispatch: sphere, capsule and boxes use closed forms/SAT;
   support-mapped GJK is a fallback for authored convex hulls. This avoids paying
   iterative tolerances for the common shapes and makes indeterminate results
   explicit rather than silently treating them as overlap.
2. Constraint split: sequential impulses solve unilateral contact/friction;
   XPBD solves bilateral joints. This uses the method that won each existing
   corpus instead of imposing one solver everywhere.
3. Replay stores semantic commands plus periodic authoritative hashes, not body
   snapshots every tick. Divergence is localized with hierarchical component
   hashes; optional checkpoints are recovery data, not identity authority.
4. Scene synchronization is one-way per tick: authored kinematics enter before
   stepping, published dynamics leave after the complete step. Generation fences
   prevent stale entities from receiving transforms.
5. Controller ground adhesion is a bounded downward probe performed after the
   main sweep. It is disabled while rising and is capped by step height, avoiding
   both stair hovering and magnetic ceilings.

## Rejection gates

- Convex queries reject if witnesses, normals, distance, or reorder identity
  disagree with SAT/sample controls, if warm paths allocate, or if any ordinary
  valid corpus returns indeterminate above 0.01%.
- XPBD joints reject as a universal contact replacement; they are limited to
  explicit joints unless coupled-stack tests prove equal material response.
- A controller rejects promotion if it tunnels through a feature thicker than
  its skin, climbs a surface above the slope/step limits, changes result with
  triangle order, or exceeds eight sweep/depenetration iterations.
- Replay/synchronization reject on any 30/60/144 Hz state-hash divergence,
  unbounded trace growth, stale-handle publication, or partial tick visibility.
