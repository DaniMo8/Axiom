# R2 capability contribution: agent and creator workflow

Status: design review; not approval evidence and not production-importable  
Date: 2026-08-24

## Outcome

Axiom should present one missing game behavior as two related, durable records:

1. a **Project requirement** owned by the game that could not complete an authored command; and
2. a reusable **engine capability request** that may serve that requirement and compatible requirements from other games.

The Project requirement remembers what the creator was trying to do, its stable typed targets, revisions, fallback, limitations, and whether Play or Build is affected. The engine request owns research, contract, isolated implementation, tests, benchmarks, independent review, publication, compatibility, and release history. The records link by stable IDs but never share mutable state or infer authority from labels.

This split makes the experience simple without weakening governance. A creator sees “Axiom needs an engine update for this action,” a working fallback where one exists, progress, and the next safe choice. An agent sees exact request, requirement, contract, evidence, receipt, and revision fences. Approval improves Axiom for every compatible game; it does not modify any game. Each Project adopts an exact release independently and the creator must then review the original action again. Approval, publication, adoption, upgrade, recovery, or request linking never automatically retries a game command.

## Non-negotiable rules

- Production, Play, Build, public facades, and standalone output use only approved and Project-adopted capability versions.
- Candidate code stays isolated under its request and is never copied into a game as an urgency workaround.
- UI and agents invoke the same validated commands, receive the same disabled reasons, and obtain the same canonical receipts.
- Names, summaries, affected-item text, catalog search text, and UI selection are presentation. Authority uses typed IDs, immutable evidence, and expected revisions.
- The proposing agent may research, implement, test, and benchmark but cannot approve its own candidate.
- Publication and Project adoption are separate transactions. The engine host cannot directly edit browser-owned Project state.
- The request card may navigate to a Project requirement. It must not reconstruct or retry the originating command.
- Every consequential action is previewed where applicable, explicitly confirmed, journaled, revision-fenced, failure-atomic, and recoverable.
- An exact idempotent replay may return its prior receipt. A changed retry is a new attempt with a new operation ID.
- Deprecated or revoked behavior is never silently replaced, removed, downgraded, or substituted with `latest`.

## Information architecture

### Creator-facing surfaces

The normal creator should encounter capability work in four places, with a fifth specialist surface available to authorized reviewers:

| Surface | Purpose | Authority |
| --- | --- | --- |
| Inline command result | Explain why the requested action did not run and offer a safe next step | None; links to the Project requirement |
| Problems | Persist the build/play/editor consequence, fallback limitation, and affected stable item | None; `Locate` opens the requirement or affected item |
| Project > Requirements | Own the original blocked or degraded intent and later **Review & Retry** | Project requirement ledger and shared Project commands |
| Engine Updates | Show linked reusable request progress, approved releases, adoption, upgrades, deprecations, and recovery | Governed request/publication/adoption commands according to role |
| Evidence Review workspace | Compare exact candidate and evidence for an independent reviewer/publisher | Governed reviewer and publisher commands only |

“Capability Requests” should become the technical name disclosed inside **Engine Updates**, not the first phrase shown to a nontechnical creator. This is an engine update prompted by their game, not a promise that code is already available.

### Project requirement card

The card header contains:

- plain-language outcome, such as “Place projected audio in the scene”;
- creator state and consequence: `Using fallback`, `Waiting for engine update`, `Ready to add`, `Review required`, `Resolved`, `Replacement required`, or `Unavailable`;
- affected resource name plus visible copyable stable typed ID;
- Project requirement ID with **Copy ID**;
- Play and Build effect as separate labels;
- current fallback and its exact limitations;
- most useful primary action.

An expanded **Details for agents** disclosure shows Project ID, requirement ID, originating command ID, stable typed targets, expected/current Project and domain revisions, request ID, required contract constraints, adopted lock tuple if any, fallback policy, retry policy, latest receipt IDs, and diagnostics. Paths, secrets, source bytes, candidate paths, and private Data values are not shown or serialized.

### Engine update card

The summary answers five creator questions in this order:

1. What will this enable?
2. Is my game safe and what is it doing meanwhile?
3. What stage has the update reached?
4. Does it work for this Project and target platform?
5. What can I safely do now?

It displays request ID, primary Game/Scene/Asset/Data domain, current release/version when published, number of linked compatible Projects without leaking project names, risk, updated time, test status, performance status, fallback, and a concise compatibility statement. Exact artifacts, gates, baselines, hashes, dependency graph, approval identity, and receipts live under **Evidence & history**.

One engine card may show several Project requirement chips, each with its Project-local state: `linked`, `fallback active`, `adoption available`, `adopted`, `retry review needed`, `resolved`, or `incompatible`. Selecting one routes to that Project requirement; it does not copy or synthesize retry input.

## Honest creator language

Internal lifecycle states should be projected without pretending that “approved” means usable by this game:

| Engine state | Creator label | Meaning |
| --- | --- | --- |
| requested / researched / contracted | Requested | A reusable design is being established; fallback remains authoritative |
| experimental | Being built safely | Candidate is isolated and cannot be used by games |
| verified | Awaiting independent review | Tests have evidence, but the update is not approved |
| approved, unpublished | Approved; publication required | Independent approval exists; production files are unchanged |
| publication interrupted | Recovery required | Exact journal must be reconciled; do not adopt or retry |
| published | Ready to add | Exact approved release can be adopted by compatible Projects |
| adopted by this Project | Added to this Project | Lock contains the exact release; original action has not rerun |
| deprecated | Replacement recommended or required | Existing pin remains explicit; policy and deadline are visible |
| retired | No longer available for new adoption | Historical Projects require an approved migration or stated fallback |
| revoked / evidence invalid | Safety review required | Use is quarantined according to policy; no silent fallback or replacement |
| rejected | Could not be added | Candidate remains evidence only; fallback and alternatives remain visible |

The engine request’s first adoption may move the shared lifecycle to `adopted`, but every card must still compute “Added to this Project” from the active Project’s exact capability lock. A global adopted label is insufficient.

## End-to-end game-building agent protocol

### 1. Discover before requesting

The agent searches the verified catalog by creator intent, domain, inputs, outputs, effects, compatibility, performance, and fallback. It records ranked search receipts and tests safe composition of approved capabilities. It must stop and use an existing approved composition when the complete contract is satisfied.

If neither direct reuse nor safe composition works, the agent returns a no-mutation `capability-unavailable` result. The result includes a stable diagnostic ID, affected typed IDs, search/composition receipt IDs, whether fallback is available, fallback limitations, and whether Play/Build remains possible.

### 2. Create the Project requirement first

Before engine research begins, a shared Project command previews and commits one revision-fenced requirement containing:

- Project ID and immutable requirement ID;
- originating validated command ID and an immutable, bounded intent descriptor;
- stable typed targets and expected document/Project revisions;
- required contract constraints, not proposed implementation details;
- the exact search and composition evidence;
- chosen approved fallback or `none`, its limitations, and readiness impact;
- retry policy (`review-required` for consequential authoring);
- optional compatible request ID after governed linking.

The commit must not store candidate code, candidate paths, stale command closures, UI text as identity, raw private input, or standalone/editor derivatives. Save/Open, Problems, Play readiness, Build readiness, and agent queries project the same record.

### 3. Reuse or create an engine request

Axiom compares the requirement’s contract constraints with open and published requests. The agent receives one of three preview outcomes:

- **Link compatible request** — exact required constraints are a subset of the request’s reviewed contract and fallback/compatibility do not conflict;
- **Create distinct request** — no compatible request exists;
- **Needs merge/distinguish review** — overlap exists but ownership, effects, errors, determinism, performance, dependency, or compatibility differs.

Linking is an explicit revision-fenced Project command and yields a link receipt. It does not change the shared request, grant access to candidate code, or promise future compatibility. A new request must include an immutable merge-or-distinguish rationale so agents cannot clone work merely because another game has a different display name.

### 4. Research and contract

