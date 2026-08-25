# Viewport and World gizmo synchronization specifications

Status: APPROVED production integration.

`setViewportTransformCommitPublisher` (AX-APP-373) installs or clears one
synchronous callback receiving the selected renderer node index and exact preview
XYZ translation. A pointer-up reads the validated preview, invokes the publisher,
and only then commits the renderer shell preview. If World publication rejects,
the renderer preview is cancelled. Teardown clears the callback before releasing
the gizmo listeners.

Production maps this boundary to the current 1..512 World Outliner selection and
commits all three `world.transform` position fields through one revision-fenced
AX-WLD-025 transaction, then refreshes the Inspector. Empty selection rejects and
cancels the renderer preview. This boundary intentionally does not infer node-to-
entity identity: the Outliner selection is the authored authority and node index
is diagnostic until general scene-to-renderer entity binding is available.
