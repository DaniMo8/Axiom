# Blender staged-pull authority research

Status: research and experimental contract; not approved or production authority  
Date: 2026-08-24

## Discovery

The approved `AX-BLD-005`/`006` patch pair fences a Blender revision and GLB digest,
but the current add-on writes an adjacent mutable JSON receipt and records only object
IDs. It has no authenticated task, no one-use authorization, no stable bone or clip
identity inventory, no owned staged bytes, and no durable recovery decision. The Asset
workspace specification requires Pull Changes to enter the ordinary staged diff and
validation path; Blender must never publish directly.

No catalog capability satisfies that complete boundary. Catalog verification currently
stops on stale `AX-AST-135` evidence, so this work remains an isolated experiment and
does not alter approval-bound files.

## Primary-source findings

- Blender's current glTF operator supports selection-only export, custom properties as
  glTF `extras`, +Y-up conversion, skins, and animations. These are transport features,
  not authentication or publication authority:
  https://docs.blender.org/api/main/bpy.ops.export_scene.html
- Blender custom properties are therefore suitable for carrying Axiom Asset, node,
  bone, and clip IDs into exported glTF, provided Axiom validates completeness and
  uniqueness after export. A display name is never identity.
- Blender's manual describes `.blend` recovery through last-session and autosave files.
  That protects DCC authoring work but does not make an adjacent Axiom receipt durable
  or authorize Axiom publication:
  https://docs.blender.org/manual/en/5.3/files/blend/open_save.html
- Blender application handlers warn that data mutation must be treated carefully when
  other Blender threads may access it. Axiom should not use a background handler as a
  silent authoring or publication channel:
  https://docs.blender.org/api/3.3/bpy.app.handlers.html

## Chosen boundary

`BLENDPULL1` is an Axiom-side, prepare-only staged-pull authority. The host supplies an
authenticated one-use task verifier and SHA-256 implementation. The boundary snapshots
GLB bytes, binds the exact Asset ID/base revision/base digest/task/expiry, validates a
complete stable node/bone/clip inventory, and creates a deterministic diff and candidate
identity. Apply is deliberately a separate revision-fenced operation. A recovery
reconciler accepts only the exact prior or exact next owner state and rejects ambiguity.

This is higher value than expanding Blender editing operators: it makes every future
mesh, rig, animation, collision, LOD, or bake task use the same safe return path.

## Contract

- Task schema: `AXBLENDTASK1`; result schema: `AXBLENDRESULT1`; candidate schema:
  `AXBLENDPULLCAND1`; journal schema: `AXBLENDPULLJOURNAL1`.
- IDs are 32 lowercase hexadecimal characters; digests and authentication tags are 64.
- Task authentication is verified over an exact canonical task statement by an injected
  host authority. The experiment never treats a path, port, UI state, or Blender process
  as authentication.
- `taskId` is one-use. Expired, future-issued, replayed, wrong-session, wrong-Asset,
  stale-base, malformed, unauthenticated, or error results cannot stage.
- Error results are authenticated and actionable but contain no GLB bytes and cannot
  become candidates.
- Success snapshots caller bytes before the first await, then verifies their exact hash.
  Prepared candidates carry module-local authority; a structurally similar forged object
  cannot apply, and journal callbacks cannot re-enter the same candidate.
- Every exported node, bone, and clip has a stable ID. IDs are unique within their kind;
  node and bone records reference the exact Asset ID. Rename and ordering do not affect
  identity. Missing IDs are errors, not inferred from names.
- Diff sets are deterministic and sorted. Removal is shown in preview; staging does not
  mutate the owner.
- Apply checks the task, candidate, expected owner revision/digest, and one-use ledger in
  one synchronous critical section. An injected durable journal writer must return before
  the task ledger or next owner is exposed; a writer failure leaves both unchanged.
- Recovery recognizes only exact prior or exact next state. Anything else is retained for
  investigation. Approval/adoption must never automatically retry the originating pull.
- Complexity is `O(bytes + identities log identities)`; allocations own one GLB snapshot
  plus bounded identity/diff records. This is not a frame hot path. A 16 MiB/10,000-ID
  corpus should prepare within 250 ms P95 on the supported development runtime.

## Honest fallbacks

When Blender or authenticated bridge authority is unavailable, creators may use direct
GLB/glTF import, primitives/blockout, material overrides, primitive collider generation,
rig mapping, clip trim/loop/events metadata, supported LOD generation, or export a handoff
package for another DCC. These do not provide sculpting, UV authoring, weight painting,
full rig creation, or full keyframe animation.
