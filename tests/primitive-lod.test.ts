import test from "node:test";
import assert from "node:assert/strict";
import { createEdgeCollapsePrimitiveLod } from "../src/geometry/primitive-lod.ts";
import { createEdgeCollapsedSceneLod } from "../src/assets/scene-lod.ts";
import type { DecodedGltfScene, ScenePrimitive } from "../src/assets/glb-scene.ts";
function primitive(): ScenePrimitive {
    return { vertices: new Float32Array([0, 0, 0, 0, 0, 1, 0, 0, .01, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0,
            0, 0, 0, 1, 1, 0]), indices: new Uint16Array([0, 1, 3, 0, 2, 3]), material: 2, boundingCenter: new Float32Array([.25, .25, 0]), boundingRadius: 1 };
}
test("GEO-002 validates and performs deterministic topology-local collapses", () => {
    const source = primitive();
    assert.throws(() => createEdgeCollapsePrimitiveLod(source, .05, 2, .9, .2, .1), RangeError);
    const a = createEdgeCollapsePrimitiveLod(source, .5, 3, .9, .2, .25), b = createEdgeCollapsePrimitiveLod(source, .5, 3, .9, .2, .25);
    assert.equal(a.indices.length, 3);
    assert.equal(a.passCount, 1);
    assert.equal(a.removedDegenerateCount, 1);
    assert.deepEqual(a
        .vertices, b.vertices);
    assert.deepEqual(a.indices, b.indices);
    assert.ok(a.maximumCollapseDistance > 0);
    assert.equal(source.indices.length, 6);
});
test("GEO-002 respects normal and UV seam locks", () => {
    const source = primitive();
    source.vertices[3] = -1;
    source.vertices[5] = 0;
    const locked = createEdgeCollapsePrimitiveLod(source, .5, 2, .99, 0, .25);
    assert.equal(locked.indices.length, source.indices.length);
    assert.equal(locked.passCount, 0);
});
test("AST-008 adopts qualified edge LOD without duplicating image ownership", () => {
    const source
    = primitive(), decoded = { width: 1, height: 1 }, scene = { meshes: [{ primitives: [source] }], nodes: [{ parent: -1, mesh: 0, skin:
    -1, localMatrix: new Float32Array(16), translation: new Float32Array(3), rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1,
                    1, 1]) }], roots: new Uint32Array([0]),
        materials: [], images: [], decodedImages: [decoded], primitiveCount: 1, skins: [], animations: [] } as DecodedGltfScene;
    const adopted = createEdgeCollapsedSceneLod(scene, .5, 3, .9, .2, .25, .5), rolledBack = createEdgeCollapsedSceneLod(scene, .5, 3, .9, .2, .25, .75);
    assert.notEqual(adopted.meshes[0]!.primitives[0], source);
    assert.equal(rolledBack.meshes[0]!.primitives[0], source);
    assert.equal(adopted.decodedImages[0], decoded);
    assert.throws(() => createEdgeCollapsedSceneLod(scene, .5, 3, .9, .2, .25, .96), RangeError);
});
