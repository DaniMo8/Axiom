import test from "node:test";
import assert from "node:assert/strict";
import { calculateFrameStatistics, createFrameHistory, recordFrameSample } from "../src/diagnostics/frame-history.ts";
test("DIA-000 validates and preallocates storage", () => {
    assert.throws(() => createFrameHistory(7), RangeError);
    assert.throws(() => createFrameHistory(8.5), RangeError);
    const history = createFrameHistory(8);
    assert.equal(history.samples.length, 8);
    assert.equal(history.scratch.length, 8);
    assert.equal(history.count, 0);
});
test("DIA-001 records a bounded circular history", () => {
    const history = createFrameHistory(8);
    for (let value = 1; value <= 10; value += 1)
        recordFrameSample(history, value);
    assert.equal(history.count, 8);
    assert.equal(history.cursor, 2);
    assert.deepEqual(Array.from(history.samples), [9, 10, 3, 4, 5, 6, 7, 8]);
    assert.throws(() => recordFrameSample(history, Infinity), RangeError);
});
test("DIA-002 calculates ordered statistics without changing samples", () => {
    const history = createFrameHistory(8);
    const output = new Float32Array(4);
    calculateFrameStatistics(history, output);
    assert.deepEqual(Array.from(output), [0, 0, 0, 0]);
    for (const sample of [8, 1, 7, 2, 6, 3, 5, 4])
        recordFrameSample(history, sample);
    const before = history.samples.slice();
    assert.equal(calculateFrameStatistics(history, output), output);
    assert.deepEqual(Array.from(output), [4, 7, 7, 8]);
    assert.deepEqual(history.samples, before);
});
