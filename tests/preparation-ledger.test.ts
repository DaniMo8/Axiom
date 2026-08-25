import assert from "node:assert/strict";
import test from "node:test";
import { calculateScenePreparationBytes, type SceneEngine } from "../src/app/scene-engine.ts";
function ledgerEngine(primary: ArrayBufferView, secondary: ArrayBufferView): SceneEngine {
    return { graph: { parents: primary, order: primary,
            localMatrices: secondary, worldMatrices: secondary }, instancePrimitives: primary, instanceNodes: primary, instanceEntityHandles: primary,
        instanceEntityOrders: primary, entityBinding: { byteLength: 0 }, centers: secondary, worldCenters: secondary,
        worldRadii: secondary, materialModes: primary, radii: secondary, visibility: { indices: primary }, materialPasses: { opaque: primary,
            blend: primary, blendDistance: secondary, scratchIndices: primary, scratchDistance: secondary }, planes: secondary, projection: secondary,
        canonicalWork: { indices: primary, byteLength: primary.byteLength }, workPass: primary, workProgram: primary, workMaterial: primary,
        workPrimitive: primary, workEntityOrder: primary,
        spatialTree: { byteLength: 0 }, spatialProxies: secondary, spatialQueryProxies: secondary, spatialQueryEntities: secondary,
        view: secondary, viewProjection: secondary, cameraPosition: secondary, cameraTarget: secondary, up: secondary, lightDirection: secondary,
        ambientSky: secondary, ambientGround: secondary, fogColor: secondary, shadowMatrix: secondary,
        history: { samples: secondary,
            scratch: secondary }, statistics:
            secondary, preparedCameraValues: secondary, submissionResult: secondary, rigidInstanceMatrices: secondary, pickWorldMatrix: secondary,
        pickInverseMatrix: secondary,
        pickLocalOrigin: secondary, pickLocalDirection: secondary, pickTriangleHit: secondary, primitiveResources: [], jointPalettes: [],
        jointBounds: [] } as unknown as SceneEngine;
}
test("APP-022 counts unique preparation buffers without view duplication", () => {
    const primary = new Uint8Array(8), secondary = new Float32Array(2), engine = ledgerEngine(primary, secondary);
    assert.equal(calculateScenePreparationBytes(engine), 16);
    assert.equal(calculateScenePreparationBytes(engine), 16);
});
test("APP-022 rejects missing preparation ownership", () => {
    const engine = ledgerEngine(new Uint8Array(8), new Float32Array(2));
    (engine as unknown as {
        worldRadii: null;
    }).worldRadii = null;
    assert.throws(() => calculateScenePreparationBytes(engine), RangeError);
});
