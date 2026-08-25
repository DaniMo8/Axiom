# Scene Generator production-integration research

Status: COMPLETE FOR SPECIFICATION  
Updated: 2026-08-07

## Question

How should the approved indoor solver, blockout owner, project command, workspace
commit, and accessible UI enter production without weakening renderer or project
transaction ownership?

## Designs considered

1. Put generation directly in `main.ts`. Rejected: policy, identity creation,
   persistence, and cleanup become untestable event-handler state.
2. Let the UI own a SceneEngine. Rejected: it would bypass the existing
   generation-fenced first-frame handoff and duplicate renderer lifecycle policy.
3. Use a dedicated integration owner with one injected atomic preview publisher.
   Selected: generation and save can be hostile-tested independently, while the
   caller retains sole authority over renderer replacement.

## Ownership and failure findings

- A generated `DecodedGltfScene` aliases the live `IndoorBlockoutScene`; therefore
  its owner must outlive the SceneEngine using it.
- A new preview is built completely before publication. On publication failure,
  only the candidate plan/blockout are destroyed and the prior preview survives.
- After successful publication, the publisher guarantees the former engine no
  longer reads the former blockout, so the integration may release that owner.
- A successful non-generator scene handoff explicitly clears retained preview
  ownership only after its first-frame transaction. Failed imports preserve it.
- Save derives both the forward envelope and journal command from one closed-over
  edit owner. `commitWorkspaceProjectCommand` validates hashes and persists before
  publishing memory; the edit is destroyed in `finally`.
- UUIDv7 generation uses one private monotonic generator and cryptographic entropy.
  IDs are generated only for candidates and are never reused after failure.
- A linear mission graph is the deliberately simple first authoring policy. It
  exercises deterministic spatial generation without pretending that mission-graph
  editing, prefab selection, or branching UX already exists.

## Novel improvement

Preview is treated as a replaceable compiled artifact rather than mutable editor
state. The UI retains only settings; the integration retains the proof-linked plan;
the renderer consumes a separate immutable scene facade. This three-authority split
allows future worker generation or prefab compilation without changing the UI or
renderer transaction.

## Acceptance decision

Proceed with an isolated integration owner, exact rollback tests, save-through-real-
workspace tests, then Chromium production handoff, context recovery, governance,
and standalone rebuild. Do not add a main-program call before approval.
