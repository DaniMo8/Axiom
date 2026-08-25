import assert from "node:assert/strict";
import test from "node:test";
import { allocatePerceptionCandidate, collectPerceptionRequests, createPerceptionScheduler, destroyPerceptionScheduler, readPerceptionSchedulerSnapshot,
releasePerceptionCandidate, testPerceptionRangeCone, updatePerceptionCandidate } from "../src/ai/perception-scheduler.ts";
const id = (value: number): string => value.toString(16).padStart(32, "0");
test("AX-PER-001–005 guarantee critical service then age, threat, and durable identity", () => {
    const scheduler = createPerceptionScheduler(8, 2, 3), handles = [
        allocatePerceptionCandidate(scheduler, id(4), false, 10, 0), allocatePerceptionCandidate(scheduler, id(3), true, 0, 0),
        allocatePerceptionCandidate(scheduler, id(2), false, 20, 0), allocatePerceptionCandidate(scheduler, id(1), true, 0, 0),
    ], output = new Float64Array(3), count = collectPerceptionRequests(scheduler, 1, 3, output);
    assert.equal(count, 3);
    assert.deepEqual(Array.from(output), [handles[3], handles[1], handles[2]]);
    updatePerceptionCandidate(scheduler, handles[0]!, false, 65535, 2);
    collectPerceptionRequests(scheduler, 5, 2, output);
    assert.ok(scheduler.fairnessViolations > 0);
    assert.equal(readPerceptionSchedulerSnapshot(scheduler).criticalCount, 2);
    destroyPerceptionScheduler(scheduler);
});
test("AX-PER-002–007 enforce capacities, stale handles, output atomicity, and lifecycle", () => {
    const scheduler = createPerceptionScheduler(2, 1, 2), first = allocatePerceptionCandidate(scheduler, id(1), true, 1, 0);
    assert.throws(() => allocatePerceptionCandidate(scheduler, id(2), true, 1, 0), /critical capacity/u);
    const second = allocatePerceptionCandidate(scheduler, id(2), false, 1, 0), output = new Float64Array([9]);
    assert.throws(() => collectPerceptionRequests(scheduler, 1, 2, output), /input/u);
    assert.deepEqual(output, new Float64Array([9]));
    releasePerceptionCandidate(scheduler, first);
    assert.throws(() => updatePerceptionCandidate(scheduler, first, false, 0, 1), /stale/u);
    releasePerceptionCandidate(scheduler, second);
    destroyPerceptionScheduler(scheduler);
    destroyPerceptionScheduler(scheduler);
    assert.throws(() => readPerceptionSchedulerSnapshot(scheduler), TypeError);
});
test("AX-PER-004 performs 10,000 warm collections without typed-array construction", () => {
    const scheduler = createPerceptionScheduler(16, 2, 4), output = new Float64Array(8);
    for (let index = 0; index < 16; index += 1)
        allocatePerceptionCandidate(scheduler, id(index + 1), index < 2, index, 0);
    const originals = [["Uint8Array", globalThis.Uint8Array], ["Uint16Array", globalThis.Uint16Array],
        ["Uint32Array", globalThis.Uint32Array], ["Float64Array", globalThis.Float64Array]] as const;
    let constructions = 0;
    for (const [name, original] of originals)
        Object.defineProperty(globalThis, name, { configurable: true, writable: true,
            value: new Proxy(original, { construct(target, argumentsList, newTarget) {
                    constructions += 1;
                    return Reflect.construct(target, argumentsList, newTarget);
                } }) });
    try {
        for (let tick = 1; tick <= 10000; tick += 1)
            collectPerceptionRequests(scheduler, tick, 8, output);
    }
    finally {
        for (const [name, original] of originals)
            Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyPerceptionScheduler(scheduler);
});
test("AX-PER-008 handles exact 3D range/cone boundaries and hostile inputs", () => {
    assert.equal(testPerceptionRangeCone(0, 0, 0, 1, 0, 0, 10, 0, 0, 10, 1), true);
    assert.equal(testPerceptionRangeCone(0, 0, 0, 1, 0, 0, -1, 0, 0, 10, 0), false);
    assert.equal(testPerceptionRangeCone(0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1), true);
    assert.throws(() => testPerceptionRangeCone(0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0), /facing/u);
    assert.throws(() => testPerceptionRangeCone(0, 0, 0, 1, 0, 0, Infinity, 0, 0, 1, 0), RangeError);
});
