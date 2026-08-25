import assert from "node:assert/strict";
import test from "node:test";
import { intersectIndexedTriangleRay } from "../src/interaction/triangle-picking.ts";
const origin = new Float32Array([.25, .25, 2]), direction = new Float32Array([0, 0, -2]);
const vertices = new Float32Array([0, 9, 0, 0, 0, 9, 0, 9, 1, 0, 0, 9, 0, 9, 0, 1, 0, 9]);
test("RAY-003 intersects interleaved 16/32-bit triangles with preserved ray parameter", () => {
    for (const indices of [new Uint16Array([0, 1, 2]), new Uint32Array([0, 1, 2])]) {
        const output = new Float64Array(4);
        assert.equal(intersectIndexedTriangleRay(origin, direction, vertices, indices, 0, 6, 2, 1e-8, 0, output), true);
        assert.deepEqual(Array.from(output), [1, .25, .25, 1]);
        assert.equal(intersectIndexedTriangleRay(origin, direction, vertices, indices, 0, 6, 2, 1e-8, 1, output), true);
        assert.equal(intersectIndexedTriangleRay(origin, direction, vertices, indices, 0, 6, 2, 1e-8, 2, output), false);
    }
});
test("RAY-003 handles edges, reversed winding, misses, behind, parallel, and degenerate triangles", () => {
    const output = new Float64Array([7, 7, 7, 7]), indices = new Uint16Array([0, 1, 2]);
    assert.equal(intersectIndexedTriangleRay(new Float32Array([0, 0, 1]), new Float32Array([0, 0, -1]), vertices, indices, 0, 6, 2, 1e-8, 0, output), true);
    assert.equal(intersectIndexedTriangleRay(origin, direction, vertices, new Uint16Array([0, 2, 1]), 0, 6, 2, 1e-8, 0, output), true);
    assert.equal(output[3], -1);
    const former = Array.from(output);
    for (const ray of [[new Float32Array([2, 2, 1]), new Float32Array([0, 0, -1])],
        [new Float32Array([.2, .2, -1]), new Float32Array([0, 0, -1])],
        [origin, new Float32Array([1, 0, 0])]] as const)
        assert.equal(intersectIndexedTriangleRay(ray[0], ray[1], vertices, indices, 0, 6, 2, 1e-8, 0, output), false);
    assert.deepEqual(Array.from(output), former);
    assert.equal(intersectIndexedTriangleRay(origin, direction, vertices, new Uint16Array([0, 0, 0]), 0, 6, 2, 1e-8, 0, output), false);
});
test("RAY-003 validates atomically and performs 100,000 warm intersections without allocation", () => {
    const indices = new Uint16Array([0, 1, 2]), output = new Float64Array(4), former = Array.from(output);
    assert.throws(() => intersectIndexedTriangleRay(origin, new Float32Array([0, 0, 0]), vertices, indices, 0, 6, 2, 1e-8, 0, output), RangeError);
    assert.deepEqual(Array.from(output), former);
    assert.throws(() => intersectIndexedTriangleRay(origin, direction, vertices, new Uint16Array([0, 1, 9]), 0, 6, 2, 1e-8, 0, output), RangeError);
    const original = globalThis.Float64Array;
    let constructions = 0;
    (globalThis as unknown as {
        Float64Array: Float64ArrayConstructor;
    }).Float64Array = new Proxy(original,
    { construct(target, argumentsList, newTarget) { constructions += 1; return Reflect.construct(target, argumentsList, newTarget); } });
    try {
        for (let iteration = 0; iteration < 100000; iteration += 1)
            intersectIndexedTriangleRay(origin, direction, vertices, indices, 0, 6, 2, 1e-8, 0, output);
    }
    finally {
        (globalThis as unknown as {
            Float64Array: Float64ArrayConstructor;
        }).Float64Array = original;
    }
    assert.equal(constructions, 0);
});
