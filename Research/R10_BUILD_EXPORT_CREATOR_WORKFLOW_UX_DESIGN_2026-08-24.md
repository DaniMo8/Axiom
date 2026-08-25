# R10 Build & Export creator workflow UX design

Date: 2026-08-24  
Role: senior UX/UI review  
Status: recovery-safe design only; not implementation, approval, or lifecycle evidence

## Decision

Axiom should expose **Project Settings** and **Build & Export** as two related,
non-technical Project surfaces. Project Settings defines durable intent. Build &
Export reviews a revision-fenced build plan, creates disposable runnable output,
and optionally creates a separate reopenable `.axiom2` source package. It must
never imply that generated output is authored truth or that an output directory
can be reopened for editing.

The primary creator journey is:

> Check readiness → choose where it runs → review contents and size → choose an
> output location → Build → test the result → copy or open the receipt

Advanced settings remain available, but the first successful build should not
require understanding IR, capability locks, hashing, caches, SRI, CSP, or
transaction journals. Those facts remain inspectable under **Technical details**
and in the machine-readable receipt for agents.

## Existing-state audit

The current repository proves useful foundations but not a complete creator
surface:

- AX-PRJ-158–160 compile canonical data-only IR from reachable authored
  documents and exact approved capability pins.
- AX-PRJ-161 provides a deterministic offline single-file HTML foundation with
  an accessible ready marker, restrictive CSP, no editor dependency, and a
  hash-bearing receipt.
- DIRBUILD01 experimentally composes a deterministic directory package with
  content hashes, integrity, licenses, report, and explicit source-package
  separation. Its transactional writer, cancellation, cache/quota policy,
  browser smoke, and source reopen remain unimplemented, and it is not approved.
- `.axiom2` is the only writable portable Project authority. Generated output,
  caches, reports, and thumbnails are derivatives.
- Existing documentation correctly warns that the root Axiom standalone page is
  not proof of an independently exported user game.

Therefore the UI must not label the R10 exporter generally available until its
selected target and runtime gates are actually supported. Unsupported choices
remain visible with plain-language reasons; they are not silently hidden or
mapped to a different target.

## Information architecture

### Project Settings

Project Settings appears under the Project switcher and command palette, not as
a fifth authoring workspace. It contains durable Project intent only:

1. **General** — game name, publisher, version, icon, default language.
2. **Starting point** — entry Game and start Scene, shown with full typed IDs and
   Copy ID.
3. **Window & display** — initial size, resizing, fullscreen availability,
   orientation, presentation scaling, and accessibility-safe defaults.
4. **Input & accessibility** — required actions, remapping policy, captions,
   reduced-motion support, contrast theme behavior, and initial focus policy.
5. **Saving & privacy** — local save slots, data retention, exportable save-data
   policy, network policy, and offline requirement.
6. **Build defaults** — preferred target, build profile, default output folder,
   source-package default, and license-report inclusion.
7. **Capabilities** — exact approved capability pins and compatibility status.
   This is readable by default; changes go through the governed adoption flow.

Each section uses ordinary language, inline examples, and a one-sentence impact
summary. Settings with runtime or accessibility consequences show the consequence
beside the control, not in a tooltip. Save is explicit and returns a Project
revision receipt. Closing with unapplied edits invokes Save / Discard / Keep
editing.

### Build & Export

Build & Export is a Project-level task surface with a stable left-to-right mental
model rather than a dense engine inspector:

1. **Readiness**
2. **Target**
3. **Contents**
4. **Destination**
5. **Build**
6. **Results**

On wide screens, the first four sections form a scrollable main column and a
sticky summary card occupies the right side. At 320 CSS px or 400% zoom, the
summary becomes a final in-flow section. Logical reading order never depends on
the visual columns.

## Readiness experience

The top of the page answers one question: **Can I build this game now?**

The readiness card shows one of four states:

- **Ready** — all selected-target blockers pass.
- **Ready with warnings** — the game can run, with named limitations.
- **Checking** — progress is determinate when counts are known; otherwise the
  state is announced without fake percentage movement.
