---
name: axiom-blender-bridge-development
description: Research, implement, test, and validate Axiom's Blender discovery, extension, task, result, diff, recovery, and Asset-publication integration. Use for engine capability work on the bridge itself; do not use for ordinary Blender asset creation.
---

# Axiom Blender bridge development

Read `AGENTS.md`, `Documentation/VALIDATED_FUNCTION_WORKFLOW.md`, and [references/architecture.md](references/architecture.md) before changing bridge code.

## Capability workflow

Use **discover → research → contract → experiment → verify → validate → adopt**. Search the approved catalog first. Keep candidates in experiments until their contract, failure policy, ownership, allocation, compatibility, fallback, representative tests, and performance budget pass.

## Architecture invariants

- Blender is an untrusted external worker. It cannot publish an Asset, edit a Scene instance, assign an existing stable ID, retry a task, or approve a result.
- Prefer a private, bounded, one-use job package and child process over a permanent unauthenticated socket. MCP is an optional control adapter, not production authority.
- Qualify exact Blender major/minor lanes and record the full version/build hash. Never accept every future version from a minimum-version comparison.
- Ship a self-contained Blender Extension with a manifest, matched code/package versions, explicit file permission, no network permission unless genuinely required, and reproducible packaging.
- Task and result schemas bind Asset ID, base generation/digest, nonce, expiry, operation, recipe, dependency closure, output inventory, byte ceilings, tool versions, and exact file digests.
- Verify the returned files, parse the actual GLB, validate stable subresource IDs, and stage a semantic diff before publication.
- Publish only through the ordinary Asset/Project transaction. Ambiguous outcomes reconcile from durable state and are never blindly retried.
- UI and agent operations use the same validated command and receipt.

## Evidence

Test supported Blender lanes with real background and interactive runs. Cover model/material, rig/skin/animation, prefab assembly, collision, LOD and bake corpora; rename/reorder identity; crashes and partial output; replay/expiry; stale generations; restart recovery; performance budgets; accessibility; Project Save/Open; Play isolation; and standalone reachability.

Use only official Blender documentation for API and compatibility claims. Record any inference separately from confirmed behavior.
