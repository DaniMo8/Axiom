# R11 performance and privacy-bounded diagnostics creator workflow

Date: 2026-08-24  
Role: senior game-editor UX/UI review  
Status: recovery-safe design only; not implementation, approval, lifecycle evidence, or a claim of measured performance

## Decision

Axiom should expose two connected, creator-facing surfaces:

1. **Performance** is a non-modal Project drawer for understanding current editor or Play behavior, comparing it with the selected resource budgets, and capturing a revision-fenced report.
2. **Diagnostic package** is an explicit, privacy-first review flow reached from a Problem, receipt, failed task, Performance capture, or Help. It creates either a short **Copy Diagnostic for Agent** summary or a separately reviewed support package.

Both surfaces use the same diagnostic snapshot and command boundary for people and agents. Neither reads presentation text back into authority. Neither uploads anything. A support package is created locally only after the creator reviews exactly what will be included and excluded.

The central mental model is:

> **Live** helps me investigate now. **Captured** preserves what happened. **Copy Diagnostic** gives an agent the smallest useful facts. **Support package** is a larger local file I inspect before sharing.

## Existing-state audit

The repository already provides useful foundations:

- AX-DIA-003–009 own bounded, privacy-classed counters, gauges, histograms, and trace rings. Higher-privacy metrics are omitted before snapshot allocation, rather than collected and redacted later.
- AX-APP-137 exposes a bounded diagnostics self-test and aggregate privacy snapshot. It intentionally does not expose metric values in the DOM.
- AX-APP-276–283 and AX-APP-390 give Problems stable codes, context, Focus/Fix actions, and a shared button/agent invocation boundary.
- `Documentation/PERFORMANCE_BUDGETS.md` requires median, P95, P99, maximum, sample count, resolution, browser, OS, GPU class, power state, and quality tier. FPS alone is not evidence.
- Stable typed authored IDs are the cross-domain identity; runtime dense handles are disposable and must never become authored references.
- Existing diagnostics research forbids default collection of asset bytes, paths, user names, input text, device IDs, network addresses, raw renderer identifiers, and culprit URLs.

These foundations do **not** yet prove a creator Performance drawer, capture comparison, privacy manifest, Copy Diagnostic command, package preview, package writer, support handoff, or accessible end-to-end workflow. The current self-test panel must not be relabelled as those features.

## Placement and information architecture

### Performance drawer

Open **Performance** from the bottom status bar, **View → Performance**, command search, a budget Problem, or the Play toolbar. It is a non-modal drawer so the creator can continue selecting resources and reproducing an issue. It does not become a fifth authoring domain.

The drawer contains four tabs in logical reading order:

1. **Overview** — current health, selected measurement context, and the largest budget pressures.
2. **Frames & tasks** — frame-time distribution, editor-command latency, long-task buckets, and missed-target counts.
3. **Memory & resources** — named CPU pools, estimated GPU ownership, temporary high-water marks, queues, caches, and capacity decisions.
4. **Captures** — immutable captured reports, comparisons, and diagnostic actions.

The header always shows:

- measurement state: **Live**, **Paused**, **Capturing**, or **Captured**;
- context: **Editor**, **Play**, or a named build/smoke task;
- target and quality tier;
- measurement age and sample count;
- source Project revision and, for Play, isolated Play session ID;
- **Capture report**, **Pause/Resume**, and **More actions**.

At 320 CSS px or 400% zoom, the drawer becomes an in-flow full-height sheet. Tables become labelled definition lists; no content requires horizontal scrolling. Closing the drawer does not stop bounded collection unless the creator explicitly stops it or the owning session ends.

### Diagnostic package flow

**Help → Create diagnostic package** opens a task surface, not a one-click download. Entry from a Problem or capture preselects that stable diagnostic or capture ID and announces the scope.

The flow has five steps:

1. **What happened?** — creator-supplied optional category and a bounded note. The note is never collected silently and is visibly classified as creator-written content.
2. **Choose evidence** — select one or more immutable captures, Problems, command receipts, build receipts, or task failures by stable ID.
3. **Privacy review** — choose the privacy ceiling, inspect Included and Excluded lists, and resolve detected sensitive content.
4. **Preview** — show exact files, record classes, counts, byte estimate, hashes where available, and omissions before creation.
5. **Create locally** — select destination, create transactionally, verify, and receive **Show in folder**, **Copy package hash**, **Copy Diagnostic for Agent**, and **Done**.

