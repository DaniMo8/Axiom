# scene-flow experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## H28-B counter-domain randomness

A warmed 100,000-element Node corpus compared a sequential xorshift stream with a
domain-separated 32-bit counter hash. Removing one optional branch left every
unaffected durable element byte-identical and required four bytes per generated
element, passing the locality and 16-byte storage gates.

The counter method took `6.6254 ms` versus `1.6168 ms` for equal sequential work,
a `4.0978x` slowdown. This exceeds the predeclared `1.25x` ceiling, so H28-B is
**REJECTED** in this form. Scene generation retains explicit sequential streams
per stable semantic subgraph; a future counter generator needs a substantially
faster measured construction before consideration.

Two isolated tests cover exact unaffected outputs, minimum size, non-integers, and
maximum limits. Governance and experiment/test type-checking pass. H28-A semantic
embedding, H28-C rollback, and H28-D portal submission remain.

## H28-C first-tick rollback window

An isolated ownership-state model injects failure at load, validation, commit, and
first-target-tick boundaries. Every failure restores source scene `1`, global flags
`0b0011`, live source ownership, and zero target ownership. The successful path
publishes scene `2`, commits flags `0b0111`, retains the target, then releases the
source. Peak simultaneous ownership is 190 model bytes against a 209-byte
`old + new + 10%` ceiling.

The state-machine semantics pass three tests, including invalid budgets and stage
names. The asynchronous extension covers nine deterministic scenarios: success,
cancel-before-load, cancel-after-load, stale completion, first-tick failure, cleanup
failure, cleanup retry, low-memory success, and low-memory failure. Generation fencing
discards three stale results and no scenario double-releases an owner. Cleanup failure
retains both owners plus a pending-cleanup marker; retry releases the source exactly
once. The low-memory path peaks at 116 model bytes under its 120-byte budget and
recreates the source from its rollback token with an identical state hash.

Chromium repeated the complete matrix 250 times with exact and bounded results,
`0 ms` P50, `0.1000 ms` P95, and `1.4000 ms` maximum on this host. H28-C remains
**provisional** pending real asset-owner integration, durable token/schema migration,
navigation-away/browser-shutdown interruption, and device-loss injection.

The closeable-owner successor replaces boolean ownership with byte-backed owners whose
`close()` throws on a duplicate release. Twelve scenarios cover load/validation/first-
tick failures, cancellation and shutdown during load, device loss before/after commit,
cleanup failure/retry, v1→v2 rollback-token migration, and corrupt-token failure.
Every publication/rollback outcome is exact, both stale completions are fenced, no
duplicate close occurs, and low-memory peak remains 116 bytes under the 120-byte cap.

Chromium repeated all 12 scenarios 250 times at `0 ms` P50, `0.2000 ms` P95, and
`1.7000 ms` maximum. This remains pre-production lifecycle evidence: a real
`SceneEngine`/asset owner adapter, token serialization/canonical validation, and
application-level navigation/page-hide/context-loss integration are still required.

The production successor AX-APP-062 now operates on actual `SceneEngine` owners. It
stops a running source, prepares and submits the target once, destroys the source only
after that pass succeeds, transfers the entry running state, and closes a failed target
while restarting the source. The application asset-import path uses this handoff;
page-hide continues to close whichever engine is authoritative, and each committed
engine retains the existing WebGL context-loss recovery callbacks. Real-engine tests
cover successful transfer and injected camera-validation failure with exact decoded-
image close counts. The full gate passes 646 tests and 340 governed exports; the
standalone artifact contains 92 modules and hashes to
`5b6706f6d11982900a0874bfa50cf0fdc4ff6e2ec0a13ebc3d340ddf15a02fed`.

This closes the ordinary-memory owner adapter, not low-memory reconstruction.
Canonical rollback-token serialization/migration and atomic global-flag publication
remain H28-C work.

AX-FLW-001 through AX-FLW-003 now provide the isolated canonical rollback-token
foundation. Exact canonical UTF-8 envelopes bind v1/v2 payload bytes to an injected
SHA-256 digest; v1 deterministically migrates by adding generation zero. Direct tests
cover byte-identical repetition, ownership/freeze/sort rules, malformed UUIDs and
generations, duplicate/accessor/unfrozen flags, digest and canonical corruption,
invalid UTF-8, adapter failure, post-await caller mutation, 65,535 flags, and the 1 MiB
ceiling. The maximum flag owner constructs successfully and its oversized encoding is
rejected explicitly.

