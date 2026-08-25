# ADR-002: Optimization gates

Status: Accepted  
Date: 2026-08-02

## Context

Many rendering optimizations shift cost rather than remove it. Browser GPU
translation, validation, asynchronous execution, garbage collection, display
refresh, and mobile tile architectures make hardware folklore unreliable.

## Decision

An optimization may become production-approved only if it satisfies all gates:

1. **Correctness:** output meets a written invariant under boundary and adversarial
   cases.
2. **Isolation:** an A/B implementation exists with identical public behavior.
3. **Warm-up:** compilation/JIT/cache warm-up is excluded but reported.
4. **Distribution:** median, P95, P99, maximum, sample count, and confidence or
   repeated-run spread are recorded.
5. **End-to-end:** a frame-level test confirms that a microbenchmark improvement
   survives integration.
6. **Memory:** CPU and estimated GPU-memory deltas are recorded.
7. **Compatibility:** required features and fallback behavior are explicit.
8. **Quality:** visual or simulation degradation is bounded and testable.
9. **Reversibility:** the engine can disable the technique by capability or
   measured profile without changing game code.

Results from one machine can reject a technique but cannot establish universal
approval. Promotion requires representative desktop-integrated, desktop-
discrete, and mobile/tile-based GPU evidence.

## Anti-benchmark rules

- Do not optimize loops whose outputs are unused.
- Randomize trial order when thermal or background effects could bias variants.
- Use deterministic input data and publish its shape.
- Do not allocate or log inside timed hot loops unless allocation/logging is the
  subject under test.
- Never call a synchronous GPU completion operation to make timings convenient.
- Report regressions and inconclusive results.