- **Action needed** — build is unavailable and every blocker has a next action.

Checks are grouped by creator meaning:

- Starting point
- Game and Scene validity
- Assets and Data
- Approved capabilities
- Licenses and distribution rights
- Target compatibility
- Size and performance budgets
- Offline, accessibility, input, audio, save/load, and graphics recovery smoke
  requirements
- Output location and available space

Each problem row contains severity, plain-language summary, affected resource
name and full typed ID, **Locate**, **Fix** when a governed fix exists, **Copy
diagnostic**, and technical details. A warning can be acknowledged only when the
contract declares it waivable; blockers cannot be converted into warnings in the
UI. The Problems surface and readiness card show the same stable diagnostic IDs.

Readiness is target-specific and revision-fenced. Changing the target, profile,
source Project revision, capability lock, or relevant destination facts makes the
old result visibly stale and schedules a new preview. Build never consumes a
stale green check.

## Target selection

Present targets as descriptive radio cards:

- **Web folder** — recommended default; an `index.html` plus hashed supporting
  files, suitable for local testing and web hosting.
- **Single HTML file** — easiest to share when the verified byte budget and
  runtime feature set permit it.
- Future platform targets may appear only with their accurate availability and
  requirements; no generic “Desktop” option should promise a native package that
  Axiom cannot produce.

Each card shows:

- Runs offline / requires hosting / platform limitations
- Estimated download and installed size
- Save-data behavior
- Input, audio, graphics, and accessibility support status
- Whether network access is used
- Why the option is unavailable, if applicable

The target ID is shown in technical details and copied in the plan receipt. The
creator does not type a target identifier.

### Profiles

Profiles are **Development**, **Release**, and optional named Project profiles.

- Development favors fast iteration and readable diagnostics.
- Release enables the full required checks and distributable optimizations.
- A named profile is durable Project intent with a stable typed ID.

Profiles may select policy, never bypass approval, license, integrity,
accessibility, or portability rules. Switching profile refreshes the preview and
never starts a build.

## Contents review

Contents summarizes the exact reachability closure before writing:

- Scenes
- Assets, including derived products
- Data documents and localization
- Approved capabilities
- Runtime files
- Licenses

The default view is a compact count-and-size summary. **Review contents** opens a
searchable, virtualized table with type, name, full stable ID, source size,
estimated output size, inclusion reason, validation state, and license. A
resource can be located in its owner workspace. Exclusion controls appear only
for truly optional content and rerun closure validation; creators cannot manually
exclude required dependencies.

The size panel distinguishes **download size estimate**, **unpacked output**, and
**temporary space needed**. Estimates are labelled estimates until a plan has
exact bytes. The panel identifies the largest contributors and offers Locate,
not destructive one-click optimization.

## Runnable output and editable source are separate

The Destination section has two visually separate cards:

### Runnable game

- Required destination picker.
- Shows the exact proposed folder or filename.
- Warns when the destination contains unrelated files or is unsafe.
- Never writes directly over the last valid output. It stages, verifies, then
  atomically replaces the owned prior build or publishes to a new destination.
- **Open after build** and **Run offline test after build** are independent
  checkboxes whose support is explicit.

### Editable source copy

- Optional **Also create an editable source package** checkbox.
- Output is a separate `.axiom2` file with its own destination and receipt.
- Helper text: “This is the file you can reopen in Axiom. Your runnable game
  cannot be used as an editable Project.”
- The package is verified before the UI offers **Open source copy**.
- Creating a source copy does not make caches, previews, build artifacts, editor
  preferences, candidate code, or runtime state authoritative.

The two destinations cannot resolve to the same file or an overlapping owned
directory. A source package is not nested in runnable output by default, avoiding
accidental publication of editable sources. If the creator explicitly selects a
publicly served location, Axiom shows a privacy warning and requires a reviewed
confirmation through the shared command boundary.

## Build action and consequential review

