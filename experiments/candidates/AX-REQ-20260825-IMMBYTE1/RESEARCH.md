# IMMBYTE1 research — immutable publication byte-source ownership

Status: research input for `AX-REQ-20260825-IMMBYTE1`; not approval or production authority  
Date: 2026-08-25

## Question

PUBINV01 can validate a complete release inventory, but an inventory row containing
`path`, `byteLength`, and `sha256` does not authorize a later pathname read. A file
may be replaced after validation, a path may traverse a link, and a package may be
reopened at another generation. IMMBYTE1 asks for the missing platform boundary:
a nominal owner whose byte leases are derived from the exact opened editor object
or exact immutable standalone package generation described by that inventory.

The capability is deliberately below publication composition. It does not decide
which files comprise a release, infer release identity, publish files, or approve
evidence. It converts an already-authoritative root/package plus a once-consumable
complete release-set owner into immutable, bounded byte access.

## Repository findings

### Existing approved neighbours do not provide this authority

- `AX-TOOL-CAP-013` (`prepareCapabilityPublication`) prepares the reviewed output
  set. It identifies sources and final targets but does not return opened file
  objects or immutable byte leases.
- `AX-TOOL-CAP-018` (`recoverCapabilityPublication`) reasons about journal-bound
  prior/next hashes. It is recovery authority, not a byte-source owner.
- The experimental release-set executor resolves a workspace path, checks links,
  and then performs separate `readFile` calls during preflight, staging, and final
  verification. Those checks are valuable publication evidence, but repeated
  pathname resolution leaves replacement windows and the executor does not issue
  a reusable nominal owner.
- `project-bundle-v2.ts` defensively copies the complete `.axiom2` input before
  parsing and validates bounded, aligned blob spans. This is a useful standalone
  baseline, but it materializes a private package copy and exposes a Project blob
  store rather than a release-set-bound publication byte owner.
- `project-blob-store.ts` copies bytes on publication and on read and fences writes
  by a generation. Its `WeakMap` state and explicit destroy operation demonstrate
  the desired nominal/lifecycle shape, but its digest-indexed blob semantics do not
  prove root containment, opened object identity, release membership, or package
  span ownership.
- PUBINV01 attempt 0008 establishes the intended ceilings (256 releases, 4096
  rows, 64 MiB per target, 1 GiB aggregate), rejects mutable/shared/detached byte
  shapes, and proves settlement for private experimental copies. Its independent
  review explicitly leaves authentic platform adapters and the full accepted
  1 GiB path unresolved.

Conclusion: composition of existing approved functions cannot close the boundary.
The new contract must consume, rather than reconstruct, both the platform root or
package authority and complete release-set authority.

## Platform semantics and consequences

### Node/editor host

Node's official filesystem documentation says not to check accessibility before
opening because that creates a race. `fsPromises.open()` returns a `FileHandle`;
`filehandle.stat()` inspects the open descriptor, positioned `filehandle.read()`
reads from that descriptor, and handles must be closed explicitly. The same docs
warn that promise filesystem operations are not synchronized or threadsafe and
that direct reads can be faster than `readFile()` for whole-file throughput.

These primitives establish three rules:

1. resolve policy and open once, then perform stat/read/stat on that handle;
2. never validate a pathname and later use that pathname as byte authority; and
3. every opened handle belongs to a settlement ledger and is explicitly closed.

An open descriptor fixes the opened object across a pathname replacement, but it
does not make the object immutable. Another writer may modify the opened object.
Metadata is therefore a diagnostic/fence, not byte proof. The accepted bytes are
the bounded bytes copied from the opened handle whose exact length and SHA-256
match the inventory. The private copy becomes the immutable source. A platform
adapter may avoid that copy only when it can prove an immutable mapping/snapshot
with equivalent lifetime and mutation exclusion.

Portable Node does not expose a complete handle-relative `openat`/beneath-root
contract or Windows share-mode/file-ID contract. `realpath` plus component `lstat`
is not equivalent because lookup and open remain distinct operations. Therefore a
production editor adapter must be a separately approved native/root-capability
adapter that opens beneath an already-open root without following escaping links,
or it must decline with `AX_IMMBYTE_PLATFORM_UNSAFE`. A raw Node pathname adapter
is suitable only as a labelled experiment and cannot be the approved fallback.

