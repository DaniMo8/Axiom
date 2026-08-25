import assert from "node:assert/strict";
import test from "node:test";
import { advanceUnitNavigationDispatch, composeProductionSpawnBatch, projectRuntimeStatusValues } from "../src/gameplay/runtime-command-consumers.ts";
import { advanceProductionQueue, enqueueProductionJob } from "../src/gameplay/resource-production-queue.ts";
import { createUnitNavigationDispatch, planUnitMoveCommand } from "../src/gameplay/unit-command-formation.ts";
import { projectFogVisibilityGrid } from "../src/render/fog-minimap-projection.ts";
const unit = "10000000000000000000000000000001", producer = "20000000000000000000000000000001", resource = "30000000000000000000000000000001",
definitionId = "40000000000000000000000000000001", asset = "50000000000000000000000000000001", job = "60000000000000000000000000000001";
function dispatch() {
    const plan = planUnitMoveCommand(Object.freeze([Object.freeze({ id: unit, enabled: true, commandable: true })]), Object.freeze({
        id: "70000000000000000000000000000001", selectedUnitIds: Object.freeze([unit]),
        target: Object.freeze([10, 0, 0]) as readonly [
            number,
            number,
            number
        ],
        forward: Object.freeze([1, 0]) as readonly [
            number,
            number
        ], formation: "line", spacing: 1,
    }));
    return createUnitNavigationDispatch(plan, Object.freeze([Object.freeze({ entityId: unit,
            position: Object.freeze([0, 0, 0]) as readonly [
                number,
                number,
                number
            ] })]), .1);
}
test("AX-RUN-001 advances, clamps and marks arrival without mutating source", () => {
    const source = dispatch(), first = advanceUnitNavigationDispatch(source, 1, 4, .1), final = advanceUnitNavigationDispatch(first, 1, 10, .1);
    assert.deepEqual(first.entries[0]!.position, [4, 0, 0]);
    assert.equal(first.pendingCount, 1);
    assert.deepEqual(final.entries[0]!.position, [10, 0, 0]);
    assert.equal(final.arrivedCount, 1);
    assert.deepEqual(source.entries[0]!.position, [0, 0, 0]);
});
test("AX-RUN-002 turns completions into stable atomic spawn requests", () => {
    const state = Object.freeze({ revision: 0, resources: Object.freeze([Object.freeze({ resourceId:
    resource, amount: 1 })]), jobs: Object.freeze([]) }), definition = Object.freeze({ id: definitionId, outputAssetId: asset, durationTicks: 1,
        costs: Object.freeze([Object.freeze({ resourceId: resource, amount: 1 })]) }), queued = enqueueProductionJob(state, definition, producer, job, 0, 1)
        .state, completions = advanceProductionQueue(queued, 1, 1).completions, transforms = Object.freeze([Object.freeze({ producerEntityId: producer,
            position: Object.freeze([2, 0, 3]) as readonly [
                number,
                number,
                number
            ] })]), batch = composeProductionSpawnBatch(completions, transforms, Object.freeze([]));
    assert.equal(batch.accepted, true);
    assert.deepEqual(batch.spawns[0], { entityId: job, assetId: asset, producerEntityId: producer, position: [2, 0, 3] });
    assert.equal(composeProductionSpawnBatch(completions, transforms, Object.freeze([job])).diagnostics[0]!.code, "duplicate-entity");
    assert.equal(composeProductionSpawnBatch(completions, Object.freeze([Object.freeze({ producerEntityId: unit,
            position: Object.freeze([0, 0, 0]) as readonly [
                number,
                number,
                number
            ] })]), Object.freeze([])).diagnostics[0]!.code, "missing-producer");
});
test("AX-RUN-003 projects simulation owners into minimal immutable UI values", () => {
    const state = Object.freeze({ revision: 0, resources: Object.freeze([Object.freeze({
                resourceId: resource, amount: 8
            })]), jobs: Object.freeze([]) }), fog = projectFogVisibilityGrid(2, 2, Object.freeze({ minimumX: 0, minimumZ: 0, maximumX:
            2, maximumZ: 2 }), Object.freeze([1, 2, 0, 0]), Object.freeze([])), output = projectRuntimeStatusValues(state, dispatch(), 1, fog);
    assert.deepEqual(output, { resources: [{ resourceId: resource, amount: 8 }], queuedJobs: 0, selectedEntities: 1,
        movingUnits: 1, arrivedUnits: 0, visibleCells: 0, exploredCells: 2, exploredRatio: .5 });
    assert.ok(Object.isFrozen(output) && Object.isFrozen(output.resources));
});
test("AX-RUN-001/002 reject malformed bounds and ownership", () => {
    assert.throws(() => advanceUnitNavigationDispatch(dispatch(), 0, 1, 1), RangeError);
    assert.throws(() => composeProductionSpawnBatch([], Object.freeze([Object.freeze({ producerEntityId: producer,
            position: Object.freeze([0, 0, 0]) as readonly [
                number,
                number,
                number
            ] })]), Object.freeze([])), RangeError);
});