The contributing agent records approved alternatives, primary industry sources, current Axiom behavior, a simpler baseline, rejected designs, compatibility, fallback, and multi-game generality. The contract fixes typed inputs/outputs/errors, effects, mutation and ownership, allocations, determinism, complexity, dependencies, compatibility, rollback, security/license obligations, accessibility applicability, performance corpus and budgets.

The Engine Updates card presents “Designing” and concise findings. It never presents research as validation. Contract changes after linked Projects exist trigger a compatibility comparison; requirements outside the new contract become `needs-link-review`, never silently unlinked or declared satisfied.

### 5. Experiment, test, and benchmark

The candidate is scaffolded only in its isolated request package. Progress is derived from durable gate records, not an agent-authored percentage. Creator-facing stages are:

- preparing candidate;
- running behavior and failure tests;
- checking Project round-trip and Play isolation;
- checking standalone build;
- checking compatibility, accessibility, security, and license;
- measuring performance where applicable;
- evidence complete / findings need changes.

Each stage shows `not started`, `running`, `passed`, `failed`, `blocked`, or `not applicable—reviewed reason`. Indeterminate work uses an activity state, not a fabricated percentage. Failed gates keep the fallback active and show the plain-language effect plus **View finding**. A test failure cannot be dismissed into a passing state.

For hot paths, the comparison view shows baseline and candidate units, corpus, sample counts, P50/P95/P99 where meaningful, allocation, tolerance, regression, environment, and freshness. A proposed baseline change is a distinct independently reviewed decision and must never appear as an ordinary pass.

### 6. Independent approval

The proposing agent may prepare an evidence bundle and request review. The **Approve** control remains visible but disabled for that actor with “A different engine reviewer must approve work proposed by this agent.” Other disabled reasons include stale evidence, incomplete gate, failed benchmark, unsupported compatibility, expired session, missing role, changed transition sequence, and reauthentication required.

The reviewer workspace compares:

- prior approved release or simpler baseline against the exact candidate;
- all changed production artifacts and generated derivatives;
- every promised gate and its fresh receipt;
- dependency and authority changes;
- compatibility and migration behavior;
- performance result and any separate baseline-change request;
- linked requirement coverage and known exclusions;
- fallback, deprecation, security, license, and recovery policies.

Approval requires a bounded rationale and immutable receipt. Decline/reject requires a rationale and leaves all Projects on their fallback. No optimistic UI state is allowed; refresh from the canonical receipt and latest transition sequence.

### 7. Publish and recover

Approval makes a release eligible; it does not alter production. An authorized publisher previews the complete output set and performs atomic, journaled publication. During publication, adoption is disabled with “Engine update publication is not complete.”

An interruption produces `Outcome unknown—checking operation status`, not success or failure guessed from files. The UI offers **Recover publication** only to an authorized publisher. Recovery verifies the exclusive journal and exact hashes, then either completes the recorded release and cleanup or restores the exact prior approved set. Foreign, stale, missing, or ambiguous bytes stop recovery and show a stable recovery diagnostic. Recovery never chooses files by modification time, rewrites evidence to match current bytes, adopts into a Project, or retries the originating action.

### 8. Adopt independently into each Project

After publication, a compatible Project shows **Review and add to this Project**. Preview includes exact contract ID, semantic version, evidence hash, current and proposed lock, Project ID/revision, compatibility result, dependency changes, standalone effect, fallback transition, and conflicts. The creator or authorized Project editor confirms with a rationale where policy requires it.

The adoption command checkpoints and pins the exact tuple atomically. It does not reimport Assets, rebuild Scenes, launch Play, modify authored documents, or rerun the original command. Success returns a Project adoption receipt and changes the requirement state to `Review required`. Another game adopts the same release through its own Project ID, expected revision, authorization, and receipt. Adoption by game A has no write effect on game B.

### 9. Review & Retry in the originating Project

The primary action becomes **Review original action**, never “Retry” directly. Opening it loads authority from the Project requirement and performs a fresh preview through the generated domain facade. It verifies:

- active Project ID and requirement ID;
- originating validated command ID;
- stable typed targets still exist and have the required types;
- current Project/domain revisions versus the stored expectations;
- exact required capability tuple is in this Project’s lock and remains approved;
- fallback and limitations currently in force;
- current command availability, validation, affected documents, effects, warnings, budgets, Undo policy, and standalone consequence.

The review compares **Original intent**, **What changed since then**, **Fallback currently in use**, and **What Apply will do now**. If targets or revisions changed, the preview may offer an explicit rebase/remap command with its own stable selection and receipt; it cannot guess from names or old positions.

The final button is **Apply reviewed action**. It stays disabled with a visible reason for stale Project, missing/ambiguous target, capability mismatch, revoked/deprecated-disallowed pin, validation error, Play conflict, read-only Project, or unsupported fallback transition. Confirmation creates a new operation/attempt ID, commits through the same validated command as ordinary UI and agent use, and returns the ordinary domain receipt plus a requirement-resolution receipt. Cancel leaves fallback and requirement unchanged. Failure keeps the requirement recoverably open. There is no timer, lifecycle listener, or “approval complete” hook that can invoke this action automatically.

## Agent command parity

The agent API should expose projections and commands equivalent to the UI, not UI automation:

| Intent | Agent/UI shared result |
| --- | --- |
| Search capability | ranked catalog receipt plus exact catalog hash |
| Explain unavailable action | typed no-mutation result and diagnostic |
| Preview/commit requirement | Project revision fence and requirement receipt |
| Compare/link/create request | compatibility result and link/request receipt |
| Read lifecycle | immutable transitions, status, disabled actions and reasons |
| Submit research/contract/candidate evidence | bounded append-only receipt |
| Run/verify gates | exact execution and verification receipts |
| Request/perform independent approval | authorization decision and approval/decline receipt |
| Publish/recover | journaled operation status and publication/recovery receipt |
| Preview/adopt release | Project-bound compatibility preview and adoption receipt |
| Preview reviewed retry | current Project/target/lock comparison and command preview |
| Apply reviewed action | ordinary domain receipt plus requirement resolution receipt |

Every command response includes stable operation ID, actor/role projection where relevant, subject IDs, expected/observed revisions, outcome enum, disabled/error code, plain-language explanation, and canonical receipt ID/hash. “Ask user to click Retry” is not an agent command and “edit the manifest” is forbidden.

## Linking and reuse across games

Compatible requirements should converge on one request, but one request is not a mutable bucket of unrelated wishes.

- Requirement-to-request links are many-to-one and revisioned on the Project side.
- The shared request records anonymized bounded demand counts and constraint categories; it does not expose Project names, paths, private Data, or source content to unrelated creators.
- Coverage is structural: domain, signature, effects, errors, ownership, determinism, budget, platform, dependency and fallback constraints. Similar wording is insufficient.
- Every linked Project evaluates compatibility again against the exact published version.
- A published release remains independently adoptable after the first Project adopts it.
- If a later game needs a broader contract, create a new version/request relationship with explicit compatibility; do not mutate the already-approved release.
- Resolving one requirement does not close another. Each retains its fallback, adoption, retry, and receipt history.

## Upgrades

An approved newer version appears as **Update available**, never auto-selected. The Project remains pinned to its exact working version until an authorized upgrade command succeeds.

Upgrade review compares API/behavior, dependencies, migrations, performance, platforms, standalone closure, deprecated members, fallback, affected Project requirements, and expected authored/runtime products. Patch/minor/major labels inform the review but never replace evidence. A supposedly compatible version that changes evidence still requires exact repinning and a receipt.

An upgrade may require a migration plan. Preview must prove source preservation, stable IDs and reference closure, rollback/forward recovery, Play isolation, and standalone behavior. The commit checkpoints first and publishes the lock/migration atomically. Post-upgrade originating actions still require reviewed application if unresolved; upgrade never retries them.

## Deprecation, retirement, and revocation

These are distinct states:

- **Deprecation**: approved version remains usable under declared policy, with replacement ID/version, reason, deadline/support window, migration, fallback, and warnings. New adoption may be allowed or disabled explicitly.
- **Retirement**: version is unavailable for new adoption and may be unsupported for new builds. Existing Projects receive a deterministic migration or honest build blocker; history and receipts remain readable.
- **Revocation/quarantine**: trust in approval evidence, security, license, correctness, or artifact integrity is invalid. Adoption and upgrades to the version stop immediately. Play/Build behavior follows explicit policy: safe approved fallback, compatible prior approved version through a reviewed downgrade, or a blocker. Axiom never silently continues, replaces, or runs quarantined bytes.

The Engine Updates card names the reason category without leaking an exploit, affected exact pins, severity, creator consequence, replacement/fallback, and next reviewed action. Problems mirrors the same stable diagnostic. Downgrade, migrate, or remove operations require previews, Project revision fences, checkpoints, receipts, and explicit confirmation. Removing a pin is allowed only after reference/requirement closure proves it is unused or a reviewed replacement has been applied.

Revocation recovery is not evidence refresh by convenience. If approved evidence becomes stale or bytes are uncertain, governed recovery must restore exact prior bytes or perform full fresh independent revalidation according to policy. The UI remains read-only where authority is unavailable and never offers “regenerate catalog” as repair.

## Failure and recovery matrix

| Situation | Visible state | Safe behavior |
| --- | --- | --- |
| Catalog unavailable or fails verification | Capability discovery unavailable | Stop request/adoption decisions; preserve Project and show governed recovery guidance |
| No approved behavior and no fallback | Waiting; Play/Build may be blocked | Commit requirement only; do not mutate target |
| Approved fallback exists | Using fallback | Persist exact fallback and limitations; allow only policy-approved Play/Build |
| Request link becomes incompatible | Link review required | Preserve requirement; unlink/relink only through reviewed Project command |
| Candidate or gate fails | Needs changes | Keep candidate isolated and fallback active |
| Reviewer is proposer | Approval disabled | Require independent reviewer; no role override in browser fields |
| Session/action fence expires | Refresh required | Re-read projection and reauthorize before any mutation |
| Publication interrupted | Recovery required | Reconcile exact journal; disable adoption |
| Adoption conflicts with lock/revision | Project changed | Refresh and preview exact current lock; never substitute latest |
| Adoption succeeds but target changed | Review original action | Fresh preview; remap/rebase explicitly or cancel |
| Apply fails after review | Requirement remains open | Preserve fallback and prior authored state; show domain receipt/diagnostic |
| Capability deprecated | Replacement review | Keep explicit pin under policy; no auto-upgrade |
| Capability revoked | Safety review required | Quarantine and use only declared reviewed fallback/downgrade/blocker |
| Crash with operation outcome unknown | Checking operation status | Query immutable intent/result; resume exact attempt or reconcile, never duplicate |

## Accessibility and quality-of-life behavior

- All cards, disclosures, filters, comparison tables, dialogs, and receipt controls are keyboard operable with visible focus and logical headings.
- Status changes use a polite status region; failures requiring immediate action use an alert. Focus moves to the new status or first invalid review field, not arbitrarily to the page top.
- `aria-disabled` actions remain discoverable and have adjacent visible disabled reasons. Disabled buttons cannot dispatch commands.
- Color never carries status alone. Text, icon, and shape distinguish fallback, pending, passed, failed, warning, blocked, and recovery states.
- Technical hashes are copyable full values even when visually abbreviated. IDs are always selectable/copyable and include their type in accessible names.
- Comparison views have a semantic table/list alternative; charts are optional enhancement. Evidence changes are described as added/removed/changed, not red/green alone.
- Long-running tasks expose truthful state, cancel policy, task ID, and last durable checkpoint. No fake progress percentage.
- The UI preserves filter, expanded disclosure, focus target, and selected Project requirement across refresh when the same stable IDs remain.
- Plain-language summary comes first. Technical details are available without hiding risk, fallback limitations, failures, or build blockers.
- Mobile/320 px and 400% zoom reflow actions into a single logical column without horizontal scrolling except bounded evidence tables with an accessible list alternative.
- Dates include absolute UTC in technical details; relative time may be shown in summaries.
- Copy ID/receipt failure is reported without changing lifecycle state and offers selectable text as fallback.

