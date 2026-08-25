# PUBINV01 initial candidate independent review — 2026-08-25

Status: independent review of contracted isolated candidate and append-only owner-
only benchmark. Candidate/lifecycle files and the benchmark were not edited or
rerun. No approval, publication, adoption or lifecycle advancement is claimed.

## Pinned files

- implementation — `47eb34a785b55a44f8184f6f4f6c804b6e6e59cf4460c672cf4908895f30c2d3`
- focused tests — `b82749910f76f1fae2a3e0f7dfa35e3e0fe0eb75286bae09ab801b4e7746c9e4`
- benchmark fixture — `7af06c90c2f57902581ecf7910373b1354640a5f86d124b3ca6f682ba8160892`
- benchmark worker — `6ae029ddce4fc23e362de47c2b07c9cbad924a326f39a9e7150f65428ee6ae02`
- benchmark harness — `fc6f851eecd70a4806d8a2628ff7ba159e9d8b281d91c5e3777da37c24008dc9`
- benchmark receipt — `e905804a35bd82f00f5553359bbffef5b83830ecd44ab528962fb6dc5f80703b`
- candidate README — `49eb18aaf0e11e4dee44c9bfb12fb62bcb67ec32e5ba2f43022aa20f7c3073d6`
- contract — `8506db650cf91aad5bfc5a5722b558c176256d49732fa6d90082520844c938ae`
- research — `fd1790e3c3beb039b02d00ce88ae919abb78248c908fd6ef3e2aa735b4d286ab`
- candidate descriptor — `562ad372e4264651fa0278e63143e89f4fadceedc089509dbf83bbbc0a4ac6fe`

## Reproduced gates

- Focused suite: **3/3 passed**, 0 failed, 136.0383 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed.
- `npm run governance`: passed (`1902` contracted exports).
- The repository defines no `format:check` script; attempting that named gate
  reports “Missing script”. No standalone formatter executable/package was
  available in the configured workspace runtime. Formatting therefore was not a
  reproducible passed gate and must not be claimed as one.

## What the stand-ins genuinely establish

Factory, manifest, evidence, publication snapshot, Project-lock snapshot, inventory
and reader tokens are nominal WeakMap-issued objects. Inventory composition rejects
spread/foreign tokens, mixed factories and tokens whose captured generation differs
from current factory generation before reading proportional membership. Consumption
and byte-copy APIs likewise use WeakMap lookup, so a Proxy supplied directly as an
inventory/reader token invokes no trap.

Manifest issuance performs count/byte preflight before copying, copies and hashes
caller file views, retains private copies, and `copyImmutablePublicationLease`
returns another defensive copy. The happy-path reader consumes once, releases once,
and the tested ledger reaches zero leases/leased bytes/owners/readers. Inventory ID
and membership digest are deterministically derived from factory/generation,
release-set, releases/files/evidence and Project identity/revision.

These are useful nominal-boundary mechanics. They are not authentic dependency
authority. Every subordinate issuer accepts raw caller records and the types are
explicitly named `Experimental...StandIn`. The README correctly disclaims adopted
AX-TOOL-CAP-003/015/020 and AX-PRJ-164 authority. Production or standalone code must
not treat their tokens, hashes or copied fixture bytes as publication provenance.

## P1 — subordinate replay corrupts lease ownership and ledger

The same manifest/evidence/snapshot/lock stand-ins can create arbitrarily many
inventory owners. Composition neither reserves nor consumes the subordinate set.
Manifest lease count/bytes are credited only once at manifest issuance, while each
inventory records the full lease count/bytes. Releasing the first inventory debits
all manifest leases; releasing a second inventory debits them again, producing
negative leases/leased bytes and multiple owners over the same purported exclusive
leases.

This violates complete ownership, once-only consumption and exact ledger settlement.
Composition needs one private atomic reservation over all four subordinate owners;
success consumes the complete set exactly once, failure releases the reservation,
and no second inventory may reference the same leases unless the contract explicitly
issues independently accounted shared leases.

Generation advancement is also allowed while old leases/owners/readers exist. It can
make an unconsumed owner permanently stale without settling its leases. The factory
must either reject advancement while its generation ledger is nonzero or atomically
reconcile/cancel every old reservation and reader under an explicit lifecycle.

## P1 — failure and abandonment do not settle leases

A successfully issued manifest immediately increments private lease and byte counts.
There is no manifest release/teardown API. If later evidence/snapshot/lock issuance
or membership composition fails, or the manifest/inventory is simply abandoned,
those private byte copies remain registered indefinitely. The README acknowledges
automatic teardown and failpoint cleanup as future work, but the contract requires
every lease/reservation/inactive owner to release exactly once on rejection,
interruption or teardown. This is a lifecycle blocker, not merely missing test
coverage.

## P1 — complete publication membership is under-validated

Release contract IDs are ordered/unique and all four subordinate lists must match by
index. The flattened snapshot file list must exactly equal manifest path/hash/length
order. However:

