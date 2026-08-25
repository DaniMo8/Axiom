# durable prefab child-ID allocation research

Status: COMPLETE FOR SPECIFICATION  
Updated: 2026-08-07

AX-GEN-012 correctly requires complete explicit occurrence mappings, but application
code has no governed bridge from authentic assigned rooms and bound AX-ENT-009 plans
to fresh durable UUIDs. Array-position hashes are rejected because prefab reordering,
deleted local keys, collisions, and reference migration would become implicit.

Selected design: one cold allocation function validates bindings, walks assigned
rooms and each immutable occurrence snapshot in compiler order, and calls an injected
UUID factory with `(provenance, key, ordinal)`. It stages all rows privately, rejects
invalid/duplicate IDs and any assigned-plan or nested-plan mutation during callbacks,
then returns a deeply frozen complete mapping accepted directly by AX-GEN-012.

Alternatives rejected: UUID generation inside the generation layer (hidden clock and
entropy authority), exposing a two-step mutable requirement builder, deterministic
hash IDs without a versioned collision/rebase protocol, and best-effort reuse.

The function does not persist mappings by itself. Persistence and sparse authored
overrides remain the next transaction specification; this slice closes only safe
durable allocation and compiler input construction.
