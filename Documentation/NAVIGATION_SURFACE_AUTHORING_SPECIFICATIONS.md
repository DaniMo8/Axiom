# Navigation surface authoring specifications

## AX-NAV-015 — `createCostedNavigationGrid`

Inputs are finite metre origin, 1–2,048 grid dimensions (at most 1,048,576
cells), 0.01–10,000 metre cell size, an exact Float64 traversal-cost grid,
0–65,536 frozen off-mesh links, and uint32 seed. Cost zero means blocked;
positive costs are bounded to 1,000,000. Links must join distinct walkable cells,
cost at least one cell width, and be unique.

Output is the existing immutable NavigationMesh authority. Cardinal directed
edges charge the destination area's multiplier. Explicit one-way or bidirectional
links retain `offMesh=true`. Validation completes before mesh publication; all
temporary arrays remain local and no partial owner escapes failure.
