# AGGEVID1 attempt 0014

Research-only minimal successor to reviewed attempt 0013. V11 changes only the internal SHA-256 primitive: readily available owned byte spans are passed to Node's one-shot `crypto.hash("sha256", bytes, "hex")` instead of constructing and finalizing a `Hash` object. All validation, byte-copy, canonical evidence, aggregate digest, inactive activation, nominal ownership and zero-retained-byte semantics remain unchanged.

Runtime contract: this experiment requires a Node runtime exposing `node:crypto.hash`, supported from Node 20.12.0 and 21.7.0 onward. The module deliberately has no silent `createHash` fallback. A runtime lacking the named primitive must decline loading this candidate; any fallback path requires a separately measured attempt. Node's official documentation recommends the one-shot helper for smaller readily available inputs (at most roughly 5 MiB). Larger contract-valid spans remain correctness-supported by the same API, but this attempt makes no performance claim for them without independent measurement.

Primary runtime reference: https://nodejs.org/api/crypto.html#cryptohashalgorithm-data-outputencoding

The test oracle intentionally retains object-based `createHash`, providing an independent digest comparison. Raw frozen fixture input remains an oracle limitation rather than authentic AX-TOOL-CAP-015 publication-inventory or immutable-lease authority. Proxy safety is not claimed.

The independent-size run used 30 fresh processes at exactly 256 releases and 4,096 output rows. Full-operation P95 was 44.9251 ms against the unchanged 25 ms budget, so performance honestly fails. The 1.0% difference from attempt 0013 is not treated as causal without an interleaved comparison. Activation was 0.0969 ms P95; memory figures are endpoint deltas only. This attempt claims no approval, publication, adoption or lifecycle transition.

Run:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260824-AGGEVID1/attempts/0014/*.test.ts`
