# R1 native AXPROJECTSNAPSHOT2 creator acceptance and recovery — 2026-08-25

Status: independent UX acceptance audit; research only. This document does not approve an implementation or change governed lifecycle evidence.

## Creator model

A Project is the hidden safety container for one game. It is not a fifth authoring workspace. The only authoring destinations are **Game**, **Scene**, **Asset** and **Data**. Project Home may coordinate identity, source safety, recovery and entry into those four workspaces, but it must not expose a Project editor, manifest tree, blob store, revision editor or migration internals.

Native writable authority is one immutable `AXPROJECTSNAPSHOT2` generation containing the four domain roots and their typed closure. `.axiom2` is the only writable portable Project format. `.axiom` is inspection and migration input only. Names are presentation; the stable Project ID survives rename, Save a Copy and ordinary Save. Duplicate creates a new Project identity through an explicit reviewed operation.

All consequential flows use **Inspect → Review → Confirm → Progress → Verify → Receipt**. Until publication, failure leaves the prior active Project and prior durable copy exact. Once an immutable checkpoint or portable destination is published, failure handling reconciles that exact operation; it never retries blindly or silently overwrites another authority.

## Persistent safety language

The Project button shows the human name and one of these text states:

- **Up to date locally** — accepted commands are in a verified local checkpoint.
- **Saving locally…** — a checkpoint candidate is being prepared or written.
- **Changes not yet secured** — accepted commands are newer than the latest verified checkpoint.
- **Portable copy out of date** — local authority is newer than the last verified `.axiom2` copy.
- **Saved** — the requested portable copy was written and read-back verified.
- **Read-only in this window** — another live window owns the writer fence.
- **Local recovery unavailable** — local checkpoint storage cannot currently protect later changes.
- **Recovery available** — a verified recovery candidate differs from the opened portable source.
- **Needs source review** — migration, corruption, missing content or an external change requires review.

Never call autosave “saved to file.” Never call standalone output Project source. Storage generations, hashes, paths, writer tokens and journal bytes remain in a deliberately copied diagnostic only.

## New Project

The review shows name, generated non-editable Project ID, starting point and exactly four native roots: Game, Scene, Asset and Data. Empty means honestly non-playable until the creator supplies an entry Game and Scene. A template creates ordinary authored documents through the same Project transaction boundary.

If current accepted work is newer than its portable copy, first show **Keep your current work safe** with **Save current Project**, **Save a Copy** and **Cancel**. If a verified local checkpoint exists, an additional action may be **Create without updating portable copy**, followed by: **Your current work remains recoverable in Axiom, but its portable copy will stay out of date.** If work is not locally secured, abandoning it requires a destructive confirmation naming the current Project.

Success copy: **“{name} is ready. Start in Game, Scene, Asset or Data.”** Failure copy: **“We couldn’t create the new Project. Your current Project is unchanged.”** New publishes a native v2 generation only; it never creates a v1 envelope behind the UI.

## Open and legacy migration

Open first performs bounded, non-mutating inspection. For `.axiom2`, review Project name/ID, four-domain summary, source health, capability state, writable/read-only outcome and recovery availability. Only confirmed **Open Project** may replace the current session. Failure copy: **“We couldn’t open this Project. Your current Project is unchanged.”** Unsupported future versions open only in an explicitly read-only diagnostic mode when safe: **“This Project was created by a newer Axiom version and cannot be edited here.”**

For `.axiom`, say exactly: **“Axiom will create a new `.axiom2` Project. Your original file will not be changed.”** Review groups content as Preserved, Updated, Needs review and Not carried forward, with each trustworthy issue owned by Game, Scene, Asset or Data. Migration constructs a complete native `AXPROJECTSNAPSHOT2` candidate, verifies parity and closure, then asks for a new `.axiom2` destination. It never offers Save over the legacy source and never makes v1 writable authority.

Migration failure copy: **“Migration could not create a complete Axiom Project. Your original file is unchanged.”** Successful migration copy: **“Your game content is now in an Axiom Project. Review {count} items before Play or Build.”** A mixed local recovery that selects v1 must be verified, migrated into a new v2 generation and receipted before editing begins. After a v2 head exists, every v1 checkpoint/save path must reject downgrade.

