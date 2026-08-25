import assert from "node:assert/strict";
import test from "node:test";
import { corridorIsCurrent, findGridPath, measureNavigationTiles, publishTileRebuild } from "../experiments/navigation-tile-lab.ts";
test("M26 tiled navigation matches its oracle with bounded explicit outcomes", () => {
    const result = measureNavigationTiles();
    assert.equal(result.gridPathExact, true);
    assert.equal(result.tiledPathExact, true);
    assert.equal(result.offMeshCostSelected, true);
    assert.equal(result.poolExhaustionExplicit, true);
    assert.equal(result.staleRejected, true);
    assert.equal(result.rollbackExact, true);
    assert.equal(result.reorderExact, true);
    assert.equal(result.randomizedOracleExact, true);
});
test("M26 navigation rejects malformed grids, costs, corridors, and rebuilds", () => {
    assert.throws(() => findGridPath(2, 2, new Uint8Array(3), new Float64Array(4), 0, 3, 4), RangeError);
    const badCosts = new Float64Array(4);
    badCosts[1] = -1;
    assert.throws(() => findGridPath(2, 2, new Uint8Array(4), badCosts, 0, 3, 4), RangeError);
    const snapshot = { generations: new Uint32Array([1]), blocked: new Uint8Array(1) };
    assert.throws(() => corridorIsCurrent(snapshot, new Int32Array(1), new Uint32Array(0)), RangeError);
    assert.throws(() => publishTileRebuild(snapshot, 1), RangeError);
});
