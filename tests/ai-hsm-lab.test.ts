import assert from "node:assert/strict";
import test from "node:test";
import { measureAiSchedulers } from "../experiments/ai-hsm-lab.ts";
test("M26 event-indexed HSM matches the per-tick control for sleeping-agent outcomes", () => {
    const result = measureAiSchedulers(10000, 100, 10);
    assert.equal(result.hsmChecksum, result.behaviorTreeChecksum);
    assert.equal(result.behaviorTreeEvaluations / result.hsmEvaluations, 100);
});
test("M26 HSM control degenerates to identical full work when every agent changes", () => {
    const result = measureAiSchedulers(1000, 1000, 2);
    assert.equal(result.hsmChecksum, result.behaviorTreeChecksum);
    assert.equal(result.hsmEvaluations, result.behaviorTreeEvaluations);
});
test("M26 HSM lab rejects malformed and excessive limits", () => {
    assert.throws(() => measureAiSchedulers(0), RangeError);
    assert.throws(() => measureAiSchedulers(10, 11), RangeError);
    assert.throws(() => measureAiSchedulers(10, 1, 0), RangeError);
});