## Save Project, Save a Copy and Duplicate

**Save Project** captures one exact native generation, validates all four roots, documents, blobs, references, capability locks and build settings, writes one `.axiom2`, then reads it back before saying Saved. Named progress is **Checking Project → Preparing source → Writing source → Verifying saved copy**. If the Project changes after review, copy: **“This Project changed while you were reviewing it. Refresh the save review.”** There is no automatic retry.

Before destination publication, cancellation leaves the old destination exact. Once destination publication begins, explain: **“The saved copy is being published and can no longer be cancelled.”** Verification failure copy: **“The new saved copy could not be verified. Your previous verified copy is still available.”** If that previous-copy guarantee is not proven, use: **“Axiom cannot confirm the saved copy. Check the save outcome before trying again.”** Permission failure copy: **“Axiom lost permission to this location. Choose another location to save a complete copy.”**

**Save a Copy** writes the same complete native generation to a new destination and preserves Project ID. Review says: **“This copy keeps Project ID {ID}.”** It must separately state whether the new destination becomes the active Save location; the default is no silent switch. Failure cannot change the active destination or mark the portable source current.

**Duplicate as New Project** is separate. Review says: **“Axiom will create a new Project ID. Links inside the duplicate will be remapped and the original Project will not change.”** The preview lists Project-bound identity consequences while preserving domain content identities where the duplicate contract allows them. Only a fully verified duplicate becomes available; failure leaves the original active and unchanged. “Save a Copy” must never be used as a synonym for Duplicate.

## Autosave and checkpoints

Every accepted authoring command first commits one complete immutable native Project generation. Autosave/checkpoint then publishes that generation to fenced local recovery storage using publication-last current/previous heads. An edit is **Up to date locally** only when its transaction receipt is included in the verified checkpoint head. Form drafts, Play forks, candidate functions, generated caches and standalone output never enter autosave authority.

Autosave may debounce but must have a maximum delay and command-count ceiling. Hashing and encoding run away from the UI thread. Cancellation is allowed only before head publication. Quota, permission, worker, hashing or device failure preserves authored memory state and the last verified checkpoint. Copy: **“Your changes are still open, but Axiom could not update local recovery. Retry or Save a Copy before closing.”** Successful routine autosaves do not repeatedly announce themselves.

Checkpoint blob publication precedes any head that references those bytes. Garbage collection is a separate recoverable operation and cannot delete bytes reachable from current, previous, journal, Play or Build snapshots. Autosave never updates the portable `.axiom2` destination.

## Recovery

Recovery verifies the named current generation first, then previous, and selects the newest completely verified head-listed authority—not a timestamp or directory scan. It reconciles incomplete transactions: discard pre-publication staging, or complete a missing deterministic receipt after head publication. It replays only contiguous commands bound to exact base/result hashes and quarantines the first divergent suffix without deleting its evidence.

Creator copy when fallback is required: **“The newest recovery copy could not be verified. Axiom found an earlier complete copy from {time}.”** Quarantine copy: **“{count} later changes could not be safely replayed.”** Recovery review compares Game, Scene, Asset and Data and names newer work that would be displaced. Default action is **Restore and keep current as a copy**; **Restore as active Project** creates a new current revision and receipt rather than erasing history. Unknown recovery publication offers **Check outcome**, never Restore again.

If neither current nor previous verifies, copy: **“Axiom could not find a complete local recovery copy. Your portable Project has not been changed.”** Missing/damaged authored source remains visible in Problems and may force read-only review. Axiom never invents placeholders, silently drops references or reports healthy merely to enable Play or Build.

## Two-window ownership and external change

Exactly one live window may own the writer fence. A non-owner becomes read-only before any mutation is presented as accepted. Persistent copy: **“This Project is being edited in another Axiom window.”** Actions are **Switch to editing window** when supported, **Check again**, and **Save a Copy** when a complete snapshot can be produced safely. Disabled authoring controls retain the reason **“Editing is available in the other Axiom window.”** Browsing, Problems, Copy ID and safe inspection remain available.

Takeover is never automatic. **Make this window editable** first checks the latest fence, Project revision and checkpoint head. A live owner denies takeover without mutation. A proven expired owner permits a new fenced session only after recovery/revision review. A stale former owner can never publish, autosave, Save or revive itself from cached UI state.

