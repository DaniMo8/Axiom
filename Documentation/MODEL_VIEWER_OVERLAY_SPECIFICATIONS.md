# Model Viewer overlay specifications

AX-APP-443 accepts a live Asset Viewer, one exact overlay channel and a boolean.
It synchronizes the visible checkbox and redraws the viewport-owned transparent
debug canvas. Skeleton topology uses decoded parent/translation ownership; weight
markers use skinned influence counts; LOD rings and collision bounds use exact
primitive radii. Overlays never modify the model, renderer, project or workspace.
Release/Close clears the scene reference and drawing; Destroy removes the canvas,
listeners and controls. The callable surface matches human selection semantics.
