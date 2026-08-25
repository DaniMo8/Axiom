# project/scene synchronization research

Status: COMPLETE FOR SPECIFICATION  
Updated: 2026-08-07

## Finding

`ProjectUi` mutates its stable workspace correctly for New/Open, but production
render/editor state is a separate authority and receives no successful-operation
notification. A generated preview can therefore remain visible and save-enabled
after the user replaces the project beneath it.

## Designs

- Poll workspace revision/project ID each frame: rejected; wastes frame time and
  cannot distinguish a command commit from whole-project replacement.
- Let `ProjectUi` manipulate renderer state: rejected; reverses layer ownership.
- Publish one post-success immutable change event: selected. The project layer
  reports only operation kind and the already-validated project facade; main owns
  scene resolution and atomic handoff.

The publisher is installed after initialization to avoid circular construction.
It is invoked only after workspace New/Open publication and before the UI announces
success. Publisher failure must not roll back a durable workspace replacement;
instead it is reported as a synchronization failure and leaves renderer state
explicitly unchanged for recovery/retry.

## First resolver policy

The current portable project format stores authored scene metadata, not resident GLB
bytes. Until the asset database resolver is production-integrated, New/Open safely
returns the viewport to the immutable embedded default scene, clears generated
preview ownership after first-frame handoff, and leaves project data intact. This is
an explicit compatibility fallback, not a claim that arbitrary project scenes load.
