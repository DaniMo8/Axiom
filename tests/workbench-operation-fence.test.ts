import assert from "node:assert/strict";
import test from "node:test";
import { acquireWorkbenchOperation, createWorkbenchOperationFence,
destroyWorkbenchOperationFence, releaseWorkbenchOperation, subscribeWorkbenchOperationFence } from "../src/app/workbench-operation-fence.ts";
test("AX-APP-308–312 mutually exclude operations and publish receipts", () => {
    const fence = createWorkbenchOperationFence(), seen: boolean[] = [];
    const unsubscribe = subscribeWorkbenchOperationFence(fence, value => seen.push(value.busy)), first = acquireWorkbenchOperation(fence, "template.create")!;
    assert.equal(acquireWorkbenchOperation(fence, "project.save"), null);
    assert.deepEqual(releaseWorkbenchOperation(fence, first, "complete"), { operation: 1, id: "template.create", outcome: "complete" });
    assert.deepEqual(seen, [false, true, false]);
    unsubscribe();
    assert.throws(() => releaseWorkbenchOperation(fence, first, "failed"), TypeError);
    destroyWorkbenchOperationFence(fence);
});
