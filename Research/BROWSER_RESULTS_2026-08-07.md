# deterministic physics browser evidence

Date: 2026-08-07  
Target: Chromium 151 on Windows 10/11 x64  
Page: `experiments/browser-physics-runtime.html`

The approved sphere/plane authority was measured after 30 warm steps for 120
fixed 60 Hz steps with 2,048 owned bodies, 32,768 pair slots, and 16,384 contact
slots. The corpus uses 2,047 dynamic spheres and one translated-capable plane.

| Evidence | Result | Gate |
|---|---:|---:|
| P50 step | 1.8000 ms | informational |
| P95 step | 2.6000 ms | <= 4.0000 ms |
| P99 step | 2.9000 ms | recorded |
| Owned bytes | 1,130,690 | <= 100,663,296 |
| Candidate pairs | 5,279 | <= 32,768 |
| Contacts | 3,351 | <= 16,384 |
| State hash | 3,922,866,221 | deterministic receipt |

Result: PASS on the available automated browser. Firefox, Safari, Android, and
iOS remain explicit compatibility-matrix targets; this result does not claim
those engines were exercised.

## Production integration

The HTTP production app loaded `animation.glb` and the accessible Physics sandbox
in the same runtime. Browser actions Step simulation then Jump impulse advanced
tick `0 -> 2`, published height `2.075 m`, velocity `4.673 m/s`, zero contacts,
zero CCD clamps, and state hash `3,448,806,866`. The 121-module standalone was
rebuilt deterministically after integration. The complete core gate then passed
all 809 tests and 537 governed exports.

The rebuilt standalone also loaded over HTTP with the embedded `animation.glb`,
exposed exactly one Step simulation control, and advanced it to tick 1 at height
`1.997 m`, velocity `-0.164 m/s`, and hash `1,427,196,781`. Result: PASS.
