import assert from "node:assert/strict";
import test from "node:test";
import { measureWorkerPublishBuffer } from "../experiments/worker-publish-buffer-lab.ts";
test("M35 publish buffer preserves sequence with bounded parallel speedup", () => {
    const result = measureWorkerPublishBuffer();
    assert.ok(result.speedup >= 1.5);
    assert.ok(result.maximumBufferedResults <= 64);
    assert.ok(result.maximumBufferedBytes <= 16 * 1024 * 1024);
    assert.equal(result.orderedPublicationExact, true);
    assert.equal(result.independentKeyEscapeExact, true);
});
test("M35 publish buffer handles empty results and rejects byte limits", () => {
    assert.equal(measureWorkerPublishBuffer(0).adopted, true);
    assert.throws(() => measureWorkerPublishBuffer(-1), RangeError);
    assert.throws(() => measureWorkerPublishBuffer(16777217), RangeError);
    assert.throws(() => measureWorkerPublishBuffer(1.5), RangeError);
});
