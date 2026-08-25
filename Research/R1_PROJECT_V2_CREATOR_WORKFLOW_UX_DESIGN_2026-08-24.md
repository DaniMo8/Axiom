# R1 Project v2 creator workflow and UX design

Date: 2026-08-24  
Role: creator workflow / UX design  
Scope: New, Open, Save, autosave, recovery, migration and Project Home for the canonical `.axiom2` Project  
Status: design input; no production or governed artifacts changed

## Product intent

A Project is the safe home of a game, not a fifth authoring workspace and not a file-format inspector. Creators should understand three things at a glance: **which Project is open**, **whether their source is safe**, and **what they can do next**. Game, Scene, Asset and Data remain the only authoring destinations.

The Project experience must hide storage generations, hashes, manifests, blob stores, writer leases, migration adapters and command journals during ordinary work. Those details may appear only in a deliberately opened technical diagnostic copied for support. The normal language is content, source, backup, another window, missing file, damaged file, recovery copy, and standalone build.

## Current-state findings

The existing Project UI proves useful foundations: New/Open/Save share a bounded operation state, `.axiom2` is the portable Save target, the last Project can reopen, autosave can become read-only when another window owns writing, portable Save remains possible without browser storage, failed New/Open can roll back, and operation receipts exist. Project persistence also proves two-copy checkpoint selection, damaged-current fallback, journal quarantine, concurrency fencing and deterministic v2 packaging.

The creator surface is nevertheless too small for the product contract:

- Project name, New, Open and Save live as toolbar controls with one status sentence.
- “Autosaved”, “another tab owns autosave”, “portable Save”, “generation” and raw failure messages do not explain the consequence or the next safe action.
- New can replace the active context without an explicit source-safety review.
- Open has no visible inspection step for identity, migration, missing blobs, corruption, capability locks or compatibility.
- Recovery is exposed as a checkpoint generation rather than a meaningful dated recovery choice.
- Project readiness, source health, capability requirements and last standalone build do not meet in one creator-facing home.
- The distinction between editable Project source and generated standalone output is not prominent enough.

R1 should retain the proven boundaries while replacing the toolbar-first experience.

## Information architecture

The persistent Project button in the shared top bar shows Project name, source-safety state and a disclosure. Activating the name returns to **Project Home**. The menu contains:

1. Project Home
2. Save Project
3. Save a Copy
4. Open Project
5. New Project
6. Backups & Recovery
7. Project Settings
8. Close Project

Project Home is a coordinator page, not an authoring domain. It links into Game, Scene, Asset and Data and summarizes their readiness without hosting their editors.

### Project Home desktop layout

```text
Project name                                    Safe locally · Saved copy 9 min ago
Project ID  AX-PRJ-…  [Copy ID]                 [Save Project] [Play] [Build]

Continue making your game
[Game]          [Scene]         [Asset]         [Data]
Player flow     3 scenes        148 assets      12 tables
1 item needs    Ready           4 imports       Ready
attention                       need review

Readiness                          Source & recovery
2 blocking · 5 warnings            Local autosave: Up to date
[Review Problems]                  Portable source: 9 min ago
                                    Backup: Today, 10:42
Capabilities                       [Save] [Backups & Recovery]
1 requirement using fallback
24 exact releases in this Project   Recent work / last standalone build
[Review requirements]               …
```

The primary heading is the human Project name. The stable **Project ID** is visible and copyable immediately below it, but visually secondary. Rename never changes the ID. Source safety is always expressed with text and icon, never colour alone.

## Source-safety vocabulary

Use a small, consistent state model everywhere:

