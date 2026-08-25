import assert from "node:assert/strict";
import test from "node:test";
import { createBackgroundSceneCompileQueue, destroyBackgroundSceneCompileQueue,
enqueueBackgroundSceneCompile } from "../src/app/background-scene-compile.ts";
const sceneId = "01890f72-7b2c-7cc8-98c4-dc0c0c073990";
test("AX-APP-602-604 asynchronously compile bounded Scene work and fence duplicates", async () => {
    const queue = createBackgroundSceneCompileQueue(1), request = Object.freeze({ id: "compile.main", sceneId, sceneRevision: 4,
        source: "{\"entities\":[]}", workerBudget: 1, memoryBudgetMb: 512 }), pending = enqueueBackgroundSceneCompile(queue, request);
    assert.equal(queue.pending, 1);
    assert.throws(() => enqueueBackgroundSceneCompile(queue, request), /unavailable/u);
    const receipt = await pending;
    assert.equal(receipt.status, "complete"); assert.equal(receipt.sceneRevision, 4); assert.ok(receipt.sourceBytes > 0); assert.equal(queue.pending, 0);
    destroyBackgroundSceneCompileQueue(queue); assert.equal(queue.closed, true);
});
