import assert from "node:assert/strict";
import test from "node:test";
import { measureVisualBenefitScheduler } from "../experiments/visual-benefit-scheduler-lab.ts";
test("M32 benefit scheduler improves quality without frame or starvation regressions", () => {
    const result = measureVisualBenefitScheduler();
    assert.ok(result.qualityImprovement >= .15);
    assert.ok(result.scheduledP95Microseconds <= result.fixedP95Microseconds);
    assert.ok(result.scheduledHardMisses <= result.fixedHardMisses);
    assert.ok(result.maximumStarvationFrames <= 12);
});
test("M32 benefit scheduler validates bounded trace lengths", () => {
    assert.equal(measureVisualBenefitScheduler(100).frameCount, 100);
    assert.throws(() => measureVisualBenefitScheduler(99), RangeError);
    assert.throws(() => measureVisualBenefitScheduler(100001), RangeError);
    assert.throws(() => measureVisualBenefitScheduler(100.5), RangeError);
});
