# AGGEVID1 attempt 0008 independent review — 2026-08-25

Status: independent review of a stable differential corpus. Corpus and runtime
files were not edited. This document makes no approval, publication, adoption or
lifecycle advancement claim.

## Pinned hashes

Attempt 0008 contains three files, not six:

- `v3-v7-differential-corpus.test.ts`:
  `3cfa161467088943ac5b5d5e68ca0877126facd0cab6666e46a008dc07efd5f0`
- `README.md`:
  `7e41656b07946c356562d4df295f1fb57c9b03286d0f8bf3ef2c9520109d8cb7`
- `evidence.json`:
  `fbc3a8427dee5caa03262d410fc143d54daa4c7d5a8a0c713319d9201fad59b9`

## Reproduced gates

- Focused corpus: **11/11 tests passed**, 0 failed, 347.287 ms reported
  duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).

## Actual case count

The eleven Node tests contain:

- 68 issuance differential fixtures passed through the common `parity` helper:
  6 named accepted cases, 10 root/array cases, 7 release cases, 20 path cases,
  5 output cases, 6 byte/storage cases, 5 reference cases, 8 canonical-evidence
  cases and 1 offset-view case;
- 2 getter scenarios (root field and release-array element), each run directly
  against both engines; and
- 8 Project-binding scenarios: one ordinary valid binding, six invalid scalar
  combinations and one maximum valid revision.

That is 78 semantic scenarios overall, with getter scenarios producing four
engine executions and binding scenarios comparing both engines.

## P1 evidence defect — parity does not assert intended outcome

The common helper captures each engine and asserts only:

```text
deepEqual(v7Outcome, v3Outcome)
```

It does not assert that a fixture in the accepted test has `ok:true`, and it does
not assert that a fixture in any rejection test has `ok:false`. Therefore both
implementations may reject a named accepted fixture or accept the same named
hostile fixture and the corpus still passes. Likewise, rejection groups do not
pin the expected exception class/category; they only require equality.

This is a P1 defect in the proposed parity evidence, not a demonstrated v7 runtime
defect. Every case descriptor must include expected accept/reject. Rejections must
pin expected exception class and a stable semantic category. Accepted cases must
assert success before comparing complete normalized results.

## Fresh-fixture independence

Most builders create a fresh complete fixture on each helper call, so v3 and v7
receive independent byte arrays. Mutation, detachment and canonical transforms are
fresh per engine. Binding owners are also issued from separately constructed
fixtures.

There are exceptions:

- sparse, adorned and symbol-bearing release arrays are created once outside their
  builders and reused by both engines;
- several release-shape cases close over one frozen `base` row reused by both;
- shared helper constants are immutable, but contained typed arrays are mutable.

The reused cases are not mutated by current implementations, so no observed result
is contaminated, but the README's “fresh independent fixtures” statement is not
literally universal. Every builder should allocate its complete object/array/byte
graph independently, and a post-run fingerprint should prove the first engine did
not mutate its input.

## Accepted projection completeness

The accepted `Outcome` compares only aggregate digest, release count, output-row
count and unique-output count. It does not compare:

- complete inspected release rows;
- P-final/P-template metadata;
- ordered output inventories and evidence hashes;
- release ID in the normalized projection;
- defensive deep-freeze and mutation isolation;
- zero retained source bytes; or
- inactive/activation/replay state.

Thus two implementations can agree on the four scalars while differing in the
authority projection. Normalize and deep-compare complete inspections, then mutate
returned projections and re-inspect both owners.

The accepted set usefully covers minimum shape, multiple outputs, identical shared
output, NFC Unicode, 256 releases, 4096 rows, a non-zero-offset view and alternative
record insertion order. Missing accepted cases include exact 1,024-code-unit path,
valid astral characters, multiple valid Project IDs, distributed 4096 rows,
separate-but-identical backing buffers and exact byte-limit cases.

## Failure-category quality

The category mapper returns the first matching substring from a coarse token list.
It can collapse distinct failures: evidence-byte failures may become `bytes`, row
overflow becomes `4096`, and direct messages outside the list become unstable raw
text. The corpus never asserts an independently expected category. Because v7 is
a source fork of v3, equal vague categories provide weak protection against shared
bugs.

