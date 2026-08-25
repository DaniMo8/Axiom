import test from "node:test";
import assert from "node:assert/strict";
import { readFile, rm } from "node:fs/promises";
import { buildMaterialFixture } from "../tools/build-material-fixture.mjs";
import { loadGlbScene, parseGlb, parseGltfScene } from "../src/assets/glb-scene.ts";
test("TOOL-FIX-001 creates a deterministic core-material GLB", async () => {
    const first = "dist/material-fixture-a.glb", second = "dist/material-fixture-b.glb";
    try {
        const a = await buildMaterialFixture(process
            .cwd(), first), b = await buildMaterialFixture(process.cwd(), second), aBytes = await readFile(first), bBytes = await readFile(second);
        assert.deepEqual(a, b);
        assert.deepEqual(aBytes, bBytes);
        assert.equal(a.bytes, 2812);
        assert.match(a.sha256, /^[0-9a-f]{64}$/u);
        const source = aBytes.buffer.slice(aBytes
            .byteOffset, aBytes.byteOffset + aBytes.byteLength), container = parseGlb(source), scene = parseGltfScene(container.document, container.binary);
        assert.equal(scene.meshes.length, 5);
        assert.equal(scene.nodes.length, 5);
        assert.equal(scene.primitiveCount, 5);
        assert.equal(scene.materials.length, 5);
        assert.equal(scene.images.length, 2);
        assert.equal(scene.samplers?.length, 2);
        assert.equal(scene.materials[0]?.alphaMode, "OPAQUE");
        assert.equal(scene.materials[1]?.alphaMode, "MASK");
        assert.equal(scene.materials[1]?.alphaCutoff, .5);
        assert.equal(scene.materials[2]?.alphaMode, "BLEND");
        assert.deepEqual(Array.from(scene.materials[3]?.emissiveFactor ?? []), [1, 0, 1]);
        assert.equal(scene.materials[4]?.normalScale, 2);
        assert.equal(scene.materials[4]?.occlusionStrength, .5);
        let closes = 0;
        const loaded = await loadGlbScene("./material-fixture.glb",
        async () => new Response(aBytes), async () => ({ width: 1, height: 1, close: () => { closes += 1; } }));
        assert.equal(loaded.decodedImages.length, 2);
        for (const image of loaded.decodedImages)
            image.close?.();
        assert.equal(closes, 2);
    }
    finally {
        await rm(first, { force: true });
        await rm(second, { force: true });
    }
});
test("TOOL-FIX-001 rejects output path escape before publication",
async () => { await assert.rejects(() => buildMaterialFixture(process.cwd(), "../escaped-material.glb"), /escapes workspace/); });