The sticky summary shows target, profile, source revision, destination, estimated
size, warnings, and source-package choice. Its primary action is **Review build**
until a fresh plan exists, then **Build game**.

Review build is non-mutating. It returns a plan ID, plan hash, source Project ID
and revision, capability-lock hash, target/profile IDs, closure digest,
destination identity, estimated/exact byte facts, diagnostics, cache decision,
required free space, overwrite policy, and expiry/staleness facts.

If existing owned output will be replaced, the final review says exactly what is
replaced and that the previous valid build remains available if publication
fails. Unrelated existing files block publication; Axiom must not offer “delete
everything and continue.”

## Progress, cancellation, and interruption

During a build the configuration is read-only but remains inspectable. Progress
is expressed as named stages:

1. Rechecking Project and destination
2. Compiling the game
3. Packaging files
4. Verifying integrity and licenses
5. Writing staged output
6. Testing offline startup
7. Publishing output
8. Verifying editable source copy, when selected

Show completed/current/pending stages, current item when useful, byte progress,
elapsed time, and an honest remaining-time estimate only when there is enough
evidence. Screen readers receive throttled meaningful stage announcements rather
than every percentage change.

**Cancel build** is always keyboard reachable. Cancellation requests cancellation
and changes the action to **Cancelling…**; it does not claim success until workers
and writers acknowledge. The result states whether no output was published or a
previous valid build remains. Cancellation during the final atomic publication
boundary may complete publication and return “completed before cancellation”; it
must never leave a mixed directory.

Closing Axiom or losing the renderer must not orphan ambiguous output. On reopen,
the Results surface reconciles the durable operation ID and reports Completed,
Cancelled, Failed safely, or Recovery needed. **Retry** always creates a fresh
preview against current revisions; it never replays an old consequential plan.

## Cache, quota, storage, and offline diagnostics

Cache is a performance aid, not a checkbox promising correctness. The creator
sees:

- Reused verified products and time/bytes saved
- Rebuilt stale or incompatible products and why
- Cache size and **Manage cache**
- An explicit **Rebuild without cache** advanced action that creates a new plan
- Cache corruption as a recoverable warning that triggers verified rebuild, not
  silent trust

Manage cache shows category, size, last use, and safe reclaim estimate. Clearing
cache states that authored Projects and prior published builds are unaffected and
uses a separate reviewed command receipt.

Storage diagnostics distinguish:

- Destination free-space shortage
- Temporary staging-space shortage
- Browser storage quota
- Source-package write denial
- File permission/read-only errors
- File-name/path-length or case-collision errors
- Interrupted or unavailable destination

Each message includes required, available, and safely reclaimable bytes when
known. Unknown capacity is labelled unknown. Axiom never recommends clearing
unrelated user files.

Offline diagnostics report both **package policy** and **observed smoke result**:

- No implicit network dependency in compiled closure
- CSP/network policy
- Offline boot result
- Missing lazy resources
- service-worker/cache behavior where applicable
- save/load behavior in the chosen target

“Designed for offline use” is not shown as “Offline test passed.” The latter
requires the real selected output to boot in the supported browser/runtime smoke
environment.

## Results and receipts

Success is a Results page, not a disappearing toast. It shows:

- **Game built successfully**
- Target, profile, source Project revision, completed time, duration, and output
  size
- Exact destination
- Integrity and offline-test status
- Warning summary
- **Open game**, **Open folder**, **Copy path**, **Copy build receipt**, and
  **Build again**
- Separate editable-source result with **Open source copy**, **Show in folder**,
  and **Copy source receipt**

The build receipt is immutable and binds the operation/plan, exact source and
capability revisions, target/profile, closure, every output hash and byte count,
license/report hashes, integrity result, diagnostics disposition, cache hits,
writer/publication result, smoke-test result, and prior-output retention or
replacement. The source receipt independently binds exact `.axiom2` bytes and
successful reopen verification. A combined UI summary may link both receipt IDs
but must not blur their authorities.