Useful filters are **Needs my action**, **Affects Build**, **Using fallback**, **Ready to add**, **Needs review**, **Updates**, **Safety**, and Game/Scene/Asset/Data. Default sort is creator action priority, then severity, then stable request/requirement ID—not agent-provided display order.

## Roles and separation of authority

| Role | May do | Must not do |
| --- | --- | --- |
| Game-building agent / proposer | discover, create requirement/request, research, contract, implement isolated candidate, run tests/benchmarks, answer findings | self-approve, publish, adopt without Project authority, bypass fallback, retry automatically |
| Creator / Project owner-editor | choose fallback where permitted, link request, adopt exact published release, review/rebase/apply original action, upgrade/migrate/remove pins | approve engine evidence merely because their game needs it, edit locks directly |
| Independent engine reviewer | compare exact evidence, approve/decline with rationale, review baseline or compatibility decisions | approve own proposal or stale/different bytes |
| Publisher | atomically publish or recover exact approved output | change candidate/evidence during publication, edit Project state |
| Recovery operator/reviewer | reconcile exact journals/evidence under recovery policy | invent prior bytes, loosen hashes/baselines, treat recovery as approval |
| Observer/support agent | read sanitized states, IDs, disabled reasons and receipts | gain mutation authority from UI fields or copied receipt text |

High/critical-risk actions require recent authentication. Every action is authorized server-side against exact request sequence/evidence/Project/action fences immediately before mutation. The UI’s actor label and role list are informative, not authority.

## Required records and stable identities

The complete workflow needs durable records with format/versioned schemas for:

- Project capability requirement and immutable requirement ID;
- catalog discovery and approved-composition evidence;
- requirement-to-request link/unlink decision;
- engine request and append-only transition chain;
- research, contract, candidate descriptor, tests, gates and benchmark evidence;
- independent review and authorization;
- publication intent, journal, result and immutable receipt;
- Project-bound adoption authorization, lock change and receipt;
- reviewed-retry preview, creator decision, attempt and resolution receipt;
- upgrade/deprecation/retirement/revocation policy and Project dispositions;
- recovery intent/result for every interrupted consequential transaction.

Each Project-side record binds the Project ID and expected revision. Each engine-side record binds the request ID, transition sequence, exact artifact/evidence graph and policy version. Cross-links contain IDs and immutable hashes only; neither side deep-links mutable state owned by the other.

## Existing UI assessment and migration

`src/app/capability-requests-ui.ts` already provides valuable foundations: honest broad creator labels, fallback and affected-item context, request ID copying, evidence comparison, visible disabled actions/reasons, authenticated-session projection, keyboard-native confirmation dialogs, focused status, and canonical receipt disclosure. AX-APP-472–476 and AX-APP-510–514 should remain foundations, not be represented as the complete workflow.

The current `Retry original action` button on an `adopted` engine record is unsafe presentation because `CapabilityRequestUiRecord` does not contain Project requirement ID, originating command ID, typed targets, current/expected revisions, or the adopted tuple. Migration must replace it with:

- **Open Project requirement** when an authorized matching requirement exists;
- **Select a Project requirement** when several compatible requirements exist; or
- a visible disabled **Review original action** with “This action must be reviewed from its originating Project requirement.”

The engine card may never dispatch `retry`. The actual **Apply reviewed action** control belongs in the Project requirement review and receives only a fresh authoritative preview from the shared command boundary.

Further UI migration should:

1. separate `approved` from `published` and per-Project `adopted` in creator labels;
2. model requirement links rather than one free-text `affectedItem`;
3. show structured gate status and compatibility instead of summary strings alone;
4. add upgrades, deprecation, retirement, revocation, recovery, and multi-Project release history;
5. expose stable receipt/task/diagnostic IDs for all outcomes;
6. preserve the present permission and disabled-reason pattern for every new action;
7. keep all mutation behind canonical host/Project commands, not callbacks derived from DOM text.

## Implementation sequence

