# Ryu intro remake through the improved Phase 5 workflow

Date: 2026-08-26  
Disposition: **Rig derivative and animated result quarantined; nothing published or placed in a Project**

## Outcome

The remake used real Blender 5.1.1 and the newly added Axiom preflight, portable VFX recipes, clip contract, Extension v2 validation, clean reimport, and Axiom GLB validation. It produced an original 96-frame presentation containing geometric lightning, a blue mesh projectile, camera motion, and limited skeletal motion.

This remains a test candidate. Blender 5.1.1 is an **Untested** lane. The supplied source is a loose GLB with no Axiom Asset ID or Project generation, so the authenticated `AXBLENDTASK2` boundary could not honestly be issued.

## Improved workflow exercised

1. `preflightBlenderAuthoring("animate", …)` correctly blocked the original source: 1 node, 1 mesh, 0 skins, 0 animations. It returned `source.rig-missing` as an error and directed the agent to create a reviewed rigged derivative.
2. The separate `rig` preflight allowed a derivative operation.
3. A first Blender process created `Ryu_rigged_derivative.glb`, using Extension v2's explicit ID assignment and validation. Every source vertex received a normalized weight to one `presentation_root` bone.
4. The derivative passed mechanical checks: one joint, zero unweighted source vertices, no missing/duplicate object IDs. Its limitation was recorded before animation: it is a one-bone presentation rig, not an articulated humanoid rig.
5. A second Blender process imported that derivative and required exactly one armature and one skinned mesh before authoring animation.
6. The candidate used the exact `AXVFX1` policies returned by Axiom: seven-segment animated-mesh lightning, a radius-0.22 animated-mesh energy projectile, no runtime lights, and no particles.
7. `AXBLENDCLIP1` defined frames 1–96 at 24 fps, role `intro`, no loop/root motion, and explicit events at frames 12, 58, and 88. The contract was embedded on the rig and retained as a sidecar.
8. Extension v2 validation ran before export. Seven visual review frames were rendered automatically.
9. A clean factory Blender process reimported the GLB. Axiom's approved GLB validator then parsed source, rig derivative, and animated candidate.
10. Review stopped without publication because identity, lane, and rig-quality gates remain unresolved.

## Objective evidence

| Product/check | Result |
|---|---|
| Original source | 42,152,188 bytes; SHA-256 `945375079fc130b869b50e31936744922894da08fa3915597ce5b989d156b1d1`; unchanged |
| Initial animation preflight | Blocked correctly: missing rig/skin plus missing source clips |
| Rig derivative | 46,942,620 bytes; SHA-256 `c82a271ba4e3c6f4fc13f36ce5d95b5b2da1de4d766b47adaca1fb76ae88f608` |
| Axiom derivative parse | 3 nodes, 1 mesh, 1 skin, 0 animations |
| Extension v2 rig validation | 1 joint, 0 unweighted source vertices, 0 missing IDs, 0 duplicate IDs |
| Animated candidate | 47,027,792 bytes; SHA-256 `1761b46a16c4c18a065610c84ba096564ef7e08fdd65d62aa2792ee8500dce6f` |
| Clean Blender reimport | Pass: 11 objects, 9 meshes, 1 armature, 1 joint, 1 camera, 8 actions |
| Contract preservation | Pass: candidate-only and clip-contract extras survived clean reimport |
| Axiom candidate parse | Pass: 11 nodes, 8 meshes, 1 skin, 8 animations, 4 materials, 4 images |
| Focused workflow tests | Pass: 3/3, including zero-exit traceback rejection and VFX/clip contracts |
| Supported-lane acceptance | Not claimed; Blender 5.1.1 remains Untested |
| Publication | Not attempted |

The rig derivative is mechanically valid but visually limited. A single bone can move the complete character without corrupting weights, but cannot pose arms, hands, torso, head, or legs independently. It is valid evidence for the staged derivative workflow, not a production-quality fighting-game rig.

## Before/after ease assessment

| Workflow | First run | Improved remake |
|---|---:|---:|
| Safe candidate creation | 4/10 | 6/10 |
| End-to-end Axiom round trip | 2/10 | 3/10 |

The two-point candidate improvement came from machine-readable preflight, explicit VFX and clip contracts, structured traceback policy, Extension v2 identity/weight reporting, and an objective staged rig derivative. The end-to-end score moved only one point because the compact agent facade still cannot issue or review a real task, and a loose source cannot acquire legitimate Asset identity within this flow.

## Forced low-level escapes

