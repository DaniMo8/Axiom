# Viewport world-point specifications

Status: APPROVED — ground-plane projection and publisher ownership verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-258 — `projectViewportGroundPoint`

Inputs are ray origin/direction typed arrays of length at least three and an output
`Float64Array(3+)`. Output is `true` and finite X/0/Z intersection for a forward
ray crossing the World ground plane; parallel, rearward or non-finite rays return
`false` without allocation. Invalid buffers throw `RangeError`.

## AX-APP-259 — `setViewportWorldPointPublisher`

Inputs are a live viewport selection binding and a frozen `(x,y,z) => void`
publisher or `null`. Output is `void`. A qualifying primary click continues normal
selection, then publishes its ground point when available. Replacement is atomic;
destroy clears ownership and closed/foreign bindings are rejected.
Production binds AX-APP-259 to the currently live generic strategy-command owner.
A click projected onto the ground plane issues the ordinary formation/navigation
command and publishes a frozen machine-readable receipt containing command ID,
target X/Z and pending count. No owner means no command. Teardown clears the callback.