Use an explicit case table with stable expected categories such as `shape`,
`array-shape`, `aggregate-identity`, `release-order`, `path`, `byte-storage`,
`byte-disagreement`, `file-limit`, `aggregate-byte-limit`, `row-limit`,
`output-order`, `output-conflict`, `evidence-canonical`, `evidence-digest` and
`binding`. Assert exception class independently.

## Coverage audit

### Canonical evidence

Covered: compact JSON, no LF, extra LF, CRLF, leading space, BOM, one-space and
four-space indentation. Missing: a literal accepted golden byte array and
independent digest, property-order substitution, output-inventory reorder,
semantic P-final/P-template/output substitution with otherwise valid canonical
bytes, malformed versus wrong evidence digest as separate categories, evidence
length edges and canonical maximum/max-plus-one.

### Paths and Unicode

The 20 rejected paths cover empty/absolute/drive/URI/backslash, empty/dot segments,
Windows reserved/trailing components, NUL, C1, bidi, BOM, non-NFC, lone surrogate
and noncharacters. Coverage is useful. Missing: every C0/C1 class, low surrogate,
malformed pairs, longest valid/max-plus-one path, accepted astral/NFC cases,
remaining default-ignorables, and the still-unsettled case-fold collision policy.
P-final and P-template have only two path examples rather than the full matrix.

### Reference records and exact shapes

Covered: null P-final, mutable P-template, extra P-final field and two non-output
path hazards. Missing: each missing/extra/accessor/symbol/prototype case for
P-final, P-template and output records; malformed digest forms; output record
shape; reference-array accessor/adornment; and zero getter assertions at every
nested field.

### Byte/storage boundaries

Covered: byte mutation, wrong claimed hash, evidence mutation, typed-array
subclass, SharedArrayBuffer, detached P-final and accepted offset view. Missing:
non-typed values, empty views, detached/template/output/evidence roles,
ResizableArrayBuffer where supported, view-length/offset hash disagreement,
64 MiB exact and +1, aggregate 1 GiB exact and +1, safe arithmetic, and
failure-before-proportional-allocation/zero-authority observations.

### Output and aggregate limits

Accepted 4096 rows and 256 releases are covered; 257 releases rejects. The 4097
case places all rows in one output array, so it triggers the per-array 4096 limit,
not the cumulative aggregate-row branch. Add a distributed 4097 case across two
or more individually valid release inventories. Valid same-path/different-content
collision is covered, as are unsorted and duplicate intra-release paths. Add
conflicts at first/middle/last positions and total-versus-unique count projection.

The 16 MiB aggregate-canonical branch may be unreachable under current row/path
ceilings; require an arithmetic reachability proof rather than a fabricated test.

### Project binding

Covered: one valid binding, maximum valid revision, malformed Project ID, negative,
fractional, NaN, infinity and overflow revision. Missing: revision/string/bigint/
null types, wrong UUID version/variant/uppercase, forged v3 owner, inactive v7
batch/aggregate-shaped values, copied binding inspection, multiple Project bindings,
and proof that binding does not consume or mutate aggregate authority.

### Getter and platform tiers

Only root `format` and release-array index getters have count-zero assertions.
Every field at every record layer and output/evidence arrays remains missing.
Proxy traps are explicitly out of scope. The corpus has no Windows/macOS/Linux
series, locale/time-zone variants or resizable-buffer host matrix.

## Required remaining tiers

1. Fix the P1 expected-outcome oracle and compare complete accepted projections.
2. Generate every-field getter/accessor/exact-shape tables with zero getter counts.
3. Add isolated high-memory workers for exact 64 MiB/+1 file and 1 GiB/+1
   aggregate boundaries, with process memory ceilings and failure/retention checks.
4. Add distributed aggregate-row overflow and independent literal canonical
   golden/oracle fixtures.
5. Run deterministic fresh-process corpus subsets on governed Windows, macOS and
   Linux, including host-supported resizable buffers.
6. Preserve Proxy traps, authentic publication inventory/platform hashing and
   Project-lock authority as explicit external gates rather than claiming them
   through differential equality.

## Disposition

Attempt 0008 materially expands parity coverage and all eleven tests pass, but its
central helper can pass the wrong shared outcome and its accepted projection is
incomplete. The resource, getter and platform tiers are also unfinished. It is
useful **research-only** evidence, not sufficient to clear v7 parity or lifecycle
gates. No approval claim is made.
