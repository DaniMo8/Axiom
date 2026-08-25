import assert from "node:assert/strict";
import test from "node:test";
import { appendTelemetryTrace, beginTelemetryFrame, createTelemetrySnapshot, createTelemetryStore,
destroyTelemetryStore, readTelemetryStoreSnapshot, recordTelemetryValue, type TelemetryDefinition } from "../src/diagnostics/telemetry-store.ts";
function definitions(): readonly TelemetryDefinition[] {
    return Object.freeze([
        Object.freeze({ id: "frame.count", kind: "counter" as const, privacy: "public" as const }),
        Object.freeze({ id: "frame.duration", kind: "histogram" as const, privacy: "local" as const }),
        Object.freeze({ id: "project.entities", kind: "gauge" as const, privacy: "project" as const })
    ]);
}
test("AX-DIA-003–007 aggregate kinds and omit higher privacy before snapshot allocation", () => {
    const store = createTelemetryStore(definitions(), 4);
    recordTelemetryValue(store, 0, 2);
    recordTelemetryValue(store, 0, 3);
    recordTelemetryValue(store, 1, 0);
    recordTelemetryValue(store, 1, 1);
    recordTelemetryValue(store, 2, 99);
    appendTelemetryTrace(store, 0, 0, 2);
    appendTelemetryTrace(store, 2, 1, 99);
    const publicView = createTelemetrySnapshot(store, "public");
    assert.deepEqual(publicView.definitions.map(value => value.id), ["frame.count"]);
    assert.deepEqual(publicView.metricIndices, new Uint16Array([0]));
    assert.deepEqual(publicView.values, new Float64Array([5]));
    assert.deepEqual(publicView.traceMetricIndices, new Uint16Array([0]));
    const localView = createTelemetrySnapshot(store, "local");
    assert.deepEqual(localView.definitions.map(value => value.id), ["frame.count", "frame.duration"]);
    assert.equal(localView.values[1], 2);
    assert.equal(localView.histogramCounts[16], 1);
    assert.equal(localView.histogramCounts[20], 1);
    destroyTelemetryStore(store);
    assert.deepEqual(publicView.values, new Float64Array([5]));
});
test("AX-DIA-004 lazily clears frames and atomically resets generation wrap", () => {
    const store = createTelemetryStore(definitions(), 1);
    recordTelemetryValue(store, 0, 5);
    assert.equal(beginTelemetryFrame(store), 2);
    assert.equal(createTelemetrySnapshot(store, "public").values.length, 0);
    recordTelemetryValue(store, 0, 1);
    assert.equal(beginTelemetryFrame(store, 4294967294), 1);
    const snapshot = readTelemetryStoreSnapshot(store);
    assert.equal(snapshot.wrapResetCount, 1);
    assert.equal(createTelemetrySnapshot(store, "public").values.length, 0);
    destroyTelemetryStore(store);
});
test("AX-DIA-006 keeps chronological trace ring and exact loss", () => {
    const store = createTelemetryStore(definitions(), 2);
    assert.equal(appendTelemetryTrace(store, 0, 0, 1), 1);
    assert.equal(appendTelemetryTrace(store, 1, 1, 2), 2);
    assert.equal(appendTelemetryTrace(store, 0, 2, 3), 3);
    const snapshot = createTelemetrySnapshot(store, "local");
    assert.deepEqual(snapshot.traceSequences, new Uint32Array([2, 3]));
    assert.deepEqual(snapshot.traceParents, new Uint32Array([1, 2]));
    assert.equal(snapshot.lostTraceCount, 1);
    destroyTelemetryStore(store);
});
test("telemetry definitions and mutations reject atomically", () => {
    const mutable = [{ id: "a", kind: "counter", privacy: "public" }] as const;
    assert.throws(() => createTelemetryStore(mutable, 1));
    assert.throws(() => createTelemetryStore(Object.freeze([
        Object.freeze({ id: "b", kind: "counter" as const, privacy: "public" as const }),
        Object.freeze({ id: "a", kind: "counter" as const, privacy: "public" as const })
    ]), 1));
    const store = createTelemetryStore(definitions(), 0);
    assert.throws(() => recordTelemetryValue(store, 0, -1));
    assert.throws(() => appendTelemetryTrace(store, 0, 0, 1));
    assert.equal(createTelemetrySnapshot(store, "public").values.length, 0);
    destroyTelemetryStore(store);
    destroyTelemetryStore(store);
    assert.throws(() => readTelemetryStoreSnapshot(store));
});
test("AX-DIA-005 warm recording constructs no typed arrays", () => {
    const store = createTelemetryStore(definitions(), 0);
    recordTelemetryValue(store, 0, 1);
    const original32 = globalThis.Uint32Array, original64 = globalThis.Float64Array;
    let constructions = 0;
    class Count32 extends original32 {
        constructor(...args: ConstructorParameters<typeof Uint32Array>) { super(...args); constructions += 1; }
    }
    class Count64 extends original64 {
        constructor(...args: ConstructorParameters<typeof Float64Array>) { super(...args); constructions += 1; }
    }
    Object.assign(globalThis, { Uint32Array: Count32, Float64Array: Count64 });
    try {
        for (let index = 0; index < 10000; index += 1)
            recordTelemetryValue(store, 0, 1);
    }
    finally {
        Object.assign(globalThis, { Uint32Array: original32, Float64Array: original64 });
    }
    assert.equal(constructions, 0);
    destroyTelemetryStore(store);
});
test("histograms cover all sixteen signed-magnitude buckets exactly", () => {
    const store = createTelemetryStore(Object.freeze([
        Object.freeze({ id: "frame.duration", kind: "histogram" as const, privacy: "public" as const })
    ]), 0), samples = [0, 2 ** -9];
    for (let exponent = -6; exponent <= 42; exponent += 4)
        samples.push(-(2 ** exponent));
    samples.push(2 ** 44);
    assert.equal(samples.length, 16);
    for (const sample of samples)
        recordTelemetryValue(store, 0, sample);
    assert.deepEqual(createTelemetrySnapshot(store, "public").histogramCounts, new Uint32Array(16).fill(1));
    destroyTelemetryStore(store);
});
test("ten-thousand metric sparse and full frames stay within the diagnostic budget", () => {
    const values: TelemetryDefinition[] = [];
    for (let index = 0; index < 10000; index += 1)
        values.push(Object.freeze({ id: `metric.${String(index).padStart(5, "0")}`,
            kind: "counter", privacy: "public" }));
    const store = createTelemetryStore(Object.freeze(values), 65536);
    assert.ok(readTelemetryStoreSnapshot(store).allocatedBytes <= 16777216);
    for (let index = 0; index < 100; index += 1)
        recordTelemetryValue(store, index, 1);
    assert.equal(createTelemetrySnapshot(store, "public").metricIndices.length, 100);
    beginTelemetryFrame(store);
    for (let index = 0; index < 10000; index += 1)
        recordTelemetryValue(store, index, 1);
    assert.equal(createTelemetrySnapshot(store, "public").metricIndices.length, 10000);
    destroyTelemetryStore(store);
});
