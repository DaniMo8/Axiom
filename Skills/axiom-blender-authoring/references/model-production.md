# Model production

- Preserve object, mesh, primitive, material-slot, morph, socket, collision-shape, and LOD identities supplied by Axiom.
- Apply or preserve transforms according to the task recipe; validate scale, origin, orientation, normals, tangents, bounds, topology and material assignments.
- Keep runtime materials within Axiom's supported glTF/Principled subset. Treat unsupported node graphs as source-only unless an approved bake recipe produces reviewed textures.
- UV changes, texture baking, decimation, remeshing and modifier application are consequential: preview affected morphs, weights, normals, material slots and LOD relationships.
- Do not apply modifiers when it would discard required shape keys. Do not assume compressed file size represents decoded texture/GPU cost.
- Collision source is separate from gameplay physics policy. Author shapes and bindings here; configure body behavior in Axiom.
- Each LOD retains stable identity and proves material, rig, morph and silhouette compatibility. A generated LOD is a derived candidate, never a silent source replacement.