- files within/across releases need not be path-sorted or unique;
- duplicate identical output paths are accepted, and conflicting same-path/different-
  hash files are accepted if the snapshot repeats the same conflict;
- the portable path validator accepts controls, bidi/noncharacters, non-NFC-hostile
  Windows trailing dots/spaces and reserved device names that AGGEVID's governed
  grammar rejects;
- snapshot membership carries only contract IDs, not contract+release identities;
  Project pins likewise omit release IDs; and
- `releaseSetId` is hashed but no semantic relationship/authority fence beyond the
  raw stand-in assertion is established.

The “conflicting” test changes only the snapshot hash relative to the manifest; it
does not test an internally self-consistent conflicting manifest/snapshot, which the
candidate accepts. Exact canonical file membership requires one defined path order,
duplicate policy and cross-release conflict rejection aligned with AGGEVID.

## P1 — consumed owner cannot yet supply the contracted complete read authority

The consumed reader publicly exposes only inventory ID and membership digest, and
the sole read operation copies bytes by caller-provided numeric release/file indices.
There is no nominal query for ordered release identity, per-release evidence digest,
file path/hash/length/count, release-set identity or the Project-lock snapshot. The
Project lock is retained privately but never returned as a nominal read capability.

Consequently AGGEVID cannot compose the required exact aggregate solely from this
public reader without already possessing parallel raw metadata, which would bypass
the intended boundary. The contract needs bounded nominal metadata queries or one
complete frozen scalar projection tied to the reader, plus a nominal Project-lock
snapshot read owner. Indices must be derived from that projection, not caller
knowledge.

## Raw Proxy, buffer and allocation boundaries

The no-trap Proxy test applies only to `consumeCompletePublicationInventory`, where
WeakMap nominal lookup is safe. Raw stand-in issuers use prototype/frozen/own-key/
descriptor reflection and then direct reads/spreads/maps, so caller Proxies can run
traps or reenter. This is honestly a stand-in limitation but remains a P1 obstacle
to authentic issuance.

Caller buffers are not retained/transferred and SharedArrayBuffer/subclass views are
rejected by prototype checks. Resizable ArrayBuffers are not explicitly rejected;
private slice/hash still snapshots successful input, but exact storage policy and
resize/detach failure tests are absent. Preflight itself creates proportional own-key
arrays, and copy/hash allocation failpoints are not tested. Partial unregistered
copies may be garbage collected, but there is no explicit interruption receipt or
ledger proof.

## Test sufficiency

The three tests prove the small happy path, one defensive byte copy, one settled
ledger, direct-token forgery/mixed/stale rejection, a partial list, a snapshot/
manifest mismatch and 257-release rejection. They do not cover repeated composition,
negative ledger, generation advance with live owner/reader, abandonment, every
generation permutation, internal file duplicates/conflicts/order, reader metadata,
Project-lock access, byte/row/64 MiB/1 GiB exact boundaries, detached/resizable/SAB
views, raw issuer Proxy/accessors, failpoints or teardown.

## Benchmark and integrated-gate honesty

The receipt's source, fixture, worker and harness hashes reproduce. It reports 30
fresh processes at 256 releases/4,096 rows, deterministic inventory identity,
endpoint memory and happy-path ledger zero. Owner-only cold create P95 is 39.4879 ms,
consume/release P95 0.1559 ms and full P95 39.6628 ms. It honestly labels the run
diagnostic-only, says the integrated AGGEVID gate is incomplete, and records an
owner-only failure before the unchanged 25 ms combined target.

This cannot establish the contracted gate: it measures raw stand-in issuance,
inventory creation and release, not authentic dependency loading plus AGGEVID
aggregate composition, peak memory or failure settlement. Conversely, its 39.6628
ms does not prove an authentic implementation must be slow; authentic upstream
owners may avoid duplicate fixture reflection/hashing, but that requires a different
integrated design and measurement.

P2 provenance gaps:

- the checked receipt includes `budgetMsP95` and `decision`, but the pinned harness
  does not emit those fields, so an undocumented summarization/edit step exists;
- runtime/OS/CPU/executable, repository revision, timestamp/load policy, test and
  contract hashes and raw 30 rows are not bound;
- endpoint memory is not peak memory, and `ledgerZero` covers successful runs only;
- candidate evidence does not hash/name the benchmark receipt through a governed
  manifest.

## Disposition

PUBINV01 usefully demonstrates same-factory nominal lookup, generation fencing,
private byte snapshots and a fast consumed-reader happy path. It does not yet own
leases correctly under replay/failure/abandonment, does not reject complete-file
conflicts under the required portable grammar, and does not expose sufficient
nominal read authority for AGGEVID or Project-lock composition. Its subordinate
tokens remain explicit raw stand-ins and raw issuance is Proxy-unsafe. The owner-only
benchmark is an honest incomplete failure. The candidate remains **research-only and
not lifecycle-eligible**. No approval claim is made.
