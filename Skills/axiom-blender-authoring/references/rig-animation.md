# Rig and animation

- Preserve rig, bone, skin binding, clip/action, morph and event-marker IDs. Bone/action names are labels and semantic mapping inputs, not authority.
- Validate hierarchy, rest pose, inverse bind data, nonzero normalized weights, joint limits and skeleton signature before animation work.
- Use semantic roles such as idle, walk, jump, attack or swim in Axiom. Map Blender actions to roles explicitly and atomically.
- Account for Blender slotted actions. Choose the explicit glTF animation export mode; do not depend on last-used exporter settings or track-name merging.
- Only object transforms, pose bones and shape-key values are portable glTF animation. Material, light and physics animation needs an Axiom-supported representation or an honest blocker.
- Root-motion policy, clip trims, loops, speed, masks, events and state transitions belong to Axiom unless the task contract explicitly assigns source curves to Blender.
- Retargeting creates a reviewed derived candidate and must preserve the original source. Verify visible start/mid/end poses and actual Axiom runtime transitions.
