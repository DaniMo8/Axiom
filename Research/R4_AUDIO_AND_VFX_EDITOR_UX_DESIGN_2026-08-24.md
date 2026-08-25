# R4 Audio and VFX Asset editor UX design

Status: recovery-safe product research only; not an approval, implementation, evidence, or production contract  
Role: senior game-editor UX/UI design review  
Date: 2026-08-24

## Outcome

Axiom should present Audio and VFX as complete reusable-Asset authoring experiences,
not as raw media JSON and not as miniature gameplay systems. Both editors use the
same identity, preview, validation, placement, and cross-domain navigation patterns,
while exposing controls appropriate to the medium.

The creator journeys are:

```text
Audio file -> Audio Asset -> captions/spatial defaults -> Scene source or Game cue -> Play -> Build
VFX sources -> VFX Asset -> emitters/quality alternatives -> Scene emitter or Game trigger -> Play -> Build
```

The ownership boundary is visible throughout:

- **Asset** owns reusable audio/effect definitions, source provenance, authored
  defaults, immutable derived products, and subresources.
- **Scene** owns placed Audio Source and VFX Emitter entities, transforms, local
  bounds, zones, and explicitly permitted instance overrides.
- **Game** owns trigger policy, audio routing policy, authoritative-to-cosmetic
  events, voice/quality ceilings, reduced-motion behavior, and accessibility policy.
- **Data** optionally owns typed mix, dialogue, effect, and tuning rows/curves.
- **Play** owns disposable voices, particles, runtime handles, meters, clocks, and
  device state. None of these are authored or written back implicitly.

Existing approved islands should be composed where their exact contracts apply:
authored media authority, localized caption tracks, audio graph and UI foundations,
typed placement, Scene Audio/VFX component shapes, and canonical Project storage.
Their existence does not prove these full editors, runtime materialization, or
standalone packaging complete.

## Shared identity contract

Names are presentation. Durable references always use typed stable IDs.

| Identity | Owner | Required UI behavior |
|---|---|---|
| Audio Asset ID | Asset catalog | Full value in sticky header and Metadata; **Copy Audio Asset ID**, Find Usages, and ID search |
| Audio Region ID | Audio Asset | Stable loop/trim/cue region identity; visible in region list and timeline inspector; **Copy Region ID** |
| Audio Marker ID | Audio Asset | Stable authored cue/beat/sync marker identity; visible on timeline and in list; **Copy Marker ID** |
| Caption Cue ID | Data caption track | Visible on caption lane and caption inspector; **Copy Caption Cue ID** and **Open in Data** |
| Audio Bus ID | Game audio policy | Shown in routing pickers with name and full ID; **Open Bus Policy**; never inferred from display name |
| VFX Asset ID | Asset catalog | Full value in sticky header and Metadata; **Copy VFX Asset ID**, Find Usages, and ID search |
| Emitter ID | VFX Asset | Stable across rename, reorder, and compatible reimport; visible in tree, viewport, curves, Problems, and **Copy Emitter ID** |
| VFX Parameter ID | VFX Asset | Stable typed exposed parameter; visible in Inspector and instance override pickers; **Copy Parameter ID** |
| VFX Curve ID | VFX Asset or referenced Data | Visible in curve editor; ownership badge and **Copy Curve ID** |
| VFX Quality Variant ID | VFX Asset | Stable variant identity; visible in comparison and runtime diagnostics; **Copy Variant ID** |
| Scene Entity ID | Scene | Visible after placement and in Used By; **Open in Scene** and **Copy Entity ID** |
| Game Trigger ID | Game | Visible in trigger usage list/debugger; **Open Trigger** and **Copy Trigger ID** |

Rename, folder move, metadata edits, compatible source replacement, and reviewed
reimport preserve Asset and subresource IDs. Duplicate as New creates new IDs and
announces them. Reimport may preserve a subresource ID only when the reviewed match
proves identity; ambiguous waveform regions, clips, emitters, curves, or parameters
require explicit mapping. Names, array order, and source-node paths are never identity.

Every picker shows type, name, short ID, validation, compatibility, and owner. Every
review shows full IDs. Copy confirmation names the kind, for example “Copied Emitter
ID.”

## Shared editor frame

Both editors use a predictable four-region frame:

```text
Sticky identity header + task toolbar
+----------------------+--------------------------------+----------------------+
| Regions / Emitters   | Waveform or effect preview     | Task Inspector       |
| search and filters   | overlays, transport, compare   | primary settings     |
+----------------------+--------------------------------+----------------------+
| Timeline / curves / captions / performance strip (resizable)                  |
+--------------------------------------------------------------------------------+
| Problems | Dependencies | Used By | Reimport | Preview Log | Diagnostics        |
+--------------------------------------------------------------------------------+
```

The header retains Asset Library context and contains validation state, source-link
state, full Asset ID with Copy, Find Usages, Validate, Review Reimport, and the
contextual primary action. The primary action is **Place in Scene** only when a
compatible runtime projection and standalone path are approved and available.
Otherwise it remains visible and disabled with one exact reason and a lawful next
action.

Pane sizes and view presets are per-user editor preferences, never portable Project
truth. Preview camera, zoom, solo, meters, transport time, and selection are not
authored history. Authored changes use the same revision-fenced preview/apply command
as agents and produce the same receipt.

## Audio Asset editor

### Asset Library and import

Audio cards show a waveform thumbnail, name, kind, duration, channel count,
validation, short Asset ID, caption badge, loop badge, and source state. List view
adds loudness, true/sample peak where supported, sample rate, streaming policy,
bus default, used-by count, source, and reimport state.

The Audio import review shows exact files, detected container/codec, duration,
channels, sample rate, source byte size, estimated decoded size, source digest,
proposed stable Asset ID, analysis support, and licensing/provenance state. Unsupported
or undecodable sources remain inspectable and can be replaced; Axiom does not label
them playable. Multichannel downmix, resampling, normalization, transcoding, and
source replacement are never silent import side effects.

### Waveform and spectrogram

The center view defaults to a multi-resolution waveform with separate channel lanes
and an optional summed display. It provides zoom-to-selection, fit, pan, time/sample
rulers, selection range, trim handles, loop handles, markers, caption cues, and a
playhead. The overview strip always shows the visible range. Exact numeric fields
provide keyboard alternatives to every handle operation.

The optional spectrogram offers perceptually labelled frequency and amplitude scales,
configurable contrast, time/frequency cursor readout, and channel selection. It is
an analysis view, not an editable source. If spectrogram generation is unavailable,
pending, stale, too costly, or unsupported for the codec, the waveform remains usable
and the panel states the exact reason; it never displays fabricated spectral data.
Waveform peaks and spectrogram tiles are derived products tied to exact source hash
and recipe, replaceable without changing Asset identity.

Transport controls are Play/Pause, Stop, Restart, previous/next marker, loop preview,
speed for audition only, gain-safe audition, mono check, and output choice when
available. Scrubbing is bounded and cancellable. A prominent **Enable Audio** action
handles browser activation; before activation the UI says “Audio not enabled” and
does not pretend playback occurred. The playhead and captions can still be inspected
silently.

### Regions, trim, loop, loudness, and markers

The Regions pane lists Source, Effective Trim, Loop, preview selections, and authored
regions by stable Region ID. Trim and looping are nondestructive metadata over the
immutable source. The Inspector shows source versus effective duration and exact
start/end values. Invalid or zero-length regions block apply.

Loop editing provides start/end handles, optional crossfade intent only if an approved
runtime supports it, repeated-cycle audition, seam difference analysis, and a plain
warning when a clean seam is not proven. Axiom must not rewrite source samples or
claim a seamless loop merely because the loop flag is enabled.

Gain controls distinguish source analysis, authored default gain, audition gain,
Game bus gain, and runtime user preference. The editor reports integrated loudness,
peak and headroom only when supported analysis exists and identifies its revision.
“Normalize” is a reviewed authored/derived operation with before/after values and
clipping risk, never an automatic import mutation. Meter animation pauses when the
preview stops and exposes numeric values for nonvisual access.

Markers show stable Marker ID, time, semantic kind, label, and optional typed payload.
They may support musical beat/sync metadata without claiming beat detection when no
approved analyzer exists. Imported markers and Axiom overrides are visually distinct.

### Captions and localization

The bottom **Captions** mode shows caption cues on lanes aligned to authoritative
Audio-Asset time. Each cue exposes stable Caption Cue ID, start/end, speaker,
localization message key, importance, direction/category metadata where supported,
and resolved preview locale. Text comes from Data localization; the Audio Asset
references keys and timing rather than owning translated strings.

