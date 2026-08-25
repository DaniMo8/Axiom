# Shared resource header candidate specification

Status: ISOLATED CANDIDATE — NOT APPROVED  
Date: 2026-08-24

`candidateProjectResourceHeader` projects one immutable header for Game, Scene,
Asset, or Data. Input is an already validated typed ID, a bounded presentation
name, explicit validation state, and explicit action capabilities.

The result always contains the full canonical `<kind>:<value>` ID and uses the
same text for Copy ID. Its action order is Copy ID, Find Usages, Locate, then the
domain-supplied primary action. Find Usages and Locate are enabled only when their
explicit targets are present. A disabled primary action requires a non-empty
reason. Disabled actions remain visible and expose their reason. Accessible names
are unique and include the resource name for contextual actions.

The candidate accepts the existing domain identity formats: Game requires UUIDv7;
Scene requires a lowercase RFC UUID; Asset accepts a 32-hex catalog ID or UUIDv7;
Data accepts a bounded lowercase semantic ID, 32-hex ID, or UUIDv7. The `:` typed-ID
separator is forbidden inside values, keeping canonical text unambiguous.

The candidate rejects mutable/unfrozen input, accessors, foreign prototypes,
unknown keys, unsupported identity kinds, invalid or excessive text, malformed typed-ID values, invalid validation
states, incomplete targets, unsafe usage counts, duplicate labels, and enabled
primary actions without a command ID. It performs no clipboard, navigation,
selection, validation, usage discovery, or command effect. It retains no caller
object and returns a deeply frozen projection. JavaScript cannot portably identify
every Proxy; validation therefore consumes only exact non-configurable own data
descriptors. Frozen proxy invariants prevent different values being substituted,
and no ordinary property `get` trap is invoked.

Budget: 15 measured runs after two warm-up runs, each containing 100,000
representative projections; amortized run p95 <= 0.10 ms per projection on the
repository test host. There is no size-dependent scan and no retained mutable input.
Compatibility: DOM-independent ES module; adapters should use native buttons,
visible focus, `aria-disabled` plus the supplied reason, and the returned action
order. Fallback: render the full stable ID and validation text while showing
unavailable actions disabled.

Verification required before eligibility: hostile input, immutability, keyboard
order/accessibility semantics, all four domains, deterministic output, performance,
DOM adapter integration, 320 CSS px/reflow, Play isolation, round-trip, standalone
exclusion, security/license, and independent review. This document grants no
approval, publication, or adoption.
