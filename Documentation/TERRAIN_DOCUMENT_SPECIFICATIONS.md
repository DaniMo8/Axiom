# Terrain Document Specifications

AX-TER-037 through AX-TER-040 define a bounded immutable terrain document for
create/import, erosion, holes, water, foliage and biome-material commands. Existing
brush/session authorities continue to own sculpt, flatten, smooth, biome painting
and undo. Each document command computes the exact dirty LOD chunks and returns a
frozen generation/product-hash receipt for renderer, persistence, and agents.

Open **Terrain document operations**, enter a command, then choose **Apply &
regenerate chunks**. The visible result reports operation, generation, affected
LOD chunks and deterministic receipt. Documents encode/import as JSON artifacts;
the publisher boundary accepts the same compiled authority for project/runtime use.
AX-PRJ-113/114 journal and independently restore that document. Erosion, hole, and
water height deltas publish through the existing Outdoor Terrain lane, which rebuilds
the visible mesh and collision candidate with rollback. Foliage and biome-material
commands are retained in the same generation and LOD receipt for their specialized
renderer consumers rather than being reduced to demo-only height edits.