### POSIX and Windows identity

POSIX `fstat()` obtains information about the open file descriptor, supporting
descriptor-based size/type checks. Device/inode values can help detect accidental
identity drift but are not a portable immutable identity and do not prevent
in-place mutation or reuse after close.

Windows `CreateFile` share modes determine whether other opens may request write
or delete access, while handle information can expose volume/file identity.
Microsoft also documents that `ReplaceFile` can preserve a file ID. Consequently
file ID alone is not content identity. The Windows adapter must bind an open handle,
regular-file type, volume/file identity as diagnostic identity, restrictive share
policy where available, exact length, and the expected digest. It may not reduce
the proof to a pathname or file ID.

### Browser/standalone package

The W3C File API defines `Blob` as immutable raw data and defines `slice()` as a
new Blob over a byte range. That is a suitable platform substrate once Axiom owns
the exact Blob/package object. A filename, URL, cache key, IndexedDB key, or current
Project revision is not package authority.

The standalone adapter must receive a nominal package owner with a stable package
ID, monotonically fenced generation, exact package length and digest, and immutable
Blob or equivalent owned bytes. It validates the release-set's canonical spans
using checked integer arithmetic, rejects overlap/alias ambiguity, and creates
leases only from that package generation. Replacing the application-level current
package does not invalidate already-issued leases; destroying the owner prevents
new leases and releases its reservation after existing leases settle.

## Chosen design

### One semantic owner, two approved adapters

The public capability has one nominal `ImmutablePublicationByteSourceOwner`, with
adapter-specific acquisition behind approved root/package authority types:

- **Editor root adapter:** consumes a nominal root capability; opens every canonical
  release target beneath that root; checks regular-file identity/length; reads and
  hashes only through the opened handle; then retains either a proven immutable
  mapping or a private immutable copy.
- **Standalone package adapter:** consumes a nominal immutable package generation;
  validates every offset/length span and expected digest; retains package-span
  reservations or bounded private copies.

Both adapters return the same target-order metadata, lease behavior, errors,
settlement receipt, and digest result. Parity does not require the same operating
system calls or allocation strategy.

### Acquisition is transactional

Acquisition first consumes/reserves the complete release-set owner, decodes all
scalar metadata, validates exact counts and checked byte totals, and reserves the
aggregate budget. It then opens/reserves sources in canonical target order. No
public owner is issued until every target is proven. Any error or abort closes all
handles, releases all package/span reservations and private copies in reverse
order, settles the consumed release-set reservation once, and publishes no partial
owner.

The owner retains no raw input arrays, callbacks, path resolver, caller handles,
mutable views, or unbounded platform errors. Platform authorities are nominal and
consumed once. Public metadata is frozen scalar data.

### Leases are copies unless immutability is proven

`copyPublicationByteLease` returns a fresh ordinary, fixed-length `Uint8Array`
containing exactly one target. It never returns a view into mutable source memory.
A zero-copy/internal span reservation may be used for hashing or build streaming,
but it is not exposed as mutable JavaScript memory. Each lease is nominal,
single-release, parent-bound, target-bound, and charged to the ledger before
allocation. Closing the parent rejects new leases; live leases remain releasable.

For the initial public signature, the returned `Uint8Array` is a defensive copy
and the owner ledger records its issuance synchronously. Because JavaScript cannot
observe collection of an arbitrary returned array reliably, deterministic resource
settlement requires a nominal lease owner rather than a bare array. The request's
proposed signature should therefore be refined during contracting to return
`PublicationByteLeaseOwner`, with `copy...` and `release...` operations. A bare
array convenience function may exist only if its entire allocation is charged and
settled within that call and no live-resource claim depends on caller lifetime.

## Alternatives rejected

1. **Validate path then call `readFile(path)`:** replacement race; no opened-object
   binding.
2. **`realpath`/`lstat` every component then open:** improves diagnostics but still
   has lookup-to-open races and is not a portable beneath-root primitive.
3. **Trust `(device,inode)` or Windows file ID:** identity is not immutability;
   Windows replacement may preserve ID, and open objects may be modified in place.