Chromium repeated a 1,024-flag, 32,506-byte token 100 times with exact checksum
`114,700`. Encode measured `4.7000 ms` P50 and `6.4000 ms` P95; decode measured
`4.9000 ms` P50 and `6.5000 ms` P95. A combined sequential encode+decode measured
`12.9000 ms` P95 and therefore must never occupy the 8 ms publication window. The
selected lifecycle pre-encodes before target publication and decodes only on recovery.
Atomic global-state staging/commit remains before production import.

AX-FLW-004–006 and AX-APP-063 now close that ordinary-memory transaction gap. An
opaque scene-flow owner holds the current immutable token; commits fence the expected
generation, reject exhaustion, construct the complete target token before mutation,
run the real target first frame, and publish the new scene/global flags with one
non-throwing reference assignment. Injected first-frame failure retains the exact old
token identity and restarts the source. A stale competitor and exhausted generation
fail before touching either engine. The application captures its generation before
asynchronous import, uses the composite transaction, and closes the flow owner on
page-hide. Chromium startup, 20-clip animation selection, and context loss/recovery
pass after integration.

The full gate passes 655 tests and 347 governed exports. The deterministic standalone
now contains 94 modules, 9,077,059 bytes, with SHA-256
`76aedd6e2010f17425ecc5ffc3b4a45b421287057477073da3de1462aeda203d`.
Low-memory source reconstruction from a token still requires a durable scene resolver;
it is not claimed by the ordinary-memory transaction.

## H28-A bounded indoor CSP successor

AX-GEN-001–003 replace the non-promotable snake probe with an opaque immutable recipe,
bounded deterministic integer-cell solver, and separately invoked proof verifier.
Recipes enforce DAG ordering, reachability, degree/domain limits, archetype capability
and six-direction socket capacity, unique IDs, and single-acquisition key dominance.
The solver pre-orders candidates from seed/attempt domains, uses constrained frontier
selection, backtracks under eight-attempt/100,000-node ceilings, applies compatible
overrides, and reports missing/signature/occupancy conflicts explicitly. Exhaustion
publishes only empty columns.

The branch/convergence corpus solves and verifies all 100,000 seeds; the geometry-first
place-and-repair control solves 514 (`0.514%`). Every publication is proof-verified and
deterministic replay is exact; outcome checksum is `1,860,173,240`. The 128-room chain
measures `1.6060 ms` Node P95. Chromium verifies 200/200 maximum-room layouts at
`1.3000 ms` P50, `2.0000 ms` P95, `6.5000 ms` maximum, checksum `548,998,792`.

Direct hostile tests additionally cover all sixteen ordered key gates, bypassable-gate
rejection, impossible complete-graph geometry, multi-floor output, compatible and
conflicting overrides, frozen/accessor/edge-order rules, foreign owners, and published
typed-column mutation. AX-GEN-001–003 are approved isolated foundations. Generated
prefab instances, portals, navigation, collision, and editor authoring remain before
H28-A production completion.

AX-GEN-004–007 add the identity-neutral derived-product boundary. Verified layouts
compile into deterministic room/prefab placements, 2E reciprocal directed convex
door/hatch portals, navigation intents, separated room bounds, copied conflicts, and
a proof-linked plan hash. AX-CUL-006 directly accepts every generated portal. Durable
UUID assignment is explicit, complete, unique, and ordered by discovered provenance;
it produces AX-CUL-010-compatible room rows without mutating a project or prefab owner.
Snapshots are independent, mutation-isolated owners and plan teardown is idempotent.

For 128 rooms, product compilation measures `1.8412 ms` Node P95 and `1.1000 ms`
Chromium P50, `2.1000 ms` P95 (`31.0000 ms` observed maximum during the combined
200-run browser corpus). The full gate passes 665 tests and 354 governed exports.
Transactional editor acceptance and real prefab instantiation remain before generated
rooms become authored/renderable scene content.

## H28-D portal-conditioned submission

The 100-room reference corridor-row building submits 10 rooms from its camera room,
a `90%` reduction. A room-level brute-force oracle reports zero false culls, reversed
portal construction returns the identical sorted room set, and 1,000 warm traversals
measure `0.0033 ms` P95 in Node. The declared numeric gates pass.

