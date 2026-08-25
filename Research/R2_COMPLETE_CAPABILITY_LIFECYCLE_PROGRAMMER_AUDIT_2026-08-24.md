# R2 complete capability lifecycle programmer audit

Date: 2026-08-24  
Scope: all unchecked R2 work, from a missing game behavior through reuse and end of life  
Decision: design only; this audit grants no approval, publication, adoption, or recovery authority

## Outcome

Axiom already has a strong, real first-release pipeline: deterministic catalog discovery and composition evidence, immutable requests and transitions, isolated candidate packages, independently bound gate and benchmark evidence, atomic publication with recovery, and exact Project-v2 adoption. It does **not** yet have a complete reusable capability lifecycle. The existing implementation treats one request, one release, global request state, and Project lock membership as nearly the same thing. That is sufficient for a first approval experiment, but not for upgrades, multiple linked Projects, security response, replacements, or reviewed resumption of the command that originally failed.

The production design should separate four authorities:

1. **Project requirement** — why a particular authored command cannot currently complete, its stable targets and honest fallback.
2. **Capability request** — the shared problem and proposed contract to which compatible Project requirements may link.
3. **Capability release** — an immutable approved contract/version/artifact/evidence/publication tuple.
4. **Project adoption** — the Project's exact selected release and compatibility decision.

Request status must never be used as proof that a Project adopted a release. A release being approved, published, deprecated, suspended, revoked, or retired must never by itself mutate a Project or replay a command.

## Evidence inspected

- `TODO.md`, especially every unchecked R2 item.
- `Documentation/CAPABILITY_REQUEST_SPECIFICATION.md`, `VALIDATED_FUNCTION_WORKFLOW.md`, `CREATING_A_GAME_WITH_AXIOM.md`, `PROJECT_SPECIFICATION.md`, and `ARCHITECTURE.md`.
- `tools/capability-request.mjs`, `capability-discovery.mjs`, `capability-publication.mjs`, `manage-capability.mjs`, lifecycle authorization/session/operation tools, evidence/manifest validators, gate and migration runners.
- `src/app/capability-requests-ui.ts` and its tests.
- Capability request, discovery, review, gates, benchmark, publication, authorization, operation, recovery, evidence, migration, and UI tests.
- The isolated `AX-REQ-20260824-CAPREQ01` Project-requirement candidate and retained evidence inventory.

No governed evidence, approval record, generated catalog, facade, allowlist, Project lock, or production implementation was changed.

## What exists and is trustworthy now

| Lifecycle concern | Current evidence | Honest result |
|---|---|---|
| Discover before requesting | `AXCAPDISC1` and `AXCAPCOMP1` in discovery/request tools | Implemented for approved catalog entries and exact cited composition attempts. |
| Request identity and initial provenance | `AXCAPREQ1`, immutable creation receipt, isolated request directory | Implemented. |
| Linear research-to-approval state | `AXCAPTRANS1`; requested → researched → contracted → experimental → verified → approved/rejected | Implemented as one append-only chain. |
| Candidate containment | `experiments/candidates/<requestId>` plus governed gate containment | Implemented. Candidate bytes remain non-production. |
| Independent candidate decision | evidence-v2, bundle, authorization, reviewer-independence and benchmark verification | Implemented for a first release. |
| Atomic publication | complete generated output set, exclusive lock, journal, rollback/roll-forward recovery | Implemented for the currently modelled publication. |
| Project-v2 adoption | `AXCAPLOCK2`, Project UUID/revision fence, exact hashes, Project-bound receipt | Implemented for adding an absent exact entry and idempotently re-reading it. |
| Second Project adoption | v2 adopter accepts global request state `approved` or `adopted` and writes a Project-specific receipt | Mechanically possible, but no linked-requirement or end-to-end reuse proof exists. |
| Creator lifecycle surface | compare, approve/reject, publish/recover, adopt, receipt/session presentation | Implemented for first release; the visible retry button is explicitly not authority. |
| Durable missing-behavior requirement | CAPREQ01 isolated candidate | Researched and experimentally tested only; not approved or production-adopted. |

## Exact current gaps

### 1. Project requirements are not production authority

There is no approved, shared Project-v2 ledger that binds requirement ID, Project and Game IDs, originating validated command ID and normalized input hash, stable typed targets, exact domain revisions, requested contract constraints, linked request ID, fallback and limitations, Play/Build effect, expected lock tuple, and retry policy. The CAPREQ01 candidate proves the direction but cannot be imported or serialized by production.