Actions include Add Cue, Split, Merge, Set Start/End to Playhead, Preview Locale,
Open Message in Data, Copy Cue ID, and Validate. Captions preview and test even when
audio decode, audio device, or user activation is unavailable. Missing localization
keys, overlaps against declared policy, out-of-trim cues, invalid timing, absent
speaker information when required, and standalone omission are Problems. Automatic
transcription or alignment is shown only when an approved capability is available;
otherwise **Import captions** and manual timing remain honest fallbacks.

### Spatial audio and routing defaults

The **Spatial** section configures reusable defaults: 2D/3D mode, distance model,
reference/max distance, rolloff, directional cone, doppler eligibility, occlusion/
reverb-send policy, priority, virtualization/resume policy, and listener-relative
preview. A small 3D audition stage lets creators move a source or listener, select
equal-power/HRTF where supported, show distance/cone overlays, and reset instantly.
It is labelled **Preview only—not Scene placement**.

Unavailable HRTF, worklet, convolution, output-device selection, occlusion, or
multichannel support is named individually. The fallback is the supported spatial
mode or silent/numeric inspection, with its limitation. Axiom never claims an exact
device rendition or acoustic bake from the editor preview.

The **Routing** section selects a Game-owned Bus ID and optional sends by typed ID.
The Asset stores a default routing request, while Game policy owns bus topology,
ceilings, ducking, mixing, accessibility, and user controls. **Open Bus Policy**
navigates to Game. Data may supply a tuning-row ID. Mute, solo, and audition levels
are per-user preview state and do not alter Game policy.

### Streaming and residency

The **Delivery** section shows source bytes, decoded estimate, duration, expected
reuse, chosen decode/stream policy, platform compatibility, and fallback. Auto is a
reviewable policy result with reasons, not an opaque label. Streaming must disclose
direct-file, offline, codec, seeking, gapless-loop, cancellation, and concurrency
limitations. If standalone cannot package or play the selected representation, Build
is blocked or an explicit reviewed compatible representation is selected; it never
silently removes audio.

## VFX Asset editor

### Asset Library and import

VFX cards show a deterministic preview thumbnail, name, emitter count, duration or
continuous badge, validation, short Asset ID, estimated peak particles, quality
variants, and source state. List view adds materials/textures/meshes, bounds state,
CPU/GPU estimate, used-by count, reduced-motion alternative, and reimport state.

Import supports reviewed particle/media authority and VFX Flipbook grouping. The
review shows proposed emitters, source textures/flipbooks/meshes/materials, exact
dependency Asset IDs, frame layout, color-space/alpha interpretation, estimated
memory, and unsupported features. Import never silently flattens an unsupported
effect or converts an authoritative event graph into a cosmetic effect.

### Preview stage

The center stage provides Play/Pause, Restart, one-frame step, time scrub, emission
burst, deterministic seed, fixed/free camera, environment/background, ground grid,
and side-by-side quality comparison. Overlays include bounds, emitter shapes,
velocity vectors, particle count, spawn rate, overdraw approximation, sorting,
collision-preview status, and CPU/GPU estimates. Solo and mute are preview-only.

The preview header always displays **Cosmetic preview** and the selected seed. It
cannot emit gameplay, physics, objective, save, or Data mutations. If the preview
runtime, GPU feature, renderer tier, material projection, or browser capability is
missing, the editor retains structured inspection and shows the exact unavailable
stage. It must not substitute a different visual while calling it equivalent.

### Emitter tree and Inspector

The left pane is a virtualized hierarchy/list with emitter name, type, stable Emitter
ID, enabled state, quality inclusion, validation, and source/override badge. Search
accepts Emitter ID, type, parameter, dependency ID, warning, and quality variant.
Reordering changes presentation/evaluation order only where the authored contract
defines it; it never changes identity.

The Inspector uses these task sections:

- **Emission:** duration, loop, delay, rate, bursts, lifetime, capacity and deterministic
  seed policy.
- **Shape:** point, box, sphere, cone, mesh or supported source; dimensions and spawn
  distribution.
- **Motion:** initial velocity, acceleration, drag, orbit/noise, local/world space,
  and supported collision response.
- **Appearance:** material Asset ID, texture/flipbook Asset ID, mesh Asset ID, blend,
  sorting, alignment, lighting and soft-particle support.
- **Curves:** color, alpha, size, rotation, speed and supported exposed parameters.
- **Bounds:** authored/derived policy, local bounds, worst-time visualization and
  overflow validation.
