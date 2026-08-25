import assert from "node:assert/strict";
import test from "node:test";
import { compareBoundedPortalFrustum3d, compareNonParallelPortalFrustum3d, createBoundedPortalGraph3d, createPortalFrustum3dWorkspace,
measureBoundedPortalFrustum3d, measurePortalPlaneCrossing3d, traverseBoundedPortalGraph3d, } from "../experiments/portal-frustum-3d-bounded-lab.ts";
test("M28 bounded 3D portal traversal matches reference and clears hot gates", () => {
    const result = measureBoundedPortalFrustum3d(5000);
    assert.equal(result.exact, true);
    assert.equal(result.reorderedExact, true);
    assert.equal(result.steadyStateAllocations, 0);
    assert.ok(result.workspaceBytes < 40000);
    assert.ok(result.p95Milliseconds < 0.5);
    assert.ok(result.checksum > 0);
});
test("M28 moving camera crosses a near portal plane without flicker or non-finite state", () => {
    const result = measurePortalPlaneCrossing3d();
    assert.equal(result.positions, 401);
    assert.equal(result.referenceMismatchCount, 0);
    assert.equal(result.boundedMismatchCount, 0);
    assert.equal(result.implementationMismatchCount, 0);
    assert.equal(result.finite, true);
    assert.equal(result.outcomeHash, 0xc3fa97cf);
});
test("M28 non-parallel 3D portals match constructive witness and separation oracles", () => {
    const result = compareNonParallelPortalFrustum3d(3000);
    assert.equal(result.referenceMismatchCount, 0);
    assert.equal(result.boundedMismatchCount, 0);
    assert.equal(result.referenceBoundedMismatchCount, 0);
    assert.equal(result.reorderedMismatchCount, 0);
    assert.equal(result.outcomeHash, 0xda5cb5c1);
});
test("M28 bounded 3D portal traversal matches reference over randomized cyclic graphs", () => {
    const result = compareBoundedPortalFrustum3d(2000);
    assert.equal(result.mismatchCount, 0);
    assert.equal(result.reorderedMismatchCount, 0);
    assert.ok(result.maximumStates >= 2);
    assert.equal(result.outcomeHash, 0x6ada640d);
});
test("M28 bounded portal owners reject hostile geometry and storage", () => {
    assert.throws(() => createPortalFrustum3dWorkspace(0, 1, 1), RangeError);
    assert.throws(() => createPortalFrustum3dWorkspace(1, 0, 1), RangeError);
    assert.throws(() => createBoundedPortalGraph3d(0, []), RangeError);
    const graph = createBoundedPortalGraph3d(2, [{
            from: 0, to: 1, open: true,
            vertices: [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]],
        }]);
    const smallRooms = createPortalFrustum3dWorkspace(1, 2, 4);
    assert.throws(() => traverseBoundedPortalGraph3d(graph, 0, [0, 0, 0], smallRooms, new Uint16Array(2)), /room storage/);
    const smallStates = createPortalFrustum3dWorkspace(2, 1, 4);
    assert.throws(() => traverseBoundedPortalGraph3d(graph, 0, [0, 0, 0], smallStates, new Uint16Array(2)), /state capacity/);
    const smallPlanes = createPortalFrustum3dWorkspace(2, 2, 3);
    assert.throws(() => traverseBoundedPortalGraph3d(graph, 0, [0, 0, 0], smallPlanes, new Uint16Array(2)), /plane capacity/);
});
test("M28 multiword path ownership supports scenes beyond 64 rooms", () => {
    const roomCount = 130;
    const portals = Array.from({ length: roomCount - 1 }, (_, index) => ({
        from: 0,
        to: index + 1,
        open: true,
        vertices: [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]] as const,
    }));
    const graph = createBoundedPortalGraph3d(roomCount, portals);
    const workspace = createPortalFrustum3dWorkspace(roomCount, roomCount, 8, 8);
    const output = new Uint16Array(roomCount);
    const packed = traverseBoundedPortalGraph3d(graph, 0, [0, 0, 0], workspace, output);
    assert.equal(workspace.pathWordsPerState, 5);
    assert.equal(packed % 2048, roomCount);
    assert.equal(Math.floor(packed / 2048), roomCount);
    assert.deepEqual(Array.from(output), Array.from({ length: roomCount }, (_, index) => index));
});