Consequences:

- a failed game command cannot durably create or update its requirement atomically;
- Save/Open and standalone exclusion are not production-proven;
- a second Project cannot link its own requirement to the shared request;
- the UI's `affectedItem` and `gameEvidence` remain display text, not command authority;
- approval/adoption cannot safely close the original need.

### 2. Open/rejected request reuse is not searchable authority

Catalog discovery searches approved functions, not a canonical request index. Request creation does not independently search compatible open, rejected, replaced, or previously distinguished requests. There is no stable semantic fingerprint, compatibility decision, Project-link receipt, or merge-or-distinguish receipt.

Rejected must not mean invisible. A rejected request may contain decisive evidence, an obsolete contract, or a known unsafe approach. A new request needs an explicit relationship: `links-compatible`, `supersedes`, or `distinguishes`, never silent duplication.

### 3. Request, release, and global availability are conflated

The transition graph has one global request state including `approved`, `adopted`, `deprecated`, and `retired`. First Project adoption changes the request to `adopted`, although adoption is Project-specific. There is no release ID or release lineage. One request cannot safely represent 1.0.0, 1.1.0, a rejected 2.0 candidate, and a security-revoked 1.0.0.

Introduce immutable release identity:

```text
CapabilityReleaseId = contractId + semanticVersion + publicationHash
```

The request retains problem-resolution state; release availability is a separate append-only ledger; Project adoption is another separate ledger.

### 4. Lock v2 only models adding an absent exact entry

`adoptPublishedCapabilityV2` rejects a different existing version/hash. It has no preview/commit path for upgrade, downgrade, replacement, or unadoption. Its revision increments only when the entry was absent. There is no compatibility closure, migration plan, reverse migration, dependent-contract analysis, affected-document analysis, standalone reconstruction check, or rollback checkpoint.

### 5. No reviewed retry/resume command exists

The UI publishes an enabled-looking `Retry original action` for global request state `adopted`. The specification correctly says it is not authority. There is no production query → preview → review → commit boundary that checks current Project revision, requirement revision, target existence/revisions, exact adopted release, compatibility, fallback changes, normalized original command inputs, current effects, and explicit creator consent. There is also no receipt closing or keeping open the requirement.

### 6. No complete release availability lifecycle exists

The current statuses omit distinct `suspended`, `revoked`, and `replaced` release states. Deprecation and retirement lack effective time, severity, reason taxonomy, affected version range, replacement release, compatibility evidence, migration/recovery policy, and independently authorized security provenance.

Required meanings:

- **deprecated**: usable, discouraged; new adoption can be policy-limited; replacement guidance required;
- **suspended**: temporarily unavailable for new adoption/build publication pending investigation; existing Projects surface a Problem and policy result;
- **revoked**: unsafe release; never silently delete or auto-upgrade, but block affected Play/Build according to reviewed policy and require explicit remediation;
- **replaced**: immutable lineage edge to a reviewed release, not an alias rewrite;
- **retired**: no new adoption and ordinary distribution unavailable; recovery material remains content-addressed;
- **recovered**: restores exact historical bytes/evidence for audit or permitted rebuild, never silently changes availability or Project locks.

### 7. Candidate retries are not a final approved facility

Gate attempts are mostly one-shot artifacts. GATEATT01 is isolated, honestly retains a failed standalone attempt, and has not been approved. The final system needs content-addressed attempts, append-only invocation/output/result records, interruption reconciliation, explicit attempt selection, legacy receipt reads, and prohibition on overwriting fixed failures.

### 8. Evidence and explicit-manifest migration remain incomplete

Evidence-v2 proves several capabilities, but legacy records remain. Required record fields are not uniformly explicit: ownership, allocation, complexity, determinism, compatibility, stable errors, budgets, deprecation and replacement remain inferred or absent for many exports. Generated facades, allowlist, and catalog are therefore not yet the only production authority. Deep imports, duplicate semantics, cycles, stale evidence, and unbounded hot paths are not yet proven rejected across the whole codebase.

### 9. Templates and bounded orchestration are incomplete

There is no single machine-readable lifecycle status projection spanning request, candidate attempts, releases, Project links/adoptions, requirements and availability. Candidate/test/benchmark templates are not generated from one contract descriptor. There is no one bounded verification command that composes discovery/request integrity, candidate attempts, independent review, publication readiness, Project compatibility, and recovery guidance without mutating governed files.

