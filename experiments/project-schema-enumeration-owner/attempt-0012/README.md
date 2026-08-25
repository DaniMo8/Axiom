# Attempt 0012

Append-only isolated correction. `semanticGraphDigest` normalizes semantic
records/findings without payload, revision or generation fences.
`exactClosureDigest` binds Project ID, registry, four domain revisions/indexes,
document schema/payload fences, and full exact records/findings; `digest` is the
exact closure digest. Registry policy owns one designated root ID per domain,
while additional same-kind Asset/Data documents use non-root identity records.

Pointers explicitly allow the empty pointer, cap UTF-8 bytes at 512, support
multi-segment `~0`/`~1` syntax, and reject controls and unpaired surrogates.
Proxy traps remain a platform limitation. Provenance is syntactic. External
authority, BlobSet verification, workers, cancellation, transactions,
performance evidence, approval, production use and lifecycle eligibility remain
unsolved.
