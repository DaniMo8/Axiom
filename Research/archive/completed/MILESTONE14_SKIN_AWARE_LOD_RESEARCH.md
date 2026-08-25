# Milestone 14 skin-aware LOD research

Status: REVIEWED FOR SPECIFICATION  
Date: 2026-08-06

glTF limits each `JOINTS_0`/`WEIGHTS_0` set to four influences, requires
non-negative weights and unique non-zero joints, and recommends renormalization
after quantization. Character LOD therefore cannot discard or index-copy skin
attributes independently of topology.

## Selected design

- Retain existing position, normal, UV, duplicate-position seam, and edge-length
  collapse gates.
- Add an L1 influence-vector distance gate. Joint IDs are compared by identity,
  not slot, so reordered equivalent influences have distance zero.
- Merge the two vertices' influence mass equally, combine identical joints,
  select the four largest values, break ties by lower joint index, then normalize.
- Preserve zero-weight joint slots as zero. A zero merged sum rejects the input.
- Validate output in bind pose and sampled animation poses with CPU skinning.
  Geometry is adopted only when triangle reduction and error limits both pass.
- Select LOD from projected bound diameter with separate enter/exit thresholds;
  hysteresis prevents rapid changes around a boundary.

## Performance model

Simplification and pose validation are cold import/build work. Runtime selection
is O(1), allocation-free, and shares immutable texture/image owners. Reducing
triangles is useful only when measured GPU/vertex cost improves; joint palette
upload cost is unchanged unless joint-set reduction is separately proven.

## Outside-the-box evaluation

Pose-space validation is treated as a compilation gate rather than a renderer
heuristic. This spends offline CPU time to avoid permanent runtime conservatism:
an LOD that is safe for the actual clip envelope can be selected more
aggressively than one guarded only by bind-pose distances.

## Surface-normal correspondence amendment

Metro-style bidirectional sampling remains the geometric position foundation.
For the normal diagnostic, Axiom compares unoriented tangent planes using the
absolute normal dot product. This separates shading-plane fidelity from winding
validity: coincident two-sided clothing shells no longer create a false pi
error, while perpendicular features remain maximally distinct. Winding and
fold integrity remain explicit topology checks. Attribute-aware quadric work by
Hoppe and Marschner supports retaining normal/UV fidelity during simplification;
the glTF specification separately defines unit normals and transform-dependent
triangle winding.

Primary references:

- https://vcg.isti.cnr.it/~cignoni/new/papers/metro.pdf
- https://graphics.stanford.edu/~srm/publications/MSR00-qem.pdf
- https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
