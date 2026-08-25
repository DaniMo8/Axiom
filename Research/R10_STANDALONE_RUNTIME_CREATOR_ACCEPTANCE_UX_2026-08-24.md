# R10 standalone runtime creator acceptance UX

Date: 2026-08-24  
Role: creator/runtime acceptance design  
Status: recovery-safe design only; not implementation, approval, publication, or adoption evidence

## Decision

Axiom must distinguish **a package that was written correctly** from **a game that
was proved playable**. A successful hash, deterministic rebuild, or offline-ready
marker does not prove first frame, input, audio, saving, graphics recovery, or a
genre's win/lose loop. Build & Export therefore exposes three independently
derived results:

1. **Build integrity** — the selected source revision compiled and published
   without mixed or missing bytes.
2. **Runtime readiness** — every reachable authored kind has an approved compiler,
   materializer, runtime consumer, target implementation, and fallback disposition.
3. **Playable acceptance** — the committed output completed target-specific smoke
   journeys in a real runtime.

Only all three passing permits **Playable build verified**. Anything less receives
an exact, persistent label such as **Package verified; gameplay not tested** or
**Build blocked: Camera behavior has no Web runtime materializer**.

The creator should understand the next action without knowing about IR, closure
graphs, WebGL contexts, or capability evidence. Those exact facts remain available
under Technical details and in agent-readable receipts.

## Evidence found and present limitation

The repository already proves useful foundations:

- `AXGAMEIR1` is canonical, data-only, revision-bound, capability-pinned, and
  includes reachable authored documents only.
- `AX-PRJ-161` emits deterministic CSP-restricted single-file HTML, embeds verified
  IR, forbids network connections, excludes editor modules, and publishes an
  accessible `__AX_GAME_READY__` marker.
- Golden projects cover empty, FPS, strategy, RPG, bowling, terrain, animation,
  and Blender carrier families; corrupt bundles prove several read boundaries.
- Approved components exist for semantic input maps, local save profiles,
  localization, runtime launch/forks, WebGL acquisition and GPU resources.

The current standalone page renders “Game ready”, document count, and entry IDs.
It does not lower documents into complete runtime systems, create a first rendered
frame, run a game loop, bind player input, unlock audio, persist/migrate saves,
recover a lost WebGL context, or execute genre behavior. Existing golden hashes
prove deterministic carrier output, not a playable genre corpus. The UI and build
receipt must preserve this distinction until production evidence closes it.

## What the creator sees

### Readiness summary

The top card answers **Will this exact game work on this target?** and presents:

- **Playable build verified** — integrity and every required runtime journey pass.
- **Playable with limitations** — all required journeys pass using named,
  contract-approved fallbacks or waived optional behavior.
- **Package verified; gameplay not tested** — bytes are valid, but real-runtime
  acceptance is absent or stale.
- **Action needed** — one or more reachable requirements cannot run.
- **Test failed** — the output launched but a required journey failed.

The card always names target, profile, Project revision, capability-lock revision,
test environment, and freshness. A source, target, build-profile, compiler,
materializer, runtime, browser, or test-policy change makes the result stale.

The compact view shows categories rather than implementation terms:

- Starting and loading
- Scenes and gameplay
- Visuals
- Controls
- Sound and captions
- Saving
- Languages and layout
- Accessibility
- Performance and stability
- Offline behavior

Each row expands to exact stable resource IDs, requirement/capability IDs, affected
targets, fallback, limitations, evidence time, **Locate**, **Fix**, **Request
capability**, **Retest**, and **Copy diagnostic**. Retest creates a fresh preview;
it never replays an old build or acceptance plan.

### Reachable-content review

**Review runtime contents** is a searchable tree from entry Game to start Scene and
all transitively reachable Scenes, Assets, Data, approved capabilities, compiled
products, and runtime modules. Every row states:

- why it is included and which stable reference reaches it;
- authored source ID and revision;
- compiler and output product status;
- materializer/runtime consumer and target status;
- fallback and its visible consequence;
- output file/product ID and size;
- license and localization/accessibility dependencies.

Unreachable authored content appears only in a separate **Not included** view. It
is not presented as deleted, broken, or an optimization win without evidence.
Creators cannot manually exclude a required reachable dependency.

