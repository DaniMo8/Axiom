# Attempt 0013

Append-only isolated correction. Every finding carries exact `detail` and a
separate fence-free structural `semanticDetail`. Semantic graph hashing uses only
the structural detail and omits exact revision, generation and payload fences;
the exact closure retains all fields. Opaque revision/generation/payload changes
therefore preserve semantic identity, while schema family/version policy changes
remain semantic.

Pointers reject C0/C1 controls, bidi formatting/control characters, unpaired
surrogates and non-NFC text; NFC is required rather than normalized silently.
The UTF-8 cap, RFC6901 escapes and empty-pointer policy remain unchanged.
Proxy traps and external authority/provenance/worker/transaction/performance
gaps remain explicit. No approval, production use or lifecycle claim follows.
