import assert from "node:assert/strict";
import test from "node:test";
import { measureAdaptiveWaterCadence } from "../experiments/adaptive-water-cadence-lab.ts";
test("M31 adaptive water reduces work with exact mass and arrival", () => {
    const result = measureAdaptiveWaterCadence();
    assert.ok(result.workReduction >= .6);
    assert.ok(result.controlMassError <= 1e-9);
    assert.ok(result.adaptiveMassError <= 1e-9);
    assert.equal(result.arrivalTickDifference, 0);
});
test("M31 adaptive water handles all-active and rejects malformed limits", () => {
    assert.equal(measureAdaptiveWaterCadence(2, 2, 1).workReduction, 0);
    assert.throws(() => measureAdaptiveWaterCadence(1, 1, 1), RangeError);
    assert.throws(() => measureAdaptiveWaterCadence(10, 1, 1), RangeError);
    assert.throws(() => measureAdaptiveWaterCadence(10, 11, 1), RangeError);
    assert.throws(() => measureAdaptiveWaterCadence(10, 2, 0), RangeError);
});
