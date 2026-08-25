import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseGlb, parseGltfScene } from "../src/assets/glb-scene.ts";
test("the CC0 Quaternius workbench character is genuinely skinned and has all pool roles", async () => {
    const bytes = await readFile("assets/workbench/quaternius_pool_character.glb"), source = bytes.buffer
        .slice(bytes
        .byteOffset, bytes.byteOffset + bytes.byteLength), container = parseGlb(source), scene = parseGltfScene(container.document, container.binary);
    assert.deepEqual(scene.skins.map(value => value.joints.length), [65]);
    assert.deepEqual(scene.animations.map(value => value.name), ["Quaternius_Dive", "Quaternius_GetOut",
        "Quaternius_Idle", "Quaternius_Swim", "Quaternius_Walk"]);
    assert.equal(scene.meshes.length, 3);
    assert.equal(scene.images.length, 6);
    assert.ok(scene.meshes.some(mesh => mesh.primitives.some(primitive => primitive.skinAttributes !== undefined)));
});