### 10. End-to-end feedback evidence is missing

No governed test proves all of: missing behavior causes zero authored mutation; candidate never enters the Project/Play/standalone closure; rejection preserves fallback; approval without adoption grants no use; interrupted publication recovers atomically; Project A adopts and explicitly resumes; Project B links and adopts the same release; Save/Open, Play and standalone preserve exact locks; upgrade/downgrade/unadopt/revocation behave safely.

## Complete target model

### Durable records

1. `AXPROJCAPREQ1` — Project requirement authority, stored inside `.axiom2`.
2. `AXCAPREQ2` — shared request with semantic fingerprint and request relationships.
3. `AXCAPREQLINK1` — Project requirement ↔ request compatibility/merge/distinguish receipt.
4. `AXCAPATTEMPT1` — immutable candidate gate/benchmark attempt; terminal result is append-only.
5. `AXCAPREL1` — immutable release descriptor binding contract/version/artifact/evidence/publication/dependencies.
6. `AXCAPRELSTATE1` — append-only release availability transitions and authorization.
7. `AXPROJECTCAPPLAN1` — revision-fenced adopt/upgrade/downgrade/replace/unadopt preview.
8. `AXPROJECTCAPCHANGE1` — atomic Project lock and document-migration receipt.
9. `AXCAPRESUMEPLAN1` — fresh re-preview of the originating command.
10. `AXCAPRESUME1` — explicit reviewed commit or decline, and requirement result.

All records must be canonical, bounded, immutable after publication, hostile-input validated, path-contained, stable-ID based, and hash-linked to their exact prior state.

### State separation

```text
Project requirement:
  open → linked → fallback-active → release-ready → adopted-pending-review
       → resolved | declined | obsolete

Shared request:
  requested → researched → contracted → experimental ↔ verified
            → resolved-by-release | rejected | superseded

Candidate attempt:
  planned → running → passed | failed | interrupted | cancelled

Release availability:
  published → deprecated | suspended | revoked | replaced | retired
  suspended → published | revoked | retired

Project adoption:
  absent → adopted → upgraded | downgraded | replaced | unadopted
```

No transition in one ledger implies a transition in another.

## Required workflow

### A. Missing behavior and discovery

1. The originating validated command previews against current Project/domain revisions.
2. If approved composition cannot satisfy it, the command returns a typed `missing-capability` blocker and a proposed requirement; it performs no authored mutation.
3. One Project transaction records `AXPROJCAPREQ1`, including honest fallback/limitations and whether Play or Build is blocked.
4. Discovery searches both the approved catalog and canonical request/release index.
5. The agent either links to a compatible request/release or creates `AXCAPREQ2` with a merge-or-distinguish receipt covering likely duplicates and rejected history.

### B. Research through publication

6. Research and contract transitions bind sources, baseline, complete contract, ownership, errors, compatibility, fallback and performance budget.
7. A generated candidate skeleton is isolated by request and candidate revision. No game imports it.
8. Each verification run creates a new `AXCAPATTEMPT1`; failed and interrupted attempts remain addressable.
9. An explicit attempt-selection review chooses one complete attempt. Independent review checks exact bytes, evidence, reviewer separation, benchmarks and baseline changes.
10. Approval creates an immutable release candidate. Atomic publication creates `AXCAPREL1`, all generated production outputs, production evidence, release-index update and recoverable journal. It does not change any Project.

### C. Adoption and reviewed resume

11. Each linked Project queries compatibility and prepares `AXPROJECTCAPPLAN1` against current Project/lock/requirement revisions, dependency closure, platform/build settings and standalone target.
12. Creator review shows exact release ID, affected requirements/documents, migrations, fallback change, Play/Build result, rollback and compatibility risks.
13. Commit atomically checkpoints `.axiom2`, applies only reviewed migrations, updates the exact lock and adoption ledger, and emits `AXPROJECTCAPCHANGE1`.
14. The originating requirement moves only to `adopted-pending-review`.
15. `AXCAPRESUMEPLAN1` re-runs the original command preview using stable target IDs and current revisions. Changed effects are disclosed. Explicit Resume invokes the same validated command boundary; decline leaves the fallback and requirement intact.
16. Successful commit emits the ordinary command receipt plus `AXCAPRESUME1` and closes only the satisfied requirement. No approval/adoption event invokes retry.