The follow-up angular-aperture corpus adds actual geometric clipping over a 32-room
bidirectional cyclic corridor. It matches a 2,001-angle-per-room brute-force oracle
with zero false culls and zero false submissions, is invariant to portal ordering,
stops exactly at a dynamically closed portal, and handles a camera exactly on the
portal plane. Chromium repeated the correctness corpus 100 times at `2.3000 ms` P50
and `2.7000 ms` P95; that figure deliberately includes the expensive oracle and is
not a runtime traversal measurement.

The branch-heavy follow-up spans three logical floors, preserves two disjoint angular
regions through converging paths, and matches an independent simple-path oracle. It
is portal-order invariant across its cyclic graph and reports zero false culls over
41 moving-camera positions. Caller-owned typed storage bounds every room to eight
regions and performs zero steady-state allocations; insufficient output or region
capacity fails explicitly.

The first cross-runtime run exposed an exact-tangent checksum mismatch caused by
engine-specific `atan2` rounding. A conservative `1e-12` angular tolerance fixed the
compatibility failure: Node and Chromium now produce the identical `7,752,068`
checksum over 10,000 moving-camera traversals. Node P95 is `0.0043 ms`; Chromium P50
and P95 are below its `0.1 ms` timer resolution, with a `0.3000 ms` maximum. The
full oracle-inclusive Chromium corpus measures `2.5000 ms` P95.

H28-D's 2D angular stage clears its declared broad-phase gates but is **not eligible
for production approval by itself**. A 3D engine must additionally clip convex portal
polygons against both horizontal and vertical frustum planes; otherwise stacked rooms
can be falsely submitted and vertical occlusion cannot be proven. True 3D convex
portal-frustum evidence, followed by function specifications, hostile numeric tests,
real scene/draw integration, and standalone/browser recovery certification, remains.

An initial 3D Sutherland-Hodgman portal-polygon experiment now carries convex side
planes from the camera through each clipped aperture. Its six-room cyclic corpus
submits exactly rooms `0,1,2,5`, rejects a vertically displaced room and a horizontally
displaced room, is invariant to portal ordering, and terminates in four path states.
Hostile room, camera, polygon-size, and state-capacity inputs fail explicitly.

This is foundation evidence, not approval: the current implementation allocates path
polygons/planes, supports at most 64 rooms through its simple-path bitset, and uses a
hand-constructed expected set rather than a randomized independent 3D ray oracle.
Random convex apertures, near-plane/coplanar/degenerate geometry, moving cameras,
bounded caller storage, Chrome performance, and cross-runtime hashes remain.

The next 5,000-case deterministic corpus independently solves each increasing-X
portal chain as intersecting Y/X and Z/X ray-slope intervals. The polygon/frustum
implementation matches it with zero false culls, zero false submissions, and zero
portal-order mismatches across chains of two through eight apertures. Node and
Chromium produce the identical outcome hash `556,418,148`; Chromium completes the
full oracle corpus in `241.4 ms` (`48.28 us/case`) on this host.

Geometry validation now rejects zero-area, non-planar, concave, malformed, and
over-capacity apertures. The explicit coplanar policy passes a camera located inside
the aperture without adding a degenerate cone and rejects an outside coplanar camera.
Remaining approval gates are randomized rotated convex portals with an independent
ray/polygon oracle, near-plane and moving-camera corpora, bounded caller-owned 3D
polygon/plane/state storage, hot traversal-only Chrome P95, and real scene integration.

The rotated corpus transforms every chain into a different world-space orthonormal
frame while its independent oracle remains in local ray-slope coordinates. Across
3,000 cases it again reports zero false culls, false submissions, or reorder
mismatches. Node and Chromium share outcome hash `1,249,367,587`; Chromium measures
`168.5 ms` total (`56.17 us/case`). Remaining gates are arbitrary non-parallel portal
sequences/ray-polygon oracle, near-plane and moving-camera cases, caller-owned bounded
storage, traversal-only Chrome P95, and production integration.

