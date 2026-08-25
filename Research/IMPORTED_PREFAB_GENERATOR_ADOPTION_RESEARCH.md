# Imported prefab generator adoption research

Status: implementation decision locked  
Updated: 2026-08-07

The generator still previews one shared cuboid even though full-transform textured
prefab residency is approved. The Asset Library now has durable, reloadable GLB bytes,
so the missing boundary is selection and exclusive decoded-image handoff.

Decision: the application supplies a cold `IndoorPrefabSourceProvider` returning an
independent source-key/GLB byte snapshot for the currently selected asset. Preview
decodes only on demand, creates AX-GEN-024's source plan, allocates exact child UUIDs,
compiles AX-GEN-012, composes AX-GEN-025, transfers the final scene once to the preview
publisher, and retains only the compiled prefab transaction plus semantic plan for
Save. Geometry is shared among occurrences; images exist once; node transforms retain
matrix/TRS and negative scale. With no selected asset, the proven blockout remains an
explicit low-memory fallback.

Save uses AX-GEN-021 rather than the blockout edit, binding the generated scene to the
durable project asset by source key. Changing Asset Library selection cannot silently
change an already-generated preview; a new Preview is required for a new prefab.

Rejected: decoding on every room (duplicate CPU/images), keeping decoded and resident
owners simultaneously (ambiguous image authority), serializing rendered geometry into
the project (large duplicated state), or using the transient catalog without the
project asset transaction (reload failure).

Gates: real animation.glb, multiple nodes/primitives/materials/images/animations,
negative scale corpus, 2/128 rooms, preview replacement failure, Save exact undo,
New/Open invalidation, context recovery, measured visibility queues, and budget-tier
frame/memory evidence.
