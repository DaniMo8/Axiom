# Axiom–Blender forward test: Ryu intro candidate

Date: 2026-08-26  
Disposition: **Quarantined candidate; not published and not placed in a Project**

## Requested outcome and interpretation

The test attempted an original short presentation inspired only by the broad ideas of a dramatic lightning entrance and a blue energy projectile. It did not recreate Super Street Fighter II timing, choreography, camera cuts, or frames. The supplied character was preserved and used as visual source material.

The request could not be fulfilled as character pose animation: Axiom's parser and Blender both found one mesh, zero skins, zero armatures, and zero animations in `assets/Ryu.glb`. Rigging and skinning would be a separate, substantive derived-asset task. The honest test scope was therefore object/camera animation plus portable mesh-based effects around the static character.

## Workflow performed

1. Read Axiom's Blender authoring skill and its connection/round-trip, rig/animation, and scene-assembly references.
2. Ran `npm run blender:discover`. Axiom found Blender 5.1.1, build `b70da489d7f4`, Python 3.13.9. The compatibility matrix classifies 5.0–5.1 as **Untested**, with no `axiom.blender/2` protocol.
3. Inspected the loose source without mutating it. SHA-256 was `945375079fc130b869b50e31936744922894da08fa3915597ce5b989d156b1d1`; size was 42,152,188 bytes.
4. Because there was no supported connected task lane, used a bounded task-local Blender background script. It imported the GLB, parented the imported root under a candidate-only wrapper, added five mesh-exportable lightning curves, a mesh projectile, presentation lights/floor, and an animated camera. The wrapper has source hash, candidate-only, and untested-lane extras.
5. Rendered five review frames, saved a `.blend` working candidate, and exported one GLB with explicit Y-up, animations, extras, camera, and light settings.
6. Started a clean factory Blender process and reimported the exported GLB. Reimport succeeded.
7. Ran Axiom's approved GLB parser/validator over both source and candidate from the existing built engine. The result is recorded in `axiom_candidate_review.json`.
8. Stopped at review. No Asset ID was invented, no `.axiom2` was edited, and no publication or Scene placement was attempted.

## Objective results

| Check | Result |
|---|---|
| Source unchanged | Pass; size/hash remained 42,152,188 bytes / `945375…b1d1` |
| Real Blender execution | Pass; Blender 5.1.1 build `b70da489d7f4` imported, rendered, saved, and exported |
| Candidate GLB | Pass; 42,265,292 bytes, SHA-256 `16ebd10a2081a6010262c1adddbc2531f47b2a67257354748ae74d48838c9e2b` |
| Clean Blender reimport | Pass; 12 objects, 8 meshes, 1 camera, 8 actions |
| Axiom GLB validation | Pass; 1 scene, 12 nodes, 8 meshes/primitives, 4 materials, 4 images, 0 skins, 8 animations |
| Identity extras | Partial; source hash and candidate-only extras survived reimport |
| Stable Asset ID | Blocked; source has no embedded Asset ID and no selected Axiom Project supplied one |
| Character pose animation | Blocked; source has no rig/skin |
| Governed bridge round trip | Blocked; Blender 5.1 is untested and negotiates no Axiom protocol |
| Publication | Correctly not attempted |

Blender reported that area lights are unsupported by the glTF exporter. This is useful evidence: the preview lighting is Blender presentation evidence, not a portable Axiom lighting result. The lightning and projectile are geometry with transform animation, which is portable; Blender emission appearance still requires verification in Axiom's renderer.

## Successes

- The authoring skill gave clear ownership and stop boundaries and prevented a loose GLB from being mistaken for an authored Axiom Asset.
- Discovery precisely reported version/build and did not silently promote the installed version.
- Blender imported the model quickly and exported animation/extras that both Blender and Axiom could parse.
- A candidate-only wrapper allowed non-destructive object animation while keeping imported source objects intact.
- Axiom validation provided a concise structural comparison: source `1 node / 0 animations`; candidate `12 nodes / 8 animations`.
- Review PNGs make start, lightning, charge/projectile, and ending states inspectable without opening Blender.

## Blockers and low-level escapes

