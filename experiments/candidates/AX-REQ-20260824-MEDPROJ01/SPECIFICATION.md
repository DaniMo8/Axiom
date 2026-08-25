# Scene media-emitter projection candidate

Status: experimental; production imports are forbidden until independent review, publication, and exact Project-lock adoption.

## Outcome and boundary

`createSceneMediaEmitterProjectionCompiler(digest)` creates one frozen, data-only compiler. It converts a frozen Scene plus an exact-generation media-product snapshot into canonical Audio and cosmetic VFX lanes, a deduplicated resource ledger, stable Problems, aggregate budgets, readiness flags, and one digest. It performs no decoding, playback, particle allocation, DOM work, editor mutation, or standalone publication.

The reusable media definition remains Asset truth. Scene truth owns Entity ID, transform, enabled state, stable Asset ID, and instance overrides. Game policy later decides triggers, quality and accessibility. The projection owns only copied immutable runtime input data.

## Validation and failure policy

Hostile containers, accessors, sparse arrays, duplicate identities, unsafe totals, excessive authority, malformed component structure, and digest-adapter failure reject before returning a projection. Authored-content failures instead return canonical blockers with exact Entity and Asset IDs. Any blocker makes both `playable` and `buildable` false; consumers may inspect valid lanes for Problems but must not launch or publish a partial runtime.

Required failures cover missing, wrong-kind, unvalidated, or missing-product Assets; incoherent placement intent; invalid normalized VFX products; emitter-count, decoded-Audio, and aggregate-particle budgets. Warnings remain visible without blocking. Disabled entities contribute no lane, resource, or budget.

## Determinism, ownership, and limits

Entities, Assets, Problems, and resources are canonicalized by stable identity. Equal authoritative values produce byte-equivalent output and the same digest regardless non-authoritative input order. Every authoritative field changes the digest. Outputs are deeply owned and frozen, and no encoded media bytes or caller containers are retained.

Compilation is cold work bounded by 100,000 Scene entities and 100,000 Asset records. It is O(E + A + P log P), copies no media bytes, and caps the canonical digest input at 64 MiB. The request target is 100 ms for 10,000 entities/assets and a 750 ms hard maximum for 100,000/100,000 on the governed reference desktop; measured evidence is required before verification.

## Adoption boundary

This compiler alone does not enable Audio/VFX Place. Separate approved capabilities must load and materialize Audio, normalize and own multiple VFX emitters, and package exact standalone resource bytes/hashes. Play and Build must fail visibly while any required product, materializer, capability pin, byte set, hash, or budget is unresolved. Authored components remain intact when runtime support is unavailable.
