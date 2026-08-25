# Camera Rig agent specifications

AX-APP-431 `requestCameraRigPreview` gives the visible Preview control and agents one
authored rig/shot transaction. It validates rig fields, publishes effective pose,
compiles and samples the shot, replaces retained shot ownership after success, and
returns a frozen camera position, target, yaw, pitch, distance, FOV and safe frame.