| Creator-facing state | Meaning | Primary action |
| --- | --- | --- |
| **Up to date locally** | Accepted edits are present in Axiom's local recovery storage | Save Project when a portable copy is wanted |
| **Saving locally…** | A local recovery write is in progress | Wait; navigation remains safe where supported |
| **Changes not yet secured** | Accepted edits have not reached local recovery storage | Retry autosave or Save a Copy |
| **Read-only in this window** | Another live Axiom window owns editing | Switch to editing window or Save a Copy |
| **Local autosave unavailable** | Browser storage cannot be used | Save Project; explain that closing may lose later changes |
| **Portable copy out of date** | Local accepted work is newer than the last user-selected `.axiom2` save | Save Project |
| **Saved** | Requested portable source publication completed and was verified | Open folder only when the platform can truthfully do so |
| **Recovery available** | A newer or safer local recovery candidate exists | Review recovery |
| **Needs source review** | Open/recovery found missing, damaged, conflicting or migrated content | Review before editing |

Do not call local autosave “saved to file”. Do not call a downloaded source copy a “backup” unless it was deliberately created as one. Never imply that a standalone build contains editable source.

## New Project

**New Project** opens a focused, three-step sheet:

1. **Name your Project** — name, optional location description where a real writable handle exists, and generated Project ID preview with Copy ID. The ID is not editable.
2. **Choose a starting point** — Empty or a verified starter template. Each template states what it creates in Game, Scene, Asset and Data. It must not hide runtime-only demo behavior.
3. **Review** — summary of created domain roots, local autosave availability and whether an initial portable source copy will be requested.

If the current Project has accepted changes newer than its portable copy, the sheet begins with **Keep your current work safe** and offers **Save current Project**, **Save a Copy**, or **Cancel**. “Create anyway” is allowed only when local recovery is verified and is labelled **Create without updating portable copy**; the consequence is stated. An unsecured Project cannot be abandoned without an explicit destructive confirmation naming it.

Creation is one operation. Failure leaves the previous Project open exactly as it was. Success lands on Project Home with four clear next actions: **Shape the Game**, **Create a Scene**, **Add Assets**, and **Add Data**.

## Open Project

The file picker accepts `.axiom2` as canonical source and legacy `.axiom` only as migration input. Choosing a file starts non-mutating inspection before the active Project changes.

### Open review

The review shows:

- Project name and Project ID;
- source type: Current Axiom Project or Older Axiom Project;
- last authored revision/date when trustworthy;
- Game, Scene, Asset and Data counts;
- source health: complete, warnings, missing content, damaged content or unsupported version;
- capability state: exact releases present, missing/incompatible releases, unresolved requirements and fallbacks;
- whether it will open editable, read-only or in repair review;
- migration summary when needed.

Only after **Open Project** does Axiom replace the active context. If current source is not safely recoverable, the same protect-current-work step used by New appears first. Open failure leaves the current Project untouched and moves the durable explanation into Problems.

Drag-and-drop and Open Recent use the same inspection and review. Recent items show Project name, shortened Project ID, last opened time and state such as **Available**, **Recovery available**, **File moved**, or **Permission needed**. A missing recent file offers **Locate source** and **Remove from recents**, never a fabricated empty Project.

## Migration from `.axiom`

Legacy source is never edited in place. The migration page says: **Axiom will create a new `.axiom2` Project. Your original file will not be changed.**

The review groups outcomes by creator meaning:

- **Preserved:** content and stable identity retained;
- **Updated:** content translated to the current Project structure;
- **Needs review:** ambiguous references, replaced features, unknown components or unavailable capabilities;
- **Not carried forward:** reproducible caches, generated output or unsupported transient state.

Every item has an owner link to Game, Scene, Asset or Data and, when available, the stable source and result IDs. Technical conversion steps stay behind **Copy migration diagnostic**. The creator chooses a new `.axiom2` destination after review; Axiom never offers Save over the `.axiom` source. If migration cannot safely complete, the legacy source remains unchanged and the creator may open an inspectable read-only view only when it cannot be mistaken for editable authority.

The first successful open shows a one-time summary: **Your game content is now in an Axiom Project. Review 3 items before Play or Build.** Actions are **Go to Project Home**, **Review migration items**, and **Save Project**.

