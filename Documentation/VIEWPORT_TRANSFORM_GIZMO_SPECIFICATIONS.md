# Viewport transform gizmo specifications

The viewport exposes Move, Rotate, and Scale modes over the same accessible X/Y/Z
handles. Pointer motion previews against a retained start matrix through AX-APP-439;
cancel and failed publication restore that exact matrix. Rotation is expressed in
degrees and scale as a multiplicative delta. Snapping is applied before preview.

Pointer release delegates to AX-APP-447, the same callable boundary available to
automation. Its frozen receipt correlates the exact request, selected entity IDs,
and resulting World revision. AX-WLD-057 applies rotation or scale to every selected
entity's own prior value and publishes exactly one revision/history record. Locked,
missing, stale, or schema-out-of-range candidates publish nothing. Translation keeps
the existing coalesced Editor preview and one World commit behavior.
