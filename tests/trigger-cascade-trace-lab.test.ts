import assert from "node:assert/strict";
import test from "node:test";
import { appendCausalTrees,
measureCascadeCommit, readCascadeValue, stageCascade, type CascadeEffect, type TraceRecord } from "../experiments/trigger-cascade-trace-lab.ts";
test("M25 page cascade commits exact changes without mutating shared base", () => {
    const base = Int32Array.of(10, 20, 30, 40);
    const effects: CascadeEffect[] = [{ index: 1, delta: 5 }, { index: 1, delta: -2 }];
    const result = stageCascade(base, effects, -1, 2);
    assert.equal(result.kind, "committed");
    if (result.kind !== "committed")
        return;
    assert.deepEqual([...base], [10, 20, 30, 40]);
    assert.equal(readCascadeValue(result.fork, 1), 23);
    assert.equal(readCascadeValue(result.fork, 3), 40);
    assert.equal(result.fork.copiedBytes, 8);
});
test("M25 page cascade preserves shared authority across every injected effect failure", () => {
    const effects = Array.from({ length: 100 }, (_, index) => ({ index, delta: 1 }));
    for (let failAt = 0; failAt < effects.length; failAt += 1) {
        const base = new Int32Array(100);
        const result = stageCascade(base, effects, failAt, 16);
        assert.deepEqual(result, { kind: "failed", failedEffect: failAt });
        assert.ok(base.every((value) => value === 0));
    }
});
test("M25 causal ring evicts complete trees and validates every retained parent", () => {
    const makeTree = (root: number): TraceRecord[] => [
        { sequence: root, parentSequence: -1, trigger: root },
        { sequence: root + 1, parentSequence: root, trigger: root + 1 }
    ];
    const result = appendCausalTrees(4, [makeTree(0), makeTree(10), makeTree(20)]);
    assert.equal(result.lostTrees, 1);
    assert.deepEqual(result.records.map((record) => record.sequence), [10, 11, 20, 21]);
    const present = new Set(result.records.map((record) => record.sequence));
    for (const record of result.records) {
        assert.ok(record.parentSequence === -1 || present.has(record.parentSequence));
    }
});
test("M25 cascade and trace labs enforce bounds, overflow, and causal validity", () => {
    assert.throws(() => stageCascade(new Int32Array(1), [{ index: 2, delta: 1 }]), RangeError);
    const overflow = stageCascade(Int32Array.of(2147483647), [{ index: 0, delta: 1 }]);
    assert.deepEqual(overflow, { kind: "failed", failedEffect: 0 });
    assert.throws(() => appendCausalTrees(2, [[
            { sequence: 1, parentSequence: -1, trigger: 1 },
            { sequence: 2, parentSequence: 99, trigger: 2 }
        ]]), /parent/);
    const measured = measureCascadeCommit(10000) as {
        readonly copiedBytes: number;
        readonly sourceBytes: number;
    };
    assert.equal(measured.copiedBytes, measured.sourceBytes);
});
