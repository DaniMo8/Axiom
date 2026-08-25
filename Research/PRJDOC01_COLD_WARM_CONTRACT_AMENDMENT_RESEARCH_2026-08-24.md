# PRJDOC01 cold/warm contract amendment research

Status: research and contract recommendation only; no lifecycle or production authority  
Date: 2026-08-24

## Decision

Do **not** keep the 25 ms cold gate and do **not** replace it with one larger,
unqualified number. The gate measured the wrong interaction class and the V3
corpus is not sufficient to calibrate a portable cold-open promise.

Keep the 0.05 ms P95 warm owner budget. Replace the proposed cold contract only
after a tiered end-to-end benchmark with two separately reported obligations:

1. **UI responsiveness:** Open, Save, checkpoint, and Build preparation must run
   outside the editor/rendering main thread once a page can exceed 50 ms. The UI
   must acknowledge the creator action within 100 ms, expose a named phase and
   real completed/total records, and permit cancellation before publication.
2. **Worker throughput:** use the already approved project-processing corpus
   tiers rather than inventing a PRJDOC-only threshold. Descriptor authority is
   charged inside the complete Project operation. At 1k/10k/100k authored
   records, retain evidence against the existing full-validation ceilings of
   60/450/4500 ms P95 until a v2 end-to-end baseline is independently approved.
   A PRJDOC subphase may have a diagnostic allocation, but passing that
   allocation cannot pass Open or Save.

The 4,096-document plus 4,096-blob V3 corpus contains 8,192 descriptor records,
not 4,096 Project objects. Its 168.683 ms P95 is compatible with the existing
10,000-entry 450 ms full-validation ceiling, but this is only a classification;
it is not a new pass because the benchmark omits package I/O, payload/hash
verification, publication, and low-tier devices.

## Actual creator workflows

The candidate currently labels one constructor “Open/Save/Build”, but those are
not equivalent interactions.

- **Open** reads an untrusted `.axiom2` package, decodes and validates its
  Manifest and package closure, then publishes a new editor authority. No editor
  authority exists before success. It is a user-visible cold navigation/load
  operation and needs cancellation before publication.
- **Save** starts from the current already-validated Project authority, prepares
  canonical bytes and hashes in the background, stages and reads them back, and
  publishes only after verification. The existing valid generation remains
  usable while work runs.
- **Autosave/checkpoint** is background durability work over a revision-fenced
  snapshot. It must never block editing or replace the last valid generation on
  cancellation/failure.
- **Build preparation** is a separate, explicitly initiated pipeline. It may
  reuse the exact immutable descriptor authority for the same Project revision,
  but it must not turn that cache into authored truth.

Therefore a cold constructor is not an interactive lookup, and Save/checkpoint
must not reconstruct an authority merely because a consumer lacks a nominal
handle.

## Ownership finding: Manifest validation is upstream

Manifest validation already belongs upstream:

- `decodeProjectManifestV2` decodes untrusted bytes and calls
  `validateProjectManifestV2`;
- `encodeProjectManifestV2` also validates before canonical encoding;
- the Project-v2 persistence snapshot and checkpoint paths independently decode
  and verify the prepared package; and
- PRJDOC01 currently calls `validateProjectManifestV2` again even when its input
  is the frozen value produced by those boundaries.

The repeated scan is defensible only because a plain frozen
`ProjectManifestV2` has no unforgeable provenance. Accepting it as “already
validated” would be unsafe. The correct repair is an authentic nominal owner,
not a boolean, brand property, caller assertion, or exported constructor.

The nominal owner should be created by the canonical Manifest decode/validation
boundary and backed by module-private state. PRJDOC may consume only that exact
live owner, whose private snapshot is the validated immutable Manifest. A raw
object still takes the hostile validation path. Save/checkpoint/Build consumers
for the same Project revision share the owner; replacement revision or explicit
destroy invalidates it. This preserves validate-once ownership while removing
duplicate work from downstream composition.

This is an ownership refactor, not proof that cold Open is faster: end-to-end
Open must still include the one authentic Manifest validation.

## Options considered

### Optimize the canonical Manifest validator

