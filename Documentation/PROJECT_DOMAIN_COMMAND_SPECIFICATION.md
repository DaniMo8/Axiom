# Project domain query and command specification

AX-PRJ-175 creates an immutable query snapshot for exactly one creator domain: Game, Scene, Asset, or Data. It owns and canonicalizes the normalized query, requires domain-compatible typed result IDs, sorts results by canonical typed identity, fences the domain revision, and binds both query and complete result snapshot to SHA-256.

AX-PRJ-176 creates the shared UI/agent mutation command envelope. It requires a typed receipt-class command ID, exact expected revision, canonical operation and payload, and a unique sorted set of affected IDs owned by the selected domain. The command digest covers every field.

AX-PRJ-177 creates the immutable mutation receipt. It independently rehashes the command, requires a distinct typed receipt ID, enforces unchanged revision for a no-op or exactly one revision advance for a change, and requires changed plus unchanged IDs to form an exact non-overlapping partition of the command's affected IDs. UI and agents must invoke the same domain command owner and consume the same receipt rather than independently recreating it.

AX-PRJ-178–181 adapt the canonical Game document list, Scene hierarchy query, Asset catalog, and Data table window to this shared snapshot. The adapters call the existing validated domain query owners, retain their exact revision or generation fence, and expose only sorted typed IDs plus canonical normalized query evidence.

AX-PRJ-182–184 are the first real shared mutation adapters. Scene entity rename, Asset catalog publication, and Data row upsert each require the exact domain, current revision/generation, operation, canonical payload, and one typed target. They prepare the immutable receipt before invoking the existing validated owner, then return that same receipt after commit.

AX-PRJ-185 binds Game document rename to its durable ProjectWorkspace owner. It verifies the domain command and payload, prepares the shared receipt, embeds the command digest in the reversible project journal command, and uses the unchanged-reference v2 checkpoint path. No second Game authority is introduced.