- No `asset.blender.author` facade journey was callable for a loose asset. Task-local TypeScript and Blender Python were still required.
- Extension v2 is an editor/operator package, not an `AXBLENDTASK2` package executor. It does not read the authenticated task, enforce expiry/output containment, emit `AXBLENDRESULT2`, or render/verify evidence automatically.
- There was no approved Asset-ID allocator for turning the loose source into a selected Project Asset. The test correctly omitted the authenticated task instead of inventing an Asset ID.
- Rig generation required direct Blender API work. Axiom supplied the gate, but not a rig template, semantic bone contract, automatic weights workflow, or visual review rubric.
- The scripts manually emitted `AXIOM_TASK_COMPLETE`. Blender still returns process exit code 0 after uncaught Python exceptions, so a parent worker must parse completion evidence rather than trust exit status.
- Axiom validation ran from a task-local Node runner against the built module rather than through the candidate review screen.

## Defects found

1. **Extension v2 misclassifies non-skinned geometry.** `unweightedVertices` counts floor, projectile, and VFX mesh vertices even though they intentionally have no armature. The test had to add an `AXIOM_NON_SKINNED` marker vertex group to presentation meshes. Validation should inspect only meshes bound to an armature.
2. **Exported punctual lights block Axiom parsing.** With `export_lights=True`, Blender made `KHR_lights_punctual` required; Axiom rejected the GLB as an unsupported required extension. The remake honored `runtimeLight:false` and re-exported with lights disabled. Axiom should flag this before export and distinguish Blender preview lights from runtime products.
3. **GLB reimport creates a Blender-only presentation object around the skinned derivative.** The GLB contains one mesh and one skin in Axiom. Blender's importer projects its armature/mesh node structure as an additional unskinned `Icosphere` object. The reviewed animation recipe now selects the sole armature-bound mesh and removes this importer-only projection before authoring; it is not an additional exported Axiom mesh.
4. **Extension report source is blank before save.** The pre-export report records `source:""` even though a known imported candidate is being edited. Source identity should come from the governed task, never inferred from the `.blend` filename.
5. **Budget figures lack actionable context.** The extension reported 417,720 triangles and 167,772,160 estimated texture bytes, but did not compare them with a task budget or classify them as Problems.
6. **Material API warning remains.** Extension/test scripts use `Material.use_nodes`, deprecated for Blender 6.0. Compatibility testing should catch API deprecations per lane.
7. **Clip/action mapping is opaque after reimport.** Eight actions exist, but the validator does not report which action owns the skeletal clip versus VFX transforms. The explicit sidecar prevents ambiguity, but review should bind each exported animation channel to its contract.

## Prioritized improvements

1. Finish the compact facade path: select/import Asset → preflight → create reviewed rig derivative → review → issue animate task → review result. Every step should return the same receipts as the UI.
2. Make Extension v2 a real task-package worker with authenticated input/result schemas, expiry, output containment, expected inventory, completion marker, bounded logs, and structured warnings.
3. Fix skin validation to evaluate only armature-bound meshes and validate normalized nonzero weights, joint indices, inverse binds, rest pose, and animated bounds.
4. Add reviewed rig templates and semantic bone requirements. A one-bone derivative should be labelled “presentation root only” and remain blocked for any request requiring articulated posing.
5. Add exporter compatibility preflight. Reject or strip runtime-disabled lights, identify unsupported required extensions, and validate the exact result GLB before completing the worker task.
6. Integrate source/result structural diff, VFX recipe conformance, clip-event/channel mapping, review frames, and budgets into the candidate inspector.
7. Make review evidence automatic and deterministic: clean factory reimport, Axiom validation, hashes, structured warnings, preview frames, and inventory in `AXBLENDRESULT2`.
8. Add budget policy to the issued task and Extension report, including explicit triangle, texture, animation-key, joint, output-byte, and render-time ceilings.
9. Add a supported mechanism to import a loose GLB as a new Axiom Asset before Blender authoring, assigning a real stable Asset ID through the ordinary Asset transaction.
10. Test the full remake on supported Blender 4.5 and 5.2 lanes before claiming compatibility; retain 5.1 evidence only as untested-lane diagnostics.

## Artifact inventory

- `workflow_contracts.json` — actual Axiom preflights, portable VFX recipes, and clip contract
- `Ryu_rigged_derivative.glb` / `.blend` — separately staged limited rig candidate
- `rig_derivative_evidence.json` — Extension v2 validation and limitation
- `RyuIntroRemake_candidate.glb` / `.blend` — quarantined animated candidate
- `preview_001.png`, `016`, `032`, `058`, `072`, `088`, `096` — automatic review frames
- `blender_evidence.json` — Extension report and structured completion evidence
- `candidate_reimport_validation.json` — clean Blender reimport evidence
- `axiom_candidate_review.json` — approved Axiom parser comparison and blockers
- `create_workflow_contracts.mts`, `create_rigged_derivative.py`, `create_intro_candidate.py`, `validate_candidate.py`, `validate_with_axiom.mjs` — reproducible task-local runners

Neither candidate is authorized for publication. A supported Blender lane, a real selected Asset ID/generation, authenticated task/result envelopes, articulated-rig review, semantic candidate review, and explicit creator approval remain required.
