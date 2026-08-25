# Implementation record

- Parent semantics: immutable attempt 0007.
- New candidate failpoint: `acquisition-after-preflight`.
- Exact tested ceilings: 256 releases, 4096 rows, 64 MiB per file, 1 GiB total.
- Hostile byte shapes: detached, shared, subclass, resizable when supported, and
  nonzero-offset ordinary views.
- Settlement checks cover stale-hash and post-copy failures, terminal evidence,
  released bytes, and zero live acquisition state.
- The only 64 MiB successful commit performs a bounded private copy. The 1 GiB
  exact-boundary case is stopped before allocation and reuses one backing store.

Known gaps: authentic adapters, independent approval, publication/adoption, a
resource-qualified full 1 GiB success run, and a performance comparison.
