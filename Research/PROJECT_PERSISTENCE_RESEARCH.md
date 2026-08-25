# project identity and persistence research

Status: RESEARCH COMPLETE — IMPLEMENTATION NOT APPROVED  
Date: 2026-08-06

## Question

How can Axiom own editable projects for years, recover from interruption, remain
portable across browsers and direct-file delivery, and still compile to compact
runtime data without allowing document metadata into hot loops?

## Primary-source constraints

- RFC 9562 defines UUIDs as 128-bit values. UUIDv7 places a 48-bit Unix
  millisecond timestamp first and retains 74 random/counter bits, making IDs
  sortable without making them content identities:
  https://www.rfc-editor.org/rfc/rfc9562.html
- RFC 8785 JCS provides deterministic JSON by restricting values to I-JSON,
  using ECMAScript primitive serialization, and sorting object properties:
  https://www.rfc-editor.org/rfc/rfc8785
- IndexedDB transactions are atomic scoped operations; `strict` durability is a
  hint, not an absolute disk guarantee, and transactions should remain short:
  https://www.w3.org/TR/IndexedDB-3/
- The Storage Standard allows user agents to impose quotas and evict best-effort
  buckets; persistent storage is permission-mediated:
  https://storage.spec.whatwg.org/
- OPFS is an origin-private bucket filesystem, not a user-visible portable file.
  Its writes are asynchronous and remain quota-bound:
  https://fs.spec.whatwg.org/
- Native file pickers require a secure, top-level context and transient user
  activation and are not universally implemented. They therefore cannot be the
  only save path: https://wicg.github.io/file-system-access/
- Web Locks can coordinate an exclusive project writer among same-origin tabs,
  but are secure-context and availability dependent:
  https://w3c.github.io/web-locks/
- Web Crypto provides SHA-256 digest ownership for checksums and content keys:
  https://www.w3.org/TR/WebCryptoAPI/

## Identity alternatives

| Candidate | Strength | Failure or cost | Decision |
|---|---|---|---|
| UUIDv7 | Standard, sortable, 128-bit, offline generation | Leaks coarse creation time; clock rollback needs monotonic policy | Selected for durable authoring identity |
| UUIDv4/random 128-bit | Opaque and simple | Random ordering harms deterministic authoring order and indexes | Supported only for imported legacy identity |
| SHA-256 content hash | Deduplicates immutable payloads | Identity changes with content; unsuitable for editable references | Selected only for immutable assets/derived products/checkpoints |
| Dense integer | Minimal hot-memory and cache cost | Cannot survive deletion/reorder/merge safely | Selected only after compile, paired with generation |
| Path/name | Human-readable | Rename/move breaks references; collision-prone | Rejected as identity |

Selected dual identity: every authored object owns a lowercase canonical UUIDv7
string; Play/build compilation deterministically maps sorted durable IDs to dense
generation-checked handles. Immutable payloads additionally own SHA-256 keys.
When the clock does not advance, a bounded per-millisecond monotonic counter is
mixed into UUID randomness; exhaustion waits for a later millisecond rather than
wrapping. Imported duplicate IDs are rejected, never silently regenerated.

## Canonical project envelope

The portable project is UTF-8 canonical JSON with this top-level shape:

1. fixed magic and semantic schema version;
2. project UUID and monotonic revision;
3. ordered manifest of scenes, assets, editor settings, and gameplay data;
4. optional external immutable blob descriptors `{sha256, byteLength, mime}`;
5. canonical-payload SHA-256 stored outside the hashed payload field.

Canonicalization follows the JCS-compatible subset: null/boolean/string/finite
IEEE-754 number/array/plain object only; no `undefined`, holes, bigint, dates,
maps, sets, prototypes, cycles, NaN, infinities, or negative zero. Object keys
sort by UTF-16 code units as JCS requires. Arrays retain semantic order; sets in
the schema become arrays explicitly sorted by durable ID. Numbers use native
ECMAScript shortest round-trippable serialization. Text is not Unicode-normalized:
normalization can change user intent, while canonical keys and enums are ASCII.

Hostile limits are checked before publication: 64 MiB canonical manifest,
4,000,000 total JSON values, depth 128, 1,000,000 object properties, 4,000,000 array
items, 1 MiB per string, 65,535 scenes/assets, and 4 GiB aggregate referenced
blob metadata. Limits are policy constants and must be reported distinctly from
syntax, checksum, schema, migration, and reference failures.

