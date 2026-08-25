# R10 transactional standalone directory writer audit

Status: recovery-safe programmer/architecture research only. This document grants no production,
catalog, approval, adoption, filesystem, or Project authority.

## Executive decision

Keep `compileStandaloneDirectoryBuild` pure and add one narrow, separately governed publication
boundary. The compiler owns deterministic output meaning; the writer owns storage effects. The
writer must consume the compiler's exact frozen `AXDIRBUILD1` plan, reverify it, stage a complete
generation beside (never inside) the published generation, and publish one small pointer only after
all files and the durable journal are complete. Cancellation is accepted during preparation but is
not a rollback instruction after the commit point. Recovery chooses an entirely verified prior or
next generation; it never reconstructs or merges a partial directory.

Do not generalize the current `AX-TOOL-BLD-001` workbench HTML writer into this contract. It is an
approved build tool and supplies useful failure/cancellation precedent, but it compiles the editor,
writes a three-file release set, has no persistent journal or restart recovery, and deletes staging
in `finally`. A crash between target renames can therefore leave state which an in-process rollback
attempt cannot reconcile after restart. The game directory writer needs generation publication,
not a larger rename loop.

## Inspected Axiom evidence

- AX-PRJ-158--160 own canonical editor-independent `AXGAMEIR1` compilation, encoding, and reopen.
- AX-PRJ-161 owns a deterministic, budget-limited single-file foundation, not a directory runtime.
- Experimental DIRBUILD01 already owns path hardening, byte copying, hashes/SRI, manifest, licenses,
  report, source-package hash, capability pins, total-byte accounting, and deterministic ledger.
- DIRBUILD01 passes seven focused tests and retains a 50 ms P95 byte-light compiler budget after the
  SRI optimization. It explicitly does not claim storage, cancellation, recovery, quota, or browser
  boot behavior. Its changed candidate hashes require lawful restaging after evidence recovery.
- AX-TOOL-BLD-001/002 demonstrate pre-abort preservation, temporary staging, re-read validation,
  deterministic witnesses, in-process multi-file rollback, and contradictory-evidence rejection.
  These can guide tests but cannot be imported into a game-facing production boundary merely because
  their implementation contains similar operations.
- The current `axiom-standalone.html` is the editor workbench. It is not project export evidence.

The catalog verifier presently stops honestly on stale AX-AST-135 evidence. Consequently this audit
does not assert that any additional reusable storage primitive is discoverable or approved.

## Two products, two authorities

### Reopenable source package

The source product is the exact writable `.axiom2` authority. A build receipt binds its Project ID,
Project revision, manifest version, package byte count, and package SHA-256. It is saved/checkpointed
through the Project publication boundary before Build starts. The standalone writer may read the
immutable snapshot through a supplied reader only to rehash it or copy it into an explicitly selected
source-export destination. It may never save it as `.axiom`, mutate it, infer it from output, or place
it below the disposable output root.

The optional source-export transaction publishes a single file such as
`<chosen-source-folder>/<project-slug>.axiom2` with its own receipt and destination authority. It is
not part of the runnable directory ledger and cannot be silently enabled. Failure to copy an optional
source export must not invalidate an already committed runnable generation; the UI treats the two as
separate reviewed operations.

### Disposable runnable output

The output contains only the files in the verified `AXDIRBUILD1` ledger. It has no editor owners,
Project storage handles, absolute source paths, cache keys, author names, wall-clock timestamps, or
candidate bytes. It can be deleted and reproduced from the bound `.axiom2` snapshot plus exact
approved capability/runtime/resource inputs. Editing output is unsupported; reopen always selects
the separately published `.axiom2` source.

The build destination has this logical shape (names are adapter-normalized, not caller paths):

```text
<destination>/
  .axiom-build/
    lock/owner.json
    journal.json
    staged/<transaction-id>/...complete next generation...
    prior/<prior-ledger-digest>/...optional retained prior generation...
    receipts/<transaction-id>.json
  generations/<ledger-digest>/...immutable runnable directory...
  current.json
```

`current.json` is the only publication pointer. Its canonical bytes bind format, Project ID/revision,
source package hash, ledger digest, generation relative name, receipt digest, and writer contract
version. Consumers open `current.json`, then verify the selected generation's manifest/ledger before
launch. For destinations that cannot replace one pointer atomically, the adapter must report
`publication-mode-unavailable`; it must not pretend a many-file write is transactional.

## Proposed capability split

Request these boundaries only after recovered catalog discovery proves composition cannot satisfy
them. Keeping adapters below a DOM-free coordinator prevents platform APIs from defining semantics.

1. **Directory plan verifier** -- consume an owned frozen `AXDIRBUILD1`; validate its exact schema,
   canonical order, byte totals, every hash/SRI, fixed filenames, source hash, IR/runtime/capability
   pins, and recomputed ledger digest. This may ultimately be folded into the approved compiler if
   independent review prefers a single contract.