4. **Trust length and timestamps:** coarse or mutable metadata can return to prior
   values; digest of copied/opened bytes remains required.
5. **Memory-map and expose a typed-array view:** external writers and resizable or
   shared backing storage violate immutable lease semantics unless the adapter
   proves snapshot isolation; mutable JavaScript views also let callers corrupt it.
6. **Read package spans from a current global package:** generation replacement and
   cross-project confusion. Package authority must be nominal and generation-bound.
7. **Copy all bytes before limits:** permits memory exhaustion. Counts, lengths,
   span arithmetic and aggregate budget are preflighted first.
8. **Keep handles open indefinitely for zero copy:** descriptor exhaustion and poor
   standalone parity. Handle/mapping strategy is bounded and evidence-backed.
9. **Use caller callbacks as adapters:** callbacks can reenter, lie, retain mutable
   state, or cross root/package ownership. Only independently approved adapters are
   accepted dependencies.

## Evidence plan

- Opened-object race corpus: rename/replace before open, after open, during read,
  truncate/extend, in-place rewrite, symlink/junction traversal, non-regular files,
  hard-link alias policy, unavailable root, and close failures.
- Standalone package corpus: stale generation, wrong package ID/digest, negative,
  fractional, unsafe, overflowing, overlapping, duplicate and out-of-range spans;
  package replacement during acquisition; Blob slice digest mismatch.
- Hostile API corpus: Proxy/accessor/sparse/subclassed/shared/resizable/detached
  values at the public boundary; foreign/forged/closed/replayed owners and leases;
  reentrancy and abort at every acquisition/lease/settlement failpoint.
- Settlement evidence: exact opened handle, package reservation, private retained
  byte, live lease and copied-byte ledger returns to zero on success, decline,
  abort, hash mismatch, close error and repeated release.
- Parity: identical canonical target order, target IDs, lengths, digests, errors and
  lease bytes for editor-root and standalone-package fixtures.
- Performance: cold and warm acquisition, open/stat/read/hash/copy phase timings,
  throughput by payload size, descriptor peak, heap/external/RSS peak, cancellation
  latency, and comparison with the existing bounded private-copy baseline.
- Integration: PUBINV01 consumes the owner without parallel raw paths/bytes;
  publication Play isolation remains intact; a generated standalone consumes only
  packaged spans and no editor authority.

## Primary sources

- Node.js, **File system**: <https://nodejs.org/api/fs.html> — `FileHandle`,
  descriptor reads/stat/close, race warning for access-before-open, thread-pool and
  direct-read performance semantics.
- The Open Group, **fstat**: <https://pubs.opengroup.org/onlinepubs/009696699/functions/fstat.html>
  — metadata for the object associated with an open descriptor.
- Microsoft, **CreateFile**: <https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew>
  — handle acquisition and share-mode semantics.
- Microsoft, **BY_HANDLE_FILE_INFORMATION**:
  <https://learn.microsoft.com/en-us/windows/win32/api/fileapi/ns-fileapi-by_handle_file_information>
  — handle identity fields and the documented `ReplaceFile` file-ID caveat.
- W3C, **File API**: <https://www.w3.org/TR/FileAPI/> — immutable `Blob` data and
  byte-range slicing semantics.

## Unresolved risks

1. A portable, approved root-relative no-link-follow adapter does not yet exist;
   Node pathname primitives alone are insufficient for the production contract.
2. Windows and POSIX differ in replacement, sharing, hard-link, network-filesystem
   and identity behavior; platform-qualified tests are required.
3. Full 1 GiB accepted acquisition may require streaming or immutable package
   spans to avoid a second 1 GiB private copy. No allocation exception is granted.
4. SHA-256 proves the observed byte sequence against inventory but cannot by itself
   prove an uninterrupted instantaneous file state. Approved immutable snapshot or
   defensive-copy semantics are still required.
5. Bare `Uint8Array` lease syntax is inadequate for deterministic caller-lifetime
   accounting; the contract uses a nominal lease owner and should update the final
   request-facing signature at the contracted transition rather than silently
   pretending GC is settlement.
6. Network/removable filesystems, sparse files, compression, device files and files
   larger than JavaScript safe integer ranges need explicit decline behavior.