## Save Project and Save a Copy

**Save Project** publishes a canonical `.axiom2` source copy. When Axiom has a still-valid writable location, it uses it after a concise review if content or permissions changed. Otherwise it opens the system destination picker; download fallback is labelled **Save to Downloads**. The button never silently writes legacy `.axiom`.

Before publication Axiom validates current domain roots, referenced blobs, capability locks and source closure. The save sheet shows plain outcomes, not internals:

- **Ready to save**;
- **Save with warnings** — source remains complete but review is recommended;
- **Cannot save a complete Project** — blocking missing/damaged source or conflicting authority, with **Review Problems**;
- **Source changed during review** — **Refresh review** rather than automatic retry.

Progress uses named stages: **Checking Project → Preparing source → Writing source → Verifying saved copy**. Cancellation is available only before publication becomes authoritative. Closing the sheet never hides an ongoing Task. Success records destination class, Project ID, revision and time in History without exposing a path in ordinary shared diagnostics.

**Save a Copy** writes the same complete source under a new name/location but does not silently change Project ID. Its review states whether the copy becomes the active source location. A separate **Duplicate as New Project** command generates a new Project ID and previews every Project-bound identity consequence; it is not an alias for Save a Copy.

## Autosave and conflicts

Autosave protects accepted authored commands in local recovery storage. It does not commit open form drafts, silently apply Play changes, resolve conflicts, or update the portable source file. The top bar shows only exceptions; Project Home shows full freshness.

When another window owns editing, this window enters **Read-only** before presenting any mutation as accepted. A persistent banner says **This Project is being edited in another Axiom window** with **Switch to editing window** when supported, **Check again**, and **Save a Copy**. Controls remain visible with disabled reasons; browsing, Copy ID, Problems and safe export remain available. A takeover is never automatic. After the other editor closes, **Make this window editable** performs a fresh authority and revision check.

If external source has changed, show a three-way creator review only when Axiom has reliable common ancestry:

- **Keep Axiom version**;
- **Open changed source instead**;
- **Review differences** and apply explicit domain-owned repairs.

Never merge by name, array position or timestamp. Ambiguous identity conflicts become Problems. No choice overwrites either recoverable version until reviewed publication succeeds.

## Backups and Recovery

The recovery page is a timeline of meaningful candidates, not storage generations:

- **Current local recovery — Today 10:42 — revision 318 — complete**;
- **Previous local recovery — Today 10:39 — revision 314 — complete**;
- **Portable source — Today 09:16 — revision 287**;
- user-created backup copies, where Axiom can still access them.

Each candidate shows Project name/ID, time, revision, four-domain summary, capability-lock status and source-health result. Actions are **Preview**, **Open as read-only**, **Restore as active Project**, and **Save a Copy** where safe.

Preview computes a non-mutating comparison grouped by Game, Scene, Asset and Data: additions, changes, removals, missing blobs, unresolved references, capability differences and newer-work loss. Restore requires typing or confirming the Project name only when it would replace newer accepted work; the safer default is **Restore and keep current as a copy**. Restoration creates a new current revision and receipt instead of erasing history.

If the newest recovery is damaged, say **The newest recovery copy could not be verified. Axiom found an earlier complete copy from 10:39.** Offer preview; do not silently continue as if nothing happened. A quarantined command suffix is described as **7 later changes could not be safely replayed** with owner/resource links where trustworthy. Raw command payloads and exception text stay out of the creator view.

## Missing or damaged blobs

Binary content is communicated as **source files/content**, not blobs. Open classifies each issue:

- **Missing source content:** expected bytes are absent;
- **Damaged source content:** bytes do not match the Project's recorded content;
- **Unavailable external source:** original import path cannot currently be accessed, but embedded Project content is intact;
- **Derived content can be rebuilt:** thumbnails, caches or products are absent but authoritative inputs exist.

