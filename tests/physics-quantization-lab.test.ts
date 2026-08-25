import assert from "node:assert/strict";
import test from "node:test";
import { measurePhysicsQuantization } from "../experiments/physics-quantization-lab.ts";
test("M27 diagnostic quantization stays inside the ten-minute position and energy corpus", () => {
    const result = measurePhysicsQuantization();
    assert.ok(result.maximumPositionError < 0.001);
    assert.ok(result.additionalEnergyDriftFraction < 0.1);
    assert.ok(result.unchangedPositionTicks < result.tickCount * 0.01);
});
test("M27 quantization is deterministic and tighter grids do not increase final error materially", () => {
    const first = measurePhysicsQuantization(10000, 1e-6);
    const second = measurePhysicsQuantization(10000, 1e-6);
    assert.equal(first.stateHash, second.stateHash);
    const tighter = measurePhysicsQuantization(10000, 1e-7);
    assert.ok(tighter.finalPositionError <= first.finalPositionError + 1e-6);
});
test("M27 quantization lab rejects malformed and excessive limits", () => {
    assert.throws(() => measurePhysicsQuantization(0), RangeError);
    assert.throws(() => measurePhysicsQuantization(1, 0), RangeError);
    assert.throws(() => measurePhysicsQuantization(1, 1e-6, 1), RangeError);
});
