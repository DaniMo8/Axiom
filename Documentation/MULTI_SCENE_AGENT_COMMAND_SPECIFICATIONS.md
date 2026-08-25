# Multi-scene agent command specifications

AX-APP-413 `requestMultiSceneCommand` is the shared scene-map command boundary.
It accepts a live UI, exact create/rename/duplicate/delete/start/up/down command and
optional name, uses the ordinary workspace transaction, and returns a frozen receipt
with command, selected scene, complete ordered scene IDs and active scene. The visible
buttons delegate to it. Busy, invalid and out-of-range reorder requests reject before
publication; the busy fence is released in all outcomes.

AX-APP-438 is the shared double-click/agent runtime activation boundary. It awaits
the injected runtime owner before changing active state and returns the prior scene,
requested scene, and whether the activation changed identity. Failed activation
leaves active state unchanged, and a shared busy fence prevents activation/edit races.
