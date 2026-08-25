# Project-bound reviewed retry UI gap

Status: research finding; not approved or production-importable

## Finding

The engine-wide Capability Requests projection renders `Retry original action` for an adopted request, but its record contains no Project requirement ID, originating command ID, stable typed targets, expected Project revision, or exact adopted capability-lock tuple. The production event handler therefore has no retry branch. Adding one from the existing display fields would let presentation text become command authority.

## Required boundary

A future shared UI/agent command may offer reviewed retry only when all of the following are loaded from the originating portable Project:

- Project ID and durable requirement ID;
- originating validated command ID;
- stable typed targets;
- current and expected Project revision;
- exact approved contract, version, evidence, and publication pins in the Project lock;
- fallback and limitations;
- a fresh preview of effects and a reviewer decision.

Missing or mismatched authority must produce a disabled action with plain-language guidance. The engine request card may route to the Project requirement, but must not reconstruct command input from `affectedItem`, `gameEvidence`, names, or other display text.

## Adoption dependency

This finding must remain outside production until the CAPREQ01 Project requirement ledger and a shared reviewed-retry command complete research, contract, experiment, verification, independent approval, publication, exact Project-lock adoption, and UI/agent parity testing.
