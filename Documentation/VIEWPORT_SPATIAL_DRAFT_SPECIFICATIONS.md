# Viewport spatial draft specifications

Status: APPROVED — candidate geometry normalization verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-WLD-037 — `composeViewportSpatialDraft`

Input is `volume` with exactly two frozen 3D points or `path` with `[2,4096]`
ordered frozen 3D points. Coordinates are finite within `[-1,000,000,1,000,000]`.
Output owns frozen points plus normalized minimum/maximum bounds. Volumes require
non-zero extent on all axes; consecutive path points must differ. This function
creates a candidate only and never mutates the World session or viewport.
