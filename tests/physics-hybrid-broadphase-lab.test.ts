import assert from "node:assert/strict";
import test from "node:test";
import { measureHybridBroadphase } from "../experiments/physics-hybrid-broadphase-lab.ts";
test("M27 hybrid static BVH and dynamic tree exactly match brute force", () => {
    const result = measureHybridBroadphase(1500, 500, 200);
    assert.equal(result.exact, true);
    assert.ok(Number.isFinite(result.speedup));
    assert.ok(result.speedup > 0);
});
test("M27 hybrid broad phase handles balanced and static-heavy mixes", () => {
    assert.equal(measureHybridBroadphase(50, 50, 20).exact, true);
    assert.equal(measureHybridBroadphase(99, 1, 20).exact, true);
});
test("M27 hybrid broad phase rejects malformed and excessive limits", () => {
    assert.throws(() => measureHybridBroadphase(0, 1), RangeError);
    assert.throws(() => measureHybridBroadphase(10000, 1), RangeError);
    assert.throws(() => measureHybridBroadphase(1, 1, 0), RangeError);
});
