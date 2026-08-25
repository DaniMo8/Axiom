# Camera shot authority specifications

Status: APPROVED production integration.

`compileCameraShots` (AX-CAM-007) owns 1..4,096 unique stable-ID shots and at
most 1,048,576 rail points. Every shot validates its name, 1..300 mm focal length,
1..100 mm sensor, f/0.7..64 aperture, focus distance, -24..24 EV exposure,
50..100% safe frame, cut/linear/ease transition, bounded shake, and 1..4,096
finite rail points. Cut duration must be zero. All nested records and arrays are
copied and frozen; invalid candidates return no owner.

`sampleCameraShot` (AX-CAM-008) samples normalized time 0..1 with stable piecewise
linear rail interpolation, derives vertical FOV from the authored focal length and
36 mm reference image height, and returns exposure, safe frame and exact cut,
linear or smoothstep transition weight. Sampling is allocation-bounded and never
mutates the authority.

`copyCameraShotDefinitions` (AX-CAM-009) returns a deep independently frozen copy.
`destroyCameraShotAuthority` (AX-CAM-010) releases all retained shot/rail records,
zeros facade metrics, is idempotent, and rejects foreign owners.

The visible camera-rig preview compiles an owned shot candidate from lens,
exposure, safe-frame and transition controls and samples its rail slider. A valid
replacement is published before the prior preview owner is destroyed; teardown
releases the active shot.