There is no **Send**, **Upload**, email address, account lookup, or automatic retry. Sharing remains a separate creator action outside Axiom until a separately governed consented transport exists.

## Performance overview

The overview starts with one sentence, not a wall of charts:

- **Within selected budgets**
- **Approaching a budget**
- **Over budget**
- **Not enough samples yet**
- **Measurement unavailable**

Below it, budget cards appear by creator meaning:

- Frame responsiveness
- Editor actions
- Memory
- Graphics resources
- Background work
- Import/build task, when applicable

Each card shows **Observed**, **Budget**, **Headroom**, **Samples**, and **Scope**. Timing cards show median, P95, P99, and maximum; memory cards show current, high-water, capacity, and percentage. FPS may appear as a secondary translation beside frame time and is never the headline measurement.

Status uses icon, text, and shape in addition to color. A warning threshold is visually distinct from contract failure, and the threshold source is named: approved baseline, target profile, Project budget, provisional calibration, or unavailable. A provisional or uncalibrated budget can guide investigation but cannot create a false passing claim.

Selecting a card reveals:

- why the measurement matters in plain language;
- the exact metric and budget IDs;
- measurement unit and aggregation;
- selected device/target context;
- related resources with full typed authored IDs;
- **Locate**, **Find usages**, **Copy ID**, and **Copy Diagnostic** when applicable;
- technical details, including trace loss, sampling gaps, and estimate confidence.

Runtime-only handles may appear under Technical details only, labelled **This Play session only**, and only beside a stable authored ID or an explicit **No authored resource** statement. They are never copyable as an authored reference.

## Live versus captured evidence

Live values change and must never look like durable proof. A persistent **Live** badge, pulsing only when reduced motion is not requested, appears beside the timestamp. Screen readers receive a throttled status no more than once every five seconds and only for meaningful state changes; metric churn is not continuously announced.

Pausing freezes presentation only. It does not manufacture a capture and it does not change runtime collection ownership. The drawer says **View paused — collection continues** or **Collection stopped**, whichever is true.

**Capture report** opens a small confirmation sheet containing:

- context and requested duration or sample boundary;
- Project revision and isolated Play session ID;
- target, viewport, quality tier, browser/OS class, and coarse GPU class;
- selected resource/metric groups;
- privacy ceiling;
- expected maximum ownership and capture duration;
- **Start capture** and **Cancel**.

A completed capture is immutable and receives a stable typed `PerformanceCaptureID`. Its header reads **Captured**, includes the exact start/end sample generations and lost-record count, and states that later Project or budget changes do not rewrite it. Comparing a capture with current data labels the columns **Captured at revision …** and **Live now**. Comparing captures requires compatible units and contexts; mismatches are shown, not normalized silently.

Capture interruption returns one of three honest outcomes: no capture published, complete capture published, or complete bounded partial capture explicitly labelled **Incomplete** with reason and last verified boundary. An incomplete capture cannot display a green budget verdict.

## Resource budget presentation

Resource cards use ordinary units with exact bytes in details:

- CPU memory: MiB current / high-water / named pool capacity;
- estimated GPU memory: MiB by textures, geometry, render targets, depth/stencil, and other declared classes;
- temporary memory: high-water and task/session boundary;
- queues: messages and bytes against both limits;
- caches: verified reusable bytes, disposable bytes, pinned/in-use bytes, and eviction eligibility;
- frame time: milliseconds against the selected refresh target;
- command/task latency: duration distribution and cold/warm classification.

Unknown is a first-class value. **GPU memory unavailable**, **budget not calibrated for this device**, and **sample count too small** never become zero, green, or inferred headroom.

Budget breaches create or link to the same stable Problem code shown in Problems. The drawer can invoke only governed actions:

- **Locate** selects the owning Game, Scene, Asset, or Data resource via stable typed ID;
- **Open settings** navigates to the declared budget or quality setting;
- **Apply safe quality fallback** appears only when a validated, previewed, undoable command exists;
- **Capture report** gathers evidence without changing authored state.

There is no generic **Optimize** button and no automatic authored-quality reduction.

## Copy Diagnostic for Agent