When the portable source changes externally, copy: **“The Project source changed outside Axiom. Review both versions before choosing which to continue.”** With reliable common ancestry, choices are **Keep Axiom version**, **Open changed source instead** and **Review differences**. No option overwrites either recoverable version until reviewed publication succeeds. Without reliable ancestry, do not auto-merge by name, position or timestamp; preserve both and require domain-owned repair.

## Failure boundaries

- New/Open/Migrate prepare failure: current session remains exact.
- Domain or closure validation failure: no new Project generation becomes visible.
- Local checkpoint failure before head publication: prior current/previous heads remain exact.
- Failure after head publication: reconcile by operation/receipt identity; never replay.
- Portable Save failure before destination publication: previous destination remains exact.
- Unknown portable publication: block retry until outcome lookup; do not claim the old or new copy won.
- Save a Copy failure: active Save destination and Project identity remain unchanged.
- Duplicate failure: no new Project identity becomes usable.
- Writer-fence loss: reject mutation before acceptance and switch to read-only.
- Recovery replay divergence: restore the last verified contiguous generation and quarantine the suffix.
- Cancellation after either local-head or portable-destination commit begins: disabled; closing UI does not cancel.

Every failure persists in Problems/History with safe diagnostics. A toast is never the only record.

## Accessibility and responsive acceptance

At 320 CSS px, 400% zoom and RTL, source safety and the primary safe action precede the four workspace links in one column with no page-level horizontal overflow. IDs remain left-to-right and copyable. Sheets use labelled headings, return focus to their invoker, and Escape closes only before a consequential operation begins. Status uses text plus icon, never colour alone. Touch targets are at least 44 by 44 CSS pixels. Creator-triggered progress-stage and completion announcements are polite and coalesced; loss of editability or blocking failure may be assertive once. Background autosave, recovery polling and other-window checks never move focus, switch workspace, scroll or repeatedly narrate success.

## Composition-root creator guardrails

The native composition root may project creator state only after it owns and cross-verifies the complete Project generation: all document bytes and descriptors, blobs, typed reference closure, capability requirements and locks, migration evidence, checkpoint lineage and writer authority. A metadata index containing plausible digest strings is not enough to enable editing, Save, Play, Build or “healthy” status. Root-only descriptor composition must not hide non-root Scene, Entity, component, Asset subresource or Data record loss.

The UI consumes a small, immutable creator projection from that complete owner. It must not receive raw package objects, mutable owners, digest adapters or caller-provided health flags. The projection includes Project name and stable ID, four workspace summaries, source-safety state, writable/read-only state, current operation and bounded Problems. New/Open/Save/Save Copy/Duplicate/checkpoint/recovery all consume the same nominal owner identity and exact Project revision; a stale, replayed, foreign, destroyed or substituted owner fails before UI state or storage changes.

### Corrupt, incomplete or foreign owner UX

Do not surface “foreign owner,” “digest mismatch,” “descriptor closure,” “nominal owner,” “SHA adapter,” or a stack trace as primary copy. Map the verified failure boundary to one plain Problem:

| Verified condition | Creator-facing Problem | Safe actions |
| --- | --- | --- |
| Project identity or revision disagrees | **This Project changed before the action could finish.** | Refresh review; Check current Project |
| Required authored document/descriptor is absent | **Some Project content is missing.** | Review affected Game/Scene/Asset/Data items; Open read-only; Copy diagnostic |
| Authored document or blob bytes do not match | **Some Project content is damaged.** | Review affected owner; choose a verified recovery/source; Copy diagnostic |
| Typed reference closure disagrees | **Some game content points to an item that is missing or changed.** | Review Problems in the owning workspace; no automatic repair |
| Capability requirement/lock evidence disagrees | **A required Axiom capability could not be verified.** | Review requirement; use an honest approved fallback when available |
| Migration evidence disagrees | **Axiom could not verify how this older Project was migrated.** | Reinspect original `.axiom`; keep current Project read-only; Copy diagnostic |
| Checkpoint lineage or receipt is incomplete | **Axiom cannot confirm the latest saved state.** | Check outcome; Preview verified recovery; never retry blindly |
| Writer owner is foreign or live elsewhere | **This Project is being edited in another Axiom window.** | Switch window; Check again; safe Save a Copy |
| Owner is stale, closed, replayed or unrecognized | **This Project view is out of date and cannot be used for changes.** | Reload current Project state; preserve read-only inspection |
| Hashing/verifier service fails or becomes unresponsive | **Axiom could not finish checking this Project.** | Try the check again; Copy diagnostic; do not describe content as corrupt |
| Validation exceeds a declared safe limit | **This Project is larger or more complex than this Axiom version can safely open.** | Open read-only summary when safe; Copy diagnostic; no silent limit increase |

