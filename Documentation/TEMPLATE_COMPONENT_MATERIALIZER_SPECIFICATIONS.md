# Template component materializer specifications

Status: APPROVED — real-factory gating verified  
Version: 1.0.0  
Updated: 2026-08-14

## AX-TPL-003 — `materializeTemplateComponents`

Inputs are a stable source entity ID, `[1,256]` frozen component type names, and a
canonical frozen catalog of at most 4,096 frozen factories. Output contains only
actual frozen component records plus every missing type in authored order. `ready`
is true only when none are missing. Metadata markers never count as runtime
implementations. This gates controller, navigation, combat, economy and fog
adapters and their production capability claims.