**Copy Diagnostic for Agent** is the default low-friction action. It copies bounded canonical text derived from a verified diagnostic projection, not from visible DOM strings. The copied summary is designed to be useful when pasted into an agent conversation without exposing private project content.

Default content:

- Axiom version and build evidence ID;
- stable `DiagnosticID` and source Problem/capture/task/receipt IDs;
- severity, state, domain, and plain-language summary;
- full typed IDs for explicitly affected authored resources;
- Project revision and relevant domain revision;
- Editor/Play/build context and captured/live status;
- selected target, quality tier, coarse environment class, and accessibility preferences that materially affect reproduction;
- observed aggregate, budget, unit, sample count, percentile, loss/incomplete flags, and measurement window class;
- related approved capability IDs and exact evidence/version pins where already available;
- privacy ceiling, omitted-class counts, and statement **No source bytes, paths, names, input text, or raw logs included**;
- suggested agent command intent, such as locate, inspect capture, or explain Problem, never an automatic mutation.

The clipboard text must not include asset bytes, source text, table values, creator notes unless separately selected, absolute paths, account/user names, raw project/game/resource display names, raw input, save data, network addresses, URLs, device identifiers, raw renderer strings, extension lists, crash memory, secrets, or authentication material.

Where names materially help, the review offers **Include resource display names** as an off-by-default Project-private option and shows each name before copying. Typed IDs remain sufficient for normal agent communication.

Copy returns a visible receipt with `DiagnosticCopyReceiptID`, projection hash, privacy ceiling, included and omitted record counts, byte count, and clipboard success/failure. It does not claim that an agent received or read the text.

## Support package privacy manifest

The package preview divides evidence into two permanently visible lists.

### Included by default at Public ceiling

- package schema/version and package ID;
- Axiom version, build hash/evidence IDs, platform class, browser class, coarse graphics capability tier, quality tier, viewport class, locale direction, reduced-motion/contrast mode;
- selected stable diagnostics, Problems, capture summaries, command/task/build receipt summaries, and approved capability IDs;
- aggregate metric buckets, counts, percentiles, named capacity ledgers, loss counts, and state hashes that cannot reveal source content;
- privacy manifest, exact inclusion/omission counts, file byte counts, and hashes;
- creator-written incident note only when explicitly entered and confirmed.

### Optional at Local ceiling

- bounded chronological diagnostic traces containing stable metric/causal IDs and numeric buckets;
- local session IDs and relative task stages;
- accessibility audit aggregates;
- coarse power/visibility/context-loss state;
- names only when separately selected and individually previewed.

### Optional at Project ceiling

- selected full typed authored resource IDs and Project/domain revision witnesses;
- value-free dependency topology keyed by typed IDs;
- selected validation evidence summaries;
- canonical authored-state hashes and divergence page indices without authored bytes.

### Always excluded

- Project, Asset, Data, save, thumbnail, source-map, compiled-game, standalone, and cache bytes;
- source code, shaders, scripts, material parameters, animation curves, localization strings, table cells, user-entered game text, raw logs, DOM text, and screenshots;
- absolute or home-relative paths, file names derived from user content, environment variables, command lines, process lists, host/user/account names;
- raw keyboard, pointer, touch, gamepad, clipboard, text-entry, voice, or accessibility-assistive input;
- IP/MAC/network addresses, URLs/origins, cookies, tokens, credentials, account IDs, transport payloads;
- raw device, GPU/renderer/driver, display, serial, extension, or fingerprinting identifiers;
- crash dumps, arbitrary memory, third-party attachments, and unbounded creator notes.

An item cannot move from **Always excluded** through a checkbox. A future need for such evidence requires a separate narrowly governed artifact and consent model.

The preview supplies searchable rows with class, reason, source ID, privacy class, record count, estimated bytes, and disclosure example. **Why excluded?** explains both privacy and diagnostic trade-offs. The final manifest is included inside the package and is independently copyable before creation.

## Stable identities and command parity

The following are proposed contract shapes, not approved production IDs:

- `queryPerformanceOverview(context, revisionFence, budgetProfileID)` → immutable live projection with stable metric, budget, Problem, and resource IDs.
- `preparePerformanceCapture(context, selection, privacyCeiling, revisionFence)` → reviewed capture plan and maximum ownership.
- `commitPerformanceCapture(planID, expectedSessionGeneration)` → immutable capture plus receipt; never an authored mutation.
- `prepareDiagnosticProjection(sourceIDs, privacyCeiling, options)` → immutable included/excluded manifest, exact projection hash, maximum bytes, and detected-sensitive-content findings.
- `copyDiagnosticForAgent(projectionID, expectedProjectionHash)` → canonical bounded text and copy receipt.
- `prepareDiagnosticPackage(projectionID, destinationClass, expectedProjectionHash)` → exact file plan and storage preview.
- `commitDiagnosticPackage(packagePlanID, expectedDestinationRevision)` → verified local package and receipt.
- `invokeDiagnosticLocate(diagnosticID, targetID)` → the same governed focus receipt used by Problems and visible Locate buttons.
- `destroyLivePerformanceQuery(owner)` and cancellation commands release bounded ownership without publication.

Visible controls and agents must call these same commands. An agent cannot request a broader privacy ceiling, add evidence classes, bypass preview, infer names from IDs, select a destination, or upload a package without the same explicit creator-reviewed authority. Query/capture/package IDs are typed and non-substitutable. Every commit revalidates its source revisions, privacy policy, byte limits, and exact plan hash; staleness returns to preview.

## Interaction, focus, and accessibility

- Opening the drawer moves focus to its labelled heading only when explicitly opened; status-bar updates never steal focus.
- Tabs use native tab semantics with arrow-key navigation. Charts have adjacent text summaries and accessible tables containing the same data.
- Every sparkline or distribution has a concise label, unit, sample count, interval, median/P95/P99/max, and missing-data statement. Hover is never the only route to a value.
- Locate, Copy ID, Copy Diagnostic, Capture, Privacy review, and Create package are keyboard reachable with visible focus at 44 CSS px minimum touch targets.
- Live changes use a throttled polite status. Capture completion, package failure, and privacy-policy rejection use an assertive one-sentence announcement, followed by focusable details.
- Reduced motion disables pulsing/live sweep animation. High contrast does not rely on translucent overlays. At 200% and 400%, labels reflow without truncating typed IDs; IDs wrap at safe delimiters and retain a dedicated Copy button.
- Units are never color-only or icon-only. Locale formats presentation, while copied canonical diagnostics use locale-independent decimal and stable enumerations.
- RTL mirrors layout but never reverses metric timelines, hashes, IDs, code, or numeric unit order.
- The privacy step identifies itself as required and announces why **Create** is disabled. Checkbox groups expose selected count and resulting byte estimate.
- On close with an uncommitted package preview, Axiom asks **Discard preview** or **Keep reviewing**. No file exists yet.

## Empty, loading, stale, error, and constrained states

### Empty

- **No active measurement** — explains how to start Editor or Play measurement.
- **Not enough samples yet** — shows collected/required counts and does not draw a misleading trend.
- **No captures** — offers **Capture report** and explains captures are local.
- **No diagnostics selected** — package flow names eligible sources and keeps Preview disabled.
- **Nothing included at this privacy level** — suggests a higher reviewed ceiling without changing it automatically.

### Loading and cancellation

Long work reports named stages and determinate progress when totals are known. Cancellation is always available before local package publication. It preserves existing captures and packages and reports whether no output or a complete verified output exists.

### Stale

Revision, budget-profile, privacy-policy, capability-lock, session-generation, or destination changes mark the preview **Needs review again**. Create/Copy never consumes stale plans. Existing captures remain historically valid and visibly tied to their old context.

### Errors

Errors use stable codes and plain language, preserve the last verified state, and offer only applicable actions:

- collection unavailable or telemetry budget exhausted;
- capture lost records, ownership ceiling, or session ended;
- unsupported metric or incompatible capture comparison;
- privacy policy rejected content or projection exceeded limit;
- clipboard denied/unavailable;
- destination missing, busy, unsafe, permission denied, or insufficient/unknown space;
- write, flush, verification, publication, cancellation, or cleanup failure;
- package schema/version unsupported or package hash mismatch.

Every error provides **Copy Diagnostic** when a smaller safe projection can still be created, **Locate** for an owning resource, and **Open Problems** for the same stable code. It never suggests disabling privacy, raising a performance budget, deleting source, or retrying publication blindly.

## Package structure and publication expectations

