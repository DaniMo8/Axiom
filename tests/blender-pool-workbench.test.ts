import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseGlb } from "../src/assets/glb-container.ts";
import { parseGltfScene } from "../src/assets/gltf-parser.ts";
import { POOL_CAMERA_BOUNDS, POOL_EXPORT_PROFILE, assessPoolBudget, advancePoolRace, commitBlenderPatch, createPoolRace,
previewBlenderPatch, POOL_PRESENTATION, validatePoolAssetEvidence, validatePoolNavigation } from "../src/integration/blender-pool-workbench.ts";
test("Blender pool workbench decodes in Axiom with three authentic rigs and five clips each", async () => {
    const bytes = await readFile("assets/workbench/axiom_pool_workbench.glb");
    const source = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const glb = parseGlb(source), scene = parseGltfScene(glb.document, glb.binary);
    assert.equal(validatePoolAssetEvidence(Object.freeze({
        animationNames: Object.freeze(scene.animations.map(animation => animation.name)), skinCount: scene.skins.length,
        nodeNames: Object.freeze((glb.document["nodes"] as {
            name?: string;
        }[]).map(node => node.name ?? "")),
    })), true);
});
test("pool presentation covers deck, dive, swim and exit navigation", () => {
    assert.deepEqual(POOL_PRESENTATION.map(step => step.clip), ["Idle", "Walk", "Dive", "Swim", "GetOut", "Idle"]);
    assert.equal(validatePoolNavigation(Object.freeze({ actor: 1, from: "starting-block", to: "swim-lane" })).to, "swim-lane");
    assert.throws(() => validatePoolNavigation(Object.freeze({ actor: 2, from: "dry-deck", to: "swim-lane" })), /invalid/u);
});
test("pool race, camera, budgets and Blender patch receipts are deterministic", () => {
    let race = createPoolRace(3);
    for (let step = 1; step <= 6; step++)
        race = advancePoolRace(race, step);
    assert.equal(race.phase, "podium");
    assert.equal(race.actor, 3);
    assert.ok(POOL_CAMERA_BOUNDS.maxDistance >= 50);
    assert.equal(POOL_EXPORT_PROFILE.maxTextureSize, 1024);
    assert.equal(assessPoolBudget("balanced", Object.freeze({ triangles: 100000, textureBytes: 64 << 20,
        drawCalls: 300, skinJoints: 195, animationKeys: 1000, waterPasses: 2 })).passed, true);
    const owner = { revision: 1, digest: "a".repeat(64), entityIds:
    Object.freeze(["1".repeat(32)]) }, preview = previewBlenderPatch(owner, Object.freeze({ schema: "axiom.blender-scene/1", blendRevision: 2,
        priorDigest: "a".repeat(64), glbDigest: "b".repeat(64), changedIds: Object.freeze(["2".repeat(32)]), glb: "pool.glb" }));
    commitBlenderPatch(owner, preview);
    assert.equal(owner.revision, 2);
    assert.deepEqual(owner.entityIds, ["1".repeat(32), "2".repeat(32)]);
});
