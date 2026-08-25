import assert from "node:assert/strict";
import test from "node:test";
import { pickWorldSphereNode } from "../src/interaction/scene-picking.ts";
const origin = new Float32Array([0, 0, 5]), direction = new Float32Array([0, 0, -1]);
test("world sphere picking chooses nearest source node and publishes evidence", () => {
    const centers = new Float32Array([0, 0, 0, 0, 0, 3]), radii = new Float32Array([1, .5]), nodes = new Uint32Array([8, 4]), out = new Float64Array(2);
    assert.equal(pickWorldSphereNode(origin, direction, centers, radii, nodes, 2, out), 4);
    assert.deepEqual(Array.from(out), [1.5, 1]);
});
test("world sphere picking handles inside, tangent, miss, zero radius, and empty input", () => {
    const out = new Float64Array(2);
    assert.equal(pickWorldSphereNode(new Float32Array([0,
        0, 0]), direction, new Float32Array([0, 0, 0]), new Float32Array([2]), new Uint32Array([3]), 1, out), 3);
    assert.equal(out[0], 2);
    assert.equal(pickWorldSphereNode(origin, direction, new Float32Array([1, 0, 0]), new Float32Array([1]), new Uint32Array([2]), 1, out), 2);
    assert.equal(out[0], 5);
    assert.equal(pickWorldSphereNode(origin, direction, new Float32Array([2, 0, 0]), new Float32Array([1]), new Uint32Array([2]), 1, out), -1);
    assert.deepEqual(Array.from(out), [Infinity, -1]);
    assert.equal(pickWorldSphereNode(origin, direction, new Float32Array([0, 0, 0]), new Float32Array([0]), new Uint32Array([2]), 1, out), -1);
    assert.equal(pickWorldSphereNode(origin, direction, new Float32Array(), new Float32Array(), new Uint32Array(), 0, out), -1);
});
test("world sphere picking uses stable node then instance tie breaks", () => {
    const centers
    = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0]), radii = new Float32Array([1, 1, 1]), nodes = new Uint32Array([9, 4, 4]), out = new Float64Array(2);
    assert.equal(pickWorldSphereNode(origin, direction, centers, radii, nodes, 3, out), 4);
    assert.deepEqual(Array.from(out), [4, 1]);
});
test("world sphere picking rejects malformed input before publication", () => {
    const out = new Float64Array([12,
        13]), valid = () => pickWorldSphereNode(origin, direction, new Float32Array([0, 0, 0]), new Float32Array([1]), new Uint32Array([0]), 1, out);
    assert.equal(valid(), 0);
    out.set([12, 13]);
    assert.throws(() => pickWorldSphereNode(origin,
    new Float32Array([0, 0, -2]), new Float32Array([0, 0, 0]), new Float32Array([1]), new Uint32Array([0]), 1, out), RangeError);
    assert.deepEqual(Array.from(out), [12, 13]);
    assert.throws(() =>
    pickWorldSphereNode(origin, direction, new Float32Array([0, Number.NaN, 0]), new Float32Array([1]), new Uint32Array([0]), 1, out), RangeError);
    assert.deepEqual(Array.from(out), [12, 13]);
    assert.throws(() => pickWorldSphereNode(origin, direction, new Float32Array(3), new Float32Array([-1]), new Uint32Array([0]), 1, out), RangeError);
});