### D. Reuse and maintenance

17. Project B records its own requirement and compatibility link, then independently adopts the same immutable release. Its receipt and lock revision are unrelated to Project A.
18. Upgrades/downgrades/replacements use the same plan/review/commit transaction. Exact dependency closure and forward/reverse migration evidence are mandatory. A downgrade without proven reverse compatibility is rejected.
19. Unadoption is permitted only when no authored document, requirement, dependent capability, Play target or standalone closure still requires the release, or when a reviewed replacement/migration removes those references atomically.
20. Availability changes are independently authorized and append-only. They update the engine release index atomically, then Project queries surface consequences; they never edit Projects automatically.
21. Retirement retains immutable contract, release, evidence, migration and recovery hashes. Recovery restores only journal-recognized exact bytes and never grants approval or availability.

## Command surface

One shared host boundary should expose bounded verbs; UI and agents call the same functions and receive the same receipts:

```text
capability discover <intent>
capability requirement create|link|unlink|status <project> <descriptor>
capability request create|transition|relate <descriptor>
capability candidate scaffold|attempt|verify-attempt|select <request> ...
capability release prepare|approve|publish|recover <request> ...
capability project plan-adopt|plan-upgrade|plan-downgrade|plan-replace|plan-unadopt ...
capability project commit <reviewed-plan>
capability requirement preview-resume|commit-resume|decline-resume ...
capability release deprecate|suspend|restore|revoke|replace|retire|recover ...
capability status <request|release|project|requirement>
capability verify <bounded-subject>
```

The existing `capability:manage` CLI becomes a thin adapter after these commands are approved. It must not remain a second authority.

## UI requirements

The Capability Requests surface must become a projection of the separated authorities:

- cards show request progress, releases, linked Project requirements and exact adoption state independently;
- `Available in Axiom` is distinct from `Adopted in this Project` and `Original action resolved`;
- compatible open/rejected requests appear before Create Request;
- release version, contract ID, request ID, requirement ID, Project ID and stable target IDs are copyable;
- upgrade/downgrade/replacement/unadopt previews disclose affected documents, migrations, dependencies, fallback and rollback;
- suspension/revocation is never hidden behind colour and includes plain-language Play/Build effects;
- the current unconditional adopted-state retry button must be replaced by `Review original action`, enabled only by a valid Project-bound resume plan; otherwise it remains visible with `aria-disabled` and a reason;
- every action returns focus to status or canonical receipt, supports keyboard-only use, and exposes Problems.

## Implementation sequence

The order prevents building later lifecycle behavior on the current conflated state model.

1. **Recover governed evidence first.** Do not publish, regenerate approval-bound outputs, or promote CAPREQ01 while the known stale-evidence incident remains unresolved.
2. **Approve the Project requirement authority.** Re-run CAPREQ01 through a clean merge-linked request and fresh immutable attempts after recovery; independently approve/publish it; adopt it into the editor Project through v2.
3. **Add request/release indices and relationships.** Implement canonical semantic fingerprinting, open/rejected search, Project links, and merge-or-distinguish receipts. Preserve AXCAPREQ1 read compatibility.
4. **Split request and release state.** Introduce immutable release IDs and availability ledger; project the old first-release transitions without rewriting historical receipts.
5. **Approve append-only attempt ledger.** Complete GATEATT01's replacement request with clean standalone evidence; make gate runners thin consumers.
6. **Implement Project capability plans.** One prepared transaction supports adopt, upgrade, downgrade, replacement and unadopt with dependency, document, migration, Play and standalone closure evidence.
7. **Implement reviewed resume.** Shared Project-bound preview/review/commit command; replace the UI retry presentation; prove agent/UI receipt parity.
8. **Implement availability policy.** Deprecate, suspend/restore, revoke, replace, retire and exact recovery with independent authorization and Project Problems/readiness projection.
9. **Generate templates and status.** Candidate/test/benchmark skeletons and a machine-readable joined lifecycle projection; one bounded read-only verifier with actionable recovery guidance.
10. **Migrate legacy manifests/evidence in bounded batches.** Make generated facades/import map/catalog/allowlist the only production discovery/import surfaces; enforce deep-import, cycle, duplicate-semantic, stale-evidence and hot-path checks globally.
11. **Run the complete two-Project acceptance corpus.** Include interruption and hostile-input cases, Save/Open, isolated Play, reproducible standalone, all maintenance transitions, accessibility and performance.
12. **Retire compatibility adapters only after parity.** Archive AXCAPLOCK1 adoption and old request-state projections with recovery manifests; never rewrite immutable historical receipts.