## Validation and migration

Parsing never constructs live editor state directly. It produces a bounded
untrusted tree, verifies the envelope/checksum, then runs pure forward migrations
one version at a time on owned data. Every migration is deterministic,
idempotence-tested at its output version, and retains unknown extension data only
inside a bounded namespaced extension object. Downgrade is explicit export, never
implicit load behavior. Only the fully migrated and cross-reference-validated
document is published.

Novel improvement: migration proofs are metamorphic. Besides golden fixtures,
tests reorder input object keys, round-trip the result, rerun the final migration,
and require identical canonical bytes and hashes. This catches hidden dependence
on insertion order and partially migrated state.

## Command journal and recovery model

Commands are validated domain records, not closures. Each owns command ID,
base revision, authoring timestamp, typed payload, declared read/write object IDs,
and inverse payload or checkpoint barrier. A transaction applies to a shadow
document, validates the complete result, then publishes a new revision. Undo/redo
stores bounded command groups with explicit coalescing keys; large destructive
operations force a checkpoint instead of retaining unbounded inverses.

Recovery uses a two-generation checkpoint plus append-only journal:

1. canonicalize and hash checkpoint candidate;
2. store candidate under a new generation key;
3. read back and verify bytes/hash;
4. atomically publish a small head record in one strict IndexedDB transaction;
5. retain the previous verified generation;
6. truncate only journal entries included in the published checkpoint;
7. garbage-collect older generations outside the commit transaction.

On open, validate the head, fall back to the previous generation if necessary,
then replay only contiguous journal revisions with matching base/result hashes.
Any torn or divergent suffix is quarantined and reported; it is never partly
applied. Autosave debounce is bounded by both time and command count.

## Storage and portability ladder

1. IndexedDB is the broadly compatible authoritative autosave/journal store.
2. OPFS may hold large immutable derived blobs when available; IndexedDB retains
   their descriptors and never commits a head that references unpublished blobs.
3. A user-approved file handle enables explicit Save on supporting secure-context
   browsers, with write-close-readback verification where possible.
4. Blob download is the universal Save As fallback and the only persistence path
   available to some standalone `file:` launches.
5. Open always retains `<input type=file>` compatibility; enhanced pickers are
   progressive enhancement.

Storage quota, eviction, private browsing, denied persistence, revoked file
permission, absent OPFS, aborted pickers, and device-full failures are ordinary
typed outcomes. A successful autosave is never described as a portable backup.

## Multi-tab ownership

Where Web Locks exists, an exclusive lock named from the project UUID owns
mutation and persistence. Other tabs open read-only and may request takeover.
Without Web Locks, IndexedDB stores a lease epoch and random owner token; writers
renew it with compare-and-swap transactions. Clock time alone cannot steal a
lease: takeover requires both expiry and an incremented fencing epoch. Every
write carries the epoch, so a resumed stale tab is rejected. BroadcastChannel is
only a responsiveness hint; correctness rests on transactional fencing.

## Outside-the-box ideas selected for experiments

- **Hash-chained journal:** each record includes the previous record hash and
  resulting document hash, locating the first corrupt/divergent command exactly.
- **Deterministic salvage:** recovery binary-searches verified checkpoint/journal
  prefixes and exports quarantined suffix bytes for diagnosis rather than loss.
- **Page fingerprints:** canonical hashes per top-level subsystem allow save,
  Play fork, and collaboration tooling to reuse unchanged pages without trusting
  object identity.
- **Revision fencing everywhere:** file/IDB/OPFS publications share one revision
  and content hash, preventing a late asynchronous writer from publishing an old
  snapshot.
- **Save-risk meter:** the editor exposes whether state exists only in memory,
  autosave, persistent-origin storage, or a portable user file; storage semantics
  become visible instead of implied.

## Rejected designs

- One giant `structuredClone`/IndexedDB record: atomic but expensive to rewrite,
  weak for forensic recovery, and unsuitable for large immutable blobs.
- OPFS-only projects: not user-portable and unavailable from important contexts.
- Native-file-handle-only save: incompatible with Firefox/Safari and direct-file
  constraints, and requires user activation.
- Last-write-wins tabs: silently destroys edits after suspended-tab recovery.
- Content hash as editable identity: breaks every reference on ordinary edits.
- Timestamps as conflict authority: wall clocks regress and diverge.

## Required experiment gates before specification

