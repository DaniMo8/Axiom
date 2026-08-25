# Milestone 15 material pipeline verification

Status: COMPLETE
Date: 2026-08-06

## Automated evidence

- Governance: 115 contracted exports; production imports only APPROVED APIs.
- Core suite: 159/159 tests pass with strict production, test, tool, and
  experiment compilation; five asset hashes and the 18,587,688-byte rig
  regeneration are exact.
- Parser: legal core sampler state, `OPAQUE`/`MASK`/`BLEND`, cutoff, normal
  scale, occlusion strength, and emissive factor/texture are retained; invalid
  enums/ranges and unsupported UV sets still reject atomically.
- Samplers: all legal filters, all wrap families, validation-before-allocation,
  partial cleanup, and exact-once destruction pass.
- Pass queues: stable opaque/masked partition, deterministic far-to-near blend
  order, atomic rejection, and fixed scratch ownership pass. A 100,000-instance
  mixed queue completed in 53.1 ms in the cold Node test.
- Production lifecycle: creation, draw, rollback, selected-scene filtering,
  animation, context loss/restoration, and exact-once destruction pass.

## Browser evidence

Chrome 150 / WebGL 2 on Windows passed the full CDP gate and 320 px, DPR 2,
and maximum-buffer clamp variants. There were no page errors, console errors,
or WebGL errors. The 120-frame typed-array tripwire reported zero allocations.

| Case | Frame P95 | GPU | Visible pixels |
|---|---:|---:|---:|
| animated 1280×720 | 7.00 ms | 0.12 ms | 4065/4096 |
| static import | 7.10 ms | 0.14 ms | 4096/4096 |
| animated re-import | 7.10 ms | 0.17 ms | 4065/4096 |
| 320×568 | 7.10 ms | 0.11 ms | 3598/4096 |
| DPR 2, 2560×1440 buffer | 7.10 ms | 0.18 ms | 4096/4096 |

Context recovery, orbit, middle-button pan, zoom, animation controls, stop and
restart all passed. Estimated GPU memory remained 77.0 MiB for the animated
human and 72.0 MiB for the static human, below the 256 MiB gate.

The deterministic five-quad material fixture passes in Chrome 150 and Edge 151
with identical classification: 10,488 opaque-red, 0 rejected-mask green, 9,424
blended-blue, 18,783 emissive-magenta, and 18,207 neutral normal/occlusion pixels
of 921,600, with `NO_ERROR`. Its two equal sampler descriptors share one immutable
owner, while per-texture aliases remain intact. Fixture generation is byte-identical
at 2,812 bytes with SHA-256
`d271441ed165e5517a2a5d2553db3658ce5d83dcfadec91a15738ef164b2630b`.

## Decisions

- Separate sampler objects are adopted; texture storage is never cloned for a
  different sampler.
- Derivative tangents remain adopted for Tier 2.
- Vertex colors and secondary UVs remain explicit loader rejections pending a
  measured asset requirement.
- Stable object-level alpha sorting is the compatibility baseline. Intersecting
  transparent triangles and order-independent transparency remain later work.

PNG/JPEG dimensions are inspected before
decode, decoded dimensions must match, cumulative pixels are bounded, partial
owners close on failure, and immutable samplers deduplicate by descriptor.
The original milestone acceptance is fully certified on both locally available
browser families. Khronos extension coverage beyond the documented core subset
is future asset-pipeline scope, not Milestone 15 debt.
