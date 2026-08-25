# Milestone 15 material pipeline research

Date: 2026-08-06  
Status: REVIEWED FOR SPECIFICATION

## Primary evidence

- Khronos glTF 2.0 specification: core materials define sampler defaults and
  legal enums, alpha modes, cutoff, normal scale, occlusion strength, emissive
  inputs, color spaces, and transparent rendering guidance.
- Khronos OpenGL ES 3 reference: sampler objects separate sampling parameters
  from texture storage and `bindSampler` selects them per texture unit.
- Khronos glTF Asset Generator and Sample Assets provide focused positive cases
  for alpha, sampler, emissive, occlusion, and mixed materials.

Sources:

- https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- https://registry.khronos.org/OpenGL-Refpages/es3/html/glSamplerParameter.xhtml
- https://registry.khronos.org/OpenGL-Refpages/es3/html/glBindSampler.xhtml
- https://github.khronos.org/glTF-Asset-Generator/
- https://github.khronos.org/glTF-Assets/

## Options reviewed

1. Clone texture storage per sampler. Rejected: correct but duplicates the
   largest material memory owner.
2. Mutate texture parameters per draw. Rejected for production: correct when
   carefully ordered, but creates redundant driver state changes and makes
   shared-image ownership harder to audit.
3. Separate immutable sampler owners. Selected: exact shared-image semantics,
   tiny bounded ownership, straightforward context reconstruction, and no image
   duplication.
4. Weighted blended order-independent transparency. Deferred: it avoids sorting
   artifacts but adds render targets, bandwidth, precision requirements, and a
   compositing pass on budget hardware. Stable back-to-front core blending is
   the compatibility baseline.
5. Stored tangents. Deferred: another four-float attribute materially increases
   vertex bandwidth and duplicates a path the Tier 2 derivative shader already
   handles. Revisit only with measured UV-seam or mirrored-normal-map failures.

## Novel optimization considered

Sampler descriptors are interned by a compact four-enum key while image storage
is split only by color space. This makes texture ownership a two-dimensional
join `(image,colorSpace) + sampler`, avoiding the common multiplication of GPU
image memory by material state. Transparent sorting reuses fixed typed-array
scratch and sorts only the visible blended subset, so opaque-heavy scenes pay
linear classification cost but no global sort.

## Risk conclusions

- Blended primitive sorting cannot resolve intersecting triangles; document and
  expose MASK as the preferred foliage/fence path.
- Occlusion affects indirect light only; applying it to direct light would be a
  visible but non-conformant shortcut.
- Emissive is not a light source in this milestone.
- Sampler minification modes without mipmaps are valid in glTF; Axiom still owns
  a full mip chain, so every legal mode is complete.
