# Scene Generator UI research

Status: RESEARCH COMPLETE — IMPLEMENTATION NOT STARTED  
Updated: 2026-08-07

## Interaction model

Generation is cold asynchronous editor work. The measured 128-room preview-to-save path
can exceed 100 ms, so controls must disable during work, expose a non-focus-stealing
status message, and distinguish previewed-but-unsaved state from durable save state.
WCAG 2.2 SC 4.1.3 requires status changes to be programmatically determinable without
moving focus; WAI recommends `role=status` for progress/result messages. Native labelled
number/text controls and buttons retain keyboard, touch, zoom, and assistive-technology
behavior without a custom widget layer.

## Selected separation

The UI module owns only validated settings, busy/dirty state, event listeners, and status
presentation. It does not own SceneEngine, project workspace, generated plans, UUID
allocation, or blockout CPU data. Two injected async callbacks perform Preview and Save.
This keeps DOM state out of the authoritative transaction and lets tests inject failure,
delay, and exact results without WebGL.

Changing seed, room count, or scene name invalidates the prior preview and disables Save.
Preview must succeed before Save. Buttons remain focus-stable; completion is announced in
one polite atomic status. Reentrant clicks are ignored by the private busy fence.

## Bounds

- seed: unsigned 32-bit integer `0..4294967295`;
- room count: integer `2..128`;
- scene name: trimmed valid Unicode `1..256` UTF-16 code units;
- one Preview and one Save operation at a time; no implicit generation on input;
- no timers, polling, animation, or frame-loop work in the UI module.

## Rejected alternatives

Live regeneration on each input was rejected due to unpredictable work and accessibility
noise. A modal progress dialog was rejected because operations are bounded and the user
does not need a forced context change. Allowing Save for stale settings was rejected
because project bytes would not match the visible preview.

