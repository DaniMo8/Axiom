import assert from "node:assert/strict";
import test from "node:test";
import { analyzeAssetArtifactBudget, analyzeAssetSceneBudget, evaluateAssetSceneBudget } from "../src/assets/asset-budget-analysis.ts";
import type { DecodedGltfScene } from "../src/assets/gltf-types.ts";
const scene = Object.freeze({ meshes: Object.freeze([Object.freeze({ primitives: Object.freeze([Object.freeze({
                    vertices: new Float32Array(24), indices: new Uint16Array([0, 1, 2]), material: 0,
                    boundingCenter: new Float32Array(3), boundingRadius: 1
                })]) })]), nodes: Object.freeze([]), roots: new Uint32Array(0), materials: Object.freeze([]),
    images: Object.freeze([Object.freeze({ mimeType: "image/png" as const, bytes: new Uint8Array(10) })]),
    decodedImages: Object.freeze([Object.freeze({ width: 4, height: 4, rgbaPixels: new Uint8Array(64) })]),
    samplers: Object.freeze([]), primitiveCount: 1, skins: Object.freeze([]), animations: Object.freeze([])
}) as DecodedGltfScene;
test("AX-ADB-056 reports independent decoded and GPU asset costs", () => {
    const report = analyzeAssetSceneBudget(scene);
    assert.deepEqual([report.drawCalls, report.vertexCount, report.triangleCount, report.texturePixels], [1, 3, 1, 16]);
    assert.equal(report.estimatedGpuBytes, 166);
});
test("AX-ADB-058 reports source, LOD coverage, collision complexity and missing products", () => {
    const missing = analyzeAssetArtifactBudget(scene, 500, Object.freeze([1]), null);
    assert.deepEqual(missing.findings, ["LOD chain is missing", "collision representation is missing"]);
    const covered = analyzeAssetArtifactBudget(scene, 500, Object.freeze([1000, 500, 100]), 10);
    assert.equal(covered.smallestLodCoveragePermille, 100);
    assert.deepEqual(covered.findings, []);
    assert.throws(() => analyzeAssetArtifactBudget(scene, 500, Object.freeze([10, 10]), 1), /decrease/u);
});
test("AX-ADB-057 returns stable named target-profile violations", () => {
    const evaluation = evaluateAssetSceneBudget(analyzeAssetSceneBudget(scene), Object.freeze({
        maximumDecodedCpuBytes: 1, maximumEstimatedGpuBytes: 1, maximumDrawCalls: 1,
        maximumTexturePixels: 16, maximumAnimationKeyframes: 1, maximumSkinJoints: 1
    }));
    assert.deepEqual(evaluation.violations, ["decoded CPU bytes", "estimated GPU bytes"]);
});
