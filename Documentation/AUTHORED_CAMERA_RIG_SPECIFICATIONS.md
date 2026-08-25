# Authored camera rig specifications

Status: APPROVED — deterministic solver verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-CAM-006 — `writeAuthoredCameraRig`

Input is a frozen `{kind,distance,height,pitch,clearance}` definition, finite target
XYZ and yaw each bounded to `±1e9`, obstruction distance `[0,100000]`, and caller
`Float64Array` length at least nine. Kinds are `attached`, `boom`, and `overhead`:
ordinary authored camera policies rather than game genres. Distance is `[0,100000]`
metres, height `±100000`, pitch strictly inside `(-π/2,π/2)`, clearance `[0,10]`.

Output columns are position XYZ, look target XYZ, yaw, effective pitch and effective
distance. Attached rigs coincide with the height-adjusted target. Boom and overhead
rigs shorten to `max(0, obstructionDistance-clearance)` when a positive caller-owned
query distance is supplied. Overhead normalizes pitch downward. Validation completes
before output mutation; the function allocates nothing and owns no query system.

Tests verify exact attached pose, boom obstruction, overhead orientation, bounds and
failure atomicity. This supports first-person, third-person, strategy and cinematic
composition through ordinary authored definitions without engine genre branches.

## AX-APP-232/233 — camera-rig UI lifecycle

`initializeCameraRigUi(document)` validates the native rig ports and installs one
Preview listener. Preview reads the existing orbit target/yaw/pitch/distance plus
authored kind, height, clearance and caller-query distance, invokes AX-CAM-006 into
fixed storage and publishes a plain pose summary. Errors are contained. The UI does
not pretend its manual query distance is runtime collision. `destroyCameraRigUi`
removes the exact listener, clears storage and is authentic/idempotent.
## AX-APP-386 production presentation binding

`setCameraRigPublisher` installs or clears one borrowed pose publisher on an authentic
live Camera Rig UI. A successfully compiled preview publishes yaw, pitch, effective
obstruction-shortened distance and target XYZ to the existing Scene orbit-camera
authority. Attached rigs use the renderer's minimum positive camera distance. Failed
rig/shot candidates never publish. Teardown clears the callback before owned storage.
The first successful Preview arms one lifecycle-owned 60 Hz pose service. It
re-evaluates authored target, yaw, pitch, distance and obstruction fields into fixed
storage without rebuilding the shot authority. Invalid subsequent fields stop live
publication with a contained status. Teardown clears the exact interval.
