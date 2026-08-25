import assert from "node:assert/strict";
import test from "node:test";
import { assignHumanoidWeights, createHumanoidSkeleton, createIdleAnimation } from "../tools/rigging-core.ts";
const bounds = { min: [-.282, -.9, -.18] as const, max: [.282, .9, .18] as const };
test("TOOL-RIG-001 creates a parent-first symmetric humanoid bind skeleton", () => {
    const s = createHumanoidSkeleton(bounds);
    assert.equal(s.names.length, 19);
    assert.equal(s.parents[0], -1);
    for (let i = 1; i < s.parents.length; i += 1)
        assert.ok(s.parents[i]! < i);
    assert.ok(Math.abs(s.globalPositions[5]! + s.globalPositions[8]!) < 1e-7);
    for (let i = 0; i < 19; i += 1) {
        const o = i * 16;
        assert.equal(s.inverseBindMatrices[o], 1);
        assert.equal(s.inverseBindMatrices[o + 15], 1);
        assert.ok(Math.abs(s.inverseBindMatrices[o + 12]! + s.globalPositions[i * 3]!) < 1e-7);
    }
    assert.throws(() => createHumanoidSkeleton({ min: [0, 0, 0], max: [1, .1, 1] }), RangeError);
});
test("TOOL-RIG-002 produces bounded normalized deterministic influences", () => {
    const s = createHumanoidSkeleton(bounds), p = new Float32Array([-.2, .4, 0, .2, .4, 0, 0, 0, 0, 0, .8, 0]);
    const a = assignHumanoidWeights(p, s), b = assignHumanoidWeights(p, s);
    assert.deepEqual(a.joints, b.joints);
    assert.deepEqual(a.weights, b.weights);
    for (let v = 0; v < 4; v += 1) {
        let sum = 0;
        for (let k = 0; k < 4; k += 1) {
            const j = a.joints[v * 4 + k]!, w = a.weights[v * 4 + k]!;
            assert.ok(j < 19);
            assert.ok(w >= 0 && w <= 1);
            sum += w;
        }
        assert.ok(Math.abs(sum - 1) < 1e-6);
    }
    for (let k = 0; k < 4; k += 1) {
        assert.ok(!(a.joints[k]! >= 8 && a.joints[k]! <= 10));
        assert.ok(!(a.joints[4 + k]! >= 5 && a.joints[4 + k]! <= 7));
    }
    assert.throws(() => assignHumanoidWeights(new Float32Array([NaN, 0, 0]), s), RangeError);
});
test("TOOL-ANI-002 creates a closed restrained normalized idle clip", () => {
    const a = createIdleAnimation(createHumanoidSkeleton(bounds));
    assert.equal(a.times[0], 0);
    assert.equal(a.times[3], 4);
    for (const track of a.tracks) {
        const components = track.path === "rotation" ? 4 : 3;
        assert.deepEqual(Array.from(track.values.slice(0, components)), Array.from(track.values.slice(-components)));
        if (track.path === "rotation")
            for (let k = 0; k < 4; k += 1) {
                const q = track.values.slice(k * 4, k * 4 + 4);
                assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-6);
            }
    }
    const hips = a.tracks.find(t => t.joint === 0)!;
    assert.ok(Math.max(...hips.values.filter((_, i) => i % 3 === 1)) - Math.min(...hips.values.filter((_, i) => i % 3 === 1)) <= .004001);
    assert.throws(() => createIdleAnimation(createHumanoidSkeleton(bounds), 1), RangeError);
});