2. **Standalone generation publisher** -- revision-fenced command coordinating lock, capacity
   preflight, staging, verification, journal, commit pointer, receipt, cleanup, and recovery through a
   capability-limited storage adapter. UI and agents call this same command and receive the same
   receipt.
3. **Storage adapters** -- Node/native-directory, browser picked-directory, browser download archive,
   and test fault adapter. Adapters provide relative-entry operations only; they never receive a raw
   filesystem root string from candidate/compiler data.
4. **Standalone generation verifier/opener** -- read current pointer, receipt, and generation; rehash
   all files; reject foreign/unlisted additions when strict verification is requested; return an owned
   launch descriptor without editor state.
5. **Cache inventory/eviction planner** -- pure diagnostics and explicit deletion plan. Cache
   deletion is a separate command and never part of an implicit response to quota failure.

## Exact command contract

`publishStandaloneDirectoryGeneration(session, preview, adapter, signal)` consumes:

- a live nominal Project/Build session bound to Project ID, exact Project revision, writer epoch, and
  destination identity;
- a single-use preview binding command ID, source `.axiom2` hash, exact `AXDIRBUILD1` ledger digest,
  build target, output budget, storage preflight, existing-generation disposition, fallback mode, and
  expected current-pointer digest or explicit absence;
- an adapter issued for exactly that destination, transaction, and capability set;
- an optional AbortSignal-like authority read only at documented cancellation checkpoints.

It rejects mutable, accessor-bearing, sparse, prototyped, foreign, replayed, stale, or mismatched
authority before storage effects. It copies all externally supplied bytes before the first await.
Destination identity is opaque; portable output paths come only from the verified plan. It never
follows symlinks/reparse points, overwrites a non-Axiom directory, crosses mount/volume boundaries,
or accepts case/normalization collisions.

### Transaction states and commit point

The journal format `AXDIRWRITEJ1` is canonical LF JSON and append-by-replacement. Each transition
binds the prior transition digest so truncation, reordering, or forked history rejects.

1. `prepared`: acquire exclusive destination lock with random-free transaction identity derived from
   Project ID, revision, ledger digest, expected pointer, and writer version; inventory destination;
   reverify plan; record adapter capability profile.
2. `capacity-checked`: record exact plan bytes, staging overhead, retained-prior overhead, observed
   free/quota estimate, estimate precision, and decision. Unknown capacity is not represented as
   sufficient; policy may allow a reviewed best-effort attempt.
3. `staging`: create a new empty transaction directory and write files in canonical ledger order.
   After each bounded chunk, update bytes/files progress and check cancellation. Never write through
   the published generation.
4. `staged`: close/flush every file, reopen it, and reverify length and SHA-256. Recompute the complete
   ledger and prove no extra/missing entry. Persist and flush the staged marker.
5. `intent-committed`: persist a journal transition binding exact prior pointer and next generation.
   This remains pre-publication and cancellation-safe.
6. `generation-installed`: move or copy-verify the complete staged directory to its immutable
   content-addressed generation name. Repeated installation of identical verified bytes is idempotent;
   contradictory existing bytes stop recovery.
7. `pointer-committed`: atomically replace `current.json`, then flush the file and parent directory
   when the adapter offers durable flush. **This is the commit point.** Cancellation after it returns
   success-with-late-cancellation, never rollback.
8. `receipt-committed`: write canonical `AXDIRWRITERECEIPT1`, re-read it, then update journal.
9. `cleanup-complete`: remove only journal-recognized staging and expired prior generations; release
   lock. Cleanup failure is a warning with retained recoverable state, not a false build failure.

The writer never checks cancellation while a single pointer replacement is underway. Before the
commit point, cancellation leaves the prior pointer untouched and a journaled staged generation
which recovery may delete. After it, recovery must roll forward to a valid receipt for the published
generation. A creator-requested rollback is a new transaction selecting a previously verified
generation; it is not transaction cancellation.

### Receipt

`AXDIRWRITERECEIPT1` contains exact format/version, command and transaction IDs, Project ID/revision,
source-package SHA-256, IR/runtime hashes, build target, capability-lock digest, plan ledger digest,
destination opaque ID and adapter profile, prior and next pointer digests, generation relative name,
file count/bytes, reused/written/skipped bytes, capacity observation and decision, start/end monotonic
durations (not output timestamps), durability level, publication result, late-cancellation flag,
diagnostic codes, journal final digest, and receipt SHA-256. It contains no absolute path, user name,
device identifier, or source content. An independently copyable diagnostic view redacts destination
tokens while retaining all stable hashes and codes.

## Recovery algorithm

