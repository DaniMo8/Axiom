# diagnostics, networking readiness, packaging, and export research

Status: RESEARCH CONSUMED BY APPROVED MILESTONE 36 PRODUCTION SPECIFICATION  
Updated: 2026-08-11

## Evidence

Performance Timeline and PerformanceObserver provide buffered/streamed browser
metrics but coverage varies by entry type. Axiom treats them as optional evidence
and always owns explicit engine spans/counters.
<https://www.w3.org/TR/performance-timeline/>

Long Tasks can identify UI-thread monopolization but attribution can be limited by
origin. The engine records duration and available safe attribution only.
<https://www.w3.org/TR/longtasks-1/>

Subresource Integrity standardizes SHA-256/384/512 verification for fetched scripts
and styles. Axiom's modular hosted build emits integrity metadata; the single HTML
uses a signed/hash manifest of embedded modules/assets and deterministic self-check.
<https://www.w3.org/TR/SRI/>

WebSocket is the compatibility transport candidate; WebTransport remains evolving
and requires bounded stream buffers/backpressure. Networking is readiness scope, not
an unsupported claim of completed multiplayer.
<https://websockets.spec.whatwg.org/>
<https://www.w3.org/TR/webtransport/>

## Diagnostics ownership and privacy

One bounded telemetry owner collects typed counters, gauges, histograms, spans,
causal records, allocation/ownership ledgers, queue overflow, state hashes, browser
capabilities, context events, long tasks, and subsystem quality decisions. Metric
definitions are immutable durable IDs with unit, aggregation, privacy class, and
cardinality ceiling. Dynamic user strings are forbidden as metric keys.

Each fixed tick/frame writes into preallocated double-buffered records; cold export
copies a consistent snapshot. Histograms use fixed logarithmic buckets. Trace rings
store sequence and parent IDs with explicit truncation/loss. Crash reports contain
engine/version/build, last bounded logs, subsystem state summaries, and opt-in
project metadata—never asset bytes, paths, user names, input text, device IDs, or
network addresses by default.

Diagnostics are local by default. Export requires explicit user action and shows
included classes/size. Any future upload requires separate consent, origin allowlist,
size/rate limits, cancellation, redaction, and no hidden retry. Privacy-sensitive
browser APIs/fingerprinting identifiers are not collected.

## Networking-ready authoritative model

Durable 128-bit authoring IDs compile to session-local dense generation handles.
Authoritative commands/events carry simulation tick, owner/player slot, monotonically
increasing sequence, schema version, payload length, and canonical bytes. Runtime
state exposes deterministic component schemas, interest keys, change generations,
checksums, snapshot/delta boundaries, and rollback hooks without embedding sockets
inside gameplay systems.

Transport adapters are optional and untrusted. They enforce framing, message/schema
limits, backpressure, authentication boundary, replay/duplicate windows, timeout,
rate caps, and canonical validation before staging commands. Server authority,
prediction, reconciliation, lag compensation, anti-cheat, encryption, matchmaking,
and deployment are future networking milestones and are not claimed here.

## Reproducible packaging

Build inputs are a canonical manifest of source module bytes, asset digests, project
envelope, compiler/tool versions, target, feature set, CSP profile, and deterministic
options. Paths, locale, clock, file timestamps, directory enumeration, and random
IDs cannot enter output. Modules/assets sort by canonical logical ID. Text uses UTF-8
and LF. Compression, if used, has pinned deterministic settings.

Outputs:

1. modular editor/development bundle with external source maps and strict hosted CSP;
2. modular hosted player with hashed filenames, SRI, manifest, and headers guide;
3. generated single self-contained HTML player with embedded immutable assets,
   bootstrap CSP appropriate to its inline design, direct-file compatibility, and
   no network dependency.

Every export stages into temporary ownership, validates all references/functions/
assets/capabilities/budgets, builds twice in independent directories, compares bytes,
computes SHA-256, smoke-loads, then publishes atomically. Failed/cancelled export
leaves the previous artifact authoritative and cleans staging exactly once.

Export validation rejects editor-only imports, unapproved/undocumented callables,
missing extension permissions, stale derived artifacts, external URLs, unsupported
features without fallback, absent licenses/provenance, hostile sizes, and secrets.
It emits a human-readable report and machine canonical manifest.

## Novel hypotheses

### H36-A — generational zero-clear telemetry

Reuse generation stamps instead of clearing full metric arrays. Adopt if 1%-active
metrics improve >=3x, full activity stays within 1.1x, wrap reset is atomic, and
steady recording allocates nothing.

### H36-B — hierarchical state hash localization

Store subsystem/page Merkle-like digests alongside the root hash. Adopt if replay
divergence localization is >=10x faster, update cost <=0.5 ms/tick at Safe scale,
and canonical byte equality defends digest collisions in diagnostics.

