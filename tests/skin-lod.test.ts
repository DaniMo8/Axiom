import assert from "node:assert/strict";
import test from "node:test";
import { createSkinAwarePrimitiveLod, measureSkinnedLodError } from "../experiments/frozen/m14/skin-lod.ts";
import { measureSkinnedSurfaceLodError } from "../experiments/frozen/m14/surface-lod-error.ts";
import { createPoseAwareAttributeLod } from "../experiments/frozen/m14/pose-attribute-lod.ts";
import { selectLodWithHysteresis } from "../experiments/frozen/m14/lod-selection.ts";
import type { ScenePrimitive } from "../src/assets/glb-scene.ts";
function primitive(seam = false): ScenePrimitive {
    const joints = new Uint16Array([0,
        0, 0, 0, seam ? 1 : 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), weights = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0,
        0]);
    return {
        vertices: new Float32Array([0, 0, 0, 0, 0, 1, 0, 0, .01, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0]), indices:
        new Uint16Array([0, 1, 3, 0, 2, 3]), skinAttributes: { joints, weights }, material: 0, boundingCenter: new Float32Array(3), boundingRadius: 1
    };
}
function grid(): ScenePrimitive {
    const size = 4, vertices = new Float32Array(size * size * 8),
    joints = new Uint16Array(size * size * 4), weights = new Float32Array(size * size * 4), indexValues: number[] = [];
    for (let y = 0; y < size; y += 1)
        for (let x = 0; x < size; x += 1) {
            const vertex = y * size + x, offset = vertex * 8;
            vertices[offset] = x;
            vertices[offset + 1] = y;
            vertices[offset + 5] = 1;
            vertices[offset + 6] = x / (size - 1);
            vertices[offset + 7] = y / (size - 1);
            weights[vertex * 4] = 1;
            if (x + 1 < size && y + 1 < size) {
                const right = vertex + 1, down = vertex + size, diagonal = down + 1;
                indexValues.push(vertex, right, diagonal, vertex, diagonal, down);
            }
        }
    return { vertices, indices: new Uint16Array(indexValues),
        skinAttributes: { joints, weights }, material: 0, boundingCenter: new Float32Array([1.5, 1.5, 0]), boundingRadius: Math.sqrt(4.5) };
}
test("GEO-003 collapses compatible influences and retains normalized deterministic ownership", () => {
    const source
    = primitive(), a = createSkinAwarePrimitiveLod(source, .5, 2, .9, .2, .25, .1), b = createSkinAwarePrimitiveLod(source, .5, 2, .9, .2, .25, .1);
    assert.equal(a.indices.length, 3);
    assert.deepEqual(a.vertices, b.vertices);
    assert.deepEqual(a.skinAttributes?.joints, b.skinAttributes?.joints);
    for (let vertex = 0; vertex < a.vertices.length / 8; vertex += 1) {
        let sum = 0;
        for (let slot = 0; slot < 4; slot += 1)
            sum += a.skinAttributes!.weights[vertex * 4 + slot]!;
        assert.ok(Math.abs(sum - 1) < 1e-6);
    }
    assert.equal(source.indices.length, 6);
});
test("GEO-003 preserves influence seams and validates malformed weights", () => {
    const seam = createSkinAwarePrimitiveLod(primitive(true), .5, 2, .9, .2, .25, .1);
    assert.equal(seam.indices.length, 6);
    const bad = primitive();
    bad.skinAttributes!.weights[0] = .5;
    assert.throws(() => createSkinAwarePrimitiveLod(bad, .5, 2, .9, .2, .25, .1), RangeError);
});
test("GEO-004 measures bind and animated mapped position/normal error atomically", () => {
    const source = primitive(), candidate = createSkinAwarePrimitiveLod(source,
    .5, 2, .9, .2, .25, .1), matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, 0, 0, 1]), out = new Float32Array([9, 9]);
    measureSkinnedLodError(source, candidate, matrix, out);
    assert.equal(out[0], 0);
    assert.ok(out[1]! < 1e-6);
    const before = out.slice();
    assert.throws(() => measureSkinnedLodError(source, candidate, new Float32Array(15), out), RangeError);
    assert.deepEqual(out, before);
});
test("REN-003 uses one-level hysteresis with strict validated bands", () => {
    const enter = new Float32Array([100,
        40]), exit = new Float32Array([120, 50]);
    assert.equal(selectLodWithHysteresis(0, 90, enter, exit), 1);
    assert.equal(selectLodWithHysteresis(1, 110, enter, exit), 1);
    assert.equal(selectLodWithHysteresis(1, 121, enter, exit), 0);
    assert.equal(selectLodWithHysteresis(1, 30, enter, exit), 2);
    assert.throws(() => selectLodWithHysteresis(0, 10, enter, new Float32Array([90, 50])), RangeError);
});
test("GEO-003 normalizes collapsed normals and locks duplicate-position seams", () => {
    const source = primitive();
    source.vertices[3] = 0;
    source.vertices[4] = .6;
    source.vertices[5] = .8;
    const candidate = createSkinAwarePrimitiveLod(source, .5, 2, .5, .2, .25, .1);
    for (let vertex = 0; vertex < candidate.vertices.length / 8; vertex += 1)
        assert.ok(Math
            .abs(Math.hypot(candidate.vertices[vertex * 8 + 3]!, candidate.vertices[vertex * 8 + 4]!, candidate.vertices[vertex * 8 + 5]!) - 1) < 1e-6);
    const duplicate = primitive();
    duplicate.vertices[8] = duplicate.vertices[0]!;
    duplicate.vertices[9] = duplicate.vertices[1]!;
    duplicate.vertices[10] = duplicate.vertices[2]!;
    assert.equal(createSkinAwarePrimitiveLod(duplicate, .5, 2, .5, .2, .25, .1).indices.length, duplicate.indices.length);
});
test("GEO-005 returns a conservative bidirectional surface bound", () => {
    const source = primitive(), candidate = createSkinAwarePrimitiveLod(source, .5, 2, .9, .2, .25, .1), matrix = new Float32Array([1, 0,
        0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), out = new Float64Array(6);
    candidate.vertices[2] = .05;
    assert.equal(measureSkinnedSurfaceLodError(source, candidate, matrix, 2, out), out);
    assert.ok(out[0]! >= out[3]! && out[0]! >= out[4]!);
    assert.ok(Math.max(out[3]!, out[4]!) > 0);
    assert.ok(out[5]!
        > 0);
    assert.ok(Number.isInteger(out[2]) && out[2]! >= 0 && out[2]! <= source.indices.length / 3 + candidate.indices.length / 3);
    const before = out.slice();
    assert.throws(() => measureSkinnedSurfaceLodError(source, candidate, matrix, 7, out), RangeError);
    assert.deepEqual(out, before);
});
test("GEO-005 compares coincident tangent planes independently of winding", () => {
    const source = primitive(), candidate = createSkinAwarePrimitiveLod(source, .5, 2, .9, .2, .25, .1), matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0,
        0, 0, 0, 1, 0, 0, 0, 0, 1]), out = new Float64Array(6), first = candidate.indices[0]!, second = candidate.indices[1]!, third = candidate.indices[2]!;
    candidate.indices.set([first, third, second]);
    measureSkinnedSurfaceLodError(source, candidate, matrix, 1, out);
    assert.ok(out[1]! < 1e-6);
});
test("GEO-006 deterministically collapses a skinned grid with owned normalized output", () => {
    const source = grid(), poses = new Float32Array([1, 0, 0, 0, 0, 1,
        0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), a = createPoseAwareAttributeLod(source,
        poses, 1, .85, 2, Math.PI / 2, 4, 2), b = createPoseAwareAttributeLod(source, poses, 1, .85, 2, Math.PI / 2, 4, 2);
    assert.ok(a.indices.length < source.indices.length);
    assert.deepEqual(a.vertices, b.vertices);
    assert.deepEqual(a.indices, b.indices);
    assert.notEqual(a.vertices, source.vertices);
    for (let vertex = 0; vertex < a.vertices.length / 8; vertex += 1)
        assert.ok(Math.abs(a.skinAttributes!.weights.slice(vertex * 4, vertex * 4 + 4).reduce((sum, value) => sum + value, 0) - 1) < 1e-6);
});
test("GEO-006 rejects malformed pose storage without mutating source", () => {
    const source = grid(), beforeVertices = source.vertices.slice(), beforeIndices = source.indices.slice();
    assert.throws(() => createPoseAwareAttributeLod(source, new Float32Array(15), 1, .5, 1, .2, .1, .1), RangeError);
    assert.deepEqual(source.vertices, beforeVertices);
    assert.deepEqual(source.indices, beforeIndices);
});
