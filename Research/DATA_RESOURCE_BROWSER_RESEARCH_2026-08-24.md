# Data resource browser research

Status: isolated R7 research · 2026-08-24

## Existing Axiom baseline

- AX-TBL-004 already provides immutable stable-order bounded windows for one table. It does not discover all Data resource categories, expose copyable typed Data identity, provide a typed picker, or join explicit project usages.
- AX-REF-001–004 index explicit cross-domain edges, but the finder UI starts from an edge query rather than a searchable Data resource catalog and does not constrain selection by Data resource or schema type.
- Existing schema, item, flag, localization, save-profile, derived-value, table, and Runtime Watch editors are separate surfaces. R7 requires one creator browser across them.

Composition is therefore insufficient: a caller would have to scan unrelated authorities, infer resource categories, join IDs outside a validated boundary, and hand-build picker constraints. That duplicates identity and reference policy in every editor.

## External primary-source comparison

- Unreal `FDataTableRowHandle` identifies a row by both its table and row name; its Data Registry ID similarly combines registry type and item identifier. This supports typed, contextual picker identity rather than unqualified display strings.
- Unreal Data Registries expose known registry types in dropdowns, explicitly describing this as protection against spelling errors and a faster selection workflow. Axiom should return a typed picker projection rather than accept pasted free text.
- Unreal Data Tables bind rows to a declared row structure and warn callers not to retain row pointers across reimport. Axiom's candidate therefore returns owned immutable projections, optionally fenced by schema ID, rather than borrowed mutable records.

Primary sources:

- https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/FDataTableRowHandle
- https://dev.epicgames.com/documentation/unreal-engine/data-registries-in-unreal-engine
- https://dev.epicgames.com/documentation/unreal-engine/data-driven-gameplay-elements-in-unreal-engine

## Decision

Experiment with one read-only compiled Data resource browser. Keep authored stores authoritative and explicit reference edges authoritative. The candidate owns only copied search/index projections, returns bounded windows, makes stable typed identity directly copyable, and applies picker compatibility before presentation. This is the smallest boundary that satisfies browser, Copy ID, Find Usages, and typed picker workflow without inventing mutation authority.