Opening Build first inventories the lock, journal, pointer, receipt, staged marker, and only the
generation names explicitly named by those records. Unknown entries are reported and never deleted.
Recovery validates all canonical bytes and hash links before acting.

- No journal: verify `current.json` and selected generation; report orphan candidates, do not infer.
- Before `staged`: prior pointer remains authority; delete only transaction-owned incomplete staging
  after verification of the lock owner.
- `staged` through `generation-installed`, prior pointer still current: verify prior and staged/next;
  default rollback removes only staged/installed next. Roll-forward requires the exact recorded
  intent and a still-current expected pointer, never a guessed latest generation.
- Pointer selects next but receipt is missing: verify next completely and exact pointer/journal
  bindings, then regenerate only the deterministic receipt and finish cleanup.
- Pointer selects prior after a post-commit journal: stop with `publication-state-contradictory`.
- Either generation invalid, pointer foreign, journal forked, lock ownership ambiguous, or unexpected
  entry overlaps a target: stop and preserve all bytes for diagnosis.

Recovery is idempotent. Repeating it yields the same receipt or same stable diagnostic. It never
chooses by modification time, directory enumeration order, display name, or largest revision.

## Storage, quota, and cache policy

Preflight reports four distinct quantities: compiled payload bytes, writer staging overhead, bytes
already present and exactly reusable, and retained prior-generation bytes. A quota/free-space value
is an estimate with provenance and precision; it is not a promise. Writes still catch and classify
mid-stream exhaustion.

Stable diagnostic codes:

| Code | Meaning and safe action |
| --- | --- |
| `build-plan-invalid` | Compiler plan or ledger failed revalidation; no write. |
| `source-revision-stale` | Project/source snapshot changed; re-preview. |
| `destination-permission-denied` | Re-select or grant the destination; no browser prompt from an agent command. |
| `destination-foreign` | Existing directory lacks matching Axiom authority; choose another folder. |
| `destination-busy` | Live or ambiguous lock; inspect/recover, do not steal automatically. |
| `storage-estimate-unknown` | Capacity could not be established; creator may review best-effort mode. |
| `storage-insufficient` | Known capacity is below required peak; choose location or explicitly evict cache. |
| `storage-quota-exceeded` | Adapter reported quota exhaustion during staging; prior remains current. |
| `write-failed` | Stable adapter category plus failed relative product; retry only after new preview. |
| `durability-unavailable` | Atomic visibility may be supported but crash-durable flush is not evidenced. |
| `publication-mode-unavailable` | Adapter cannot provide the required atomic-pointer semantics. |
| `publication-state-contradictory` | Pointer/journal/receipt/generation disagree; preserve bytes. |
| `build-cancelled` | Cancelled before commit; prior remains current. |
| `cleanup-needed` | Commit succeeded but journal-recognized disposable data remains. |

Build cache is internal disposable content addressed by compiler-input digest and capability/runtime
pins; it is never placed in `.axiom2` or the published game directory. Cache hits must rehash before
reuse and appear in the receipt. Cache diagnostics report owned bytes, reclaimable bytes, oldest
access bucket (coarsened for privacy), pinned/in-use generations, and predicted post-eviction space.
Eviction requires an explicit reviewed plan, excludes current/staged/locked/source entries, and has a
receipt. Quota failure never silently deletes caches, prior builds, autosaves, or source packages.

Browser storage estimates are intentionally approximate, and browser stores can raise
`QuotaExceededError` despite preflight. Persistent-origin requests are optional creator-facing
actions, not prerequisites silently triggered by Build. A browser cache or OPFS staging area is still
disposable; a user-picked directory/download is the durable user-visible product.

## Platform adapters and honest fallbacks

### Native/Node desktop adapter

Use opened directory handles, no string-built shell commands. Resolve and realpath the chosen root
and every existing parent; reject links/reparse points and cross-device pointer replacement. Stage on
the same volume. Open new files exclusively, write bounded chunks, flush file handles, re-read/hash,
rename the pointer within one directory, then flush the parent directory where supported. Windows
sharing/AV `EPERM`/`EBUSY` receives bounded, surfaced retry with no authority expansion. Node's rename
API exposes platform rename behavior; it alone does not prove whole-directory crash durability.

### Browser picked-directory adapter

Use a creator-granted directory handle and recheck read-write permission at preview and commit. File
System writable streams attempt old-or-new file visibility on close, but the platform does not offer
a portable atomic multi-file directory swap. Therefore publish immutable generations and atomically
replace only the small pointer when the implementation can evidence this behavior. If pointer
replacement semantics cannot be verified, refuse live-directory replacement and offer the archive
fallback. Do not claim that OPFS semantics automatically apply to an arbitrary picked directory.

### Browser archive-download fallback

