import test from "node:test";
import assert from "node:assert/strict";
import { appendSemanticInputTrace, createSemanticInputTrace, destroySemanticInputTrace,
hashSemanticInputTrace, readSemanticInputTraceSnapshot, writeSemanticInputTraceRecord } from "../src/input/semantic-input-trace.ts";
test("AX-INP-013–018 append, quantize, replay, hash, and release bounded semantics", () => {
    const trace = createSemanticInputTrace(3, 4);
    appendSemanticInputTrace(trace, 7, new Float32Array([1, -.5, 0]), 1, 0);
    appendSemanticInputTrace(trace, 8, new Float32Array([0, .25, -.25]), 3, 2);
    const values = new Float32Array(3), metadata = new Uint32Array(3);
    writeSemanticInputTraceRecord(trace, 1, values, metadata);
    assert.deepEqual([...metadata], [8, 3, 2]);
    assert.ok(Math.abs(values[1]! - .25) < 1 / 32767);
    const snapshot = readSemanticInputTraceSnapshot(trace);
    assert.equal(snapshot.count, 2);
    assert.equal(snapshot.hash, hashSemanticInputTrace(trace));
    destroySemanticInputTrace(trace);
    destroySemanticInputTrace(trace);
    assert.equal(trace.byteLength, 0);
});
test("AX-INP-014/015 reject atomically at malformed, reordered, and full boundaries", () => {
    const trace = createSemanticInputTrace(1, 1), values = new Float32Array([7]), metadata = new Uint32Array([7, 7, 7]);
    assert.throws(() => appendSemanticInputTrace(trace, 0, new Float32Array([Number.NaN]), 1, 0), /value/u);
    assert.equal(readSemanticInputTraceSnapshot(trace).count, 0);
    appendSemanticInputTrace(trace, 1, new Float32Array([1]), 1, 0);
    assert.throws(() => appendSemanticInputTrace(trace, 2, new Float32Array([0]), 1, 0), /record/u);
    assert.throws(() => writeSemanticInputTraceRecord(trace, 2, values, metadata), /output/u);
    assert.deepEqual([...values], [7]);
    assert.deepEqual([...metadata], [7, 7, 7]);
    destroySemanticInputTrace(trace);
});
test("AX-INP-013 enforces dimensions and the eight-MiB ceiling", () => {
    assert.throws(() => createSemanticInputTrace(0, 1), /dimensions/u);
    assert.throws(() => createSemanticInputTrace(512, 36000), /eight MiB/u);
    const trace = createSemanticInputTrace(1, 36000);
    assert.ok(trace.byteLength <= 8388608);
    destroySemanticInputTrace(trace);
});
