# Navigation Grid agent specifications

AX-APP-430 `applyNavigationGridPreview` accepts a live Navigation UI, bounded grid
dimensions/cell size, typed traversal-cost ownership and frozen authored links. It
constructs the complete candidate before replacing the retained mesh, destroys the
prior owner only after success, and returns frozen node/edge/dimension/link counts.
The visible Preview command delegates its parsed candidate to this boundary.
