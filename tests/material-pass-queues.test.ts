import test from "node:test";
import assert from "node:assert/strict";
import { buildMaterialPassQueues, createMaterialPassQueues } from "../src/render/material-pass-queues.ts";
import { createVisibilityQueue } from "../src/render/visibility-queue.ts";
test("REN-004 owns fixed material-pass storage", () => {
    assert.throws(() => createMaterialPassQueues(0), RangeError);
    const q = createMaterialPassQueues(3);
    assert.equal(q.capacity, 3);
    assert.equal(q.opaque.length, 3);
    assert.equal(q.scratchDistance.length, 3);
});
test("REN-005 partitions stably and sorts blend far-to-near", () => {
    const visible = createVisibilityQueue(5);
    visible.indices
        .set([4, 1, 3, 0, 2]);
    visible.count = 5;
    const modes = new Uint8Array([2, 0, 1, 2, 2]), centers = new Float32Array([1, 0, 0, 0, 0, 0, 0, 0, 0, -2,
        0, 0, 2, 0, 0]), out = createMaterialPassQueues(5);
    buildMaterialPassQueues(out, visible, modes, centers, new Float32Array(3));
    assert.deepEqual(Array
        .from(out.opaque.subarray(0, out.opaqueCount)), [1, 2]);
    assert.deepEqual(Array.from(out.blend.subarray(0, out.blendCount)), [3, 4, 0]);
});
test("REN-005 validates atomically", () => {
    const visible = createVisibilityQueue(1);
    visible.indices[0] = 0;
    visible
        .count = 1;
    const out = createMaterialPassQueues(1);
    out.opaqueCount = 1;
    out.blendCount = 1;
    assert.throws(() => buildMaterialPassQueues(out, visible, new Uint8Array([3]), new Float32Array(3), new Float32Array(3)), RangeError);
    assert.equal(out.opaqueCount, 1);
    assert.equal(out.blendCount, 1);
});
test("REN-005 handles 100,000 mixed visible instances", () => {
    const count = 100000, visible
    = createVisibilityQueue(count), modes = new Uint8Array(count), centers = new Float32Array(count * 3), out = createMaterialPassQueues(count);
    for (let i = 0; i < count; i++) {
        visible.indices[i] = i;
        modes[i] = i % 3 === 0 ? 2 : 0;
        centers[i * 3] = i % 1000;
    }
    visible.count = count;
    const start = performance.now();
    buildMaterialPassQueues(out, visible, modes, centers, new Float32Array(3));
    assert.equal(out.opaqueCount + out.blendCount, count);
    assert.ok(performance.now() - start < 1000);
});
