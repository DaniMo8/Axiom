# Animation Asset editor specifications

Status: APPROVED — immutable authority, visible preview and artifact round-trip verified  
Updated: 2026-08-14

AX-ANI-039 owns generic clips with trim/loop policy, additive references, blend
duration, root-motion axes, named joint masks, event markers and step/linear/smooth
keyframe tracks. Optional stable retarget-profile and state-graph IDs connect the
artifact to the existing Rig and Animation State Graph authorities.

The visible editor accepts an exact JSON candidate, validates it before publication,
renders every key in a dope-sheet surface, summarizes curves/events/masks/additive
and root-motion policies, and samples the first curve for preview. Export produces
the canonical `AXANIMASSET1` artifact; decode recompiles all bounds and references.
The editor publisher journals the validated authority as an ordinary project Asset;
Open restores it candidate-first without republishing or advancing the revision.