1. Research and contract the Project requirement ledger (`AXCAPREQLEDGER1`) with Save/Open, Problems, Play, Build, and v2 round-trip evidence.
2. Research and contract structural request matching/linking (`AXCAPLINK1`) with merge-or-distinguish evidence and privacy limits.
3. Research and contract Project-bound retry preview/apply (`AXCAPRETRY1`) using the ordinary domain command and dual receipts.
4. Add read-only projections for Project Requirements and Engine Updates before enabling mutation.
5. Replace the unsafe engine-card retry with Project navigation and plain disabled reasons.
6. Wire requirement creation, linking, and fallback selection through shared validated commands.
7. Wire published-release compatibility preview and AX-PRJ-190 adoption handoff.
8. Wire Review & Retry only after the ledger and retry command are independently approved, published, and adopted.
9. Add governed upgrade, deprecation, retirement, revocation, and recovery Project commands.
10. Retire legacy request-card callbacks only after agent/UI receipt parity and creator acceptance pass.

Candidate capability names above are design identifiers only. They are not catalog entries, requests, approval, or permission to implement production behavior.

## Acceptance matrix

The workflow is not complete until tests prove:

1. missing direct capability, unsafe composition, no-match search, compatible request link, ambiguous overlap, and distinct-request rationale;
2. Project requirement v2 Save/Open/checkpoint/recovery with stable typed targets and no candidate/editor/private-data leakage;
3. fallback available, fallback limited, no fallback, Play allowed/blocked, Build allowed/blocked, and standalone closure behavior;
4. proposer/reviewer independence, role denial, recent-auth requirements, stale transition/evidence/action/Project fences, CSRF/session failure, and no optimistic state;
5. candidate isolation, dependency direction, nine gate families, failed/blocked/not-applicable evidence, hot-path A/B benchmark and separate baseline-change review;
6. approval without publication, interrupted publication at every journal boundary, prior-or-next recovery, foreign-byte refusal, and immutable receipt replay;
7. one published release linked by several games, independent adoption receipts, incompatible Project, exact idempotent adoption, conflicting pin, and no cross-Project mutation;
8. adoption without retry, explicit cancellation, current-target fresh preview, stale/deleted/ambiguous target, explicit rebase/remap, fallback transition, command failure rollback, Undo, and requirement resolution receipt;
9. patch/minor/major upgrade, migration, dependency conflict, deprecation warning/deadline, retirement blocker, revocation/quarantine, reviewed downgrade, replacement, removal closure, and recovery;
10. UI/agent commands produce semantically identical previews, disabled reasons, outcomes, and canonical receipts;
11. keyboard-only, screen reader, visible focus, status/alert behavior, 320 px, 400% zoom, high contrast, reduced motion, RTL, localization expansion, copy failure, and semantic evidence comparison;
12. restart/crash/replay at every consequential operation boundary, with exactly one durable outcome and never an automatic originating-command retry.

Creator acceptance should include a first-time user who requests unavailable Asset placement behavior, continues with a clearly limited fallback, follows progress without reading hashes, adopts an independently approved update, reviews how the Scene changed meanwhile, explicitly applies the refreshed action, undoes it, and verifies the standalone build. An agent acceptance run must complete the same journey using shared commands and compare all stable IDs, disabled reasons, and receipts.

## Sources inspected

- `AGENTS.md`
- `Documentation/CREATING_A_GAME_WITH_AXIOM.md`
- `Documentation/VALIDATED_FUNCTION_WORKFLOW.md`
- `Documentation/CAPABILITY_REQUEST_SPECIFICATION.md`
- `Documentation/CAPABILITY_LIFECYCLE_AUTHORIZATION_SPECIFICATION.md`
- `Documentation/PORTABLE_PROJECT_CAPABILITY_ADOPTION_SPECIFICATION.md`
- `Research/AGENT_CAPABILITY_CONTRIBUTION_RESEARCH_2026-08-23.md`
- `Research/PROJECT_BOUND_REVIEWED_RETRY_UI_GAP_2026-08-24.md`
- `src/app/capability-requests-ui.ts`
- `tests/capability-requests-ui.test.ts`