- **Quality:** variants, budgets, fallback emitter sets, reduced-motion alternative,
  and dependency cost.
- **Source and Advanced:** immutable source facts, override layers, diagnostics,
  product provenance, and unsupported imported properties.

Imported/source-owned fields are read-only and badged **Source**. Axiom-owned
overrides are badged **Override**. Resetting an override reveals source truth; it
does not edit the imported file.

### Curve editor and parameters

The bottom curve editor has stable Curve IDs, named lanes, time or normalized-life
axes, value/unit labels, interpolation, handles, snapping, numeric key table, frame
selection, and compare. Curves always reveal their owner: embedded Asset curve or
referenced Data curve. **Open in Data** edits a Data-owned curve; the VFX editor does
not clone it invisibly.

Every draggable key or tangent has numeric keyboard editing. Key identity is visible
where it is durable. Unsupported custom expressions, scripts, arbitrary shaders, or
graph nodes remain read-only with an explanation. A future node editor must use
governed typed nodes and may not expose arbitrary execution as a shortcut.

Exposed parameters have stable Parameter IDs, type, units, bounds, default, allowed
Scene override policy, optional Data tuning reference, and Used By. Renaming a
parameter preserves identity. Deleting or changing type opens a dependency review
for exact Scene Entity and Game Trigger IDs.

### Materials, sorting, bounds, and budgets

Material and texture fields show full dependency Asset IDs, validation, supported
renderer path, color space, blend implications, and Open Asset. The VFX editor may
offer a temporary preview override, but persistent material edits open the Material
Asset editor. Missing or incompatible materials do not become an unlabelled white
fallback in authored review or build.

Sorting controls explain whether ordering is per effect, emitter, particle, depth,
or unsupported. Transparency and overdraw warnings link to the offending Emitter ID.
Bounds mode distinguishes authored fixed bounds, validated derived bounds, and
unbounded/unknown. The preview can frame worst extent and show clipping. Dynamic
runtime bounds are not persisted as authored truth. Unknown or stale bounds block
placement/build when the selected policy requires valid bounds.

The **Quality** view compares named stable Quality Variant IDs against Game-owned
tier ceilings. Each column shows emitters included, capacity, spawn/lifetime changes,
materials, texture memory, estimated CPU/GPU cost, and visual notes. Auto-generated
reductions are proposals requiring review. Runtime governors may select a variant
but cannot rewrite the Asset.

### Reduced motion

Reduced motion is a Game-owned accessibility policy with a VFX-Asset alternative.
The editor offers **Preview default**, **Preview reduced motion**, and **Compare**.
The alternative may reduce velocity, camera-filling motion, flashes, shake-coupled
effects, persistence, spawn count, or replace the effect with a static/low-motion
cue. It must preserve essential gameplay communication through an authoritative
non-particle cue where necessary.

“Disable effect” is acceptable only when the Game policy proves the effect is
nonessential. The UI reports missing reduced-motion coverage for effects tagged as
high motion or essential feedback. Reduced-motion preview is deterministic, pauses
nonessential animation in the editor shell, and never changes the default Asset or
global user preference.

## Placement and cross-domain journeys

### Place an Audio Asset in Scene

**Place in Scene** opens a review—not an immediate drop—with active Scene ID,
Audio Asset ID, proposed Entity ID, transform, 2D/3D mode, autoplay/loop, local
overrides, default Bus ID, validation, and standalone support. The creator positions
the preview ghost, then applies one undoable Scene transaction. A numeric transform
form and Place at Origin/Selected Entity provide non-drag alternatives.

The resulting Scene Audio Source Inspector shows Asset ID, Entity ID, transform,
spatial override status, zones/sends supported by Scene, and **Open Audio Asset**.
It cannot edit waveform, source, caption truth, or Game bus topology in place.

### Place a VFX Asset in Scene

The corresponding review shows Scene ID, VFX Asset ID, proposed Entity ID, transform,
bounds, autoplay/loop, seed policy, exposed instance overrides by Parameter ID,
quality/reduced-motion compatibility, validation, and standalone support. The
viewport ghost shows bounds and representative deterministic time. Apply creates
one Scene entity referencing the stable Asset ID. Scene owns transform and permitted
overrides; **Open VFX Asset** returns to reusable authoring.

### Bind Game triggers

