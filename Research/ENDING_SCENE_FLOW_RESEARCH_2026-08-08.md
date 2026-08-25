# ending and scene-flow research

Status: implementation gate open  
Date: 2026-08-08

## Problem and evidence

Axiom already emits bounded `scene` and `ending` intents, owns a generation-fenced
scene-flow token, and can atomically replace a prepared SceneEngine. It does not yet
own the middle authority that turns those intents into a visible ending, a user
decision, a persistent global-flag delta, or a subsequent scene request.

Comparable engine guidance separates scene-local ownership from persistent state.
Godot's official Autoload documentation uses a tree-independent singleton for data
that must survive scene replacement. Axiom should retain the useful separation but
not a mutable global singleton: its existing immutable rollback token is the sole
published cross-scene state, and every update is generation fenced.

For ending presentation, W3C technique H102 and the modal-dialog authoring pattern
require focus to move inside a modal, background interaction to become inert, a
visible close/continue control, and logical focus restoration. The native HTML
`dialog` element supplies focus containment, Escape behavior, top-layer rendering,
and inert background behavior, and is broadly available. Axiom should use it with
an explicit non-modal compatibility fallback rather than reproduce a focus trap.

Primary sources:

- https://docs.godotengine.org/en/4.4/tutorials/scripting/singletons_autoload.html
- https://www.w3.org/WAI/WCAG22/Techniques/html/H102
- https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
- https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog

## Competing designs

1. UI drains intents directly. Rejected: DOM callbacks would own authoritative
   progression, multiple consumers could race, and failed scene preparation could
   lose an intent.
2. One mutable global-state dictionary. Rejected: aliases cross scene boundaries,
   rollback is ambiguous, and stale async completions can revive discarded state.
3. Typed ending/transition inbox plus immutable decision receipts. Selected. The
   coordinator accepts a copied intent batch, publishes at most one active blocking
   decision, and consumes it only when the caller successfully begins an explicit
   ending or scene action.

## Novel bounded approach

The coordinator treats an ending as a two-phase gameplay transaction:

- Phase A stages a canonical intent batch without mutating the scene-flow token.
- Phase B accepts exactly one user decision and returns a frozen receipt containing
  the expected token generation, target scene ID (or null), and sorted flag delta.
- The existing scene-flow commit remains the only operation allowed to publish the
  target scene and global flags. A failed prepare therefore leaves both the active
  ending and source scene recoverable.

This avoids a common hidden coupling: an end screen is presentation, not authority.
It also permits headless tests, alternate UI skins, save-on-ending, and later network
command transport without changing trigger semantics.

## Limits and rejection gates

- Capacity `[1,4096]`; a batch larger than capacity rejects atomically.
- Durable IDs are lowercase 32-hex trigger IDs; scene IDs are canonical UUID text.
- At most one blocking `ending` can be active. Canonical input order is preserved;
  later intents remain queued.
- Decision flag deltas are distinct, lexicographically sorted IDs with boolean
  values, directly matching rollback-token/global-flag authority. No callback
  executes inside the owner.
- Stale expected generations, duplicate IDs, malformed text, overflow, repeated
  decisions, foreign owners, and use after close reject without publication.
- Adoption requires property/order tests, failure atomicity, exact lifecycle tests,
  browser-native dialog focus evidence, and production consumption.

## Foundation result

AX-FLW-007–013 pass ordered event/ending/scene activation, duplicate/capacity and
stale/action failure atomicity, decision sorting, snapshot independence, reset,
foreign/idempotent teardown, and the complete 4,096-record boundary. Chromium stages
and consumes all 4,096 records at P50/P95/P99 2.6/4.2/4.5 ms with 327,680 modeled
owned bytes and checksum 251,596,800. The browser benchmark is
`experiments/browser-game-flow-inbox.html`. UI focus and production consumption are
the next separately specified tranche; the foundation is approved.

AX-APP-115–117 then pass type/governance gates and real Chromium native-modal
evidence: the ending opens in the top layer, focus lands on the explicit Continue
button, background interaction is inert, and Continue closes the dialog with the
expected polite status. The isolated page is `experiments/browser-game-flow-ui.html`.

## Route resolution tranche

Intent IDs must not be treated as scene IDs or user-facing text. A separate immutable
route catalog will map trigger intent identity to authored presentation, optional
project scene UUID, boolean global-flag delta, and dismiss policy. Resolution is pure
and exact; unknown or kind-mismatched intents remain blocked and diagnosable. This
keeps localized presentation and project routing out of the authoritative trigger
runtime while preventing the UI from guessing a target.

AX-FLW-014–017 pass maximum reversed order, duplicate/control/target/policy/flag
rejection, unknown and wrong-kind resolution, independent snapshots, and lifecycle.
Chromium constructs, sorts, indexes, and independently resolves all 4,096 routes at
P50/P95/P99 9.2/18.3/19.0 ms with 507,560 modeled bytes and checksum 3,932,160.
This is cold authoring/load work, not a frame path. The benchmark is
`experiments/browser-game-flow-routes.html`.

An ending that continues in the same scene still needs transactional global-state
publication. Replacing or reloading the SceneEngine merely to publish flags would add
failure surface and peak memory. The selected extension updates the immutable
scene-flow token in place: it validates a complete candidate token at generation+1,
then swaps the token once. The prior token is returned for diagnostics/undo; stale or
exhausted writers preserve exact authority.

AX-FLW-018 passes reordered canonical flags, prior/current token identity, stale and
duplicate failure atomicity, same-scene retention, lifecycle, type, and full
governance gates. It is approved for the cold ending-decision boundary.
