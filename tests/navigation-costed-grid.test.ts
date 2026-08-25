import assert from "node:assert/strict";
import test from "node:test";
import { createCostedNavigationGrid } from "../src/ai/navigation-grid-authoring.ts";
import { destroyNavigationMesh, readNavigationMeshSnapshot } from "../src/ai/navigation-mesh.ts";
test("AX-NAV-015 publishes area costs and explicit off-mesh links", () => {
    const mesh = createCostedNavigationGrid(0,
    0, 0, 2, 2, 2, new Float64Array([1, 2, 0, 1]), Object.freeze([Object.freeze({ sourceCell: 0, targetCell: 3, cost: 5, bidirectional: true })]), 7);
    const snapshot = readNavigationMeshSnapshot(mesh);
    assert.equal(snapshot.nodes.length, 3);
    assert.ok(snapshot.edges.some(edge => edge.cost === 4 && !edge.offMesh));
    assert.equal(snapshot.edges.filter(edge => edge.offMesh).length, 2);
    destroyNavigationMesh(mesh);
});
test("AX-NAV-015 rejects links through blocked cells without publishing", () => {
    assert.throws(() => createCostedNavigationGrid(0, 0, 0,
    2, 1, 1, new Float64Array([1, 0]), Object.freeze([Object.freeze({ sourceCell: 0, targetCell: 1, cost: 2, bidirectional: false })]), 1), /link/u);
});