Audio offers **Use in Game** for UI sounds, music transitions, ambience policy,
dialogue, and event cues. VFX offers it for authoritative-event-to-cosmetic requests.
The stepper selects or creates a Game Trigger ID, chooses exact Asset ID, defines
priority/policy, optionally selects a Data tuning ID, and previews affected Scenes.

The VFX connection is strictly one-way:

```text
authoritative Game/physics event -> cosmetic VFX request -> renderer
```

No VFX output socket, collision callback, particle death, or GPU result may mutate
damage, objectives, physics, inventory, save state, or Data. Visual collision may
change particles only. Validation blocks legacy/imported reverse edges.

Audio is also presentation-only. Playback success, device state, audio analysis,
voice completion, or captions never decide authoritative gameplay. Game may emit a
sound intent and continue independently.

### Data tuning

Optional Data links use stable IDs for mix profiles, dialogue rows, attenuation/
priority presets, effect parameters, palettes, and curves. The editor shows resolved
read-only values plus **Open in Data**. A task journey may prepare Asset, Scene,
Game, and Data changes, but final review groups each change by owner, full typed ID,
expected revision, warning, and fallback. One coordinator publishes all or none.

### Play

**Test in Play** creates an isolated fork at a fenced Project revision. The overlay
shows live/read-only Audio voices or VFX instances, originating Game Trigger ID,
Asset ID, Scene Entity ID, bus/quality variant, voice/particle counts, fallback,
and Problems. Audio exposes activation/context/device state without pretending a
scheduled intent was audible. VFX shows selected quality and reduced-motion policy.

Stop discards runtime voices, particles, meters, seeds, clocks, and diagnostic state.
No “Keep changes” exists for runtime observations. A suggested authored adjustment
must open a new preview against current revisions and require explicit apply.

### Standalone Build

Build review traces each reachable Audio/VFX Asset ID from Game and Scene, expands
caption/localization and material/texture/mesh dependencies, selects supported
representations and quality alternatives, and reports exact sizes and blockers.
The standalone reads compiled portable products, never editor state, preview caches,
source paths, DOM owners, or the validated-function catalog.

Required offline behavior is explicit: packaged audio and VFX work without network;
audio activation waits for a clear user gesture; captions work with audio disabled;
unsupported codec/GPU paths use a declared packaged fallback or block the build;
reduced-motion and audio preferences remain user controllable. Missing content is
never silently omitted. Direct-file limitations and HTTP/HTTPS-only optional tiers
are stated in the Build report.

## Validation and Problems

Every Problem includes severity, owning Asset ID and subresource ID, why it matters,
runtime/performance/accessibility impact, Locate, Copy ID, relevant setting, lawful
fix when one exists, documentation, and Copy Diagnostic for Agent. Automatic fixes
appear only when an approved command owns the complete repair and previews its exact
effect.

Audio checks include source/decode compatibility, finite metadata, trim/loop bounds,
loop seam, channel/sample-rate policy, loudness/peak freshness, decoded/stream budget,
caption timing and localization references, Bus/Data IDs, spatial parameter ranges,
standalone codec/package support, and source/product provenance.

VFX checks include unique stable subresource IDs, finite bounded emitter values,
capacity/lifetime/spawn budgets, dependency compatibility, curve ordering/ranges,
parameter type stability, sorting/material support, bounds containment and freshness,
quality coverage, reduced-motion coverage, Scene override compatibility, standalone
renderer support, and the absolute cosmetic-authority rule.

Problems distinguish **invalid authored data**, **stale derived analysis/product**,
**runtime/device unavailable**, and **unsupported target**. A stale waveform,
spectrogram, loudness analysis, VFX bounds, or preview product does not overwrite its
prior validated product. Reimport and failed edits retain the last valid active Asset.

## Accessibility and quality of life

- All actions have keyboard equivalents. Timelines, waveforms, curve lanes, emitter
  trees, meters, 3D stages, and placement provide semantic list/table/numeric forms.
- Transport and continuous preview have visible Pause/Stop. Space does not steal
  activation from a focused button or text field. Focus is restored after dialogs.
- Screen-reader announcements cover copied ID kind, playback/activation, current
  time, selected region/cue/emitter, validation changes, background-task completion,
  and commit outcome without announcing every meter/frame update.
- Waveforms, spectrograms, curves, meters, bounds, and quality differences never rely
  on color alone; use labels, patterns, line styles, icons, and numeric values.
- Reduced UI motion pauses decorative transitions and honors the creator preference.
  VFX reduced-motion preview is a separate authored-policy simulation.