### Missing implementation language

Do not show only “missing compiler”. Translate the failed seam:

> **Enemy patrol cannot run on Web**  
> The AI Patrol document is used by `Guard Hallway` in Scene
> `scene:…`, but this target has no approved runtime conversion for it. Your Project
> is unchanged. Request the reusable capability, replace the behavior, or choose an
> approved fallback.

The technical disclosure names authored kind/version, compiler contract,
materializer contract, runtime consumer, target adapter, and exact absent or
incompatible pin. Candidate code never counts as available. Approval without
Project adoption also remains unavailable.

### Fallback review

Fallbacks are first-class readiness facts, never silent substitutions. Each shows:

- requested behavior;
- fallback behavior in player terms;
- affected resources and targets;
- lost quality, fidelity, accessibility, performance, or persistence;
- whether it is automatic by Project policy or requires reviewed selection;
- whether it is acceptable for Development only or also Release;
- the capability request that can remove the limitation.

Examples include static lighting instead of a dynamic bake product, placeholder
material instead of an unsupported shader, keyboard-only controls when a target
lacks gamepad support, or no persistence when storage is unavailable. A fallback
that changes required game semantics remains a blocker rather than a warning.

## Runtime launch states

The standalone player uses one accessible state machine whose visual and
assistive representations share exact status codes:

1. **Starting** — runtime shell and integrity metadata are available; no fake
   percentage.
2. **Loading game** — count/bytes are determinate where known; current category is
   announced at a throttled cadence.
3. **Preparing scene** — systems and products materialize without showing raw IDs
   unless Technical details is opened.
4. **Ready to begin** — used when audio, fullscreen, pointer lock, or another
   browser permission needs a user gesture; one clear **Start game** action.
5. **Running** — reached only after one presented first frame, required systems
   active, and input focus established.
6. **Paused or suspended** — distinguishes player pause, hidden page, controller
   disconnect, and recoverable graphics loss.
7. **Could not start / stopped safely** — preserves a readable recovery surface
   even when canvas rendering fails.

The acceptance receipt records separate timestamps for shell visible, integrity
verified, first meaningful loading feedback, first presented frame, input ready,
audio ready/declined, and gameplay ready. “Loaded” cannot be inferred from DOM
creation or IR parsing.

### Loading and first-frame contract

- A readable title and status appear before large resources begin.
- Progress never stalls silently; after a target-calibrated threshold it names the
  current stage and offers Technical details.
- First frame is a presented frame from the authored start Scene, not a cleared
  canvas, splash image, editor thumbnail, or hidden render.
- A loading screen remains keyboard and screen-reader operable at 320 CSS px and
  400% zoom.
- Reduced motion disables animated loaders and transitions without hiding status.
- A failed resource names the player-safe consequence and exact diagnostic; raw
  paths, stack traces, Data values, tokens, and source content are excluded from
  the default surface and support package.

## Runtime requirements by category

### Input and remapping

Readiness enumerates every required semantic action, at least one usable binding
per supported input mode, conflicts, reserved browser/platform combinations,
focus/pointer-lock requirements, and an accessible alternative to gesture-only
input. The player can open **Controls** before starting, operate it by keyboard,
restore defaults, detect conflicts before commit, and confirm exact changed
actions. Remaps persist separately from authored defaults, are versioned, and
survive a compatible game update. Device disconnect pauses or offers another
binding where the game contract requires continuous control. Acceptance proves
keyboard, pointer where required, gamepad where claimed, remap-save-reload, and
focus-loss recovery.

### Audio unlock, captions, and failure

Audio never starts merely because Build opened output. When a user gesture is
required, **Start game** explains “Sound starts after you continue”; it does not
present silence as success. The player can start muted, change master/music/effects/
voice levels, and enable captions before sound. An unavailable output device,
decode failure, or suspended audio context produces a non-blocking visible status
when gameplay can remain valid and a blocker when audio is essential. Captions
use the selected locale, remain available when audio fails, identify speakers or
sound meaning where authored, and respect reduced motion. Acceptance proves
unlock, decline/mute, suspend/resume, device/decode failure, captions, and no
unexpected sound during automated smoke.

