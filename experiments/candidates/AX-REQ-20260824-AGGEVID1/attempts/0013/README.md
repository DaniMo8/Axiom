# AGGEVID1 attempt 0013

Research-only minimal correction to reviewed attempt 0012. V10 preserves the fused v9 metadata and copy/hash/canonical phases, exact digest semantics, nominal inactive activation, zero retained source/evidence bytes, and the full directed differential corpus.

The sole semantic correction is a complete pre-copy loop that rejects every release whose supplied evidence byte length differs from its already computed expected canonical evidence length. This loop runs before the first artifact or evidence copy/hash operation. The focused hostile test corrupts an earlier artifact while also supplying wrong-length evidence and proves that the canonical-length fence wins before the copy/hash phase begins.

Limitations are unchanged: raw frozen fixture bytes are an explicitly named oracle input, not authentic AX-TOOL-CAP-015 publication-inventory or immutable-lease authority. No Proxy-safety claim is made. The independent-size run used 30 fresh processes at exactly 256 releases and 4,096 output rows. Full-operation P95 was 45.3767 ms against the unchanged 25 ms budget, so performance still honestly fails. Activation was 0.0833 ms P95. Memory figures are endpoint deltas only and make no peak-memory claim. This attempt claims no approval, publication, adoption or lifecycle transition.

Run:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260824-AGGEVID1/attempts/0013/*.test.ts`
