import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { readEmbeddedAxiomAssetId, validateGlbAssetBytes } from "../src/assets/glb-validation.ts";
function identityGlb(extras: object, nodeExtras?: object): Uint8Array {
    const document = { asset: { version: "2.0" }, extras, buffers:
    [{ byteLength: 4 }], nodes: nodeExtras === undefined ? [] : [{ extras: nodeExtras }] }, raw = new TextEncoder().encode(JSON.stringify(document)),
    jsonLength = (raw.length + 3) & ~3, total = 12 + 8 + jsonLength + 8 + 4, output = new Uint8Array(total), view = new DataView(output.buffer);
    view.setUint32(0, 0x46546c67, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, total, true);
    view.setUint32(12, jsonLength, true);
    view.setUint32(16, 0x4e4f534a, true);
    output.fill(32, 20, 20 + jsonLength);
    output.set(raw, 20);
    const offset = 20 + jsonLength;
    view.setUint32(offset, 4, true);
    view.setUint32(offset + 4, 0x004e4942, true);
    return output;
}
test("AST-020 validates the immutable Blender pool workbench profile", async () => {
    const file = await readFile("assets/workbench/axiom_pool_workbench.glb");
    const bytes = Uint8Array.from(file), summary = validateGlbAssetBytes(bytes);
    assert.equal(Object.isFrozen(summary), true);
    assert.deepEqual(summary, { sceneCount: 1, selectedSceneIndex: 0, rootCount: 255, nodeCount: 459, meshCount: 252,
        primitiveCount: 252, materialCount: 16, imageCount: 6, skinCount: 3, animationCount: 15 });
    bytes.fill(0);
    assert.equal(summary.animationCount, 15);
});
test("AST-020 rejects type, length, container, JSON, and reference corruption", async () => {
    assert.throws(() => validateGlbAssetBytes(new Uint8Array(19)), RangeError);
    assert.throws(() => validateGlbAssetBytes(new DataView(new ArrayBuffer(20)) as unknown as Uint8Array), RangeError);
    const file = Uint8Array.from(await readFile("assets/workbench/axiom_pool_workbench.glb"));
    const corruptions = [0, 4, 12, 20];
    for (const offset of corruptions) {
        const copy = file.slice();
        copy[offset] ^= 0xff;
        assert.throws(() => validateGlbAssetBytes(copy));
    }
});
test("AX-AST-118 reads one governed embedded Asset ID and rejects conflicts", () => {
    const id = "a".repeat(32);
    assert.equal(readEmbeddedAxiomAssetId(identityGlb({ axiom: { assetId: id } })), id);
    assert.equal(readEmbeddedAxiomAssetId(identityGlb({})), null);
    assert.throws(() => readEmbeddedAxiomAssetId(identityGlb({ axiomAssetId: id }, { axiom_asset_id: "b".repeat(32) })), /conflicting/u);
    assert.throws(() => readEmbeddedAxiomAssetId(identityGlb({ axiomAssetId: "bad" })), /invalid/u);
});
