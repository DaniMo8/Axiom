# Project reference repair plan specification

AX-PRJ-186 independently recomputes and verifies a clean project reference closure before planning any repair. Replace and migrate require a distinct existing replacement of the same typed identity kind and enumerate every incoming edge as an explicit field rewrite. Trash and delete never cascade silently: every incoming edge becomes a blocker. Plans bind the closure digest, four domain revisions, exact target/replacement, ordered rewrites/blockers, and a SHA-256 plan digest. Planning performs no mutation.

AX-PRJ-187 recreates the complete plan from independently verified closure evidence and rejects altered, stale, mutable, or foreign plans. A domain coordinator may adopt a plan only after this check and must still apply all rewrites and the resource operation in one prepared transaction.

AX-PRJ-188 binds a project-wide delete plan to the exact root of a validated World entity deletion preview. AX-PRJ-189 provides the corresponding typed Asset review boundary for replace, trash, delete, and migrate. Both retain the generic closure/revision/digest fences and perform no mutation.
