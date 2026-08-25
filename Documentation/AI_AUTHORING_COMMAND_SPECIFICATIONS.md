# AI authoring command specifications

AX-APP-353 `applyAiGraphDraft` accepts a live AI graph owner and a frozen exact draft containing state, action, transition, blackboard, perception, optional navigation target, and 0–256 patrol waypoint IDs. It compiles candidate state and binding owners before replacing active authority. Failure preserves the prior graph. Success returns a frozen exact state/reference-count receipt.

AX-APP-355 `replaceGameAiCoordinatorAuthoredProgram` candidate-builds a program and scheduler from canonical authored root/action/transition IDs, allocates the stable agent, then atomically replaces prior program authority. Runtime snapshots expose the exact authored action state ID.