1. Generate at least one million IDs under fixed, advancing, and regressing clocks;
   require uniqueness, valid UUIDv7 bits, stable lexical order, and no wrap.
2. Canonicalize a seeded hostile corpus and compare key reorderings, round trips,
   negative zero, surrogate strings, depth/count limits, and RFC vectors.
3. Inject failure before and after every checkpoint/journal publication step;
   recovery must yield exactly the old or new revision, never a hybrid.
4. Mutate/truncate/reorder/duplicate journal records; recover the longest verified
   prefix and quarantine the remainder deterministically.
5. Simulate two writers, suspension, delayed completion, lease expiry, and stale
   revival; fencing must reject every stale publication.
6. Measure canonicalization, checkpoint, replay, and retained bytes at 1k, 10k,
   and 100k authored objects on budget hardware.
7. Exercise IndexedDB strict/default durability, quota denial, private mode,
   missing OPFS/file picker/Web Locks, revoked permission, and download fallback
   on every available browser.

No production function is approved by this research document.

## Experiment result — 2026-08-06

`npm run experiment:project-persistence` completed in 3,618.32 ms on the current
host. All 1,000,000 UUIDv7 candidates were unique and lexically ordered. Three
canonical variants differing in insertion order, null prototype, and negative
zero produced one byte sequence. All 33 checkpoint publication cut points
recovered exactly a complete prefix, and 32 single-record hash corruptions were
quarantined at their exact first invalid revision. This validates the basic
design but not cryptographic hashing, browser storage, multi-tab fencing, large
documents, or hostile Unicode; those remain required gates.

`npm run experiment:project-canonical` measured seven deterministic samples per
size. P95 was 15.35 ms for 1,000 objects/72,996 bytes, 95.33 ms for 10,000
objects/739,895 bytes, and 1,257.27 ms for 100,000 objects/7,498,876 bytes.
The output was byte-identical across all samples. The 100k result prohibits
main-thread autosave: canonical checkpoint work must run in a worker, and page
fingerprints should avoid rewriting unchanged subsystems.

ECMAScript provides no reliable transparent-proxy predicate. Reflective
inspection can itself execute proxy traps. Therefore hostile portable input is
accepted only as bytes through strict JSON decoding; AX-PRJ-003 accepts
engine-owned data objects and guarantees not to execute ordinary accessors.
Cross-realm/proxy objects are outside that callable's trusted boundary and must
not be supplied by extensions or imported data.

The first envelope benchmark invalidated the one-million-value limit at the
required 100k-entry scale, so the limit was raised to four million while the
64 MiB byte cap remains authoritative. Five-sample envelope validation P95 was
43.15 ms at 1k entries, 315.96 ms at 10k, and 3,665.71 ms at 100k. Validation,
deep ownership, and freezing are therefore worker-only above 1k entries.

## Experimental callable inventory

These callables exist only in `experiments/project-persistence-lab.ts`, are not
production-importable, and approve nothing.

- `experimentUuidV7(timestampMs: number, sequence: number, entropy: Uint8Array): string`:
  timestamp safe integer `[0,2^48-1]`, sequence `[0,4095]`, entropy exactly 8
  bytes; returns a lowercase RFC 9562 UUIDv7 string without mutating entropy.
- `experimentCanonicalize(value: unknown, limits: ExperimentCanonicalLimits): string`:
  bounded JSON-domain input and positive safe-integer depth/node/string/byte
  limits; returns canonical UTF-8-equivalent JSON text or throws atomically.
- `experimentRecoverCheckpoint(records: readonly ExperimentRecord[]): ExperimentRecovery`:
  at most 1,000,000 immutable generation/journal records with revision, previous
  hash, payload, and payload hash; returns the longest contiguous verified prefix
  and quarantined count without mutating records.
- `runProjectPersistenceLab(): ExperimentReport`: executes deterministic UUID,
  canonicalization, corruption, reordering, and crash-prefix corpora; returns
  owned numeric/boolean evidence and throws if any invariant fails.
- `runProjectCanonicalBenchmark(): void`: constructs fixed 1k/10k/100k object
  corpora, measures seven canonicalization samples at each size, verifies byte
  identity, and prints owned P50/P95/P99/byte evidence; experiment-only entry.
- `runProjectEnvelopeBenchmark(): void`: builds valid 1k/10k/100k-entry v1
  envelopes, measures five validation/freeze samples, and prints P50/P95/P99
  evidence; experiment-only entry.
