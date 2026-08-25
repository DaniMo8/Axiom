import test from "node:test";
import assert from "node:assert/strict";
import { advanceFixedClock, createFixedClock } from "../src/platform/fixed-clock.ts";
function clock() {
    return { stepSeconds: 0.01, maxFrameSeconds: 0.05, maxSteps: 3, previousTimestampMs: NaN, accumulatorSeconds: 0 };
}
test("TIM-001 initializes without simulating", () => {
    const value = clock();
    assert.equal(advanceFixedClock(value, 1000), 0);
    assert.equal(value.previousTimestampMs, 1000);
    assert.equal(value.accumulatorSeconds, 0);
});
test("TIM-001 preserves remainder and emits whole steps", () => {
    const value = clock();
    advanceFixedClock(value, 0);
    assert.equal(advanceFixedClock(value, 9), 0);
    assert.ok(Math.abs(value.accumulatorSeconds - 0.009) < 1e-12);
    assert.equal(advanceFixedClock(value, 21), 2);
    assert.ok(Math.abs(value.accumulatorSeconds - 0.001) < 1e-12);
});
test("TIM-001 clamps gaps and limits catch-up", () => {
    const value = clock();
    advanceFixedClock(value, 0);
    assert.equal(advanceFixedClock(value, 10000), 3);
    assert.ok(value.accumulatorSeconds >= 0 && value.accumulatorSeconds < value.stepSeconds);
});
test("TIM-001 rejects invalid input without mutation", () => {
    const value = clock();
    advanceFixedClock(value, 100);
    const snapshot = { ...value };
    assert.throws(() => advanceFixedClock(value, 99), RangeError);
    assert.deepEqual(value, snapshot);
    assert.throws(() => advanceFixedClock(value, Infinity), RangeError);
    assert.deepEqual(value, snapshot);
});
test("TIM-001 validates configuration", () => {
    for (const mutation of [
        { stepSeconds: 0 }, { maxFrameSeconds: 0.001 }, { maxSteps: 0 },
        { maxSteps: 1.5 }, { accumulatorSeconds: -1 },
    ]) {
        const value = Object.assign(clock(), mutation);
        assert.throws(() => advanceFixedClock(value, 0), RangeError);
    }
});
test("TIM-002 creates a validated uninitialized clock", () => {
    const value = createFixedClock(1 / 60, .25, 8);
    assert.ok(Number.isNaN(value.previousTimestampMs));
    assert.equal(value.accumulatorSeconds, 0);
    assert.throws(() => createFixedClock(0, .25, 8), RangeError);
    assert.throws(() => createFixedClock(.1, .05, 8), RangeError);
    assert.throws(() => createFixedClock(.1, .2, 0), RangeError);
});
test("TIM-001 produces identical ticks across render cadences", () => {
    const run = (increment: number) => {
        const value = createFixedClock(.01, .25, 30);
        let steps = advanceFixedClock(value, 0);
        for (let time = increment; time <= 1000; time += increment)
            steps += advanceFixedClock(value, time);
        return steps;
    };
    assert.equal(run(10), 100);
    assert.equal(run(20), 100);
    assert.equal(run(50), 100);
});