Failure uses “Build not published” when staging or verification failed and “Last
valid build kept” when applicable. It shows the failed stage, human explanation,
safe next action, diagnostic ID, technical details, and Copy diagnostic. Partial
staging paths are not offered as runnable output. **Try again** always means
re-preview; its label is **Review and try again** when anything material changed.

Results persist in a bounded Project build history containing status, target,
source revision, destination display label, receipt ID, and Locate/Copy actions.
History is an audit projection, not authored game state. Missing external output
is displayed as Missing; it is never silently regenerated.

## One shared command model for UI and agents

The visible UI and agents must use the same validated commands, availability,
preview objects, diagnostics, cancellation semantics, reconciliation, and
receipts. Names below describe the required product boundary, not approved API
claims:

| Intent | Shared command behavior | UI expression |
|---|---|---|
| Read settings | immutable Project-settings query | Project Settings sections |
| Preview settings change | revision-fenced validation and effects | inline change summary |
| Commit settings | atomic `.axiom2` Project command and receipt | Save settings |
| Check readiness | target/profile-specific immutable query | Readiness card |
| Preview build | pure revision-fenced plan; no write | Review build |
| Start build | one-use reviewed plan and durable operation ID | Build game |
| Read progress | immutable operation snapshot/subscription | stage progress |
| Request cancellation | idempotent cancellation intent | Cancel build |
| Reconcile outcome | read durable outcome; never execute | reopened Results |
| Read result | immutable build/source receipts | Results and history |
| Clear cache | previewed, scoped, recoverable cache command | Manage cache |
| Verify/open source | verify-first package read | Open source copy |

Agents supply stable typed IDs and exact plan/revision tokens, never UI labels or
paths inferred from display text. UI adapters never mutate stores directly.
Availability returns an enabled state or a readable reason. Commands validate
ordinary owned inputs, reject accessors/foreign prototypes where required, own
all bytes before asynchronous work, and produce the same canonical error codes
for UI and agents.

No command may:

- build from unsaved DOM state;
- resolve “latest approved” in place of exact Project capability pins;
- write candidate or editor code into output;
- treat a cache hit as integrity proof;
- reuse a preview after source, destination, policy, or capability drift;
- auto-retry after approval, adoption, cancellation, or recovery;
- claim a runnable directory is reopenable source;
- expose a temporary staging directory as success.

## Accessibility requirements

- All controls use native semantics or equivalent fully tested behavior.
- The page has one logical H1 and section headings; cards are not fake buttons.
- Full operation is possible by keyboard, including destination selection,
  diagnostics, review, cancellation, and receipt copying.
- Focus moves to the readiness summary after a check, the first blocking issue
  after failed review, the progress heading when a build starts, and the result
  heading on terminal outcome. User focus is not stolen during background updates.
- Error summaries link to exact fields and resources.
- Status does not rely on color, icons, animation, or position alone.
- Reduced motion disables celebratory/progress animation without disabling status.
- Progress announcements are stage-based and throttled.
- Technical hash strings wrap and remain copyable without widening the page.
- Disabled actions expose a persistent readable reason and remain discoverable.
- Target cards, tables, dialogs, and history are verified at 320 CSS px, 400%
  zoom, high contrast, reduced motion, keyboard-only, and representative screen
  readers.
- Building never unexpectedly starts audio, fullscreen, pointer lock, or a new
  browser window. Opening/running output is a separate explicit action.

## Quality-of-life details

- Remember the last successful target/profile per Project, not globally.
- Suggest a sanitized output name from game name and version, while showing the
  exact resulting path before build.
- Keep Build & Export usable while Problems contains non-build-related messages;
  readiness filters to relevant issues with a link to all Problems.
- Copy buttons acknowledge exactly what was copied: path, diagnostic ID, resource
  ID, plan ID, or receipt ID.
- Provide **Compare with last successful build** for source revision, file/size,
  license, capability, and warning differences.
- Provide **Reveal largest files** and **Locate unused authored resources**, but
  never imply unreachable content was deleted from the Project.
