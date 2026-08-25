import assert from "node:assert/strict";
import test from "node:test";
import {
    applyPrefabPropagation,
    bakeRetargetSamples,
    compileMaterialVariants,
    compileVfxRenderPlan,
    generateDestructionProduct,
    generateImpostorAtlas,
    previewPrefabPropagation,
    processAudioSamples
} from "../src/assets/advanced-asset-products.ts";

test("AX-AST-158 builds a deterministic owned impostor atlas", () => {
    const views = Object.freeze(Array.from({ length: 4 }, (_, index) => new Uint8Array(16).fill(index)));
    const product = generateImpostorAtlas(views, 2, 2);
    assert.deepEqual([product.width, product.height, product.pixels.length], [4, 4, 64]);
    views[0]!.fill(9);
    assert.equal(product.pixels[0], 0);
});

test("AX-AST-159 compiles material variants topologically and rejects cycles", () => {
    const nodes = Object.freeze([
        Object.freeze({ id: "a", expression: "1.0" }),
        Object.freeze({ id: "b", expression: "a+1.0" })
    ]);
    const edges = Object.freeze([Object.freeze({ from: "a", to: "b" })]);
    assert.deepEqual(
        compileMaterialVariants(nodes, edges, Object.freeze(["safe"]))[0]!.orderedNodeIds,
        ["a", "b"]
    );
    assert.throws(() => compileMaterialVariants(
        nodes,
        Object.freeze([...edges, Object.freeze({ from: "b", to: "a" })]),
        Object.freeze(["safe"])
    ), /cycle/u);
});

test("AX-AST-160–163 produce retarget, VFX, destruction, waveform and encoded products", async () => {
    const baked = bakeRetargetSamples(new Float32Array([0, 1, 2, 3]), 2, 4, 1);
    assert.equal(baked.frameCount, 7);
    assert.equal(compileVfxRenderPlan(2, 1, 1).drawCount, 4);
    assert.equal(generateDestructionProduct(Object.freeze([3, 3, 3]), 8, 2).bounds.length, 48);
    const audio = await processAudioSamples(
        new Float32Array([0, 0.5, -1, 1]),
        32,
        async pcm => new Uint8Array([...pcm].reverse())
    );
    assert.equal(audio.format, "encoded");
    assert.equal(audio.waveform.length, 32);
});

test("AX-AST-164/165 require reviewed current prefab propagation", () => {
    const current = Object.freeze({ a: 1, b: 2 });
    const next = Object.freeze({ b: 3 });
    const preview = previewPrefabPropagation(4, current, next);
    assert.deepEqual(preview.changedIds, ["b"]);
    assert.deepEqual(applyPrefabPropagation(preview, 4, current, next), { a: 1, b: 3 });
    assert.throws(() => applyPrefabPropagation(preview, 5, current, next), /stale/u);
});
