import assert from "node:assert/strict";
import test from "node:test";
import { measureConditionInterning, measureMultiEdgeWakeup, measureTriggerWakeup } from "../experiments/trigger-wakeup-lab.ts";
test("M25 reverse read-set wakeup exactly matches the million-rule polling control", () => {
    const result = measureTriggerWakeup(1000000, 100000, 100);
    assert.equal(result.indexedChecksum, result.pollingChecksum);
    assert.equal(result.indexedChecks, 1000);
    assert.equal(result.pollingChecks / result.indexedChecks, 1000);
    assert.ok(result.edgeBytes / result.ruleCount < 5);
});
test("M25 wakeup degenerates exactly to full work when every key changes", () => {
    const result = measureTriggerWakeup(10000, 1000, 1000);
    assert.equal(result.indexedChecksum, result.pollingChecksum);
    assert.equal(result.indexedChecks, result.pollingChecks);
});
test("M25 canonical condition interning exceeds the duplicate-heavy memory gate", () => {
    const result = measureConditionInterning(1000000, 1000, 32);
    assert.ok(result.savedFraction > 0.8);
    assert.equal(result.internedBytes, 4032000);
});
test("M25 multi-edge wakeup deduplicates broad readers exactly", () => {
    for (const edges of [1, 4, 16, 32]) {
        const result = measureMultiEdgeWakeup(100000, 10000, edges, 100);
        assert.equal(result.indexedCandidates, result.pollingCandidates);
        assert.equal(result.indexedChecksum, result.pollingChecksum);
        assert.equal(result.deduplicated, true);
        assert.ok(result.bytesPerEdge <= 24);
    }
    assert.throws(() => measureMultiEdgeWakeup(10, 2, 3), RangeError);
});
test("M25 wakeup lab rejects malformed and excessive limits", () => {
    assert.throws(() => measureTriggerWakeup(0), RangeError);
    assert.throws(() => measureTriggerWakeup(10, 11), RangeError);
    assert.throws(() => measureTriggerWakeup(10, 10, 1, 0), RangeError);
    assert.throws(() => measureConditionInterning(10, 11), RangeError);
});