- Allow a creator to leave the page during compilation and show compact global
  progress. Only one conflicting publication to the same owned destination may
  proceed.
- Preserve recent successful settings after a failed build, but do not silently
  preserve stale reviewed tokens.
- Use local date/time for presentation and exact UTC in technical receipts.

## Required failure vocabulary

Messages should use stable codes plus creator wording. Representative categories:

- `build.project.changed` — “The Project changed after review. Review the build
  again.”
- `build.capability.unavailable` — “This Project uses a capability that is not
  approved and available for this build.”
- `build.content.invalid` — “Some game content needs attention before it can be
  included.”
- `build.license.blocked` — “Distribution rights are missing or incompatible.”
- `build.destination.unsafe` — “This location contains files Axiom does not own.”
- `build.storage.insufficient` — “The build needs … more free space.”
- `build.destination.unavailable` — “The selected location is no longer
  available.”
- `build.integrity.failed` — “The staged game did not match its integrity
  manifest. Nothing was published.”
- `build.offline.failed` — “The game was packaged, but its required offline test
  failed.” Whether publication is allowed must be target/profile policy, never an
  ad-hoc UI choice.
- `build.cancelled` — “The build was cancelled. The previous valid build was
  kept.”
- `build.outcome.uncertain` — “Axiom must check whether the build finished before
  another build can use this destination.”
- `source.verify.failed` — “The editable source copy could not be verified and
  was not offered for reopening.”

Raw exceptions, stack traces, and internal paths remain under Technical details.
The first sentence always states creator impact.

## Validation and acceptance evidence required before completion

This surface is not complete until executable evidence proves:

1. UI/agent parity for settings, preview, start, cancel, reconcile, cache, and
   receipt queries.
2. Exact `.axiom2` Save/Open and independently verified optional source copy.
3. Reachability, capability, license, size, target, cache, quota, and destination
   diagnostics with stale-fence and hostility cases.
4. Cancellation and injected failure at every compile/hash/write/verify/publish
   boundary, preserving either exact prior output or exact verified next output.
5. Process interruption and restart reconciliation without duplicate publication.
6. Byte-identical repeated builds from equal authority; bounded expected changes
   from authored edits.
7. No editor, workspace, storage-owner, candidate, cache-authority, or implicit
   network dependency in output.
8. Real offline browser/runtime boot plus input, audio, save/load, WebGL recovery,
   accessibility, and target-specific smoke.
9. Source/output destination collision, traversal, Unicode/case collision,
   permissions, disappearing volumes, insufficient temporary/destination space,
   browser quota, corrupt cache, corrupt staging, and unrelated-file cases.
10. Accessible keyboard and screen-reader journeys at responsive/reflow sizes,
    including cancellation and all failure dialogs.
11. Honest history and receipt disclosure, including missing external files,
    retained prior output, and independently distinct build/source receipts.
12. Performance budgets for readiness, preview, progress projection, cancellation
    acknowledgement, cache query, deterministic compilation, verification, and UI
    responsiveness on representative small and large Projects.

## Recommended implementation sequence after governed recovery

1. Discover approved Project settings/readiness/build operations and record exact
   composition gaps.
2. Contract the smallest shared non-DOM query/command family: settings session,
   readiness/plan, durable job, transactional writer, outcome reconciliation,
   cache management, and source-copy verification.
3. Keep deterministic directory composition separate from side-effecting writer
   and platform destination adapters.
4. Implement the creator UI only as an adapter over those commands.
5. Add interruption, quota, cancellation, rollback, and hostility experiments
   before production adoption.
6. Independently verify performance and all applicable approval gates; do not
   weaken the retained DIRBUILD01 50 ms contract to fit an implementation.
7. Approve, publish, and adopt exact capabilities into a portable Project lock.
8. Run the complete golden Project corpus and real-browser target matrix.

The outcome should feel like exporting a finished game, not operating a build
server: one clear readiness answer, one reviewed consequential action, honest
progress, safe failure, and two unmistakably separate products—something players
run and something creators can reopen.
