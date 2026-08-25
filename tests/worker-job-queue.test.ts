import assert from "node:assert/strict";
import test from "node:test";
import { cancelWorkerJob, createWorkerJobQueue, destroyWorkerJobQueue,
enqueueWorkerJob, readWorkerJobQueueSnapshot, serviceWorkerJobQueue, takeWorkerJobResult } from "../src/workers/worker-job-queue.ts";
function drain(queue: ReturnType<typeof createWorkerJobQueue>, limit = 1000): void {
    for (let index = 0; index < limit
        && serviceWorkerJobQueue(queue, 3); index += 1) { /* bounded deterministic drain */ }
}
test("worker queue prioritizes execution but publishes in sequence", () => {
    const queue = createWorkerJobQueue(4, 4096);
    const first = enqueueWorkerJob(queue, "copy", new Uint8Array([1, 2, 3, 4]), 0, 0);
    const second = enqueueWorkerJob(queue, "copy", new Uint8Array([9]), 255, 0);
    serviceWorkerJobQueue(queue, 1);
    assert.equal(takeWorkerJobResult(queue, second), null);
    drain(queue);
    assert.deepEqual(takeWorkerJobResult(queue, first), new Uint8Array([1, 2, 3, 4]));
    assert.deepEqual(takeWorkerJobResult(queue, second), new Uint8Array([9]));
    assert.equal(readWorkerJobQueueSnapshot(queue).publicationSequence, 3);
});
test("independent keys permit safe early publication and block duplicate-key reordering", () => {
    const queue = createWorkerJobQueue(5, 4096);
    const slow = enqueueWorkerJob(queue, "copy", new Uint8Array(20), 0, 7);
    const early = enqueueWorkerJob(queue, "copy", new Uint8Array([8]), 255, 8);
    const sameKey = enqueueWorkerJob(queue, "copy", new Uint8Array([9]), 254, 7);
    drain(queue);
    assert.deepEqual(takeWorkerJobResult(queue, early), new Uint8Array([8]));
    assert.equal(takeWorkerJobResult(queue, sameKey), null);
    assert.deepEqual(takeWorkerJobResult(queue, slow), new Uint8Array(20));
    assert.deepEqual(takeWorkerJobResult(queue, sameKey), new Uint8Array([9]));
});
test("cancellation tombstones advance fences and release exact reservations", () => {
    const queue = createWorkerJobQueue(3, 1024);
    const first = enqueueWorkerJob(queue, "copy", new Uint8Array(10), 0, 0);
    const second = enqueueWorkerJob(queue, "fnv1a", new Uint8Array([1]), 0, 0);
    serviceWorkerJobQueue(queue, 1);
    assert.equal(cancelWorkerJob(queue, first), true);
    assert.equal(cancelWorkerJob(queue, first), false);
    drain(queue);
    assert.deepEqual(takeWorkerJobResult(queue, second), new Uint8Array([140, 91, 12, 4]));
    const snapshot = readWorkerJobQueueSnapshot(queue);
    assert.equal(snapshot.inFlightBytes, 0);
    assert.equal(snapshot.cancelled, 1);
    assert.equal(snapshot.published, 1);
});
test("queue enforces capacity, byte limits, ownership and destruction", () => {
    const queue = createWorkerJobQueue(1, 68);
    const sequence = enqueueWorkerJob(queue, "fnv1a", new Uint8Array(), 0, 0);
    assert.throws(() => enqueueWorkerJob(queue, "copy", new Uint8Array(), 0, 0));
    serviceWorkerJobQueue(queue, 1);
    assert.ok(takeWorkerJobResult(queue, sequence));
    const source = new Uint8Array([4]);
    const copied = enqueueWorkerJob(queue, "copy", source, 0, 0);
    source[0] = 99;
    drain(queue);
    assert.deepEqual(takeWorkerJobResult(queue, copied), new Uint8Array([4]));
    destroyWorkerJobQueue(queue);
    destroyWorkerJobQueue(queue);
    assert.equal(queue.closed, true);
    assert.throws(() => readWorkerJobQueueSnapshot(queue));
});
test("queue rejects malformed limits and operations without mutation", () => {
    assert.throws(() => createWorkerJobQueue(0, 1));
    const queue = createWorkerJobQueue(2, 128);
    assert.throws(() => enqueueWorkerJob(queue, "copy", new Uint8Array(1), -1, 0));
    assert.throws(() => enqueueWorkerJob(queue, "copy", new Uint8Array(1), 0, 4294967296));
    assert.throws(() => serviceWorkerJobQueue(queue, 0));
    assert.throws(() => cancelWorkerJob(queue, 0));
    assert.equal(readWorkerJobQueueSnapshot(queue).nextSequence, 1);
});
