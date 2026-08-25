# Milestone 18 capability and delivery verification

Status: COMPLETE ON AVAILABLE TARGETS; EXTERNAL DEVICE MATRIX PENDING  
Date: 2026-08-06

- AX-PLT-003 passes numeric-limit, extension, immutability, and malformed-host tests.
- AX-REN-006 passes every exact tier boundary and invalid-record case.
- Production selects and reports the tier; restoration redetects capabilities.
- 159/159 tests pass; governance covers 115 exports and production reaches only
  approved functions. Asset hashes and deterministic rig regeneration pass.
- Chrome 150 passed full, 320 px, DPR 2, and clamped-buffer cases. Tier 2 was
  selected; P95 was 7.0–7.1 ms, GPU 0.11–0.52 ms, memory 72–77 MiB, and
  WebGL/page/console errors and hot typed-array allocations were zero.

Chrome 150 and Edge 151 both pass the full production gate. Forced production
Tier 0 and Tier 1 each render more than 4,000 sampled non-background pixels with
`NO_ERROR`, 7.0–7.1 ms P95, context recovery, and no warm typed-array allocation.

WebGL 2 core is mandatory and optional extensions never determine correctness.
Rigs above 32 joints per primitive reject explicitly and must be partitioned by
the future asset pipeline. Direct `file:` module execution is unsupported; the
self-written local HTTP server is the compatibility launch path.

The deterministic builder produces a byte-identical 25,044,886-byte single HTML
containing 30 production modules, CSS, and `human-rigged.glb`; SHA-256 is
`55b396e46e898f2206a97d80ec1ca45f380de15aff2c564915e27599a985c93e`.
Automated direct `file:` navigation is prohibited by the browser-control security
policy. The user manually confirmed that the artifact loads directly by double-click
on 2026-08-06, closing the standalone file-origin gate. Firefox, Safari, Android,
and iOS targets are unavailable on this host and remain external certification gates.
