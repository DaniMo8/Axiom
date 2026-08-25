import assert from "node:assert/strict";
import test from "node:test";
import { measurePortalFrustum3dCorpus,
measureRandomPortalFrustum3d, measureRotatedPortalFrustum3d, traverseConvexPortalGraph3d, } from "../experiments/portal-frustum-3d-lab.ts";
test("M28 3D convex portal frusta reject vertical and horizontal occlusion", () => {
    const result = measurePortalFrustum3dCorpus();
    assert.equal(result.oracleExact, true);
    assert.equal(result.reorderedExact, true);
    assert.equal(result.verticalOcclusionExact, true);
    assert.equal(result.horizontalOcclusionExact, true);
    assert.equal(result.cycleBounded, true);
});
test("M28 rotated world-space 3D portals match their independent local-frame oracle", () => {
    const result = measureRotatedPortalFrustum3d(3000);
    assert.equal(result.falseCullCount, 0);
    assert.equal(result.falseSubmitCount, 0);
    assert.equal(result.reorderedMismatchCount, 0);
    assert.ok(result.maximumStateCount >= 2);
    assert.equal(result.outcomeHash, 0x4a77d623);
});
test("M28 3D portal frusta match independent randomized ray-slope intervals", () => {
    const result = measureRandomPortalFrustum3d(5000);
    assert.equal(result.falseCullCount, 0);
    assert.equal(result.falseSubmitCount, 0);
    assert.equal(result.reorderedMismatchCount, 0);
    assert.ok(result.maximumStateCount >= 2);
    assert.equal(result.outcomeHash, 0x212a4464);
    assert.throws(() => measureRandomPortalFrustum3d(0), RangeError);
    assert.throws(() => measureRandomPortalFrustum3d(1, -1), RangeError);
});
test("M28 3D portal traversal validates hostile geometry and state capacity", () => {
    assert.throws(() => traverseConvexPortalGraph3d(0, [], 0, [0, 0, 0]), RangeError);
    assert.throws(() => traverseConvexPortalGraph3d(1, [], 1, [0, 0, 0]), RangeError);
    assert.throws(() => traverseConvexPortalGraph3d(1, [], 0, [Number.NaN, 0, 0]), RangeError);
    assert.throws(() => traverseConvexPortalGraph3d(2, [{
            from: 0, to: 1, open: true, vertices: [[1, 0, 0], [1, 1, 0]],
        }], 0, [0, 0, 0]), RangeError);
    assert.throws(() => traverseConvexPortalGraph3d(2, [{
            from: 0, to: 1, open: true,
            vertices: [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]],
        }], 0, [0, 0, 0], 1), /state capacity/);
    assert.throws(() => traverseConvexPortalGraph3d(2, [{
            from: 0, to: 1, open: true,
            vertices: [[1, 0, 0], [1, 1, 0], [1, 2, 0]],
        }], 0, [0, 0, 0]), /portal area/);
    assert.throws(() => traverseConvexPortalGraph3d(2, [{
            from: 0, to: 1, open: true,
            vertices: [[1, -1, -1], [1, 1, -1], [1.1, 1, 1], [1, -1, 1]],
        }], 0, [0, 0, 0]), /planarity/);
    assert.throws(() => traverseConvexPortalGraph3d(2, [{
            from: 0, to: 1, open: true,
            vertices: [[1, -1, -1], [1, 1, -1], [1, 0, 0], [1, 1, 1], [1, -1, 1]],
        }], 0, [0, 0, 0]), /convexity/);
});
test("M28 camera-coplanar portal policy passes inside and rejects outside", () => {
    const portal = [{
            from: 0, to: 1, open: true,
            vertices: [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]] as const,
        }];
    assert.deepEqual(traverseConvexPortalGraph3d(2, portal, 0, [1, 0, 0]).rooms, [0, 1]);
    assert.deepEqual(traverseConvexPortalGraph3d(2, portal, 0, [1, 2, 0]).rooms, [0]);
});