The support package should be a deterministic, bounded archive or directory with a human-readable `README`, canonical machine manifest, privacy manifest, selected immutable evidence records, and integrity ledger. Logical file names derive only from fixed schema names and typed package/source IDs, never user paths or display names.

Preparation performs two independent projections and compares canonical bytes. Publication stages, rereads, verifies hashes and the manifest, then atomically commits one complete package. Failure or cancellation preserves any prior package and leaves no authoritative partial output. A package has an explicit maximum byte limit at every privacy ceiling; oversize selection returns to review with per-class contribution, never silent truncation. Bounded trace loss already present in a capture is reported rather than concealed.

The receipt contains package ID, schema version, projection hash, privacy ceiling, included/excluded counts, byte count, package hash, destination class without path text, source IDs, and publication outcome. It contains no clock-dependent or machine-path identity in reproducibility evidence; a separate local presentation timestamp may be shown but is not package identity.

## Recommended creator journey

1. A creator notices stutter in Play and opens Performance.
2. The Overview says **Frame responsiveness over budget**, names the selected 60 Hz target, and shows P95/P99 rather than only FPS.
3. The creator selects the card, sees one related Scene entity and Asset by typed ID, and uses Locate without leaving Play isolation.
4. They choose **Capture report**, review Project-level evidence, and capture a bounded reproduction window.
5. The capture completes with a stable ID, sample/loss statement, and immutable context.
6. **Copy Diagnostic for Agent** previews a short Public summary and copies it with a receipt. The agent can inspect the same capture and use the same Locate command.
7. If deeper help is needed, **Create diagnostic package** starts from that capture. The creator reviews Included, Optional, and Always excluded evidence, selects any additional Problems, and creates a verified local package.
8. Axiom confirms only local creation. The creator independently decides whether and how to share it.

## Validation and acceptance matrix

Implementation should not be considered complete without:

- live/paused/capturing/captured/incomplete/stale state transitions and session teardown;
- correct median/P95/P99/max/sample/loss display and no FPS-only verdict;
- calibrated, provisional, unavailable, warning, and failed budget presentation;
- exact CPU/GPU-estimate/temporary/queue/cache ledgers and unknown-value handling;
- 100k-entity, large Asset catalog, 100k-row, large graph, deep dependency, long-session, loss/recovery, and constrained-device captures;
- identical UI and agent query, capture, copy, locate, package-preview, cancellation, and commit receipts;
- wrong-kind, foreign, stale, replayed, aliased, accessor-bearing, oversized, and hostile record rejection before side effects;
- every privacy ceiling, every optional class, every always-excluded class, malicious display names/notes/paths/logs, and omission-before-allocation proof;
- no raw project values, DOM text, input, paths, URLs, device identifiers, secrets, or excluded bytes in clipboard, package, manifest, receipt, accessibility tree, or error text;
- clipboard denied, unavailable, replaced, and exact canonical-byte cases;
- package fault injection at every projection, staging, write, flush, verify, commit, cancel, restart, and cleanup boundary;
- keyboard-only and screen-reader completion, visible focus, 320 px reflow, 200%/400% zoom, touch targets, reduced motion, contrast, RTL, and localization expansion;
- charts/text tables conveying identical facts and live-region throttling under metric churn;
- browser/device/input, context loss, memory pressure, background/foreground, sleep/wake, and long-session matrices;
- deterministic package bytes for equal canonical inputs, and expected-only changes for one changed selected record;
- independent privacy review, accessibility review, performance-budget review, and adversarial package inspection.

## Smallest implementation sequence after lawful recovery

1. Specify the immutable performance query/capture schemas and budget-profile authority without adding UI.
2. Specify the privacy projection and Copy Diagnostic canonical text, including the always-excluded corpus.
3. Build isolated experiments for capture ownership, omission-before-allocation, clipboard projection, and transactional package publication.
4. Independently verify performance, privacy, accessibility, hostile input, failure, and determinism evidence.
5. Request, approve, publish, and adopt the smallest reusable capabilities through the governed lifecycle.
6. Wire the Performance drawer and package flow to the same adopted query/command owners used by agents.
7. Run real browser, assistive-technology, device, constrained-memory, and long-session evidence before claiming R11 complete.

Until then, Axiom should keep the existing bounded telemetry/self-test presentation honestly labelled and must not advertise a creator performance report, Copy Diagnostic, or support package as implemented.
