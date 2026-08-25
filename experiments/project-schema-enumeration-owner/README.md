# Project schema enumeration owner experiment

Status: isolated research experiment. It is not approved, published, adopted,
cataloged, or production-importable.

This experiment probes the smallest nominal registry/enumeration boundary from
`Research/PROJECT_V2_SCHEMA_ADAPTER_REGISTRY_AND_ENUMERATION_OWNER_CONTRACT_2026-08-25.md`.
It uses fixed internal four-domain fixture adapters over canonical JSON bytes;
there is no callback registration API. Module-private WeakMaps authenticate the
registry, domain, and enumeration owners.

The slice demonstrates exact binding keys, canonical resources/references/blob
uses, deterministic digesting, cross-kind raw-ID collision rejection, the
Game/Scene/Asset/Data direction matrix, required versus optional missing-target
findings, distinct critical/optional unknown-schema findings, defensive
inspection, and getter-zero rejection for hostile raw document arrays.

Deliberate omissions are material: this experiment has no worker boundary,
cancellation, authentic production domain owners, trusted adopted-artifact
resolver, provenance authority, BlobSet equality, transactional composition,
performance evidence, request publication, approval, or production adoption.
Its JSON fixture decoder is not a universal schema walker and must not be copied
to production.

Run the focused test with:

```text
node --experimental-strip-types --test experiments/project-schema-enumeration-owner/project-schema-enumeration-owner.test.ts
```
