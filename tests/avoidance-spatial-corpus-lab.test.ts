import assert from "node:assert/strict";
import test from "node:test";
import { measureSpatialAvoidance } from "../experiments/avoidance-spatial-corpus-lab.ts";
test("M26 spatial avoidance matches brute neighbors across four crowd scenarios", () => {
    const result = measureSpatialAvoidance(200);
    assert.equal(result.scenarioExact, true);
    assert.equal(result.reorderExact, true);
    assert.ok(result.checkReduction > 0.8);
    assert.ok(result.collisionRatio <= 1.25);
    assert.equal(result.adopted, result.spatialMilliseconds <= 2);
});
test("M26 spatial avoidance validates agent limits", () => {
    assert.throws(() => measureSpatialAvoidance(39), RangeError);
    assert.throws(() => measureSpatialAvoidance(2001), RangeError);
});
