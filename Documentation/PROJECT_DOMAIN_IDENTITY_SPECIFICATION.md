# Project domain identity specification

Status: APPROVED

## Decision

AX-PRJ-136–139 establish the serialized identity boundary shared by Project, Game, Scene, Asset, and Data commands. A stable identity is the exact owned record `{ kind, value }`; its canonical lookup key is `kind:value`. Presentation names, paths, array positions, runtime handles, and editor selections never substitute for identity.

Existing validated value formats remain readable and writable: Project and Game-document IDs are UUIDv7; Scene, Entity, and component-instance IDs are lowercase RFC UUIDs; Asset IDs are established 32-hex catalog IDs or UUIDv7 project-entry IDs; Data schema/record IDs are bounded semantic IDs, 32-hex identities, or UUIDv7 project-entry IDs; receipts use SHA-256 or the existing UUIDv7 command/receipt form. The kind is mandatory, so the same raw UUID used as a Scene and Entity never compares equal.

Inputs must be exact accessor-free plain records. Validation owns and freezes the result. Encoding is canonical UTF-8 JSON through the project canonicalizer; decoding copies bytes, enforces bounds, independently validates, and rejects alternate byte encodings. No function rewrites, guesses, case-folds, trims, or allocates a new identity.

## Adoption boundary

This contract does not silently rewrite existing project bytes. Domain adapters validate their established IDs and wrap them with an explicit kind. Manifest v2 typed roots and reference closure adopt this boundary before v2 becomes a persistence authority. Components without durable instance identity must receive an authored ID through a reviewed migration; a component schema `kind` is not an instance ID.

## Evidence

`tests/project-domain-identity.test.ts` covers all nine kinds, ownership, canonical round-trip, cross-kind inequality, established Data representations, wrong-kind values, accessors, prototypes, field order, and noncanonical bytes. These functions are constant-time in the bounded ID size and allocate only the owned record, key, or encoded/decoded bytes requested by the caller.
