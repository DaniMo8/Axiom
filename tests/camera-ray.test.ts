import test from "node:test";
import assert from "node:assert/strict";
import { mat4FromYRotation, mat4LookAt } from "../src/math/mat4.ts";
import { vec3Normalize } from "../src/math/vec3.ts";
import { panOrbitTarget, writeOrbitCamera } from "../src/scene/orbit-camera.ts";
import { intersectRaySphere, writeCameraRay } from "../src/interaction/ray.ts";
test("VEC-001 normalizes and validates before mutation", () => {
    const output = new Float32Array([9, 9, 9]);
    assert.equal(vec3Normalize(output, 3, 0, 4), output);
    assert.ok(Math.abs(output[0] - 0.6) < 1e-6 && Math.abs(output[2] - 0.8) < 1e-6);
    const snapshot = output.slice();
    for (const vector of [[0, 0, 0], [NaN, 0, 1], [Number.MAX_VALUE, Number.MAX_VALUE, 0]]) {
        assert.throws(() => vec3Normalize(output, vector[0], vector[1], vector[2]), RangeError);
        assert.deepEqual(output, snapshot);
    }
});
test("MAT-004 writes a canonical look-at matrix", () => {
    const output = new Float32Array(16);
    mat4LookAt(output, new Float32Array([0, 0, 5]), new Float32Array([0, 0, 0]), new Float32Array([0, 1, 0]));
    const expected = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -5, 1];
    for (let index = 0; index < 16; index += 1)
        assert.ok(Math.abs(output[index] - expected[index]) < 1e-7);
});
test("MAT-004 rejects degenerate bases without mutation", () => {
    const output = new Float32Array(16).fill(7);
    const snapshot = output.slice();
    assert.throws(() => mat4LookAt(output, new Float32Array([1, 1, 1]), new Float32Array([1, 1, 1]), new Float32Array([0, 1, 0])), RangeError);
    assert.deepEqual(output, snapshot);
    assert.throws(() => mat4LookAt(output, new Float32Array([0, 1, 0]), new Float32Array([0, 0, 0]), new Float32Array([0, 1, 0])), RangeError);
    assert.deepEqual(output, snapshot);
});
test("MAT-005 rotates around Y and rejects invalid angles", () => {
    const output = mat4FromYRotation(new Float32Array(16), Math.PI / 2);
    assert.ok(Math.abs(output[0]) < 1e-6 && Math.abs(output[2] + 1) < 1e-6 && Math.abs(output[8] - 1) < 1e-6);
    const snapshot = output.slice();
    assert.throws(() => mat4FromYRotation(output, Infinity), RangeError);
    assert.deepEqual(output, snapshot);
});
test("CAM-001 writes spherical camera positions and preserves target", () => {
    const target = new Float32Array([1, 2, 3]);
    const position = new Float32Array(3);
    writeOrbitCamera(position, target, 0, 0, 5);
    assert.deepEqual(Array.from(position), [1, 2, 8]);
    assert.deepEqual(Array.from(target), [1, 2, 3]);
    writeOrbitCamera(position, target, Math.PI / 2, 0, 5);
    assert.ok(Math.abs(position[0] - 6) < 1e-5 && Math.abs(position[2] - 3) < 1e-5);
});
test("RAY-001 center ray follows camera forward and corner ray is normalized", () => {
    const origin = new Float32Array(3), direction = new Float32Array(3);
    const position = new Float32Array([0, 0, 5]), target = new Float32Array([0, 0, 0]), up = new Float32Array([0, 1, 0]);
    writeCameraRay(origin, direction, position, target, up, 0, 0, Math.PI / 2, 1);
    assert.deepEqual(Array.from(origin), [0, 0, 5]);
    assert.ok(Math.abs(direction[0]) < 1e-6 && Math.abs(direction[1]) < 1e-6 && Math.abs(direction[2] + 1) < 1e-6);
    writeCameraRay(origin, direction, position, target, up, 1, 1, Math.PI / 2, 1);
    assert.ok(Math.abs(Math.hypot(direction[0], direction[1], direction[2]) - 1) < 1e-6);
});
test("RAY-001 rejects invalid camera basis before output mutation", () => {
    const origin = new Float32Array([8, 8, 8]), direction = new Float32Array([9, 9, 9]);
    assert.throws(() => writeCameraRay(origin, direction, new Float32Array(3), new Float32Array(3), new Float32Array([0, 1, 0]), 0, 0, 1, 1), RangeError);
    assert.deepEqual(Array.from(origin), [8, 8, 8]);
    assert.deepEqual(Array.from(direction), [9, 9, 9]);
});
test("RAY-002 handles hit, miss, tangent, inside, and behind cases", () => {
    const center = new Float32Array([0, 0, 0]);
    const forward = new Float32Array([0, 0, -1]);
    assert.equal(intersectRaySphere(new Float32Array([0, 0, 5]), forward, center, 1), 4);
    assert.equal(intersectRaySphere(new Float32Array([0, 0, 0]), forward, center, 1), 1);
    assert.equal(intersectRaySphere(new Float32Array([1, 0, 5]), forward, center, 1), 5);
    assert.equal(intersectRaySphere(new Float32Array([2, 0, 5]), forward, center, 1), Infinity);
    assert.equal(intersectRaySphere(new Float32Array([0, 0, -5]), forward, center, 1), Infinity);
    assert.throws(() => intersectRaySphere(new Float32Array(3), new Float32Array([0, 0, -2]), center, 1), RangeError);
});
test("CAM-002 pans in the camera plane with distance-scaled pixel motion", () => {
    const a = new Float32Array(3), b = new Float32Array(3);
    panOrbitTarget(a, 0, 0, 3, 100, 50, 1000, Math.PI / 3);
    panOrbitTarget(b, 0, 0, 6, 100, 50, 1000, Math.PI / 3);
    assert.ok(a[0]! < 0);
    assert.ok(a[1]!
        > 0);
    assert.ok(Math.abs(b[0]! - a[0]! * 2) < 1e-6);
    assert.ok(Math.abs(b[1]! - a[1]! * 2) < 1e-6);
    const unchanged = a.slice();
    panOrbitTarget(a, .5, .2, 3, 0, 0, 1000, Math.PI / 3);
    assert.deepEqual(a, unchanged);
    assert.throws(() => panOrbitTarget(a, 0, 0, 3, 1, 1, 0, Math.PI / 3), RangeError);
});
