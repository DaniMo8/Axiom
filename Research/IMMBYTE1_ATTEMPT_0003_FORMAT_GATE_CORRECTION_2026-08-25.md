# IMMBYTE1 attempt 0003 format-gate correction — 2026-08-25

Attempt 0003 was never advanced from research evidence, but its 29 overlong lines
were still scanned by the repository-wide governance gate. Attempt 0004 had
already reproduced the same implementation and tests with formatting-only line
wrapping. To keep failed evidence inspectable while restoring the global gate,
the attempt-0003 source and test files were replaced through `apply_patch` with
the formatted attempt-0004 source and tests. No runtime semantics, contract,
lifecycle state, production file, approval entry, or evidence claim changed.

The pre-correction hashes reported by the implementing agent remain in the task
record. The post-correction files must be rehashed and all focused, type,
experiment-evidence, and governance gates rerun before this correction is relied
upon. Attempt 0004 remains the append-only review target.
