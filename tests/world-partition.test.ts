import assert from "node:assert/strict";
import test from "node:test";
import { compileWorldPartition, destroyWorldPartition, queryWorldPartitionCells } from "../src/world/world-partition.ts";
const partition = () => compileWorldPartition(Object.freeze({ originX: 1000, originZ: -500,
    bounds: Object.freeze({ minimumX: -100, minimumZ: -100, maximumX: 100, maximumZ: 100 }),
    layers: Object.freeze([Object.freeze({ id: "gameplay", enabled: true }), Object.freeze({ id: "visual", enabled: true })]),
    cells: Object.freeze([Object.freeze({ id: "a", minimumX: -50, minimumZ: -50, maximumX: 0, maximumZ: 0, layerId: "gameplay",
            entityIds: Object.freeze(["019b86c7-4100-7000-8000-000000000001"]) }), Object.freeze({ id: "b", minimumX: 10,
            minimumZ: 10, maximumX: 50, maximumZ: 50, layerId: "visual", entityIds: Object.freeze([]) })]) }));
test("AX-WLD-032/033 compile and budget deterministic streaming cells", () => {
    const owner = partition(), result = queryWorldPartitionCells(owner, Object.freeze({ focusX: 0, focusZ: 0, radius: 100,
        layerIds: Object.freeze(["gameplay", "visual"]), maximumCells: 1, maximumEntities: 10 }));
    assert.deepEqual(result.cellIds, ["a"]);
    assert.equal(result.entityCount, 1);
    destroyWorldPartition(owner);
});
test("AX-WLD-034 closes idempotently and rejects later queries", () => {
    const owner = partition();
    destroyWorldPartition(owner);
    destroyWorldPartition(owner);
    assert.throws(() => queryWorldPartitionCells(owner, Object.freeze({ focusX: 0, focusZ: 0, radius: 1,
        layerIds: Object.freeze([]), maximumCells: 1, maximumEntities: 1 })), TypeError);
});
