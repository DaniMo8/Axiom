# Axiom compatibility and delivery matrix

Status: ACTIVE  
Date: 2026-08-13

| Target | Evidence | Status |
|---|---|---|
| Chrome 150, Windows | Full CDP matrix, imports, accessibility, input, context recovery, tiers 0–2 | PASS |
| Edge 151, Windows | Full CDP matrix, imports, accessibility, input, context recovery, tiers 0–2 | PASS |
| In-app Chromium/WebGL 2 | `animation.glb`, 20 clips, skinned outline, rapid switching, Tier 2, 19,754 triangles, clean adaptive 50% scale | PASS |
| In-app Chromium workers | Two real Blob workers; four ordered 1 MiB jobs; byte-exact `[1,2,3,4]` settlement; 27.40 ms versus 1,136.20 ms fallback (`41.47x`) | PASS |
| CSP `worker-src 'none'` | Hosted fixture rejects Blob acceleration and automatically publishes the byte-identical zero-worker result | PASS |
| In-app Chromium diagnostics | Production canonical-command/state-divergence checks pass; local snapshot contains 2 metrics, 0 project traces, and 214 bytes | PASS |
| In-app Chromium M36 timing | 10,000-metric sparse telemetry P95 0.10 ms; 1,024-page state-update P95 0.10 ms | PASS |
| Firefox desktop | Browser unavailable on verification host | PENDING EXTERNAL TARGET |
| Safari desktop | Requires current macOS/Safari target | PENDING EXTERNAL TARGET |
| Android Chrome | Requires representative physical low/balanced device and thermal run | PENDING EXTERNAL TARGET |
| iOS Safari | Requires representative physical iPhone/iPad and thermal run | PENDING EXTERNAL TARGET |
| `axiom-standalone.html` over HTTP | 36,868,888 bytes; 169 modules; SHA-256 `d9792b52d99f8c5eba001c9ce2587ee2a5ceb599048ab243a3ddffce6fcf535e`; two-build canonical witness; startup and project reloads use embedded AxiomTitle.glb; animation.glb remains test-only | PASS |
| `axiom-standalone.html` by double-click | Rebuilt M36 artifact user-confirmed on 2026-08-13: deterministic zero-worker fallback verified and typed extension VM verified under direct-file launch | PASS |
| Standalone project New/Open | Rebuilt hosted standalone creates New and opens `Test_01.axiom`, reloads embedded animation.glb, renders 19,754 triangles, and reports no warnings/errors; exact direct-file rerun pending | PASS HOSTED / DIRECT-FILE RECHECK PENDING |
| Portable project Save location | Native Save As with stable `axiom-project` picker ID when supported; cancellation never duplicates into Downloads; Downloads fallback on unsupported hosts | PASS UNIT / MANUAL DESTINATION CHECK PENDING |

## Delivery security

The modular development/editor build should be served with:

- `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `Cross-Origin-Resource-Policy: same-origin`

The generated single-HTML player necessarily uses inline style/script, data-URL
modules, and an embedded asset provider. It is intended for offline local delivery.
A hosted single-file deployment needs a hash-based CSP generated from the exact
artifact; broad `unsafe-inline` is not an approved hosted policy.
