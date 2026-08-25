import assert from "node:assert/strict";
import test from "node:test";
import { composeControllerIntent } from "../src/input/controller-intent.ts";
const mapping = Object.freeze({ moveOffset: 0, lookOffset: 2, jumpOffset: 4, interactOffset: 5, moveSpeed: 10, lookSensitivity: 2 });
test("AX-CTL-001 composes camera-relative movement, look and actions", () => {
    const values = new Float32Array([1, 1, .5, -.5, 1, 1]), result = composeControllerIntent(mapping, values, Math.PI / 2, .5, true);
    assert.ok(Math.abs(result.moveX - 3.535534) < 1e-5 && Math.abs(result.moveZ + 3.535534) < 1e-5);
    assert.equal(result.lookYaw, .5);
    assert.equal(result.lookPitch, -.5);
    assert.equal(result.jump, true);
    assert.equal(result.interact, true);
    assert.ok(Object.isFrozen(result));
});
test("AX-CTL-001 grounds jump and preserves stable zero", () => {
    const result = composeControllerIntent(mapping, new Float32Array(6), 0, 1, false);
    assert.deepEqual(result, { moveX: 0, moveZ: 0, lookYaw: 0, lookPitch: 0, jump: false, interact: false });
    assert.ok(!Object.is(result.moveX, -0));
});
test("AX-CTL-001 rejects ownership, overlap, bounds and non-normalized values", () => {
    assert.throws(() => composeControllerIntent({ ...mapping }, new Float32Array(6), 0, 1, true), RangeError);
    assert.throws(() => composeControllerIntent(Object.freeze({ ...mapping, lookOffset: 1 }), new Float32Array(6), 0, 1, true), RangeError);
    assert.throws(() => composeControllerIntent(mapping, new Float32Array([2, 0, 0, 0, 0, 0]), 0, 1, true), RangeError);
    assert.throws(() => composeControllerIntent(mapping, new Float32Array(5), 0, 1, true), RangeError);
});