### Save/load and migration

The target card states whether saves are local to browser/profile/device, whether
private/incognito storage may be temporary, and how clearing site data affects
them. First save, overwrite, full/quota-denied, corrupt record, newer unsupported
schema, and migration failure preserve the last valid slot. A game update previews
and applies a complete version chain atomically; it never partially rewrites a
slot. The player sees **Save could not be updated; your previous save is still
available**, with Retry, Start new game (separate confirmation), and Copy diagnostic.
Acceptance proves create/load, restart persistence, every supported migration
step, unknown-field policy, corrupt isolation, quota failure, prior-save retention,
and downgrade/newer-schema behavior declared by the Project.

### WebGL loss, restoration, and fallback

WebGL unavailability before start shows a normal HTML recovery page with device/
browser guidance and any approved lower-quality or non-WebGL fallback. During play,
context loss suspends simulation at a defined safe boundary, stops input effects,
keeps the recovery UI usable, and announces **Graphics interrupted—trying to
restore**. Restoration recreates all GPU products from owned runtime sources,
resumes only after a valid frame, and prevents double application of elapsed time
or input. Timeout or repeated loss ends safely with Retry graphics, Reload game,
and Copy diagnostic. The system never claims restoration based only on a
`contextrestored` event. Acceptance injects loss during load and play, restoration
success, resource recreation failure, repeated loss, and unsupported WebGL2.

### Localization, RTL, and fonts

Readiness verifies every reachable message/caption key, argument contract, default
locale, selected target locales, fallback chain, plural/number/date formatting,
font glyph coverage, text expansion, and direction metadata. Missing translation
may fall back only according to Project policy and is visible in the report. RTL
uses logical layout and mirrors direction-sensitive navigation where appropriate,
not game-world movement, icons with semantic handedness, or authored art blindly.
Language can be selected before play and changed at runtime where claimed without
losing focus or game state. Acceptance covers default, non-default, missing-key,
pseudo-localized expansion, Arabic/Hebrew-style RTL, mixed-direction IDs/numbers,
captions, and a missing-glyph case.

### Accessibility

Runtime readiness is based on the game's declared accessibility contract rather
than generic HTML presence. Required journeys cover keyboard-only start and menus,
visible focus, readable status/error recovery, screen-reader names and live status,
captions, remappable controls, contrast, 320 px/400% reflow for shell/menus,
reduced motion, pause availability, touch targets where touch is claimed, and no
color/audio/motion-only required cue without an authored alternative. Canvas game
content must expose an equivalent navigable presentation for any interaction the
Project declares screen-reader operable; a labelled canvas alone is insufficient.

### Offline and target limitations

Offline is tested against the committed generation with network denied after a
clean install/launch, not inferred from CSP or intended policy. Readiness names
whether first launch works offline, whether a prior hosted install is required,
whether direct `file:` launch is supported, and which browser/storage restrictions
apply. If direct-file module/fetch paths do not pass, **Open game** starts the
approved local server or gives deterministic hosting/archive instructions; it
never opens a known-broken file and blames the browser. The smoke records every
request and fails on undeclared network, editor, source-package, absolute-path, or
development-server dependency.

### Performance and stability

Target/profile budgets include package/download bytes, peak load memory, shell
visible time, first feedback, first frame, gameplay ready, frame pacing, long
tasks, GPU allocation, audio underruns where observable, save latency, and recovery
time. Results show the calibrated device/browser lane and percentile, never a
single developer-machine duration as universal. A warning can be waived only if
the Project contract allows it; hard memory, integrity, or responsiveness limits
remain blockers. Acceptance includes cold and warm launches, low-end and reference
lanes, background/foreground, resize/DPI change, long session, scene transition,
and bounded teardown/restart.

### Crash diagnostics and privacy

A runtime failure always leaves an HTML-owned recovery surface outside the failed
canvas/game loop. It shows a short reference code, safe action, whether the last
save/output remains valid, and **Create support package**. Collection level is a
Project/user privacy ceiling, not permission to export. Export requires review of
the exact bounded fields and excludes source Project bytes, authored Data values,
raw user text, save payloads, filesystem paths, URLs with query data, secrets,
full stacks, and unrestricted logs by default. A package may contain build/runtime
receipt IDs, target/browser class, coarse device capability, stable diagnostic
codes, stage/timing summaries, capability pins, resource product hashes, and
redacted bounded event counts. It is saved locally; Axiom/game never transmits it
implicitly.

