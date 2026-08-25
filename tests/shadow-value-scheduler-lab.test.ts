import assert from "node:assert/strict";
import test from "node:test";
import { measureShadowValueScheduler } from "../experiments/shadow-value-scheduler-lab.ts";
test("M32 shadow scheduler reduces work with bounded edge latency", () => {
    const result = measureShadowValueScheduler();
    assert.ok(result.gpuReduction >= .4);
    assert.ok(result.maximumDynamicLatency <= 11);
    assert.ok(result.maximumEdgeErrorPixels <= .55);
    assert.equal(result.nearCascadeMisses, 0);
});
test("M32 shadow scheduler covers one frame and validates limits", () => {
    assert.equal(measureShadowValueScheduler(1).scheduledUpdates, 3);
    assert.throws(() => measureShadowValueScheduler(0), RangeError);
    assert.throws(() => measureShadowValueScheduler(100001), RangeError);
    assert.throws(() => measureShadowValueScheduler(1.5), RangeError);
});
