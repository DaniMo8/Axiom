import assert from "node:assert/strict";
import test from "node:test";
import { copyDurableBlenderQueue, createDurableBlenderQueue, enqueueDurableBlenderTask, leaseDurableBlenderTask,
    recoverDurableBlenderQueue, requestDurableBlenderCancellation, retryDurableBlenderTask,
    settleDurableBlenderTask } from "../src/assets/blender-authoring-queue.ts";
const assetId = "1".repeat(32), task = Object.freeze({ taskId: "blender-task-0001", assetId, generation: 1 });
test("durable Blender queue leases, settles and restores exact snapshots", () => {
    const queue = createDurableBlenderQueue(); enqueueDurableBlenderTask(queue, 0, task);
    assert.equal(leaseDurableBlenderTask(queue, 1, "worker-0001", 100, 1_000)?.status, "leased");
    settleDurableBlenderTask(queue, 2, task.taskId, "worker-0001", "succeeded", "Candidate quarantined.");
    const restored = createDurableBlenderQueue(copyDurableBlenderQueue(queue));
    assert.deepEqual(copyDurableBlenderQueue(restored), copyDurableBlenderQueue(queue));
});
test("durable Blender queue recovers timeout, requires reviewed retry and acknowledges cancellation", () => {
    const queue = createDurableBlenderQueue(); enqueueDurableBlenderTask(queue, 0, task);
    leaseDurableBlenderTask(queue, 1, "worker-0001", 100, 1_000); recoverDurableBlenderQueue(queue, 2, 1_101);
    assert.equal(copyDurableBlenderQueue(queue)[0]?.status, "timed-out"); retryDurableBlenderTask(queue, 3, task.taskId, true);
    leaseDurableBlenderTask(queue, 4, "worker-0002", 2_000, 1_000); requestDurableBlenderCancellation(queue, 5, task.taskId);
    settleDurableBlenderTask(queue, 6, task.taskId, "worker-0002", "succeeded", "Canceled; candidate discarded.");
    assert.equal(copyDurableBlenderQueue(queue)[0]?.status, "failed");
});