Worth a separate experiment, because V3 attributes 101.689 ms P95 of 168.683 ms
to canonicalization, decoding, and validation. Likely experiments include a
single-pass bounded canonical clone/validator and ordinal comparison in place of
locale collation. It must retain accessor/symbol/prototype/cycle/depth/node/
string/byte rejection and byte-identical encoding. It may not replace the
canonical hostile boundary with partial checks. This is the best throughput
option, but it does not fix duplicate ownership by itself.

### Consume an authentic validated Manifest owner — recommended first

This aligns ownership and avoids a second complete validation after Open or
snapshot preparation. It is the smallest lawful architectural correction. The
proof must compare a real pipeline—untrusted bytes to nominal Manifest owner to
descriptor owner—against the current real pipeline, not time the downstream
subphase while excluding upstream validation.

### Establish a distinct cold-open budget with progress/cancellation

Also required, but only at the end-to-end workflow level and after tier
calibration. It must not be used to bless synchronous main-thread work. Axiom's
approved performance policy already requires worker execution, progress between
owned pages, cancellation before publication, and 1k/10k/100k evidence. Windows
guidance classifies 100–200 ms as “fast”, 300–500 ms as interactive, and longer
operations as needing visible wait feedback; web guidance treats any main-thread
task above 50 ms as a long task. These reinforce the split between response time
and worker completion, not a single 25 ms cold ceiling.

Primary references:

- Microsoft, responsive interaction classes:
  https://learn.microsoft.com/en-us/windows/apps/develop/performance/responsive
- Microsoft, progress control semantics:
  https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/progress-controls
- web.dev, main-thread long tasks above 50 ms:
  https://web.dev/articles/optimize-long-tasks
- Unreal Engine Asset Registry, unloaded metadata index precedent:
  https://dev.epicgames.com/documentation/unreal-engine/asset-registry-in-unreal-engine
- Unity Asset Database retained metadata/import precedent:
  https://docs.unity3d.com/Manual/AssetDatabase.html

## Representative corpus and platform matrix required for amendment

Measure 30 fresh processes per cell and retain every raw sample, runtime and
machine fingerprint. Each corpus must include all four domains, non-empty
entry-Game/start-Scene, capability locks, heterogeneous MIME values and byte
sizes, shuffled incoming descriptors, and adversarial near-limit strings. Do
not use the current all-Asset, one-byte-blob, empty-lock corpus alone.

Required sizes are 1k, 10k, and 100k total authored records, with document/blob
ratios 90/10, 50/50, and 10/90. Required scenarios are raw package Open,
unchanged Save/checkpoint reuse, one-document revision Save, and Build reuse.
Report package read/decode, Manifest ownership, descriptor closure/indexing,
payload/hash verification, canonical encode, stage/readback, publication, total
elapsed, peak retained bytes, time to first UI acknowledgement, longest
main-thread task, cancellation latency, and failure atomicity.

At minimum calibrate:

- reference desktop (the current governed runner);
- low-tier x64 desktop/laptop with power-saving mode;
- supported ARM64 device or a documented absence waiver;
- Chromium and one other supported browser worker implementation.

Power state, OS, browser/runtime, CPU model/logical cores and available memory
are evidence fields, not inferred labels.

## Proposed amendment text

> PRJDOC descriptor lookup is a warm, revision-scoped read over an authentic
> nominal Manifest/descriptor owner and remains <= 0.05 ms P95 per operation on
> the maximum retained owner corpus. Cold Project Open, Save/checkpoint and Build
> preparation are distinct worker workflows. They acknowledge the initiating UI
> action within 100 ms, contain no main-thread task above 50 ms, report bounded
> phase progress, support cancellation before publication, and preserve the last
> valid authority on failure or cancellation. Complete worker P95 and retained
> memory are gated at the approved 1k/10k/100k Project-processing tiers on every
> supported platform class. Descriptor subphase measurements are diagnostic and
> cannot independently pass the complete workflow. A downstream descriptor
> boundary may skip Manifest revalidation only when consuming the unforgeable
> live owner returned by the canonical Manifest validation/decode boundary for
> the exact Project revision.

## Evidence disposition

V3 remains a valid negative result against its original 25 ms contract. Do not
rewrite it as a pass. The amendment requires a new benchmark protocol and
independent review. No production/catalog/lifecycle record should change until
the nominal-owner experiment, end-to-end corpus, tier evidence, cancellation,
progress, memory, and failure-atomic checks all pass.