- Zoom, high contrast, 200% text, 320-CSS-pixel reflow, localization expansion, RTL,
  touch targets, coarse/fine numeric steps, and command-palette access are required.
- **Pin and Compare** supports source/current, quality variants, default/reduced
  motion, or two Audio Assets. Synchronized transport is optional and clearly shown.
- Long analysis/import/build jobs expose stage, progress, cancellation, retained
  usable version, and completion in Preview Log/Problems without stealing focus.
- Undo labels the owning domain, command, affected stable IDs, and receipt. Preview
  state never pollutes Undo.

## Honest empty, unavailable, and failure states

Empty Audio begins with **Import audio** or **Create metadata-only reference** only
when that reference is lawful. Empty VFX begins with **Import VFX/flipbook** or
**Create basic effect** only when an approved authored/runtime path exists. Empty
states do not lead with JSON.

An unavailable action remains visible with one specific reason, for example:

- “Enable Audio requires a user action.”
- “Spectrogram analysis is not available for this source format; waveform editing
  remains available.”
- “HRTF is unavailable on this device; preview uses declared stereo fallback.”
- “Place in Scene is unavailable because Audio runtime packaging is not approved.”
- “VFX preview is unavailable on this renderer tier; parameters remain inspectable.”
- “Reduced-motion alternative is required by this Game policy.”
- “This effect uses an unsupported material node; no equivalent was substituted.”
- “Build cannot package this codec for the selected targets.”

If no approved capability satisfies the requested outcome, **Request capability**
creates/opens its durable request and shows the current fallback and limitations.
Candidate code is never enabled in production. Approval or adoption never retries an
old edit, placement, Play action, or Build automatically; the creator re-previews it
against current revisions.

Failures retain inputs, selection, viewport/timeline context, and the previous valid
Asset. Cross-domain publication is all-or-none. Device loss, context suspension,
renderer loss, cancelled analysis, missing source, failed reimport, and stale review
each receive distinct recovery actions and never fabricate success.

## Acceptance evidence before completion may be claimed

This design is not implementation evidence. The Audio and VFX editor work is complete
only after authoritative evidence proves:

1. Stable Asset and every durable subresource ID survive rename, reorder, Save/Open,
   compatible reimport, Blender/DCC round trip where applicable, and standalone build.
2. Creator UI and agents use the same revision-fenced query/preview/apply boundary and
   receive byte-equivalent receipts; stale and replayed previews cannot mutate.
3. Audio waveform, trim, loop, marker, captions, localization, spatial defaults,
   routing, streaming policy, and analysis products round-trip without source mutation.
4. VFX emitters, dependencies, curves, parameters, bounds, variants, and reduced-motion
   alternatives round-trip without mutable cross-domain links.
5. Typed Audio/VFX placement, Game trigger binding, Data linking, deletion repair, and
   rollback are atomic across their exact owners and preserve previous valid state.
6. Cosmetic-authority tests prove VFX and Audio runtime outputs cannot create or mutate
   gameplay, physics, objectives, saves, inventory, or Data under normal, malicious,
   imported, stale, and standalone inputs.
7. Play isolation tests prove voices, particles, meters, seeds, clocks, device state,
   and preview adjustments disappear on Stop and cannot be applied implicitly.
8. Offline/direct-file and supported hosted standalone matrices cover activation,
   captions with audio disabled, codecs, streaming fallback, looping/seeking,
   renderer tiers, quality/reduced-motion selection, missing products, and cleanup.
9. Keyboard-only, screen-reader, focus, contrast, non-color, reduced-motion, zoom,
   compact reflow, touch, RTL, localization, and captions evidence covers both editors
   and all review/failure states.
10. Representative cold/warm performance and memory budgets cover large waveforms,
    spectrogram tiling, long caption tracks, many emitters/curves, preview restart and
    scrub, 1,000 Scene uses, validation, leak-free teardown, and constrained devices.
11. Cancellation/race/device-loss tests prove every native audio node, URL, decoded
    buffer, stream, renderer object, derived tile/product, and listener is owned and
    released exactly once without publishing a partial result.
12. Build provenance proves all reachable dependencies and accessibility alternatives
    are packaged, verified, deterministic, and runnable without Axiom or editor-only
    state.

Until that evidence and the governed approval lifecycle exist, these are product
requirements and design decisions, not claims that the R4 Audio or VFX editors are
implemented or approved.
