# Attempt 0017

Append-only isolated correction. Canonically ordered records are accumulated
into private mutable buckets in O(N), then every bucket is frozen exactly once
before owner publication. No bucket or retained array escapes; public queries
still return fresh deeply frozen copies. This removes v16's repeated array
spreads and their quadratic concentrated-use behavior.

`npm run experiment:project-schema-enumeration-v17` uses fresh Node processes
for 30 samples each at 1k and 10k concentrated Data resource uses and 10 samples
at 100k. It reports issue/parse, enumerate/merge/sort/digest/index, lookup-copy,
total, RSS and heap deltas, and rejects nondeterministic digests. Results are
provisional local Windows diagnostics, not calibrated pass evidence.

Cancellation remains missing because this synchronous experiment has no honest
checkpoint or worker cancellation contract. Typed purposes do not confer
platform hash authority. Proxy traps and external authority/provenance/BlobSet/
worker/transaction gaps remain explicit. No approval or lifecycle claim follows.
