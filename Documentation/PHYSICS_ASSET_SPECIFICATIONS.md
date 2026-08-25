# Physics asset specifications

AX-ADB-078 through AX-ADB-080 define the canonical AXPHYS1 physics asset.
Compilation accepts only exact bounded plain data for primitive or convex shapes,
mass/center/inertia, friction/restitution, constraints and ragdoll links. It
deep-copies and freezes all data. Encoding is canonical UTF-8 JSON. Decoding
rejects unknown/noncanonical data and delegates all semantic checks to compile.

AX-APP-423 through AX-APP-426 own the visible editor, exact listener lifecycle,
validated summary preview and frozen agent receipt. Export remains projectless.
An injected nullable publisher atomically adds AXPHYS1 as `scene.axiom`; Open
rebuild validates canonical bytes before restoring catalog/source ownership.
