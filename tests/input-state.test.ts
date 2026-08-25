import test from "node:test";
import assert from "node:assert/strict";
import { createInputState, setInputAction, setInputAxis, writeInputSnapshot, type InputSnapshot } from "../src/input/input-state.ts";
const snapshot = (actions: number, axes: number): InputSnapshot =>
({ down: new Uint8Array(actions), pressed: new Uint8Array(actions), released: new Uint8Array(actions), axes: new Float32Array(axes), tick: -1 });
test("INP-001 owns bounded fixed storage", () => {
    assert.throws(() => createInputState(0, 0), RangeError);
    assert.throws(() => createInputState(1, 33), RangeError);
    const state = createInputState(256, 32);
    assert.equal(state.current.length, 256);
    assert.equal(state.axes.length, 32);
});
test("INP-002 and INP-004 publish deterministic action edges", () => {
    const state = createInputState(2, 0), out = snapshot(2, 0);
    setInputAction(state, 1, true);
    writeInputSnapshot(state, out, 0);
    assert
        .deepEqual(Array.from(out.down), [0, 1]);
    assert.deepEqual(Array.from(out.pressed), [0, 1]);
    writeInputSnapshot(state, out, 1);
    assert.deepEqual(Array
        .from(out.pressed), [0, 0]);
    setInputAction(state, 1, false);
    writeInputSnapshot(state, out, 2);
    assert.deepEqual(Array.from(out.released), [0, 1]);
});
test("INP-003 canonicalizes tiny axes and validates ranges", () => {
    const state = createInputState(1, 1);
    setInputAxis(state, 0, 5e-7);
    assert.equal(Object.is(state
        .axes[0], -0), false);
    setInputAxis(state, 0, -1);
    assert.equal(state.axes[0], -1);
    assert.throws(() => setInputAxis(state, 0, 1.01), RangeError);
});
test("INP-004 rejects atomically", () => {
    const state = createInputState(1, 1), out = snapshot(1, 1);
    out.down[0]
        = 9;
    assert.throws(() => writeInputSnapshot(state, { ...out, pressed: new Uint8Array(2) }, 0), RangeError);
    assert.equal(out.down[0], 9);
    assert
        .equal(state.lastTick, -1);
    state.current[0] = 2;
    assert.throws(() => writeInputSnapshot(state, out, 0), RangeError);
    assert.equal(out.down[0], 9);
});
