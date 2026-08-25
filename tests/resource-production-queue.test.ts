import assert from "node:assert/strict";
import test from "node:test";
import { advanceProductionQueue, enqueueProductionJob, type ProductionQueueState } from "../src/gameplay/resource-production-queue.ts";
const ore = "10000000000000000000000000000001",
energy = "10000000000000000000000000000002", definitionId = "20000000000000000000000000000001", assetId = "30000000000000000000000000000001",
producer = "40000000000000000000000000000001", job1 = "50000000000000000000000000000001", job2 = "50000000000000000000000000000002";
const state = Object.freeze({ revision: 0, resources: Object.freeze([
        Object.freeze({ resourceId: ore, amount: 100 }), Object.freeze({ resourceId: energy, amount: 50 }),
    ]), jobs: Object.freeze([]) }) satisfies ProductionQueueState;
const definition = Object.freeze({ id: definitionId, outputAssetId: assetId, durationTicks: 10, costs: Object.freeze([
        Object.freeze({ resourceId: ore, amount: 20 }), Object.freeze({ resourceId: energy, amount: 5 }),
    ]) });
test("AX-ECO-001 atomically reserves resources and canonically queues production", () => {
    const first = enqueueProductionJob(state, definition, producer, job2, 0, 4), second = enqueueProductionJob(first.state, definition, producer, job1, 0, 4);
    assert.equal(second.accepted, true);
    assert.deepEqual(second.state.resources.map(value => value.amount), [60, 40]);
    assert.deepEqual(second.state.jobs.map(value => value.id), [job1, job2]);
    assert.equal(second.state.revision, 2);
    assert.ok(Object.isFrozen(second.state) && Object.isFrozen(second.state.jobs));
});
test("AX-ECO-001 contains insufficient, duplicate and capacity rejection", () => {
    const expensive = Object.freeze({ ...definition, costs: Object.freeze([Object.freeze({ resourceId: ore, amount: 101 })]) });
    assert.equal(enqueueProductionJob(state, expensive, producer, job1, 0, 2).diagnostic, "insufficient-resource");
    const first = enqueueProductionJob(state, definition, producer, job1, 0, 1);
    assert.equal(enqueueProductionJob(first.state, definition, producer, job1, 1, 2).diagnostic, "duplicate-job");
    const capacity = enqueueProductionJob(first.state, definition, producer, job2, 1, 1);
    assert.equal(capacity.diagnostic, "queue-capacity");
    assert.deepEqual(capacity.state, first.state);
    assert.notEqual(capacity.state, first.state);
});
test("AX-ECO-002 completes due jobs under budget and reports deferral", () => {
    const first = enqueueProductionJob(state, definition, producer,
    job1, 0, 4), second = enqueueProductionJob(first.state, definition, producer, job2, 0, 4), partial = advanceProductionQueue(second.state, 10, 1);
    assert.deepEqual(partial.completions.map(value => value.jobId), [job1]);
    assert.equal(partial.deferredCount, 1);
    assert.equal(partial.state.jobs.length, 1);
    const final = advanceProductionQueue(partial.state, 10, 2);
    assert.deepEqual(final.completions.map(value => value.jobId), [job2]);
    assert.equal(final.state.jobs.length, 0);
});
test("AX-ECO-002 leaves revision unchanged when nothing is due", () => {
    const queued = enqueueProductionJob(state, definition, producer, job1, 5, 2).state, receipt = advanceProductionQueue(queued, 14, 1);
    assert.equal(receipt.state.revision, queued.revision);
    assert.equal(receipt.completions.length, 0);
});
test("AX-ECO-001/002 reject malformed ownership, order and numeric overflow", () => {
    assert.throws(() => enqueueProductionJob(structuredClone(state), definition, producer, job1, 0, 2), RangeError);
    const reversed = Object.freeze({ ...state, resources: Object.freeze([...state.resources].reverse()) });
    assert.throws(() => enqueueProductionJob(reversed, definition, producer, job1, 0, 2), RangeError);
    assert.throws(() => enqueueProductionJob(state, definition, producer, job1, Number.MAX_SAFE_INTEGER, 2), RangeError);
    assert.throws(() => advanceProductionQueue(state, -1, 1), RangeError);
});
