import test from "node:test";
import assert from "node:assert/strict";
import { mat4Identity, mat4Perspective } from "../src/math/mat4.ts";
import { extractFrustumPlanes, sphereIntersectsFrustum } from "../src/render/frustum.ts";
import { intersectRayAabb, spheresOverlap } from "../src/interaction/collision.ts";
test("CUL-001 extracts normalized identity clip planes", () => {
    const planes = extractFrustumPlanes(new Float32Array(24), mat4Identity(new Float32Array(16)));
    for (let i = 0; i < 24; i += 4)
        assert.ok(Math.abs(Math.hypot(planes[i], planes[i + 1], planes[i + 2]) - 1) < 1e-6);
    assert.equal(sphereIntersectsFrustum(planes, 0, 0, 0, 0), true);
    assert.equal(sphereIntersectsFrustum(planes, 2, 0, 0, 0), false);
    assert.equal(sphereIntersectsFrustum(planes, 2, 0, 0, 1), true);
});
test("CUL-001 preserves output on degenerate input", () => {
    const output = new Float32Array(24).fill(9);
    assert.throws(() => extractFrustumPlanes(output, new Float32Array(16)), RangeError);
    assert.deepEqual(Array.from(output), new Array(24).fill(9));
});
test("CUL-002 handles perspective near/far visibility", () => {
    const planes = extractFrustumPlanes(new Float32Array(24), mat4Perspective(new Float32Array(16), Math.PI / 2, 1, 1, 10));
    assert.equal(sphereIntersectsFrustum(planes, 0, 0, -5, .5), true);
    assert.equal(sphereIntersectsFrustum(planes, 0, 0, -.1, .1), false);
    assert.equal(sphereIntersectsFrustum(planes, 0, 0, -12, 1), false);
});
test("COL-001 handles separation contact containment and overflow", () => {
    assert.equal(spheresOverlap(0, 0, 0, 1, 3, 0, 0, 1), false);
    assert.equal(spheresOverlap(0, 0, 0, 1, 2, 0, 0, 1), true);
    assert.equal(spheresOverlap(0, 0, 0, 5, 1, 0, 0, 1), true);
    assert.throws(() => spheresOverlap(Number.MAX_VALUE, 0, 0, 1, -Number.MAX_VALUE, 0, 0, 1), RangeError);
});
test("COL-002 handles entry inside parallel miss and behind", () => {
    const min = new Float32Array([-1, -1, -1]), max = new Float32Array([1, 1, 1]);
    assert
        .equal(intersectRayAabb(new Float32Array([0, 0, 5]), new Float32Array([0, 0, -1]), min, max), 4);
    assert.equal(intersectRayAabb(new Float32Array([0,
        0, 0]), new Float32Array([1, 0, 0]), min, max), 0);
    assert.equal(intersectRayAabb(new Float32Array([2, 0, 5]), new Float32Array([0,
        0, -1]), min, max), Infinity);
    assert.equal(intersectRayAabb(new Float32Array([0, 0, -5]), new Float32Array([0, 0, -1]), min, max), Infinity);
});