## Source and output separation inside the player

Runnable output contains compiled products and runtime metadata only. It contains
no `.axiom2`, source path, editor workspace/store, candidate, experiment, cache,
autosave, approval secret, Blender task secret, or reopen affordance. Runtime
diagnostics link stable compiled/source IDs for support correlation but cannot
reconstruct authoring documents. The Results page can **Locate in Project** only
while Axiom separately has the exact source revision; the standalone player never
opens Axiom or promises editability. Deleting source leaves an honestly runnable
output; deleting output leaves source buildable. The two receipts and destinations
never share authority.

## Playable genre acceptance corpus

Carrier fixtures become playable evidence only when each journey runs in the
committed standalone output and asserts player-observable state plus authoritative
runtime receipts. Every case has native-v2-born and migrated-v1 variants, repeated
byte-identical builds, Development and Release profiles where supported, clean
offline launch, source reopen separately, and deliberate corrupt/failure variants.

| Family | Required player journey | Systems that must be proved |
|---|---|---|
| Empty | Build remains unavailable and explains missing entry/start content | honest readiness; no synthetic demo or hidden default game |
| FPS | Start, remap move/fire, acquire pointer control, move, fire, hit target, take damage, pause/resume, save/load checkpoint | input, camera, physics, combat, HUD, audio/captions, save, WebGL loss during play |
| Strategy | Select units by keyboard/pointer, issue path command, avoid blocked area, update objective, change scene/phase, save/load | selection, walkable intent and derived nav, automated pathing, AI, data tuning, UI scaling, large-unit frame pacing |
| RPG | Choose language, start dialogue, choose branch, update quest/inventory/stats, transition scene, save, update build, migrate and load save | localization/RTL, narrative/events/objectives, Data references, animation/audio captions, multi-scene, migration |
| Bowling | Remap aim/throw, complete a frame, apply deterministic physics/scoring, show result, restart | gesture alternative, camera, physics rules, animation, audio, objective/scoring determinism |
| Terrain | Spawn, traverse terrain, cross streaming boundary, maintain lighting/environment, lose/restore graphics, return | terrain products, streaming, navigation, camera/lighting, memory budget, WebGL product recreation |
| Animation | Choose/play/pause/blend clips, trigger event/caption, recover device/visibility suspension | rig/skin/clip materialization, deterministic animation events, audio, reduced motion, teardown |
| Blender | Load imported model with materials/rig/animation/collision/LOD, inspect a semantic interaction, reimport source in Axiom and rebuild without ID break | Blender-derived products only, stable subresource IDs, material/texture/rig/collision/LOD runtime consumers; no Blender dependency in output |
| Corrupt | Tamper one runtime file/save/product and launch | integrity rejection before unsafe use, prior save/build preservation, bounded diagnostic, no partial fallback unless explicitly approved |

Cross-cutting variants run at least:

- keyboard-only and claimed touch/gamepad lanes;
- default locale, pseudo-locale, and an RTL locale;
- reduced motion, high contrast, captions, 320 px/400% shell/menu reflow;
- cold offline first launch and supported repeat launch;
- blocked audio autoplay followed by user unlock and mute-first start;
- storage quota/corrupt/newer save;
- WebGL unavailable, loss/restore, and restoration failure;
- low-end/reference performance lanes and a long-session transition loop;
- one missing compiler, one missing materializer, one incompatible target adapter,
  one unadopted approved capability, and one candidate-only capability;
- output without source and source without output.

## Acceptance journey format

Each automated or moderated journey is an immutable record with:

- Journey ID/version and genre family
- Project ID/revision and native/migrated provenance
- exact target/profile/runtime/browser/device lane
- capability-lock, compiler-set, materializer-set, and runtime-set digests
- directory/single-file build receipt and committed generation
- declared preconditions and injected failures
- ordered player actions expressed as semantic actions, not coordinates
- observable checkpoints and bounded timing budgets
- accessibility tree/status assertions where applicable
- network, storage, audio, graphics, and save observations
- first failing stable diagnostic and safe disposition
- output hashes, result, evidence timestamp, and test-harness version

