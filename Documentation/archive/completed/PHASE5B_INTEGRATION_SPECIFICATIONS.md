# Phase 5B measurement integration specifications

Status: APPROVED  
Date: 2026-08-02

AX-APP-013/016/017/018 will be reverified with:

- an optional four-slot AX-GPU-017 owner after WebGL resource creation;
- a query beginning immediately before visible draws and ending immediately after;
- at most one prior query resolved at frame start without waiting;
- last valid GPU milliseconds retained; `NaN` means unavailable;
- AX-REN-001 configured with scale `[0.5,2.0]`, initial `2.0`, step `0.125`,
  target `16.67 ms`, two overload samples, eight headroom samples, cooldown four;
- AX-REN-002 updated only with the existing 120-sample statistics update;
- controller scale passed to AX-PLT-002 on subsequent frames;
- timer pool recreated after context restoration while controller state persists;
- timer owner destroyed before other WebGL owners;
- diagnostics reporting scale, frame P95, and GPU milliseconds separately.

## Rejection gates

- Any WebGL error, overlapping query, unavailable-result read, leaked query, or
  failed context reconstruction rejects integration.
- Unsupported timer extension must preserve rendering and frame-only control.
- One spike must not change resolution; scale must remain in `[0.5,2.0]`.
- Minimum-scale output must remain usable under visual review.

## Approval result

The clean browser run reported 7.00 ms frame P95 and 0.09 ms GPU time at the
maximum 2.0 scale. Stop frames were byte-identical, restart resumed measurement,
and forced context restoration recreated the timer owner. The optional timer,
controller, and AX-APP-013/016/017/018 composition is APPROVED.