### H36-C — content-addressed deterministic export cache

Reuse derived bytes by full dependency/tool key. Adopt if second export improves
>=5x, tamper/stale/collision tests never reuse invalid output, and cache metadata is
<=5% of artifact bytes.

### H36-D — transport-independent command corpus

Run the same loss/duplicate/reorder/backpressure simulator through loopback,
WebSocket framing, and a mock datagram adapter. The gameplay state hash must remain
identical for the same accepted command sequence; otherwise transport concerns have
leaked into authoritative logic.

## Required experiments and completion evidence

Metric cardinality/overflow/wrap; trace truncation; privacy snapshot review; long-
task absence; million-command canonical framing; loss/duplicate/reorder/backpressure;
state-hash localization; clean-room builds across paths/locales/times; tampered
inputs/cache/SRI; cancellation/failure at every export stage; CSP hosted/direct-file;
offline cold start; all immutable assets including `animation.glb`; Chrome/Edge and
available Firefox/Safari/mobile evidence, with unavailable targets recorded.

Safe diagnostic memory <=16 MiB, hot recording <=0.25 ms/frame, export report <=8
MiB by default, transport queues <=8 MiB/4,096 messages, and build cache explicitly
quota-bound. No production API is approved.

## 2026-08-11 standards refresh and implementation decisions

The current Performance Timeline specification still recommends
`PerformanceObserver` over polling, but explicitly notes that buffered delivery is
first-N and neither unbounded nor continuous. Axiom therefore never treats the
browser timeline as authoritative storage; optional entries are copied into the
same bounded typed telemetry owner as engine counters.
<https://www.w3.org/TR/performance-timeline/>

The March 2026 CSP Level 3 draft confirms that `worker-src` governs dedicated,
shared, and service workers. Milestone 35's tested denial-to-fallback behavior is
therefore retained as a packaging invariant, not a browser quirk.
<https://www.w3.org/TR/CSP3/#directive-worker-src>

The March 2026 WebSockets living standard exposes `bufferedAmount` as application
bytes queued but not yet transmitted, excluding framing/OS/network buffering. It is
useful as one backpressure signal but cannot prove end-to-end delivery. Axiom's
adapter must combine it with its own 4,096-message/8-MiB ledger and acknowledgements.
<https://websockets.spec.whatwg.org/#dom-websocket-bufferedamount>

The March 2026 WebTransport draft remains work in progress, recommends bounded send
buffers and 64 KiB datagram buffers, and allows queued datagrams to be discarded.
It remains an optional adapter; authoritative acceptance cannot depend on its
ordering or reliability. Frames are capped below 64 KiB so the same corpus can use
stream or datagram-shaped transports without schema changes.
<https://www.w3.org/TR/webtransport/>

The current SRI draft retains SHA-256/384/512 and ranks SHA-384 above SHA-256. Axiom
uses SHA-384 SRI for external hosted resources while retaining SHA-256 as its
content-addressed project/build identity because those are separate domains. Full
bytes are compared whenever a cache key digest matches.
<https://www.w3.org/TR/SRI/>

Long Tasks exposes timing and limited origin-safe attribution, but the specification
permits unknown attribution, clamping, jitter, and dropping details. Axiom stores
only rounded duration buckets and a fixed engine/browser class—never culprit URLs or
origin strings. The W3C privacy questionnaire's data-minimization/fingerprinting
guidance also makes raw renderer/device identifiers in export diagnostics forbidden.
<https://www.w3.org/TR/longtasks-1/>
<https://www.w3.org/TR/security-privacy-questionnaire/>

### Adopted design refinements

- A privacy lattice is enforced at metric definition and again at snapshot export:
  `public < local < project`. A lower-class export cannot even allocate storage for
  a higher-class metric, eliminating post-hoc string redaction failure.
- Sparse generation stamps reset only metrics touched in the current frame; wrap
  performs an atomic full clear before generation one is published.
- Histograms use sixteen fixed magnitude buckets and finite f64 inputs. This keeps
  aggregation deterministic, bounded, and useful on budget devices without raw
  high-resolution timing export.
- Trace rings use typed sequence/parent/metric/value columns, overwrite oldest data,
  and expose an exact lost-record count. They never retain messages, paths, or DOM.
- Transport parsers quarantine canonical frames into a bounded staging queue before
  gameplay sees them. Transport delivery order is normalized by owner/sequence;
  replay-window rejection is part of parsing, not game logic.
- Every export will emit a small reproducibility witness: canonical input manifest
  digest, artifact digest, tool versions, feature/CSP profile, and independent
  second-build byte comparison. A cache hit is an optimization, never proof.
