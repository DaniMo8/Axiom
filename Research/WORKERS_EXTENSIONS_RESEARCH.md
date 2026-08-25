# workers and typed-extensibility research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Platform and security evidence

HTML workers run independently of UI scripts, support module workers, messaging,
structured cloning, transfer, suspension, and termination. The specification also
warns against excessive worker creation. Axiom uses a small bounded dedicated-
worker pool, never one worker per asset/entity/job.
<https://html.spec.whatwg.org/multipage/workers.html>

CSP `worker-src` controls worker URLs and falls back through other directives. The
hosted build must operate under `default-src 'self'`, explicit worker policy, no
`eval`, and no remote code. The direct-file standalone must retain a synchronous
fallback because worker/blob/module behavior varies by origin and policy.
<https://www.w3.org/TR/CSP/#directive-worker-src>

ShadowRealm is not a finished security boundary and cannot justify running untrusted
game code. Axiom initially supports typed declarative extensions, not arbitrary
third-party JavaScript.

## Worker ownership

One scheduler owns zero to a capability/tier-dependent maximum dedicated workers.
Jobs have durable sequence, kind, priority, deadline class, immutable input manifest,
declared byte/work ceilings, cancellation generation, result schema, and publisher.
Worker modules are self-written build artifacts with a version/protocol digest.

Inputs are canonical records plus independently owned `ArrayBuffer`s. Transfer is
preferred only when the sender relinquishes ownership; shared mutable memory is not
part of the minimum engine. Every transfer has a byte ledger. The receiver validates
schema, lengths, finite values, limits, version, and cancellation both before work
and before result publication.

Scheduling is deterministic by priority, deadline class, and sequence. Wall-clock
budgets can defer cosmetic/editor work but cannot reorder authoritative publication.
Results publish at fixed transaction boundaries in request-sequence order unless a
contract explicitly permits independent keys. A crashed/timed-out worker is
terminated, its in-flight ownership recovered or discarded exactly once, and the
job retried only under a declared policy.

Direct-file/single-core/worker-blocked fallback executes the identical pure job
kernel incrementally on the main thread under work-unit budgets. Worker acceleration
cannot change bytes or authoritative outcomes.

## Typed gameplay extension boundary

The safe initial extension model is data plus bounded bytecode interpreted by an
approved VM. Modules declare ID/version, requested capabilities, schemas, exported
conditions/effects/tasks/generators, instruction/stack/memory/state limits, and
migration rules. Capabilities are narrow handles: read named M24 data, stage allowed
effects, query bounded physics/navigation, emit declared events, or request cosmetic
cues. There is no DOM, network, storage, clock, randomness, prototype, dynamic code,
or engine-object access.

Bytecode has a closed typed opcode set, structured forward control flow, bounded
loops with static maxima, canonical f64/i32 semantics, explicit PRNG streams, no
recursion initially, and validation before publication. Execution is transactional;
quota/type/stale-handle failure publishes nothing and records a causal diagnostic.
Editor trust UI displays requested capabilities and provenance. Project loading can
disable missing/incompatible extensions while preserving their opaque canonical
records for repair; exported games include only explicitly approved modules.

## Novel hypotheses

### H35-A — adaptive transfer-versus-copy threshold

Measure clone and transfer including ownership replacement. Adopt a size threshold
only if it improves end-to-end P95 >=20%, lowers peak duplicate bytes, and cancellation
cannot strand ownership. Otherwise use simpler per-job policy.

### H35-B — deterministic publish reorder buffer

Let workers finish freely but publish by sequence/key. Adopt if parallel speedup is
>=1.5x for four representative jobs, buffer stays under 16 MiB/64 results, and slow-
job head-of-line blocking has an explicit independent-key escape with proof.

### H35-C — continuation-based main-thread fallback

Compile the same job kernel as bounded continuations. Adopt if output is byte-
identical, each slice stays <=2 ms, and continuation state adds <=10% bytes. Otherwise
provide separate small synchronous kernels with cross-oracles.

### H35-D — declarative extension fusion

Intern identical pure condition/expression bytecode across modules. Adopt if memory
saves >=25%, capability boundaries remain intact, digest collision is byte-checked,
and diagnostics preserve original module/source locations.

## Required experiments and budgets

Worker unavailable/zero/one/four; direct file and CSP; clone/transfer at 0 B to 64
MiB; cancellation before/during/after transfer; crash/timeout/stale results; context
reload; deterministic publication; hostile messages/accessors; VM validation, loop/
stack/instruction/memory quota, NaN, stale handle, migration, missing module, and
transaction rollback. Safe: <=2 workers, 128 queued jobs, 64 MiB in-flight transfers,
2 ms fallback slices, <=100k VM instructions/tick/module, 1 MiB VM state/module.

No production API is approved.
