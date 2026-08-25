# Typed Asset placement candidate specification

Status: experimental; production imports are forbidden until independent approval and atomic publication.

## Creator outcome

The Asset workspace shows a stable full Asset ID, short ID, thumbnail fallback, type, validation, and the active Scene before enabling **Place in Active Scene**. Selection alone never mutates a Scene. A missing Scene and every incompatible or stale state remain visible as plain-language blockers.

Scene-entity placement accepts Model, Prefab, VFX, and Audio Assets. Material and Image Assets belong in a mesh Material field; Animation belongs in an Animation component or state graph; Physics belongs in a Collider or Physics component. Validation warnings are disclosed but allowed. Pending, invalid, source-missing, and modified Assets are blocked until resolved.

## Agent boundary

`prepareTypedAssetPlacement` copies an exact frozen Asset projection, validates an optional active UUIDv7 Scene identity and revision, owns the placement draft, and returns an authentic frozen preview. Its SHA-256 intent digest binds Asset generation, stable ID, kind, source hash, artifact key, validation state, Scene identity/revision, target, and every placement field.

`commitTypedAssetPlacement` accepts only an authentic preview and an opaque governed adapter. It recopies current Asset authority, checks generation plus selected record identity, checks active Scene identity/revision, and rejects stale authority before invoking the supplied approved Scene placement command. The command port receives the intent digest, Asset ID, owned draft, exact Scene ID, and expected Scene revision; the production adapter must pass that fence to AX-APP-412 before mutation. The first attempt binds the preview permanently to that adapter and its Scene context. The adapter's exact frozen lookup result is tri-state: `outcome`, `no-outcome`, or `unknown`. Only a thrown command followed by an authoritative `no-outcome` from that same adapter permits retry; another adapter, a delayed result, lookup failure, or `unknown` can never authorize another mutation.

`reconcileTypedAssetPlacement` reads the same adapter's durable outcome without invoking the command. A later `outcome` produces the owned canonical receipt binding the intent, Asset, Scene before/after revisions, and exactly the number of ordered unique Entity IDs requested by the draft. Repeated commit or reconciliation returns the same receipt object. Delayed and failed lookups keep the intent uncertain and recoverable instead of silently consuming it or permitting duplication. The production adapter must durably record either its canonical AX-APP-412 receipt or an authoritative no-outcome decision under the intent digest.

The production adapter must build the snapshot from Asset catalog plus current validation evidence and must delegate exactly once to AX-APP-412. Human and agent entry points must call the same adapter and receive the same receipt. The advanced raw-ID prefab form remains an explicit fallback.

## Limits and performance

Snapshots contain at most 100,000 dense records; placement arrays contain at most 4,096 entities. Preparation performs one bounded linear scan and owns only copied records, the selected preview, messages, digest bytes, and draft. Commit performs one bounded linear recheck before one revision-fenced Scene transaction. Inputs do not retain mutable aliases.

## Failure and compatibility

Malformed, mutable, sparse, subclassed, accessor-backed, duplicated, noncanonical, or over-capacity authority is rejected. Stale Asset generation/source/artifact/type/validation and stale Scene identity/revision reject before Scene delegation. Standalone games do not import this authoring-only capability; placed authored entities continue through the ordinary standalone compiler.
