# Procedural terrain project persistence specifications

Status: APPROVED production integration.

`commitWorkspaceProceduralTerrain` (AX-PRJ-095) compiles both caller definitions
through AX-TER-026 and AX-TER-031 before creating canonical `AXTER1` payload data.
It creates or replaces the single `axiom.procedural-terrain` World entry using
UUIDv7 identity stability, full envelope validation, journal hashes and checkpoint-
first publication. Compilation, identity, digest, storage, cancellation or stale
workspace failure preserves the current project and always releases candidates.

`copyWorkspaceProceduralTerrain` (AX-PRJ-096) resolves the unique durable entry,
requires exact `biome`, `format`, and `terrain` payload fields, compiles both graphs,
returns independently frozen definitions, then releases temporary owners. Missing
entries return null; ambiguous/corrupt documents fail without workspace mutation.

`setTerrainGraphPublisher` (AX-APP-383) installs or clears the asynchronous graph
publication boundary. A valid procedural preview replaces the prior graph owner,
then publishes independently copied terrain and biome definitions. Persistence
failure retains the valid local preview and reports that Save failed. Teardown
clears the callback before graph/session destruction.

`replaceTerrainBrushGraphs` (AX-APP-384) compiles both replacement definitions
before publishing either. Biome compilation failure destroys the terrain candidate;
success atomically swaps both preview owners, destroys both priors and redraws the
material preview. Production invokes it on initial restore and every Open/New
project change when a durable terrain entry exists.
## Revised AX-APP-208 graph-document authoring

The Terrain panel exposes the full canonical height-node and biome-layer JSON
documents in bounded native text editors. Apply compiles both candidates before
authority replacement, so malformed JSON, invalid topology, or an invalid biome
domain preserves both live graphs. A successful candidate immediately refreshes
the owned preview and publishes independent definitions through AX-APP-383.
Open/New replacement rewrites both editor documents from the accepted immutable
owners. This is an exact list-first graph authoring surface; a visual node canvas
remains presentation work and is not claimed here.
