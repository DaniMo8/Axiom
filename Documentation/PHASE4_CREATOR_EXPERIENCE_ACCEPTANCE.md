# Phase 4 creator experience acceptance

Phase 4 separates Axiom's creator product from its detailed agent and developer surface while preserving one validated command boundary.

## Delivered journeys

- Home owns startup and exposes New Project, Open Project, Asset Viewer and Summit Rush.
- New Project is guided by template, name, target and visual quality; failed creation retains the prior project.
- Project Overview leads to Game, Scene, Assets, Data and Play.
- Game uses structured list editors for common rules instead of pipe-delimited source fields.
- Scene keeps the viewport dominant with hierarchy and contextual inspection.
- Assets keeps stable Asset ID visible and adapts details to the selected type.
- Data starts with schema/table and record-oriented editing.
- Play visually isolates the game and exposes Stop; authoring remains an isolated fork.
- Developer Tools is opt-in and stores visibility as a user preference, not project data.

## Agent authoring

`globalThis.axiomAgent` provides `summary`, `nextActions`, `find`, `search` and `invoke`. Search ranks a compact set of project, game, scene, asset and data tasks. Invocation delegates to the same Workbench commands used by creator controls, so it does not introduce a second mutation path.

## Acceptance evidence

- TypeScript production and test builds pass.
- Governance verifies every production import against the approved catalog.
- Focused tests cover Home readiness, route commitment, structured Game editing, facade inspection/search/invocation, Asset type projection and creator semantics.
- The full core gate covers project round trips, Play isolation, accessibility, standalone output and golden projects.

Phase 4 intentionally keeps advanced engine diagnostics available; they are hidden until Developer Tools is enabled.
