import assert from "node:assert/strict";
import test from "node:test";
import { createAuthoredNavigationGrid } from "../src/ai/navigation-grid-authoring.ts";
import { destroyNavigationMesh, readNavigationMeshSnapshot } from "../src/ai/navigation-mesh.ts";
test("AX-NAV-014 compiles deterministic bounded occupancy into bidirectional navigation", () => {
    const mesh = createAuthoredNavigationGrid(10, 2, -4, 3, 2, 2, new Uint8Array([0, 1, 0, 0, 0, 0]), 7), snapshot = readNavigationMeshSnapshot(mesh);
    assert.equal(mesh.nodeCount, 5);
    assert.equal(mesh.edgeCount, 8);
    assert.deepEqual(snapshot.nodes.map(node => [node.x, node.y, node.z]), [[10, 2, -4], [14, 2, -4], [10, 2, -2], [12, 2, -2], [14, 2, -2]]);
    assert.ok(snapshot.edges.every(edge => edge.cost === 2 && !edge.offMesh));
    destroyNavigationMesh(mesh);
});
test("AX-NAV-014 rejects invalid, non-binary and wholly blocked grids", () => {
    assert.throws(() => createAuthoredNavigationGrid(0, 0, 0, 1, 1, 1, new Uint8Array([1]), 0), /walkable/u);
    assert.throws(() => createAuthoredNavigationGrid(0, 0, 0, 1, 1, 1, new Uint8Array([2]), 0), /occupancy/u);
    assert.throws(() => createAuthoredNavigationGrid(0, 0, 0, 2, 1, 1, new Uint8Array(1), 0), /invalid/u);
});
