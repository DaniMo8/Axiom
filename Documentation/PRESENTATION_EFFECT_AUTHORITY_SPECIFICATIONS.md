# Production presentation effect authority specifications

Status: APPROVED — explicit whitelist adapters integrated  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-251 — Scene presentation authority

Input is a frozen live SceneEngine provider. Output exposes only numeric
`visual.exposure`, reading the engine value and writing through AX-APP-121. Unknown
keys/types reject; arbitrary engine properties are unreachable.

## AX-APP-252 — UI presentation authority

Input is a connected native Event status output. Output exposes only string
`event.status` using `textContent`. Unknown keys/types reject; HTML injection and
arbitrary DOM selection are impossible. Both frozen adapters borrow their targets.