The bounded successor owns a validated flat portal graph and a caller-sized typed
workspace for room visibility, path states, plane counts, plane coefficients, and two
polygon-clipping scratch buffers. Its hot call returns packed counts without creating
arrays or objects. Every state, plane, vertex, room, and output limit fails explicitly.
The reference fixture uses 34,565 workspace bytes and measures `0.0179 ms` Node P95.
Chromium's 10,000-call P95 is below its `0.1 ms` timer resolution; both runtimes share
hot checksum `2,445,814,528`.

Across 2,000 randomized cyclic graphs the bounded and allocation-heavy reference
implementations have zero output mismatches and zero reorder mismatches, with identical
Node/Chromium outcome hash `1,792,697,357`. Chromium completes that construction,
validation, reference comparison, and bounded traversal corpus in `207.8 ms`.
Arbitrary non-parallel portal sequences with an independent ray/polygon oracle and
real scene integration remain before contract promotion.

The final constructive non-parallel corpus places every aperture on an independently
oriented plane from randomized camera positions. Half the 3,000 cases carry a known
witness ray through the center of every portal; half introduce a wide, known cone
separation after the first portal. Both implementations match all outcomes and portal
reorders. Node and Chromium share hash `3,663,508,929`; Chromium completes the corpus
in `225.3 ms`. A 401-position camera-plane sweep is finite and exact under the
documented `1e-8` coplanar band, with cross-runtime hash `3,287,979,983`.

Multiword caller-owned path masks replace the rejected 64-room ceiling. A 130-room
fixture reaches every room in ascending order and the specified graph/workspace cap
is now 1,024 rooms. AX-CUL-006 through AX-CUL-008 are specified in
`Documentation/PORTAL_VISIBILITY_SPECIFICATIONS.md`; they remain
unapproved until direct production implementation and contract tests pass.

AX-CUL-006 through AX-CUL-008 are now direct governed production-source foundations.
Nine direct tests cover copied graph ownership, hostile geometry, every workspace
capacity family, exact coplanar visibility, failure-atomic output, foreign/aliased
storage, 130 rooms, 1,000 independent oracle chains, and a 10,000-call typed-array
construction tripwire. Chromium runs the actual production module for 10,000 moving-
camera calls with checksum `2,445,814,528`; P50 and P95 are below its `0.1 ms` timer
resolution (`0.8 ms` observed maximum). The 629-test core gate and 334-export
governance pass. Real scene/spatial intersection remains before application import.

AX-CUL-009 now provides the exact stable bridge from one-based spatial candidates to
the portal room mask. It preserves order and duplicates, validates the complete mask,
instance-room column, and candidate prefix before mutation, and has exact all-visible
fallback. A 10,000-call/256-instance allocation tripwire passes; Chromium P50/P95 are
below `0.1 ms` with checksum `2,227,772,928`. The 632-test, 335-export core gate passes.
Only explicit authored instance-room configuration remains before application wiring.

AX-CUL-010 closes the durable mapping prerequisite: complete frozen UUID assignments
compile into an independently owned dense room column, with repeated render instances
of one entity receiving the same room. Missing, duplicate, unknown, uppercase,
out-of-range, non-frozen, and non-exact records are rejected. The 635-test,
336-export full core gate passes. Scene lifecycle configuration is next.

AX-APP-059 through AX-APP-061 are approved production scene APIs. Installation owns
graph/workspace/UUID-room/output/camera storage atomically; failed replacement retains
every prior reference. Production preparation runs portal traversal, spatial query,
stable room intersection, then exact sphere/frustum refinement. A four-instance engine
test publishes `[0,2]` in room 0, `[1,3]` in room 1, and exact legacy `[0,1,2,3]`
after clear; teardown releases all portal references. The 640-test, 339-export core
gate passes. H28-D is production-complete.

## H28-A semantic-first embedding foundation

The integer-millimetre snake embedding published 128 connected rooms for all
100,000 seeds. Horizontal mission steps are exactly 8,000 mm, floor transitions are
exact 4,000 mm co-located links, deterministic seed replay matches, an over-capacity
recipe is rejected without publication, and the measured Node P95 is `0.0214 ms`
per layout. Ordered gate/key checks, explicit override-signature conflict, and the
128-node solver ceiling also pass.

This clears the base connectivity/determinism/latency gates but remains
**provisional**. It is a topology foundation, not the complete bounded-backtracking
experiment: branch-heavy graphs, archetype socket fitting, clearance/egress, real
override preservation, eight-attempt exhaustion, and geometry-first control
comparison remain.