- `axiomAgent.blender()` / `asset.blender.preflight` can explain compatibility in the browser, but there is not yet an agent-callable create-task/export/review sequence for this lane. The test had to leave the high-level facade after discovery.
- No connected Extension protocol was available, so the test used Blender CLI and a task-local Python script. That is an offline/degraded experiment, not the governed bridge.
- The source was a loose file, not a selected Asset generation. There was no stable Asset ID, usage list, task expiry, allowed output manifest, or reviewed generation to carry through.
- The script needed Blender-version-specific fixes: Blender 5.1 exposes `BLENDER_EEVEE`, not `BLENDER_EEVEE_NEXT`, and factory startup has no World object. Blender still exited with code 0 after those Python tracebacks, so exit code alone is unsafe evidence.
- A deprecated `Material.use_nodes` warning and unsupported area-light warnings appeared. Export success cannot be treated as semantic success.
- The GLB does not preserve Blender's scene frame range as an authoritative clip range. Clip naming, trims, events, and semantic role mapping still need Axiom metadata.

## Ease-of-use assessment

Overall: **4/10 for an agent creating a reviewed Blender candidate; 2/10 for an end-to-end Axiom round trip.**

The written boundaries are unusually clear, and discovery plus Axiom's GLB parser are useful. The central authoring path is not yet connected, however. An agent must know Blender Python, exporter details, GLB portability, and Axiom internals; manually create evidence; and infer when an exporter warning is material. The workflow is safe because it stops early, but not yet easy.

## Prioritized improvements

1. **Provide one high-level governed round-trip command.** `asset.blender.author` should accept an existing Asset ID/generation, operation, output recipe, limits, and intent; negotiate the Extension; then return a reviewable candidate receipt. Never accept a loose path as identity.
2. **Add preflight source diagnostics before Blender launch.** Show rig/skin/action counts and plainly say “This model cannot be pose-animated; create a reviewed rigged derivative?” This would have prevented the largest expectation mismatch.
3. **Ship a self-contained Extension task executor for supported 4.5/5.2 lanes.** It should own factory-safe scene initialization, version-specific engine identifiers, explicit export settings, bounded logging, and result manifests.
4. **Treat tracebacks and exporter warnings as structured Problems.** Blender may return process exit code 0 after a script exception. Require a signed/structured terminal result and expected artifact inventory; classify unsupported lights and shader conversion warnings.
5. **Add an Axiom candidate review screen and agent API.** Side-by-side source/result preview, stable ID/generation, structural diff, animation list, material/light portability, budgets, usages, and Publish/Reject should all come from one receipt.
6. **Add portable VFX recipes.** Provide validated lightning-bolt and energy-projectile source recipes that produce supported mesh/texture/animation products, with explicit separation from runtime particles and lighting.
7. **Add clip-contract export.** Export named clip ranges, semantic role, loop policy, root-motion policy, events, and animated bounds alongside the GLB rather than relying on Blender scene range/action discovery.
8. **Make offline handoff first-class.** Generate a task package and deterministic runner containing the source snapshot, ID/generation, script capability allowlist, exporter recipe, expected files, and a one-command verifier.
9. **Offer reviewed rigging as a distinct workflow.** For static character GLBs, guide agents through skeleton creation, weights, rest-pose/signature validation, and derived-candidate review instead of encouraging object-transform approximations.
10. **Generate evidence automatically.** Render configured review frames, clean-reimport the GLB, run Axiom validation, capture hashes/warnings, and produce the review report without bespoke scripts.

## Artifact inventory

- `RyuIntro_candidate.glb` — quarantined exported candidate
- `RyuIntro_candidate.blend` — Blender working candidate
- `preview_001.png`, `preview_032.png`, `preview_058.png`, `preview_082.png`, `preview_096.png` — visual evidence
- `blender_evidence.json` — source/install/build/render evidence
- `candidate_validation.json` — clean Blender reimport evidence
- `axiom_candidate_review.json` — Axiom parser result and publication blockers
- `create_ryu_intro_candidate.py` — bounded authoring script
- `validate_candidate.py` — clean-reimport validation script
- `validate_with_axiom.mjs` — task-local Axiom validation runner

The candidate remains test evidence only. A supported Blender lane, selected Axiom Asset identity/generation, governed task envelope, semantic review, and explicit creator publication would all be required before any Project could adopt it.
