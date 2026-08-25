import test from "node:test";
import assert from "node:assert/strict";
import { composeWorldPartitionPortals, paintWorldPartitionLayer, resolveWorldPartitionReferences } from "../src/world/world-partition-authoring.ts";
const entity = "01890f31-7b2c-7cc8-98c4-dc0c0c07398f";
const definition = Object.freeze({ originX: 0, originZ: 0,
    bounds: Object.freeze({ minimumX: 0, minimumZ: 0, maximumX: 20, maximumZ: 10 }),
    layers: Object.freeze([Object.freeze({ id: "gameplay", enabled: true }), Object.freeze({ id: "visual", enabled: true })]),
    cells: Object.freeze([Object.freeze({ id: "cell.a", minimumX: 0, minimumZ: 0, maximumX: 10, maximumZ: 10,
            layerId: "gameplay", entityIds: Object.freeze([entity]) }), Object.freeze({ id: "cell.b", minimumX: 10, minimumZ: 0,
            maximumX: 20, maximumZ: 10, layerId: "gameplay", entityIds: Object.freeze([]) })]) });
test("AX-WLD-052 paints bounded irregular layer footprints candidate-first", () => {
    const painted = paintWorldPartitionLayer(definition, 15, 5, 2, "visual");
    assert.deepEqual(painted.cells.map(cell => cell.layerId), ["gameplay", "visual"]);
    assert.equal(definition.cells[1]!.layerId, "gameplay");
});
test("AX-WLD-053/054 compile portals and distinguish unloaded from missing references", () => {
    assert.deepEqual(composeWorldPartitionPortals(definition, Object.freeze([Object.freeze({ id: "portal.ab",
            fromCellId: "cell.a", toCellId: "cell.b" })])), { "cell.a": ["cell.b"], "cell.b": ["cell.a"] });
    assert.deepEqual(resolveWorldPartitionReferences(definition, Object.freeze([]), Object.freeze([])), { unloadedEntityIds: [entity], missingEntityIds: [] });
    assert.deepEqual(resolveWorldPartitionReferences(definition,
    Object.freeze(["cell.a"]), Object.freeze([])), { unloadedEntityIds: [], missingEntityIds: [entity] });
});
