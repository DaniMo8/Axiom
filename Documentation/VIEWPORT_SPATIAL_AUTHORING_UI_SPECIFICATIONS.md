# Viewport spatial authoring UI specifications

Status: APPROVED — explicit capture and transactional publication verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-260/261 — viewport spatial authoring UI

Initialization requires authentic controls, a live viewport binding and World
session, and a frozen UUID factory. Volume mode collects two ground points; Path
collects `[2,4096]`. Finalize first validates AX-WLD-037, then commits one
revision-fenced `trigger.volume` or `navigation.path` entity through AX-WLD-014 and
copies its stable 32-hex reference into the Event condition editor. Failed drafts
publish nothing. Cancel discards points. Destroy removes four listeners, clears
the viewport publisher and releases candidates exactly once.
