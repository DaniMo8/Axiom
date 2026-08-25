# Generic event effect specifications

Status: APPROVED FOR FOUNDATION INTEGRATION  
Updated: 2026-08-13

Authored event nodes emit bounded typed effects. This module validates and stages
effects as immutable commands; domain coordinators remain the only mutation owners.

## AX-EVT-005 `compileEventEffectCatalog`

- Input: frozen dense 1–4,096 exact definitions `{typeId,payloadKind}` where type IDs
  are canonical dotted names and payload kind is `number|string|boolean|entity-state|
  scene-route|event`.
- Output: immutable catalog with definition count and byte ledger. Definitions are
  unique and canonically sorted. No callbacks are accepted or retained.

## AX-EVT-006 `stageEventEffect`

- Input: live catalog, type ID, stable source node ID, nullable target entity UUID,
  safe tick, uint32 sequence and payload matching the declared kind.
- Output: independently owned frozen effect command. Entity-state payload is exact
  `{enabled,visible,locked}`; route payload is exact `{sceneId,endingId}`; event
  payload is exact `{nodeId}`. Strings are valid Unicode and bounded to 256 units.
- Failure: validates completely before output; catalog and engine authority remain
  unchanged.

## AX-EVT-007 `partitionEventEffects`

- Input: live catalog and frozen dense 0–65,536 staged commands.
- Output: frozen deterministic lanes `{data,entity,scene,event}` preserving input
  sequence within each lane. Commands are copied into independently owned arrays.
  This prepares one coordinator transaction per authority without executing it.

## AX-EVT-008 `destroyEventEffectCatalog`

- Exact idempotent release; foreign and post-close use reject.
