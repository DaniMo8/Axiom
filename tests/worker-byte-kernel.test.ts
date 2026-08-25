import test from "node:test";
import assert from "node:assert/strict";
import { cancelWorkerContinuation,
createWorkerContinuation, runWorkerByteKernel, serviceWorkerContinuation, takeWorkerContinuationResult } from "../src/workers/worker-byte-kernel.ts";
test("AX-WRK-001–005 produce byte-identical copy/hash across slice sizes", () => {
    const input = Uint8Array.from({ length: 1003 }, (_, index) => index & 255);
    for (const kind of ["copy", "fnv1a"] as const) {
        const expected = new Uint8Array(kind === "copy" ? input.length : 4);
        runWorkerByteKernel(kind, input, expected);
        for (const units of [1, 7, 1024]) {
            const owner = createWorkerContinuation(kind, input, units);
            let receipt;
            do
                receipt = serviceWorkerContinuation(owner);
            while (!receipt.complete);
            assert.deepEqual(takeWorkerContinuationResult(owner), expected);
        }
    }
});
test("AX-WRK-001/002 handle empty values, ownership copy, aliases, and limits", () => {
    const input = new Uint8Array(0), hash = new Uint8Array(4);
    assert.equal(runWorkerByteKernel("fnv1a", input, hash), 4);
    assert.deepEqual([...hash], [197, 157, 28, 129]);
    const source = new Uint8Array([1, 2]), owner = createWorkerContinuation("copy", source, 1);
    source.fill(9);
    serviceWorkerContinuation(owner);
    serviceWorkerContinuation(owner);
    assert.deepEqual([...takeWorkerContinuationResult(owner)], [1, 2]);
    assert.throws(() => runWorkerByteKernel("copy", source, source), /invalid/u);
    assert.throws(() => createWorkerContinuation("copy", source, 0), /invalid/u);
});
test("AX-WRK-004/005 enforce completion and authentic idempotent cancellation", () => {
    const owner = createWorkerContinuation("copy", new Uint8Array([1, 2]), 1);
    assert.throws(() => takeWorkerContinuationResult(owner), /incomplete/u);
    cancelWorkerContinuation(owner);
    cancelWorkerContinuation(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.byteLength, 0);
    assert.throws(() => serviceWorkerContinuation(owner), /closed/u);
});
