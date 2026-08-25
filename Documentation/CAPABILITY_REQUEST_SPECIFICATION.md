# Capability request and approval specification

Status: CANONICAL  
Updated: 2026-08-23

## Purpose

A game-building agent that cannot satisfy an intent from the approved catalog must request a reusable Axiom capability. The request is durable evidence, not permission to place candidate code in production. Candidate code stays under `experiments/` until an independent approval decision publishes an immutable version and receipt.

## Lifecycle

`REQUESTED → RESEARCHED → CONTRACTED → EXPERIMENTAL → VERIFIED → APPROVED → DEPRECATED → RETIRED`

`REJECTED` may be entered from any pre-approval state. Rejected work and its evidence remain available for future research. Only `APPROVED` code may enter production, generated standalone games, public facades, or a project's capability lock.

1. Discover: search the generated catalog by intent and Game, Scene, Asset, or Data ownership. Record the searches.
2. Request: create an `AXCAPREQ1` proposal tied to a concrete game need and fallback.
3. Research: compare current approved behavior and relevant primary sources. Record alternatives and rejection reasons.
4. Contract: specify signature, typed errors, effects, ownership, allocations, determinism, compatibility and budgets.
5. Experiment: scaffold the candidate outside production. Approved engine code may be a dependency; the candidate cannot depend on one particular game.
6. Verify: run smoke, contract, failure/rollback, round-trip, Play-isolation and standalone-export tests. Importers also prove source preservation, stable Asset IDs, reimport and transactional rollback. Hot paths require an A/B benchmark and regression review.
7. Validate: an approver other than the proposing agent checks evidence and issues an immutable receipt containing artifact hash, evidence hashes, toolchain, policy version, result and rationale.
8. Adopt: atomically publish the approved registry entry, generated catalog/facade/import map, exact project lock entry and adoption receipt. UI and agents use the same command.

Publish a prepared request and its isolated candidate scaffold with:

```text
npm run capability:request -- <request.json> <UTC timestamp>
```

The command refuses empty catalog-search evidence, publishes the canonical request and creation receipt without overwriting an existing request, and creates `experiments/candidates/<requestId>/`. That candidate is explicitly non-production-importable. A request ID is never reused.

Before publication, every declared query is executed through the ranked intent/domain catalog search. The resulting `AXCAPDISC1` receipt records the exact catalog hash, ordered near matches, match reasons and scores beside the immutable request. Each request also declares one or more bounded composition attempts: the exact near-match contract IDs considered, the blocking ownership/signature/effects/determinism/performance/compatibility/fallback/dependency constraints, and a plain-language rationale. Axiom independently resolves those IDs from the recorded searches and emits a hash-bound `AXCAPCOMP1` result. An empty attempt is permitted only when the searches returned no usable approved match and must say `no-approved-match`. This makes both “searched first” and “could not safely compose” auditable without pretending that token overlap proves semantic compatibility.

## Request contract

`validateCapabilityRequest` accepts the following hostile-input boundary:

- descriptor format and stable request ID;
- status and one primary authoring domain;
- requester agent, project and optional game;
- plain-language problem, concrete game evidence, prior catalog searches, and rejected approved-function composition attempts;
- proposed signature, failure policy and determinism;
- declared effects and approved capability dependencies;
- hot-path classification, budget and allocation policy;
- compatibility targets, fallback, planned evidence, author and license.

Unknown fields, duplicate evidence, ambiguous domains and hot paths without budgets are rejected. Status changes are append-only receipts; tools must not silently edit an earlier request.

## Package and dependency rules

Each candidate contains a manifest, runtime implementation when relevant, editor/agent adapter when relevant, tests, fixtures, documentation, changelog, migrations and license notices. Runtime, editor, importer and build-only authority are explicitly labelled. Exact approved versions and hashes are written to the project lock; projects never consume `latest` implicitly. Editor code cannot enter runtime export, dependency cycles are forbidden, and reusable code cannot depend on project-specific code.

## Approval gates

- governance, domain and dependency boundaries;
- contract, hostile-input, failure, cleanup and rollback behavior;
- deterministic authored round-trip and order-independent tests;
- isolated Play behavior and reproducible standalone export;
- representative performance and allocation budget with reviewed baseline changes;
- compatibility, migration, renderer/platform and fallback evidence;
- accessibility evidence for user-visible controls;
- source/license/provenance and security review.

The proposing agent may prepare all evidence but cannot self-approve. A failed gate leaves the candidate outside production and provides a plain-language finding.

New approval evidence uses `AXCAPEVID2` inside the isolated candidate. It must cover every evidence kind promised by the original request and reference nine fresh receipts for governance, contract, rollback, determinism, Play isolation, standalone, compatibility, accessibility applicability, security and license gates. `capability:candidate-gates` executes only governed repository scripts or tests contained by `experiments/candidates/<requestId>/candidate/`; `capability:candidate-gates:verify` independently recomputes its subject, input, dependency-lock, invocation, output, execution and result hashes. This prevents a production-only test from approving candidate bytes. Historical `AXCAPEVID1` remains readable for already-created evidence but is not the target format.

