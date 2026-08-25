# input/accessibility/localization experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## H34-A tick-bound semantic trace

The ten-minute mixed high-poll model requires 14,515,200 raw-event bytes versus
360,064 semantic bytes (`40.3128x` smaller), below the 8 MiB cap. Live/resolved replay
hashes match and records include binding/context metadata plus explicit migration.
Real physical adapters, focus loss, remapping, cadence, privacy, and browser traces remain.

## H34-B adaptive gamepad calibration

Across 10,000 declared-neutral samples with 0.08 drift, the fixed control emits
3,750 false actions; conservative centre adaptation emits zero (`100%` reduction).
Intended response remains one tick and resolved replay hashes exactly. Real devices,
neutral detection, asymmetric noise, disconnect/index reuse, and low-amplitude user
corpora remain.

## H34-C accessible canvas mirror diffing

Updating 100 changed nodes among 10,000 takes `0.0175 ms`, matches every generation,
and retains focus by durable identity after reorder. Numeric gates pass. Real DOM
mutation/assistive-technology cost, screen readers, live regions, modal focus,
keyboard-only navigation, 320 px/200% zoom, and manual WCAG corpus remain.

## H34-D glyph-demand atlas

A 2,048-glyph demand set plus explicit replacement glyph uses 8,392,704 bytes versus
268,435,456 whole-font raster bytes (`96.8735%` reduction). Generating the first 100
glyph control takes `2.5420 ms`, and the atlas remains below 32 MiB. Actual font
parsing/rasterization, Arabic shaping, CJK, combining marks, emoji, RTL, fallback
chains, browser text metrics, and eviction/context loss remain.

Eight isolated tests cover compact replay, calibration, mirror focus/diffs, glyph
residency/fallback, degenerate modes, and malformed limits. Governance and TypeScript
gates pass.
