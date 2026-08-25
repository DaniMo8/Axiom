# Summit Rush reference project

This folder defines Axiom's first Phase 1 native reference-project fixture.
`buildSummitRushReferenceProject` composes a portable `summit-rush.axiom2` bundle
from the existing `assets/workbench/summit_rush.glb` source asset. The bundle owns
stable Project, Game, Scene, Asset, Data, Entity and component IDs and embeds the
GLB bytes; it never depends on this source path after publication.

This fixture currently proves authoring identity, four-domain closure and native
save/reopen only. The existing title-page Summit Rush launcher remains separate.
Editor Play and project-specific standalone runtime integration are still pending.
