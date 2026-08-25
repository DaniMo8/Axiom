import assert from "node:assert/strict";
import test from "node:test";
import { measureTypedPerception, visibleByRangeConeOcclusion } from "../experiments/perception-geometry-lab.ts";
test("M26 perception geometry covers range cone and occlusion boundaries", () => {
    assert.equal(visibleByRangeConeOcclusion(0, 0, 1, 0, 5, 0, 10, 0.5, []), true);
    assert.equal(visibleByRangeConeOcclusion(0, 0, 1, 0, -5, 0, 10, 0, []), false);
    assert.equal(visibleByRangeConeOcclusion(0, 0, 1, 0, 11, 0, 10, 0, []), false);
    assert.equal(visibleByRangeConeOcclusion(0, 0, 1, 0, 5, 0, 10, 0, [{ x: 2.5, y: 0, radius: 0.5 }]), false);
    assert.equal(visibleByRangeConeOcclusion(0, 0, 1, 0, 5, 0, 10, 0, [{ x: 2.5, y: 1, radius: 0.5 }]), true);
});
test("M26 typed perception preserves critical geometry with reusable buffers", () => {
    const result = measureTypedPerception();
    assert.equal(result.criticalMisses, 0);
    assert.equal(result.geometryCriticalMatches, 250 * 20);
    assert.equal(result.typedArrayConstructionsPerTick, 0);
    assert.equal(result.reorderExact, true);
    assert.ok(result.maximumServiceGap <= 3);
});
test("M26 perception geometry validates malformed limits", () => {
    assert.throws(() => visibleByRangeConeOcclusion(0, 0, 0, 0, 1, 1, 1, 0, []), RangeError);
    assert.throws(() => visibleByRangeConeOcclusion(0, 0, 1, 0, 1, 1, 1, 2, []), RangeError);
    assert.throws(() => measureTypedPerception(10, 5, 1, 6), RangeError);
});
