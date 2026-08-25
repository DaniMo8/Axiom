import assert from "node:assert/strict";
import test from "node:test";
import { compileInstantTriggerOrder, measureTriggerDagSchedule } from "../experiments/trigger-dag-schedule-lab.ts";
test("M25 trigger DAG distinguishes delayed cycles and is durable-order invariant", () => {
    const result = measureTriggerDagSchedule();
    assert.equal(result.reorderExact, true);
    assert.equal(result.delayedCycleAccepted, true);
    assert.equal(result.instantCyclePath, "cycle:0>1>2>0");
});
test("M25 authoritative trigger hash is presentation-rate independent", () => {
    const result = measureTriggerDagSchedule(100);
    assert.equal(result.presentationIndependent, true);
    assert.equal(result.hash30, result.hash60);
    assert.equal(result.hash60, result.hash144);
});
test("M25 trigger DAG validates delayed types and limits", () => {
    assert.throws(() => compileInstantTriggerOrder(1, [{ from: 0, to: 0, delayed: 1 as never }]), TypeError);
    assert.throws(() => measureTriggerDagSchedule(15), RangeError);
});