Problems show the owning workspace and stable typed resource ID when trustworthy. An untrusted ID is not made copyable or used for navigation. Technical details stay behind **Copy diagnostic**, are redacted, and never include source paths, secrets, raw authored payloads or arbitrary thrown text. Multiple low-level failures caused by the same corrupt owner are grouped under one Project-level Problem with affected workspace children; do not flood the drawer.

Open and recovery remain failure-atomic: the invalid candidate never replaces the current composition root. If corruption is discovered in the active owner, immediately stop accepting mutations, preserve the last verified owner, enter **Read-only for safety**, and announce once: **“Editing paused because Axiom could not verify the current Project. Your last verified recovery copy is unchanged.”** Play and Build are blocked from the corrupt generation. Save a Copy is offered only when a complete verified generation exists; it never serializes the corrupt candidate.

### Identity and operation truth

- Project ID is visible and copyable on Project Home and every consequential review. Rename, Save, Save a Copy, autosave, checkpoint, recovery and migrated continuation preserve it.
- Duplicate alone creates a new Project ID and must preview the mapping. The success announcement includes the new ID; cancellation/failure leaves it unusable.
- Every trustworthy affected Game, Scene, Asset and Data item uses a stable typed ID. Names, array positions, file paths and runtime handles never substitute for identity.
- Legacy preview shows source and result IDs only after migration mapping is verified. Ambiguous collisions block publication and become owned review items.
- A stale review can never be rebound to a newer owner silently. The creator must refresh and confirm again.
- An unknown Save/checkpoint/Duplicate/recovery outcome is reconciled by operation identity and receipts; the action is not repeated.

### Keyboard and screen-reader behavior

Project Home semantic order is identity and safety, safe primary action, the four workspace links, Problems, recovery and recent receipts. There is no fifth Project workspace tab. Operation routes use one `h1`, labelled step headings, native buttons and ordinary lists/tables rather than an application/grid role. Initial focus enters the review heading only after a creator opens it; background owner replacement is focus-neutral.

When a previously enabled action becomes stale or read-only while focused, retain the control long enough to expose its reason and route activation through a safe stale rejection. Do not remove it and move focus to a neighbouring destructive action. An open confirmation remains bound to its original Project ID, owner and revision. Pending background updates show a quiet **Updates available** action instead of reordering a focused Problem or recovery list.

Screen-reader names distinguish **Save Project**, **Save a Copy**, and **Duplicate as New Project**. Copy-ID success is announced once without reading the full identifier unless requested. Progress announces named stages, not every byte/checkpoint tick. Read-only transition and a blocking corrupt-owner state receive one concise assertive announcement; routine checks remain quiet. Disabled actions have adjacent, programmatically associated reasons. Recovery comparison and migration preview expose structured text alternatives, exact workspace ownership and stable IDs.

### Hidden implementation detail

Ordinary creator UI must not expose `AXPROJECTSNAPSHOT2`, PRJDOC, manifests, metadata indexes, document/blob generations, SHA-256 values, closure digests, adapter identity, nominal-owner tokens, writer epochs, CAS/head pointers, journals, migration receipt hashes, canonical byte lengths, internal schema IDs, raw paths, exception names or allocation ceilings. Creator copy may say Project, content, source, recovery copy, another window, changed, missing, damaged, too large, cannot verify and read-only. A deliberately copied diagnostic may include bounded redacted codes and digests needed for support.

## Acceptance journeys