Screenshots and videos are supporting evidence only; they cannot replace semantic
assertions, runtime receipts, accessibility inspection, or resource/network traces.
Passing an editor Play fork does not substitute for standalone output execution.

## Creator acceptance journeys

1. **Find a runtime blocker:** Open Build & Export, see Action needed, expand
   Gameplay, locate the exact resource, and request the missing reusable capability.
   No source or output changes.
2. **Review a fallback:** Compare requested and fallback behavior, affected targets,
   and player consequence; accept only a policy-allowed fallback through a reviewed
   Project command.
3. **Verify first playable build:** Build, observe packaging success separately,
   run acceptance, and receive Playable build verified only after first frame and
   required journeys pass.
4. **Diagnose failed start:** A resource fails before first frame; the player-safe
   page remains usable and the creator can copy a matching diagnostic and locate
   the authored owner.
5. **Prove offline:** Test the exact committed output with network denied and see
   requests, direct-file/hosting limitation, save behavior, and result.
6. **Prove controls:** Remap a required action, resolve a conflict, restart output,
   and confirm the binding persists without changing authored defaults.
7. **Prove sound access:** Start muted, enable captions, unlock audio explicitly,
   suspend/resume, and observe an honest decode/device failure.
8. **Prove save upgrade:** Create a save in version N, build N+1, preview/apply its
   migration, reload it, and prove the original remains after injected failure.
9. **Prove graphics recovery:** Lose WebGL during play, see suspension, restore all
   products and a valid frame, then repeat with forced failure and recover safely.
10. **Prove localization/accessibility:** Choose RTL before start, navigate by
    keyboard/screen reader, enable reduced motion/captions, resize to 320 px/400%,
    and finish the genre's core loop.
11. **Review performance:** Compare cold/warm and low-end/reference lanes, locate
    the largest or slowest reachable products, and rebuild after an authored fix.
12. **Create private diagnostics:** Review a bounded support package, confirm
    excluded sensitive fields, save locally, and never transmit automatically.
13. **Keep source separate:** Open runnable output, separately reopen the verified
    `.axiom2` copy, delete either side in isolated fixtures, and confirm the other
    side's accurately limited behavior.

## Shared UI and agent boundary

UI and agents consume the same immutable projections and validated commands:

- query target-specific runtime requirements;
- preview reachable lowering and fallback disposition;
- preview/start/reconcile a runtime acceptance operation;
- request cancellation at safe boundaries;
- query stage/check/journey results;
- create a reviewed support-package plan and local package;
- preview/apply input remap and save migration;
- copy or locate stable diagnostics/resources;
- create/link a missing capability request.

Commands bind exact Project, build, capability-lock, compiler/materializer/runtime,
target, test-policy, and environment revisions. They never treat editor state,
candidate code, an old green result, or a visible label as authority. Runtime
acceptance cannot approve a capability; capability approval cannot mark a runtime
journey passed; Project adoption cannot automatically retry either the original
game command or a prior acceptance operation.

## Required completion evidence

R10 runtime acceptance is complete only when production evidence proves:

- every reachable authored kind/version has exactly one governed lowering and an
  approved runtime consumer or a visible blocking/fallback disposition;
- the selected target owns real shell/loading/first-frame/error behavior;
- all genre journeys and cross-cutting variants execute from committed output in
  supported real browsers/runtimes;
- offline traces, accessibility inspection, input/audio/save/WebGL fault injection,
  localization/RTL, performance lanes, and crash privacy gates pass;
- source/output deletion and reopen separation pass;
- repeated builds and repeated acceptance plans are deterministic where their
  contracts require, while environment observations are explicitly separated;
- UI and agent commands produce equivalent plans, diagnostics, cancellation,
  reconciliation, and receipts;
- standalone output contains no editor/source/candidate dependency;
- failures preserve the prior valid build/save and never claim a partial package
  or loading marker is a playable game.

Until then, the honest product label is **deterministic standalone carrier under
development**, not a completed independent game runtime.