The repair page groups by Asset and downstream use, always showing Asset ID. Actions can include **Locate matching file**, **Use verified Project copy**, **Rebuild derived content**, **Replace through reference review**, or **Keep Project read-only**. A chosen replacement must match expected identity/content rules or enter the normal Asset reimport/replace review. Axiom never creates placeholder bytes, drops references or declares the Project healthy just to allow Build.

## Capability requirements and locks

Project Home separates:

- **Capabilities in this Project** — exact adopted releases, summarized by creator feature;
- **Capability requirements** — game outcomes still blocked or using an approved bounded fallback.

The common card says, for example, **Advanced crowd avoidance is not available; Play uses simple paths.** It shows affected Game/Scene resources, limitations, status and **Review requirement**. Contract IDs, release versions and evidence are available under Details/Copy diagnostic, not as the main label.

Missing, incompatible, suspended or revoked locked capabilities affect readiness with an exact next action. Approval or publication elsewhere never changes this Project and never retries the originating command. After explicit adoption, Project Home says **Ready for review** and links to the originating requirement's fresh **Review and Retry** flow.

## Readiness and Problems

Project readiness is a projection, never a single vague health score. Project Home shows:

- **Source safety** — can work be recovered and saved completely?
- **Play readiness** — entry Game/start Scene, references, required runtime capabilities;
- **Build readiness** — complete closure, licenses, target support and exact capability lock;
- **Migration review** — unresolved translated or unknown content;
- **Domain attention** — grouped Game, Scene, Asset and Data findings.

Blocking/warning/info counts link to the shared Problems drawer with Project scope. Every Problem has plain description, owner, stable resource ID when known, and only truthful **Focus**, **Open owner**, **Repair**, or **Copy diagnostic** actions. Project Home never embeds a second competing error system.

## Source Project versus standalone build

Use two visually and verbally distinct cards:

- **Project source (`.axiom2`)** — editable Game, Scene, Asset and Data plus exact capability locks and recovery authority.
- **Standalone game** — generated output for players; runs without Axiom and cannot be reopened as Project source.

The Build page repeats: **Choose a folder for the standalone game. Keep your `.axiom2` Project source separately.** A build destination cannot be the source file. “Export Project” is not used for standalone output. Project Home records the last verified build with target, Project revision and date, and marks it **Older than current Project** after authored changes.

## Operation and failure patterns

Every consequential operation follows: **Inspect → Review → Confirm → Progress → Verify → Receipt**. UI and agents call the same validated command boundary. Busy states disable duplicate submission but keep Cancel, Problems and status reachable. Unknown outcomes offer **Check outcome**, never blind retry.

Plain-language failure patterns:

- `We couldn't open this Project. Your current Project is unchanged.`
- `The saved copy could not be verified. Your previous copy is still available.`
- `Axiom lost permission to this location. Choose another location to save a complete copy.`
- `This Project changed while you were reviewing it. Refresh the review before continuing.`
- `Some source content is missing. The Project is open read-only until you review 4 Assets.`

Error details persist in Problems/History; a toast is never their only home.

## Responsive and accessible behavior

- Semantic order: Project identity and safety, primary actions, Continue cards, readiness, source/recovery, capabilities, recent work.
- At 320 CSS px or 400% zoom, cards become one column; source state and primary Save remain above domain summaries. No page-level horizontal scroll.
- At narrow widths, Project operations become a full-screen route rather than nested dialogs. Destructive confirmations never rely on hover.
- All controls are keyboard operable. Initial focus lands on the sheet heading; focus returns to the invoking control. Escape closes only before a consequential operation begins.
- Use `aria-live="polite"` for progress stages and success, assertive announcements only for loss-of-editability or a blocking failure. Do not repeatedly announce autosave success.
- Progress has text and determinate value when measurable. Reduced motion removes animated spinners in favour of static state plus text.
- Status never relies on colour or icon alone. Touch targets are at least 44 by 44 CSS pixels.
- Recovery comparisons, domain summaries and capability differences have structured list/table alternatives; no chart or visual diff is the sole interface.
- Disabled actions remain discoverable with an adjacent reason and next action. Read-only never removes content or IDs from assistive technology.
- Dates use creator locale and include an unambiguous full value on focus. Project/Asset/Data IDs preserve left-to-right reading in RTL layouts.