## Minimum acceptance matrix

| Scenario | Required proof |
|---|---|
| Missing command | zero authored mutation; durable requirement and fallback receipt |
| Candidate attempt | isolated bytes absent from production, Project, Play and standalone closures |
| Failed/rejected candidate | prior fallback and Project lock byte-identical |
| Approval only | catalog publication may exist; Project cannot use capability without exact adoption |
| Interrupted publication | deterministic roll-forward or recognized rollback; foreign bytes stop recovery |
| Project A adoption | exact release pin survives Save/Open and standalone rebuild |
| Reviewed resume | fresh preview and explicit consent; ordinary command receipt; no automatic execution |
| Project B reuse | links same request/release and receives independent adoption/resume receipts |
| Upgrade | compatibility/dependency/migration plan, atomic commit and rollback evidence |
| Downgrade | proven reverse migration or typed rejection without mutation |
| Unadopt | closure proves no remaining use or replacement is atomic |
| Deprecation | existing exact release remains usable per policy; visible replacement guidance |
| Suspension/revocation | independently authorized availability result; affected Projects report deterministic Problems; no silent edits |
| Replacement | immutable lineage and explicit per-Project adoption, never alias retargeting |
| Retirement/recovery | no new adoption; exact historical evidence remains recoverable without restoring approval implicitly |
| Accessibility | keyboard workflow, focused status/receipt, readable disabled reasons, non-colour state |
| Performance | bounded 4,096 requirements/releases/links; P95 budgets for search, projection and plan preparation; no silent baseline change |

## R2 completion mapping

| Unchecked TODO area | Completion evidence needed |
|---|---|
| Evidence manifest per capability | every production capability on explicit evidence-v2 or explicitly grandfathered read-only canary with bounded migration plan |
| Complete record fields | schema and generated docs contain every required field; null applicability is independently justified |
| Generated docs/facades/import map/allowlist | byte-derived from explicit approved records; parity and freshness gate passes |
| Reject forbidden structure | repository-wide tests prove no deep production imports, cycles, duplicates, stale evidence or unbounded hot paths |
| Project requirement ledger | approved production implementation, `.axiom2` round-trip, Problems/Play/Build/standalone tests |
| Post-adoption resume | shared Project-bound command and UI/agent parity; no automatic replay |
| Request-to-reuse loop | two-Project end-to-end acceptance with interruption, fallback and exact locks |
| Open/rejected request reuse | canonical request index, link and merge/distinguish receipts |
| Complete lifetime | release/adoption state separation plus maintenance transition acceptance |
| Machine-readable status/templates/verifier/guidance | generated artifacts and bounded read-only verification tests |
| Append-only gate retries | independently approved attempt ledger and runner integration |
| Remaining recovery primitives | separately complete their governed requests; do not weaken durability budgets or relabel failures |

## Non-negotiable invariants

- Only an independently approved and atomically published release is production-importable.
- A request, approval, publication, availability decision, or another Project's adoption never mutates this Project.
- Candidate bytes never enter a game, Project bundle, Play closure, build closure, or standalone output.
- Project mutations use `.axiom2`, exact Project/revision/lock fences, stable typed IDs, preview and immutable receipts.
- Adoption never automatically retries an originating command.
- Names and display text are not identity or authority.
- Failed attempts, rejected requests, revoked releases and historical evidence are retained and searchable.
- Performance baselines, evidence hashes, reviewer identity and lifecycle history are append-only; changes require fresh independent authorization.
- Security response may block unsafe use, but it never silently rewrites authored data or substitutes a replacement release.
- Standalone output contains only the adopted runtime closure and no editor, candidate, request, review-session, source-path or secret material.

## Recommendation

Treat the Project requirement ledger as the next enabling production capability after governed recovery. Then split release state from request state before adding any upgrade or security feature. Adding more verbs to the present global transition graph would entrench the wrong authority model and make safe multi-Project reuse harder. The complete lifecycle should be proven first with two Projects and one ordinary missing game behavior, then used as the mechanism by which later Game, Scene, Asset and Data work improves Axiom.
