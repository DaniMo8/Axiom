# AGGEVID1 attempt 0015

Research-only canonical-serialization successor to attempt 0014. V12 replaces generic `JSON.stringify(value, null, 2)` object-graph construction only for the two fixed schemas used by this verifier: each release evidence body and the final aggregate projection. Field order, two-space indentation, commas, brackets and terminal LF are emitted explicitly. Every caller-derived string still passes through native `JSON.stringify(string)`, preserving JavaScript JSON escaping and Unicode behavior.

The emitter operates in O(releases + output rows) time and creates bounded strings plus the existing `TextEncoder` byte arrays. Existing canonical and aggregate byte ceilings remain authoritative. It does not become a general JSON serializer and has no runtime fallback; an unsupported future schema requires a distinct reviewed attempt rather than silently selecting generic serialization. Redundant evidence object graphs are no longer built solely for serialization.

The independent v3/createHash oracle, literal golden digest, full directed corpus, and targeted quote/emoji/U+2028/control/backslash cases pin byte identity. Raw frozen fixtures remain an explicitly named oracle limitation, not authentic AX-TOOL-CAP-015 authority. Proxy safety is not claimed.

The independent-size run used 30 fresh processes at exactly 256 releases and 4,096 output rows. Full-operation P95 was 45.3656 ms against the unchanged 25 ms budget, effectively unchanged from attempts 0013/0014 and therefore an honest failure rather than evidence that the emitter improved the complete operation. Activation was 0.0799 ms P95; memory figures are endpoint deltas only. This attempt claims no approval, publication, adoption or lifecycle transition.

Run:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260824-AGGEVID1/attempts/0015/*.test.ts`