`AXCAPCANDREVIEW1` binds an `AXCAPCANDBUNDLE1` containing the exact staged manifest and all gate receipt hashes, plus an `AXCAPCANDAUTH1` decision whose reviewer differs from the proposing actor. Hot-path candidates reference `AXCAPBENCH1`, including runner/environment, units, sample and warm-up counts, fresh baseline/result/output artifacts, computed regression and tolerance. Above-tolerance adoption requires a separately hash-bound `AXCAPBASELINECHANGE1` from an independent reviewer; no baseline is silently rewritten.

`approveCapabilityCandidate` first reconstructs the candidate's current state from the complete immutable transition chain, then verifies `AXCAPEVID2`, exact request/candidate hashes, executable gate receipts, benchmark decision, bundle, authorization and reviewer independence. Its approval receipt makes the capability eligible for publication but does not itself make experimental code production-importable. Publication emits production evidence-v2 and reloads it before its immutable receipt; project adoption remains a separate atomic transaction.

Host-originated lifecycle decisions may add a lowercase UUIDv4 `operationId` to AXCAPTRANS1. It is copied into the immutable transition receipt and replayed canonically, allowing a durable host journal to attribute an interrupted transition exactly. Existing agent/CLI receipts without this optional field remain byte-compatible.

Agents invoke lifecycle operations through one command boundary:

```text
npm run capability:manage -- transition <requestId> <decision.json>
npm run capability:manage -- prepare <requestId>
npm run capability:manage -- approve <requestId> <decision.json>
npm run capability:manage -- publish <requestId>
npm run capability:manage -- recover <requestId>
npm run capability:manage -- adopt <requestId> games/<slug> <project UUIDv7> <expected lock revision> <actor> <UTC timestamp>
```

The creator-facing Capability Requests surface uses the same boundary. It presents technical evidence behind disclosure, compares artifacts and gates before approval, and requires a review rationale in a keyboard-operable modal for approval or decline. Each submitted action carries the last server-projected transition sequence and action-fence hash. The host re-reads current state and rejects stale actions; the UI then refreshes the server projection and shows a focused status or error. It never changes a card optimistically. Evidence hashes remain evidence labels, while the separate action fence falls back to the immutable creation hash when no transition evidence exists.

Pending reviewed-retry requirement: the engine-wide request projection may approve, publish, recover, and hand off exact adoption authority, but it must not itself authorize a game-command retry. The proposed retry boundary requires the originating Project's durable requirement record, stable typed targets, originating command identity, current Project revision, and exact adopted lock tuple. The current production UI predates that approved boundary; its retry presentation is not evidence that retry is implemented or authorized. After the Project requirement ledger and shared retry command are independently approved and adopted, the request surface should route to a Project-bound review or expose a disabled action with plain-language guidance. Display text such as `gameEvidence` or `affectedItem` is never command authority.

Publish and Recover use the same authenticated action route and the existing all-file publication journal. For adoption, the host issues AX-TOOL-CAP-029 evidence bound to the active Project ID only after byte-verifying every published output. The editor passes that frozen handoff to AX-PRJ-190, which revision-fences and checkpoints the exact contract/version/evidence pin in Manifest v2. The active Project remains the final write authority; the host never edits browser-owned Project state.

The surface always states whether it is read-only or names the authenticated actor, roles, expiry, and honest `local-development` assurance. Applicable actions remain visible when forbidden, use `aria-disabled`, and display a plain-language reason; clicking them cannot reach the publisher. Successful actions disclose and focus their bounded canonical backend or Project receipt and provide Copy receipt. Session identity, reasons, status, and receipts are presentation only and never replace server or Project authority.

After verification, `prepare` accepts a bounded `AXCAPPUBINPUT1` descriptor that names only the isolated candidate runtime, test, explicit manifest, and canonical production targets. Axiom generates the facade, approved-registry row, catalog record, stable import map, and production allowlist derivative itself. The resulting `AXCAPPUB1` bytes are included in approval evidence, so a proposing agent cannot hand-edit shared production metadata after review.

Publication accepts only that complete hash-reviewed output set: runtime, tests, explicit manifest, evidence manifest, domain facade, registry, generated catalog, stable import map and production allowlist. It stages every file, reloads the explicit manifest and evidence authority, and rolls the entire set back if any file or final receipt fails. V2 adoption rechecks every published hash and pins semantic version, publication hash, artifact hash, production evidence hash, and file graph into the Project-ID-bound `games/<slug>/axiom.capabilities.lock.v2.json`. The expected lock revision prevents lost updates. The request becomes `adopted` after its first project, but the immutable approved publication remains adoptable by other projects; each game receives an independent receipt.

Before replacing production files, publication writes `AXCAPPUBLISHJOURNAL1` beneath the exclusive publication lock with every prior and proposed hash. If the process is interrupted, `recover` independently checks the journal. A complete receipt plus the exact proposed file set finishes cleanup; otherwise recovery restores hash-matched backups in reverse order and refuses to overwrite foreign changes.

## Industry evidence

The package and lock split follows Unity's package manifests, exact dependency resolution and separate Runtime, Editor and Tests layout. The authority split follows Unreal's Runtime/Editor module types and engine-over-project dependency hierarchy. The staged importer and editor protections respond to Godot's explicit reimport workflow and warning that editor tools can mutate authoring state. See the primary sources in `Research/AGENT_CAPABILITY_CONTRIBUTION_RESEARCH_2026-08-23.md`.
