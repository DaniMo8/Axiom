# rollback-token specifications

Status: APPROVED AND PRODUCTION-INTEGRATED THROUGH SCENE FLOW  
Version: 1.0.0  
Updated: 2026-08-07

Canonical research: `../Research/ROLLBACK_TOKEN_RESEARCH.md`.

## Shared types

`SceneRollbackFlag = Readonly<{ id: string; value: boolean }>`

`SceneRollbackTokenV2 = Readonly<{ magic: "AXIOM_SCENE_ROLLBACK";
schemaVersion: 2; sceneId: string; generation: number;
flags: readonly SceneRollbackFlag[] }>`

The durable flag pattern is `^[a-z][a-z0-9._-]{0,127}$`. Scene IDs are lowercase
RFC 9562 UUIDv7 strings. Flag records are strictly ascending by ID and unique.

## AX-FLW-001 — `createSceneRollbackToken`

Signature: `(sceneId: string, generation: number,
flags: readonly SceneRollbackFlag[]) => SceneRollbackTokenV2`.

Inputs: valid scene ID; safe integer generation `0..Number.MAX_SAFE_INTEGER`; dense,
unadorned array of `0..65,535` frozen data-only flag records in any order.

Output: deeply frozen, independently owned v2 token with flags sorted by ID.

Errors: `TypeError` for structural/accessor/prototype/alias violations; `RangeError`
for ID, generation, count, or duplicate flag violations. Failure is atomic.

Complexity/allocation: cold `O(flags log flags)` and `O(flags)` owned storage.

## AX-FLW-002 — `encodeSceneRollbackToken`

Signature: `(token: SceneRollbackTokenV2, adapter: ProjectSha256Adapter)
=> Promise<Uint8Array>`.

Output: independently owned canonical UTF-8 envelope bytes, at most 1,048,576 bytes,
containing the lowercase SHA-256 digest of canonical payload bytes.

Errors: rejects malformed/noncanonical tokens, adapter failures/results, or output
limit overflow without mutating inputs. Complexity `O(bytes)` plus SHA-256.

## AX-FLW-003 — `decodeSceneRollbackToken`

Signature: `(bytes: Uint8Array, adapter: ProjectSha256Adapter)
=> Promise<SceneRollbackTokenV2>`.

Inputs: exact `Uint8Array`, 2..1,048,576 bytes. Accepts canonical payload schema 1
or 2 within an exact envelope; v1 migrates by adding generation zero.

Output: deeply frozen, independently owned v2 token.

Errors: rejects BOM, invalid UTF-8/JSON, noncanonical bytes, fields, digest, schema,
IDs, ordering, duplicates, limits, adapter results, and post-await caller mutation.
The function snapshots input before awaiting. Complexity `O(bytes + flags log flags)`.

## Required evidence

- byte-identical repeated encode and v2 round-trip;
- v1→v2 deterministic migration;
- every schema/range/structure/accessor/prototype/dense-array boundary;
- digest and every payload byte corruption, BOM, invalid UTF-8, whitespace,
  duplicate JSON keys through noncanonical re-encoding, and byte ceilings;
- input/adapter mutation and rejection isolation;
- 65,535-flag ceiling and representative Node/Chromium timing;
- no production import until approval.
