# Scene media-emitter placement candidate specification

Status: experimental; production imports are forbidden until independent review, publication, and Project-lock adoption.

## Creator outcome

An approved Audio or cosmetic VFX Asset may become one or more correctly typed entities in the active Scene. Each entity visibly retains the stable Asset ID that created it. Selection and preview do not mutate authored state. Place publishes the complete batch in one Scene revision and one Undo step; failure publishes none.

This capability authors Scene truth only. It does not claim that Audio or VFX is playable. The editor must keep these Place actions unavailable until a separately approved runtime/standalone projection consumes the authored components. Model and Prefab Assets continue to use their existing prefab placement adapter. Material, Image, Animation, and Physics Assets use typed assignment targets rather than this command.

## Public boundary

The candidate exposes one factory, `createWorldMediaEmitterPlacementDefinition(read, create)`. Its two frozen adapters read an opaque Scene session and publish one atomic entity batch through existing approved Scene authority. The factory returns deeply frozen Scene component schemas and a `bind` function. Binding an opaque session and frozen UUIDv7 entity-ID provider returns one frozen placement command with `place` and `lookup` operations. The exact candidate bytes contain no experiment-relative or deep production imports and relocate unchanged to their declared production target.

`place` accepts an intent digest, stable Asset ID, kind (`audio` or `vfx`), frozen placement draft, exact Scene ID, and expected Scene revision. It validates the entire command and current authority before requesting entity IDs. It then composes every candidate and calls the existing revision-fenced Scene batch publisher once.

`lookup` never mutates. It classifies durable Scene truth for one intent as:

- `outcome` when exactly one complete ordered batch with matching Asset, kind, count, and publication revision exists;
- `no-outcome` when no entity carries that intent in the bound Scene authority; or
- `unknown` when evidence is partial, duplicated, contradictory, or no longer safely attributable.

The result is designed for AX-AST-143 reconciliation. A caller may retry only when AX-AST-143 and this adapter both establish authoritative no-outcome. Unknown evidence never authorizes another mutation.

## Durable components

Every placed entity contains the existing `world.identity` and `world.transform` foundations plus:

- `world.placement-intent@1`: intent digest, stable Asset ID, Asset kind, zero-based placement index, total count, and created Scene revision;
- `audio.source@1` for Audio: enabled, autoplay, loop, bus, gain, pitch, spatial mode, reference distance, and maximum distance; or
- `vfx.emitter@1` for VFX: enabled, autoplay, loop, intensity, and quality policy.

The Asset owns reusable media content. The Scene owns entity identity, transform, emitter overrides, and the durable Asset reference. Cosmetic VFX components carry no gameplay collision, damage, trigger, AI, or physics authority.

## Atomicity, Undo, and lifecycle

The supported count is 1 through 4,096. All unique entity IDs and frozen records are prepared before one Scene batch publication. Success advances the Scene by exactly one revision and creates one ordinary Scene Undo record. Undo removes the entire batch; Redo restores it through the existing Scene history boundary at a new revision.

Stale Scene identity/revision, malformed intent or Asset IDs, hostile containers, non-finite transforms, unsupported kinds, duplicate generated IDs, invalid counts, and capacity failures reject without Scene mutation. A closed or replaced bound authority is foreign; the command must not guess across Scene sessions.

## Runtime and standalone policy

Save/Open must retain these known components byte-equivalently through the ordinary Scene-v2 path. Until an approved media-emitter runtime projection exists, Play and Build must return an explicit actionable unsupported-capability blocker when reachable media-emitter entities exist. They must never silently discard the component or treat an Audio/VFX Asset as a prefab.

## Limits and performance

This is editor-only bounded work, not a frame/tick hot path. Candidate composition is O(E) for at most 4,096 new entities. Durable lookup is O(N + E) over the current Scene entity/component authority and matched placements. The factory and command retain only their bound authority and private authenticity state; outputs are frozen and own their arrays and values.