1. Native New creates exactly four typed domain roots and no v1 authority.
2. Empty New is honestly non-playable and offers only Game, Scene, Asset and Data authoring destinations.
3. New protects unsecured current work and failure leaves it exact.
4. Native `.axiom2` Open is non-mutating through inspection and review.
5. Open failure leaves the current Project, writer ownership and recovery state exact.
6. Unsupported future source never becomes writable authority.
7. Legacy Open states that the original is unchanged and never offers `.axiom` as a Save target.
8. Migration produces a native v2 candidate, four-domain review and new `.axiom2` destination.
9. Migration failure preserves legacy bytes and current Project; success records source provenance without retaining v1 as live authority.
10. Save snapshots one exact generation and never rereads mutable domain stores during writing.
11. Save reports Saved only after `.axiom2` read-back verification.
12. A changed review revision forces Refresh review and no automatic retry.
13. Pre-publication Save cancellation preserves the prior destination exact.
14. Unknown Save outcome blocks retry and exposes Check outcome.
15. Save a Copy preserves Project ID and does not silently change active destination.
16. Save a Copy failure changes neither active destination nor portable freshness.
17. Duplicate creates a new Project ID only after explicit identity/remap review.
18. Duplicate failure leaves the original active and no partial duplicate usable.
19. Every accepted command becomes locally secured only after its receipt appears in a verified native checkpoint head.
20. Autosave never captures drafts, Play changes, candidates, caches or standalone output.
21. Autosave quota/permission/worker failure preserves memory authority and the last verified checkpoint.
22. Current/previous recovery selection follows verified head order, not timestamp or schema preference.
23. Damaged current falls back visibly to verified previous with exact copy.
24. Divergent replay quarantines the suffix and never deletes its evidence.
25. Restore previews newer-work loss across Game, Scene, Asset and Data and publishes a new revision.
26. Recovery never writes or emits v1; a selected legacy recovery migrates before writable use.
27. A live foreign writer makes this window read-only before mutation acceptance.
28. Live-owner takeover is denied without changing either session.
29. Proven stale-owner takeover rechecks fence, revision and checkpoint before enabling editing.
30. A stale former owner cannot Save, autosave or regain authority from cached controls.
31. External source change preserves both versions until reviewed resolution publishes.
32. Ambiguous external differences never auto-merge by name, array position or timestamp.
33. Project Home contains no fifth authoring workspace and links only to Game, Scene, Asset and Data.
34. Standalone Build is never described or selected as editable Project source.
35. At 320 px, 400% zoom, keyboard-only and RTL, all safety states, reviews and recovery actions remain perceivable and operable without focus theft.
36. The composition root enables writable use only after complete document, blob, reference, capability, migration, lineage and writer authorities cross-verify.
37. A metadata-only or root-only owner cannot claim healthy status, Save, Play or Build readiness.
38. Missing non-root descriptors become owned Problems and are never silently dropped from counts or closure.
39. Stale, replayed, foreign, destroyed and substituted owners reject before UI or storage publication.
40. A corrupt candidate Open/Recovery never replaces the current verified composition root.
41. Corruption discovered in the active root changes to Read-only for safety before another mutation is accepted.
42. Corrupt-owner Problems use plain grouped copy, stable IDs only when trustworthy, and redacted diagnostics.
43. Verifier failure says checking could not finish and never falsely labels content damaged.
44. Save a Copy is unavailable from an incomplete/corrupt candidate unless a separate complete verified generation exists.
45. Project ID is preserved through rename, Save, Save a Copy, checkpoint, recovery and migrated continuation.
46. Duplicate alone creates and announces a new Project ID after reviewed mapping.
47. An open confirmation remains bound to its original Project owner/revision and stale activation cannot retarget it.
48. Read-only and corrupt-owner transitions preserve focus, selection and scroll and announce the blocking change once.
49. Screen readers distinguish Save, Save a Copy and Duplicate and receive disabled reasons and structured migration/recovery summaries.
50. Creator UI and accessible names contain no implementation-owner, digest, journal or storage-token vocabulary outside copied diagnostics.

R1 creator completion requires every persistence path—New, migrated Open, Save, Save a Copy, Duplicate, autosave, checkpoint and recovery—to consume or publish native `AXPROJECTSNAPSHOT2`, preserve exact identity and four-domain closure, and expose the correct recovery action at its real failure boundary.
