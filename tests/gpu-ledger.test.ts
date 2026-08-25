import test from "node:test";
import assert from "node:assert/strict";
import { calculateSceneGpuBytes, type SceneEngine } from "../src/app/scene-engine.ts";
function engineWithOwners(fallback:
object | null, meshes: readonly (object | null)[], srgb: readonly (object | null)[], linear: readonly (object | null)[]): SceneEngine {
    return { fallbackTexture: fallback, rigidInstanceBuffer: null, particleRenderer: null, hdrPostTarget: null, shadowTarget: null,
        primitiveResources: meshes.map(mesh => ({ mesh })), srgbTextures: srgb,
        linearTextures: linear } as unknown as SceneEngine;
}
test("APP-019 counts each live GPU owner exactly once across aliases", () => {
    const fallback = { texture: {}, estimatedBytes: 16 }, mesh = { vertexArray: {}, estimatedBytes: 24 }, texture = { texture: {}, estimatedBytes: 40 };
    assert.equal(calculateSceneGpuBytes(engineWithOwners(fallback, [mesh, mesh], [texture, texture], [texture])), 80);
});
test("APP-019 reports zero for context-lost owners and validates estimates atomically", () => {
    assert.equal(calculateSceneGpuBytes(engineWithOwners({
        texture: null, estimatedBytes: 16
    }, [{ vertexArray: null, estimatedBytes: 24 }], [null], [null])), 0);
    assert.throws(() => calculateSceneGpuBytes(engineWithOwners({ texture: {}, estimatedBytes: -1 }, [], [], [])), RangeError);
    assert.throws(() => calculateSceneGpuBytes(engineWithOwners({
        texture: {}, estimatedBytes: Number.MAX_SAFE_INTEGER
    }, [{ vertexArray: {}, estimatedBytes: 1 }], [], [])), RangeError);
});