## Required states and empty cases

Project Home needs designed states for loading, empty new Project, healthy work in progress, unsaved portable copy, local autosave unavailable, read-only other-window ownership, changed external source, migration review, missing/damaged content, recovery available, unsupported future version, capability mismatch, Play blocked, Build blocked, operation progress, cancellation, verified success and unknown outcome.

An empty Project is not an error. It shows the four domain entry actions and says what each creates. An unsupported future version never invites migration or Save; it offers **Open read-only if compatible**, **Copy diagnostic**, and guidance to use a compatible Axiom version.

## Acceptance journeys

R1 creator acceptance should prove at least:

1. Create Empty and template Projects, preserve stable Project ID across rename/Save/Open, and distinguish Duplicate as New Project.
2. Protect a modified current Project before New/Open; inject failure and prove the prior Project remains authoritative.
3. Open complete `.axiom2` source from picker, drag/drop and Recent; lose/regrant permission; fall back to Downloads truthfully.
4. Inspect and migrate legacy `.axiom` without modifying it; review preserved/updated/unresolved content; save only `.axiom2`.
5. Autosave, close/crash/reopen and recover accepted changes; prove open drafts and Play changes are not misrepresented as saved.
6. Run two-window ownership, denied takeover, stale-owner recovery and changed-revision recheck with clear read-only behavior.
7. Damage newest local recovery and restore the prior verified copy; quarantine later commands and keep their loss visible.
8. Open missing/damaged source content, locate a matching Asset source by Asset ID, reject a mismatched replacement, rebuild only derived content and retain blockers.
9. Show exact capability locks and an unresolved requirement/fallback through Save/Open; approve elsewhere without Project change; adopt and require fresh Review and Retry.
10. Exercise healthy, warning and blocking readiness; Focus each Problem into its Game/Scene/Asset/Data owner and return to Project Home.
11. Save Project source and build standalone into distinct destinations; prove standalone has no editor dependency and cannot masquerade as editable source.
12. Cancel before publication, inject failure after writing but before verification, reconcile unknown outcome, and preserve the prior authoritative copy.
13. Complete all journeys keyboard-only and with a screen reader at desktop, 320 px, 200% and 400% zoom, high contrast, reduced motion and RTL.

## Implementation order

1. Extract Project identity/source state into the shared top bar and Project Home read model.
2. Add non-mutating New/Open inspection and protect-current-work review.
3. Add canonical Save/Save a Copy progress, verification and History receipts.
4. Replace generation language with Backups & Recovery candidates and domain comparisons.
5. Add migration review with strict single-write `.axiom2` behavior.
6. Add missing/damaged content repair projections and read-only containment.
7. Add readiness, Problems and capability requirement/lock summaries.
8. Add recent Projects, permission recovery and two-window ownership UX.
9. Complete responsive/accessibility/browser journeys and archive the legacy toolbar only after parity.

## Completion boundary

This UX slice is complete only when Project Home is the single understandable coordinator for identity, source safety, readiness, recovery and recent work; New/Open/Save/Migrate/Restore use reviewed, failure-atomic commands and immutable receipts; `.axiom2` is the sole writable portable authority; stable Project ID survives rename and ordinary copying; Game/Scene/Asset/Data remain the only authoring workspaces; missing/damaged content and capability states cannot be hidden to obtain Play or Build; source and standalone output cannot be confused; read-only/conflict states preserve safe inspection; and the full acceptance journeys pass across supported browsers and accessibility configurations.