Compile the same ledger into a deterministic ZIP (fixed ordering, paths, compression profile,
permissions, and timestamps) or uncompressed archive, verify its outer hash, then initiate one
creator-reviewed download. This is a single-file delivery fallback, not an editable directory and not
a source package. Browser download completion/durability may be unknowable; receipt status is
`download-offered`, never `directory-published`. Provide clear instructions to extract and serve via
local HTTP when direct-file module loading is unsupported.

### Memory-only preview fallback

When no durable adapter is available, run a bounded ephemeral preview from owned plan bytes and label
it `not exported`. It cannot satisfy Build completion, source reopen, offline persistence, or quota
acceptance.

## Required validation before approval

### Pure contract and authority

- Exact plan schema, hash/SRI/ledger/total recomputation, immutable byte ownership, accessor/Proxy,
  sparse arrays, Unicode/case/path/device names, extra/missing files, and adapter capability fences.
- Source `.axiom2` and output separation, no legacy `.axiom` output, no absolute/editor/cache data,
  and candidate/unadopted capability exclusion.
- UI/agent parity: identical preview, command, receipt, Problems, cancellation, recovery, and no
  automatic retry after approval/adoption or destination permission changes.

### Fault-injection matrix

Inject failure/cancellation before and after every journal write, chunk write, file close/flush,
re-read/hash, generation install, pointer temp write/flush/replace, receipt write, cleanup, and lock
release. Restart from every retained state. Assert exactly one of: unchanged verified prior, complete
verified next with receipt, or preserved contradictory state with no destructive repair. Include disk
full at every file/chunk, permission revocation, short write, corrupt read-back, same/different volume,
case-insensitive collision, symlink/reparse substitution, concurrent writer, stale/forged/replayed
preview, lock-owner death, antivirus sharing violation, and cleanup failure.

### Corpus and reproducibility

- Empty/nonlaunchable plus FPS, strategy, RPG, bowling, terrain, animation, Blender, media-heavy,
  maximum-file-count, maximum-product, near-total-budget, corrupt-license, corrupt-hash, and stale-lock
  projects.
- Two clean builds on Windows, macOS, and Linux produce identical directory ledger and file bytes.
  Adapter receipts may differ only in declared environment/durability fields outside output.
- A one-document authored change modifies only the expected IR/resource/metadata closure. Rebuild with
  no change reuses verified content and produces the same generation digest.
- Source package reopens independently; deleting all output/cache does not affect it. Deleting source
  leaves current output runnable but honestly not reopenable.

### Performance and resource gates

Measure compiler separately from writer. Writer reports throughput and tail latency by storage class,
peak staging bytes, memory high-water mark, cancellation latency, file-count overhead, hash/read-back
cost, cache-hit benefit, and recovery latency. Proposed starting gates need calibration, not approval:
bounded memory at no more than one write chunk plus already-owned plan bytes, cancellation observed
between chunks within 100 ms P95 on the governed host, and O(N + B) writes/reverification. No device
may silently relax byte, license, integrity, or atomicity limits to meet performance.

### Runtime/browser acceptance

Serve the committed generation over local HTTP and test offline boot, exact ready marker, no Axiom or
editor imports, no implicit network, input/remapping, saves, audio unlock/failure, WebGL loss/recovery,
reduced motion, keyboard/screen-reader status, scaling/RTL/localization, and corrupt-resource failure.
Also test direct-file launch and label it supported only on browsers where the actual module/fetch
path passes; otherwise give the local-server/archive guidance. Cache API/service worker behavior must
be versioned by generation digest and must never make a corrupt new generation appear successful.

## Adoption sequence

1. Recover the approved evidence/catalog incident; rerun discovery rather than relying on this audit.
2. Restage and independently review DIRBUILD01's current exact hashes; approve/publish only if all
   compiler gates still pass.
3. File a game-linked capability request for the smallest missing writer/verifier boundary and bind
   the rejected approved compositions.
4. Contract and implement in `experiments/` with a deterministic in-memory fault adapter first, then
   native and browser adapters. Do not import candidate code into games.
5. Run focused, interruption, cross-platform, browser, quota, source-reopen, Play-isolation, and
   standalone runtime evidence plus independent security/accessibility/performance review.
6. Publish atomically through the governed lifecycle, then adopt the exact version/evidence tuple into
   each Project capability lock.
7. Re-preview the original Build against current Project/source/destination revisions and require the
   creator to explicitly resume. Approval or adoption never auto-runs the pending export.

## External technical references

- WHATWG File System Standard: writable streams aim for old-or-new file contents on close and define
  locking, but do not provide a universal atomic multi-file directory transaction:
  https://fs.spec.whatwg.org/
- MDN storage quotas: `navigator.storage.estimate()` is approximate and browser storage writes can
  still fail with `QuotaExceededError`:
  https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- Node.js file-system documentation: rename and flushed writes expose primitives whose complete
  publication/durability guarantees remain platform-dependent:
  https://nodejs.org/api/fs.html

