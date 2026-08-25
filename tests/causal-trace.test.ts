import assert from "node:assert/strict";
import test from "node:test";
import { appendCausalTraceTree, createCausalTrace, destroyCausalTrace, readCausalTraceSnapshot, type CausalTraceRecord } from "../src/gameplay/causal-trace.ts";
const record = (sequence: number, parentSequence: number, payload = "") => Object.freeze({
    sequence, parentSequence, triggerRank: sequence & 0xffffff, flags: sequence & 3, payload,
}) satisfies CausalTraceRecord;
const tree = (start: number, count: number,
payload = "") => Object.freeze(Array.from({ length: count }, (_, index) => record(start + index, index === 0 ? -1 : start + index - 1, payload)));
test("AX-TRG-005/006 append exact root-first causal trees and UTF-8 payloads", () => {
    const trace = createCausalTrace(8, 128), receipt = appendCausalTraceTree(trace, tree(10, 3, "cause 😀")), snapshot = readCausalTraceSnapshot(trace);
    assert.deepEqual(receipt, { retainedRecords: 3, truncated: false, generation: 1 });
    assert.deepEqual(snapshot.records.map(value => [value.sequence, value.parentSequence, value.payload]), [
        [10, -1, "cause 😀"], [11, 10, "cause 😀"], [12, 11, "cause 😀"],
    ]);
    assert.equal(trace.byteLength, 8 * 24 + 128);
    destroyCausalTrace(trace);
});
test("AX-TRG-006 evicts complete oldest trees and preserves retained parents", () => {
    const trace = createCausalTrace(4, 64);
    appendCausalTraceTree(trace, tree(10, 2, "a"));
    appendCausalTraceTree(trace, tree(20, 2, "bb"));
    appendCausalTraceTree(trace, tree(30, 2, "ccc"));
    const snapshot = readCausalTraceSnapshot(trace);
    assert.deepEqual(snapshot.records.map(value => value.sequence), [20, 21, 30, 31]);
    assert.equal(snapshot.lostTrees, 1);
    assert.equal(snapshot.records[0]!.parentSequence, -1);
    destroyCausalTrace(trace);
});
test("AX-TRG-006 explicitly truncates oversized record and payload trees", () => {
    const trace = createCausalTrace(3, 4), receipt = appendCausalTraceTree(trace, tree(0, 6, "é"));
    assert.deepEqual(receipt, { retainedRecords: 2, truncated: true, generation: 1 });
    let snapshot = readCausalTraceSnapshot(trace);
    assert.deepEqual(snapshot.records.map(value => value.payload), ["é", "é"]);
    assert.ok((snapshot.records[1]!.flags & 0x80) !== 0);
    assert.equal(snapshot.truncatedTrees, 1);
    const zero = createCausalTrace(2, 0);
    assert.deepEqual(appendCausalTraceTree(zero, tree(9, 1, "payload")), { retainedRecords: 1, truncated: true, generation: 1 });
    snapshot = readCausalTraceSnapshot(zero);
    assert.equal(snapshot.records[0]!.payload, "");
    assert.ok((snapshot.records[0]!.flags & 0x80) !== 0);
    destroyCausalTrace(trace);
    destroyCausalTrace(zero);
});
test("AX-TRG-006 rejects malformed trees without authority mutation", () => {
    const trace = createCausalTrace(4, 32);
    appendCausalTraceTree(trace, tree(1, 1, "ok"));
    const before = readCausalTraceSnapshot(trace);
    assert.throws(() => appendCausalTraceTree(trace, Object.freeze([record(2, 99)])), TypeError);
    assert.throws(() => appendCausalTraceTree(trace, Object.freeze([record(2, -1, "e\u0301")])), TypeError);
    assert.throws(() => appendCausalTraceTree(trace, Object.freeze([record(2, -1, "x".repeat(4097))])), RangeError);
    assert.deepEqual(readCausalTraceSnapshot(trace), before);
    destroyCausalTrace(trace);
});
test("AX-TRG-007 snapshots are independent and AX-TRG-008 closes idempotently", () => {
    const trace = createCausalTrace(2, 8);
    appendCausalTraceTree(trace, tree(1, 1, "x"));
    const first = readCausalTraceSnapshot(trace), second = readCausalTraceSnapshot(trace);
    assert.notEqual(first.records, second.records);
    assert.ok(Object.isFrozen(first.records[0]));
    destroyCausalTrace(trace);
    destroyCausalTrace(trace);
    assert.equal(trace.closed, true);
    assert.equal(trace.byteLength, 0);
    assert.throws(() => readCausalTraceSnapshot(trace), TypeError);
    assert.throws(() => destroyCausalTrace(Object.freeze({ recordCount: 0, lostTrees: 0, truncatedTrees: 0,
        byteLength: 0, generation: 0, closed: false })), TypeError);
});
