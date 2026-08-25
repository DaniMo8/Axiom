# canonical rollback-token research

Status: RESEARCH COMPLETE — specification candidate  
Updated: 2026-08-07

## Evidence reviewed

- RFC 8785 defines a deterministic JSON representation suitable for repeatable
  hashing: https://www.rfc-editor.org/rfc/rfc8785
- Web Crypto `digest()` provides SHA-256 over a complete buffer and is broadly
  available, including workers, but does not stream:
  https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest
- The HTML lifecycle defines `pagehide` and its `persisted` signal; cleanup cannot
  assume a document is permanently discarded:
  https://html.spec.whatwg.org/multipage/nav-history-apis.html

Axiom's AX-PRJ-003–005 already impose stricter canonical-input rules than ordinary
`JSON.stringify`: finite numbers, no lone surrogates, dense unadorned arrays, plain
data objects, bounded depth/nodes/bytes, exact UTF-8, and injected SHA-256 ownership.
The rollback codec should reuse those governed primitives rather than introduce a
second serializer or a dependency.

## Competing designs

1. In-memory closure token: fastest, but cannot survive owner release, reload, worker
   transfer, or schema evolution. Rejected.
2. Raw canonical JSON: deterministic and readable, but a bit flip can remain valid
   canonical JSON and silently alter a flag. Rejected without integrity metadata.
3. Binary field protocol: compact, but duplicates canonical/versioning machinery and
   adds endian/string parser surface. Deferred until measurements prove JSON material.
4. Canonical envelope with SHA-256 payload digest: independently owned, deterministic,
   corruption-detecting, migration-friendly, and reuses approved code. Selected.

## Selected schema and limits

The outer version-1 envelope contains exactly `digest`, `magic`, and `payload`.
`digest` is lowercase SHA-256 of the canonical payload bytes. The current payload is
version 2 and contains exactly:

- `magic: "AXIOM_SCENE_ROLLBACK"`;
- `schemaVersion: 2`;
- `sceneId`: lowercase RFC 9562 UUIDv7;
- `generation`: safe integer `0..Number.MAX_SAFE_INTEGER`;
- `flags`: sorted unique records `{ id, value }`, where `id` is a lowercase durable
  key of 1–128 ASCII characters and `value` is boolean.

Version 1 omitted `generation`; migration supplies zero. Maximum token size is 1 MiB,
maximum flags are 65,535, and the codec owns every returned byte/object. These limits
bound Web Crypto's whole-buffer requirement.

## Outside-the-box checks

- The digest covers the payload rather than the whole envelope, avoiding a recursive
  digest field and allowing future envelope metadata without altering state identity.
- Sorted flag records are both a canonical state representation and a merge-friendly
  diff surface; no object-key/prototype ambiguity enters gameplay state.
- The digest adapter is injected. HTTP uses Web Crypto; direct-file mode can use the
  same browser API where available, while tests use Node's native SHA-256. No custom
  cryptography is added.
- Tokens are reconstruction references, not hidden live owners. An asset/scene resolver
  must validate that referenced durable IDs still exist before releasing the source.

## Rejection gates

Reject adoption if any noncanonical/BOM/invalid-UTF-8/duplicate-field input passes,
any digest mutation passes, v1 migration is nondeterministic, source aliases escape,
or 65,535 flags exceed the 1 MiB limit. Browser encode/decode must remain below the
8 ms publication budget for representative 1,024-flag tokens; larger tokens are cold
recovery data and must be measured separately.
