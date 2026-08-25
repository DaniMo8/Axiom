# Project v2 persistence snapshot specification

`createProjectV2PersistenceContext` (AX-PRJ-163) accepts only an explicit frozen resource graph, reference edges, and reviewed build settings. It validates them against the exact normalized project and blob generation. It never chooses an entry Game or discovers references by inspecting legacy payloads.

`prepareProjectV2PersistenceSnapshot` (AX-PRJ-164) is the shared preparation boundary for portable Save and durable checkpoints. The context must match project ID, revision, and blob generation. Preparation rebuilds and validates the migration plan and package, reconstructs the normalized legacy projection, proves canonical source equality and source hash continuity, and returns canonical package bytes plus their SHA-256 hash. No storage or workspace state changes occur.

New projects and v1 Open have no implicit production context. Verified v2 Open or an explicit reviewed configuration command may install one. Any project revision or blob-generation change makes the context stale until the owning authoring command supplies a reviewed replacement. Save and checkpoint must reject missing or stale context before publication.

`configureWorkspaceProjectV2Persistence` (AX-PRJ-165) installs that reviewed context only if the live project and blob generation remain unchanged throughout validation. `saveWorkspaceProjectV2` (AX-PRJ-166) is the portable v2 Save boundary. It uses AX-PRJ-164 and wraps the exact prepared package with the generation-fenced blob corpus. A verified v2 Open restores the matching context atomically; New and v1 Open clear it.

`commitPreparedProjectV2Checkpoint` (AX-PRJ-167) independently hashes and decodes AX-PRJ-164 bytes, verifies package identity/revision, stages and reads back the exact bytes, then publishes the two-generation head last. Existing cleanup remains advisory after publication.

`createProjectSessionV2` and `checkpointProjectSessionV2` (AX-PRJ-168/169) retain the matching context beside the normalized editing projection and publish only prepared v2 bytes for v2-backed sessions. Project and context advance only after the durable checkpoint succeeds.

`restoreProjectV2FromStore` (AX-PRJ-170) verifies the head descriptor, exact generation hash, canonical v2 package, migration reconstruction, and project identity. Current failure falls back to the previous generation and returns that generation's matching context and bounded diagnostic.

`restoreProjectWorkspaceFromStore` (AX-PRJ-171) is the production dual-generation selector. It examines current then previous exactly as named by the head, verifies the exact hash, then decodes that generation as v2 or v1. A newer valid v1 checkpoint always outranks an older valid v2 checkpoint; schema preference never overrides durable revision order.

`commitWorkspaceProjectCommandV2` (AX-PRJ-172) accepts the explicit post-command resource set, reference edges, and build settings from the owning domain coordinator. It validates the command journal result and prepared package before storage, checkpoints v2 publication-last, and advances the normalized project and matching context together. It never scans payloads to invent references.

Legacy checkpoint commands reject v2-backed sessions rather than downgrade them. `commitWorkspaceProjectCommandV2UnchangedReferences` (AX-PRJ-173) is available only when the caller's command contract guarantees reference topology is unchanged. It requires a current context, proves that the complete typed resource identity set is unchanged, reuses the reviewed edges/settings, and still rebuilds the closure/package at the new revision.

`renameWorkspaceProjectV2` (AX-PRJ-174) is the first production metadata adapter. It validates the creator-visible name, emits reversible command evidence, preserves the complete resource graph, and checkpoints the new revision as v2.
