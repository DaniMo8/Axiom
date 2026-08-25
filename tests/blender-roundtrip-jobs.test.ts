import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { copyBlenderRoundtripHistory, createBlenderRoundtripQueue, destroyBlenderRoundtripQueue,
enqueueBlenderRoundtripJobs, inspectBlenderCompatibility, transitionBlenderRoundtripJob } from "../src/assets/blender-roundtrip-jobs.ts";
test("AX-AST-149 reports live Blender lane and honest fallback", () => {
    assert.equal(inspectBlenderCompatibility(true, "4.3.2").available, false);
    assert.equal(inspectBlenderCompatibility(true, "4.3.2").qualification, "blocked");
    const fallback = inspectBlenderCompatibility(false, null);
    assert.equal(fallback.available, false); assert.match(fallback.message, /blockouts.*collider.*rig mapping/u);
});
test("AX-APP-595/596 expose compatibility, stable-ID batch controls, and history in Assets", async () => {
    const source = await readFile("src/app/blender-pool-workbench-ui.ts", "utf8");
    assert.match(source, /Asset IDs, one per line/u); assert.match(source, /Queue Blender tasks/u);
    assert.match(source, /setBlenderWorkbenchCompatibility/u); assert.match(source, /copyBlenderWorkbenchTaskHistory/u);
    assert.match(source, /reviewed candidate output/u);
});
test("AX-AST-150–154 retain stable-ID batch history with revision and lifecycle fences", () => {
    const queue = createBlenderRoundtripQueue(), jobs = Object.freeze([Object.freeze({ taskId: "task.mesh.001",
        assetId: "a".repeat(32), expectedGeneration: 4, operation: "export-mesh" as const }), Object.freeze({
        taskId: "task.rig.002", assetId: "b".repeat(32), expectedGeneration: 9, operation: "rig" as const })]);
    assert.equal(enqueueBlenderRoundtripJobs(queue, 0, jobs), 1);
    assert.equal(transitionBlenderRoundtripJob(queue, 1, "task.mesh.001", "running", "Blender accepted task."), 2);
    assert.equal(transitionBlenderRoundtripJob(queue, 2, "task.mesh.001", "succeeded", "Candidate GLB ready for review."), 3);
    const history = copyBlenderRoundtripHistory(queue); assert.deepEqual(history.map(job => job.assetId), ["a".repeat(32), "b".repeat(32)]);
    assert.throws(() => enqueueBlenderRoundtripJobs(queue, 0, jobs), /stale/u);
    destroyBlenderRoundtripQueue(queue); assert.equal(queue.closed, true);
});
