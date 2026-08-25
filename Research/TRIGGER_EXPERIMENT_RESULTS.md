# trigger experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## H25-A exact sparse wakeup

Corpus: 1,000,000 rules, 100,000 data keys, one read edge/rule, and 100 committed
changed keys. Reverse spans evaluated 1,000 exact candidate rules versus 1,000,000
polling checks. Both checksums were `499500000`. Reverse storage was 4,400,004 bytes,
or 4.41 bytes/read edge including key offsets, below the 24-byte ceiling.

After equal warmup, the Node measurement was:

- polling: 5.4048 ms;
- indexed from the M24 changed-key list: 0.0847 ms;
- measured speedup: 63.8x;
- evaluation-count reduction: 1,000x.

The stated 100x wall-time gate is not met in the single-round Node run. A corrected
Chrome 151 corpus times 100 in-place rounds and measures `1337.0002x` P50 and
`2029.5019x` P95 with exact checksums. Full-change fallback is exact at `0.7063x`
polling. A 1/4/16/32-read corpus deduplicates broad readers exactly and the four-read
case uses `6.10001` bytes/edge. H25-A's isolated numeric gates therefore pass;
M24 ownership, allocations, compatibility targets, and hostile integration remain.

At 100% changed keys the indexed path evaluates exactly all rules and produces the
same checksum, establishing the full-work fallback semantics.

## H25-D condition interning

For 1,000,000 rules sharing 1,000 unique 32-byte canonical condition records:

- uninterpreted duplicate storage: 32,000,000 bytes;
- interned records plus one u32 reference/rule: 4,032,000 bytes;
- saved fraction: 87.4%.

An actual million-record/1,000-unique/32-byte compiler follow-up saves `87.3875%`
and preserves every rule reference. A constant-digest adverse corpus proves full-byte
collision checks. Compilation takes `298.5700 ms` versus `25.3604 ms` for copy
(`11.7731x`), far above the `1.5x` ceiling. H25-D is therefore **REJECTED**.

## Verification

Four isolated tests pass exact million-rule equality/count/bytes, exact full-change
fallback, duplicate-heavy memory, and malformed/excessive limits. Experiment and
test TypeScript configurations pass.

## H25-B atomic page-fork cascade

A 10,000-effect transaction committed in 1.2148 ms, below the 2 ms reference gate.
It copied 40,000 bytes for 40,000 bytes of changed pages: 1x changed-page storage,
below the 2x ceiling. The source owner remained independent.

Failure was injected at every one of 10,000 effect positions. All 10,000 attempts
returned the exact failed index and the shared source checksum remained zero. The
full failure sweep took 1,303.5 ms as an offline experiment; failure testing is not
a runtime workload. Integer overflow and malformed indices also publish nothing.

H25-B passes the isolated Node gates. Browser timing and integration with the final
M24 page owner remain prerequisites for adoption.

## H25-C causal-tree eviction

With capacity four, inserting three two-record trees evicts exactly the oldest whole
tree and retains sequences `[10,11,20,21]`; every non-root parent remains present.
Invalid parent topology is rejected. Oversized trees retain a root-first prefix and
increment an explicit truncation count. A typed-array follow-up uses exactly 12
bookkeeping bytes/record with exact parent links and an explicit truncation flag.
Side-arena bytes, wrap generations, varied trees, and browser evidence remain.

Four additional isolated tests cover exact page commit/base independence, injected
failure rollback, complete-tree eviction/parent validity, bounds/overflow/topology,
and the 10,000-effect byte boundary.

Three follow-up tests cover actual condition compilation, deliberate digest
collisions, exact references, typed trace bytes/parents/truncation, and bad limits.

## Trigger graph and presentation schedule

A 4,096-trigger/4,680-edge randomized graph compiles identically after edge-order
reversal. An instantaneous `0>1>2>0` cycle reports that exact path, while a cycle
whose return edge is delayed is accepted. Ten seconds of authoritative 60 Hz work
presented at 30, 60, and 144 Hz produces the identical state hash `2353403884`.
Three isolated tests cover these semantics, malformed delayed flags, and limits.
