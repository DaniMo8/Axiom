import assert from "node:assert/strict";
import test from "node:test";
import { measureGamepadCalibration } from "../experiments/gamepad-calibration-lab.ts";
test("M34 neutral calibration removes drift without response or replay cost", () => {
    const result = measureGamepadCalibration();
    assert.ok(result.falseActionReduction >= .9);
    assert.ok(result.latencyWorsening <= .1);
    assert.equal(result.replayExact, true);
});
test("M34 calibration covers minimum and validates sample bounds", () => {
    assert.equal(measureGamepadCalibration(100).replayExact, true);
    assert.throws(() => measureGamepadCalibration(99), RangeError);
    assert.throws(() => measureGamepadCalibration(1000001), RangeError);
    assert.throws(() => measureGamepadCalibration(100.5), RangeError);
});
