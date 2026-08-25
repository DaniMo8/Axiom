# Summit Rush adversarial playtest acceptance

Updated: 2026-08-21

This is an original downhill snowboarding demo inspired by the pace and readability of
late-1990s console snowboarding games. It must not use third-party game names, logos,
characters, courses, audio, or other protected presentation.

## Release bar

## Phase 1: rider-only hard gate

The user's current assessment is **2/10**, which supersedes every earlier provisional
pass. Course assets, particles, scoring, and source-code feature counts earn no credit
until this rider-only gate passes in a live browser playtest on a plain snow slope.

All ten checks below must pass from visible interaction evidence. A still image can prove
silhouette or attachment, but motion checks require before/during/after screenshots or a
live observed input sequence.

1. The rider and board occupy roughly 18–30% of viewport height and remain readable
   against the snow without the camera being uncomfortably close.
2. The snowboard crosses the fall line in a clear sideways riding stance; both boots sit
   on visible binding positions and remain attached without floating, sliding, or clipping.
3. Neutral motion is an athletic flexed-knee snowboard stance, not a walk, T-pose,
   hands-on-hips pose, seated pose, or upright mannequin.
4. Left and right inputs visibly roll/edge the board, shift rider weight, curve the path,
   and produce mirrored but natural carve responses.
5. Brake/skid input visibly rotates the board further across the slope, lowers speed, and
   changes the rider pose; it is not merely a HUD-number change.
6. Jump has readable anticipation, takeoff, airborne extension/tuck, and a compressed
   landing recovery. The board stays attached throughout.
7. Spin visibly rotates rider and board together around the body axis, with controllable
   initiation and a landing orientation that affects success.
8. Grab visibly moves at least one hand to the board while airborne and releases before
   landing; a label alone does not pass.
9. Landing distinguishes stable, under-rotated/over-rotated, and crash outcomes with no
   snapping, hovering, tunnelling, or instant pose reset.
10. The chase camera is damped and stable, keeps the complete rider/board silhouette in
    frame during carve, brake, jump, spin, grab and landing, and does not let terrain or
    obstacles cross the rider silhouette for sustained periods.

Neutral reference proportions: a 1.55–1.65 m board, 0.26–0.30 m wide and 0.03–0.05 m
thick; boot/binding footprints about 0.26–0.30 by 0.10–0.13 m with centers 0.46–0.56 m
apart; knees flexed 30–45 degrees and hips 15–25 degrees. Pelvis and shoulders follow
the board long axis while the head/upper torso look 45–70 degrees downhill. The rear
three-quarter camera sits 10–20 degrees off the fall line and 12–18 degrees elevated,
targets the upper pelvis/lower torso, keeps the complete board visible, and presents the
rider/board at 22–28% of viewport height.

**Phase-1 pass:** 10/10 checks pass in the live browser, with no rider/camera P0 or P1.
Any failed check blocks course work and resets the overall demo rating to the user's
current 2/10 baseline. Metadata, animation names, automated source tests, or Blender
screenshots cannot substitute for the running Axiom evidence.

The title-page demo is accepted only when every P0 requirement passes and the weighted
score is at least 80/100. A feature that exists only in source code earns no visual or
interaction credit.

| Area | Weight | Acceptance evidence |
| --- | ---: | --- |
| Title-page launch and recovery | 8 | One obvious Play button launches without a project. Escape/back returns to the title. A failed renderer or lost focus shows a usable retry path. |
| Visible 3D world | 14 | The first frame clearly shows a rider, board, downhill terrain, route dressing, sky and depth cues. The camera never starts inside geometry or pointed away from the course. |
| Camera and framing | 8 | Rider remains visible during carving, jumps, landing and finish. Camera motion is damped, does not invert unexpectedly, and supports the complete course width. |
| Controls and onboarding | 10 | Keyboard controls are visible before or at launch. Steering, tuck/brake and jump respond immediately. Inputs are ignored while typing in unrelated UI. |
| Snow powder and deformation | 16 | Both edges leave persistent curved trenches in the snow. Trenches follow the actual board path, vary with carving pressure, remain visible behind the rider, and reset cleanly. Airborne motion emits no ground trench. Powder is directional, speed/turn dependent, lit, bounded and visibly distinct from weather snow. |
| Jumps, rails and tricks | 12 | At least two jumps and two rails are readable before impact. Air time and rail contact are real gameplay states. Grab/spin/flip or grind actions visibly change pose/state and only score when successfully landed. |
| Scoring and feedback | 10 | HUD shows score, timer/speed and current combo. Trick names and points appear promptly. Repeated exploits, holding a trick on flat ground, crashing, and failed landings cannot farm score. |
| Course and finish/restart | 8 | Gates or route cues lead downhill. Crossing the finish produces a result state with time, score and restart/title choices. Restart is deterministic and clears tracks, powder and score. |
| Performance and boundedness | 8 | Stable interaction at the supported desktop tier; particle and trail allocations are capped; resize and background-tab recovery do not create runaway simulation steps. |
| Presentation polish | 6 | Lighting, materials, weather, terrain variation, sound or equivalent feedback, UI hierarchy and motion form a coherent mountain-sports presentation rather than debug primitives. |

## Automatic P0 failures

- Blank canvas, invisible rider/course, uncaught exception, or Play button that does not launch.
- Camera begins below terrain, clips through the rider for sustained periods, or cannot
  frame the finish.
- Cosmetic powder with no persistent snow displacement or a trail that stamps while
  airborne.
- No controllable run from start to finish, no restart, or scoring without player input.
- A single failure prevents another launch without reloading the entire page.
- Unbounded trail/particle growth, non-finite game state, or a resize/focus event that
  breaks input or rendering.

## Adversarial scenarios

1. Launch, immediately press every mapped key, then restart three times.
2. Hold left/right/tuck/jump for ten seconds each; verify bounded state and no flat-ground
   score farming.
3. Carve alternating full-width turns and inspect two-edge trench continuity and powder
   direction.
4. Jump while turning, release controls in air, land nose-first, then land cleanly.
5. Approach each rail from center, edge and reverse steering; verify grind entry/exit and
   failed-contact behavior.
6. Leave the tab hidden for ten seconds, return, resize to 1024x640 and continue.
7. Finish, restart, return to title, and relaunch without refreshing the page.
8. Force or simulate initialization failure and verify the retry path.

## Severity

- **P0:** prevents a complete visible run, corrupts state, crashes, or falsely claims core
  snow/trick functionality.
- **P1:** major control, camera, snow, scoring or readability defect that materially lowers
  the run below 8/10.
- **P2:** polish, accessibility or edge-case issue that does not block a complete run.
